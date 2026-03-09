"use strict";
/**
 * Caching Utility with Cache-Aside Pattern
 *
 * CRITICAL ARCHITECTURE PRINCIPLES:
 * 1. Database is the ONLY source of truth - Redis is NEVER authoritative
 * 2. All cache reads MUST fallback to database on miss or error
 * 3. All cache writes are OPTIONAL and must never block operations
 * 4. Cache invalidation happens AFTER successful DB commits
 * 5. Analytics/conditional data uses VERY SHORT TTL or NO CACHE
 *
 * This module provides a high-level caching interface that:
 * - Implements cache-aside pattern (check cache, if miss fetch from source, then cache)
 * - Supports TTL (Time To Live) for automatic expiration
 * - Provides comprehensive cache invalidation helpers
 * - Gracefully degrades when Redis is unavailable (always falls back to DB)
 * - Tracks cache hit/miss metrics
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CACHE_TTL = exports.cacheValidators = exports.cacheInvalidation = void 0;
exports.enableInMemoryCache = enableInMemoryCache;
exports.isInMemoryCacheEnabled = isInMemoryCacheEnabled;
exports.getCacheHitRatio = getCacheHitRatio;
exports.getCacheMetrics = getCacheMetrics;
exports.resetCacheMetrics = resetCacheMetrics;
exports.getFromCache = getFromCache;
exports.setInCache = setInCache;
exports.deleteFromCache = deleteFromCache;
exports.invalidateNamespace = invalidateNamespace;
exports.cacheAside = cacheAside;
exports.forceRefreshCache = forceRefreshCache;
const redisClient_1 = require("./redisClient");
const metrics = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    errors: 0,
};
const inMemoryCache = new Map();
let inMemoryCacheEnabled = false;
/**
 * Enable in-memory cache fallback (for development)
 * This provides basic caching when Redis is not available
 * Note: This is per-process and will be lost on server restart
 */
function enableInMemoryCache() {
    inMemoryCacheEnabled = true;
    console.log('[Cache] ✅ In-memory cache enabled (fallback mode)');
}
/**
 * Check if in-memory cache is enabled
 */
function isInMemoryCacheEnabled() {
    return inMemoryCacheEnabled;
}
/**
 * Get cache hit ratio
 */
function getCacheHitRatio() {
    const total = metrics.hits + metrics.misses;
    return total > 0 ? metrics.hits / total : 0;
}
/**
 * Get cache metrics
 */
function getCacheMetrics() {
    return { ...metrics };
}
/**
 * Reset cache metrics
 */
function resetCacheMetrics() {
    metrics.hits = 0;
    metrics.misses = 0;
    metrics.sets = 0;
    metrics.deletes = 0;
    metrics.errors = 0;
}
/**
 * Generate cache key with namespace
 * Format: velric:{namespace}:{key}
 */
function generateCacheKey(namespace, key) {
    return `velric:${namespace}:${key}`;
}
/**
 * Get value from cache
 *
 * CRITICAL: Returns null if not found or Redis is unavailable
 * Callers MUST fallback to database - this function never throws
 * Falls back to in-memory cache if enabled
 *
 * @returns Cached value or null (null means cache miss - fetch from DB)
 */
async function getFromCache(namespace, key) {
    const redis = (0, redisClient_1.getRedisClient)();
    const cacheKey = generateCacheKey(namespace, key);
    // Try Redis first (only if it's actually connected)
    if (redis && redis.status === 'ready') {
        try {
            const cached = await redis.get(cacheKey);
            if (cached) {
                metrics.hits++;
                return JSON.parse(cached);
            }
        }
        catch (error) {
            // Only log if it's not a connection error (those are expected)
            if (!error.message?.includes('ECONNREFUSED') && !error.message?.includes('MaxRetriesPerRequestError')) {
                console.error(`[Cache] Error getting key ${key} from namespace ${namespace}:`, error);
            }
            metrics.errors++;
            // Fall through to in-memory cache or return null
        }
    }
    // Fallback to in-memory cache if Redis is unavailable
    if (inMemoryCacheEnabled) {
        const entry = inMemoryCache.get(cacheKey);
        if (entry) {
            // Check if expired
            if (Date.now() < entry.expiresAt) {
                metrics.hits++;
                return entry.value;
            }
            else {
                // Expired, remove it
                inMemoryCache.delete(cacheKey);
            }
        }
    }
    metrics.misses++;
    return null; // Cache miss - caller must fetch from DB
}
/**
 * Set value in cache with TTL
 *
 * CRITICAL: This is OPTIONAL and must NEVER block operations
 * TTL is in seconds
 * Falls back to in-memory cache if Redis is unavailable
 *
 * @returns true if cached successfully, false otherwise (but operation should continue)
 */
async function setInCache(namespace, key, value, ttlSeconds) {
    const redis = (0, redisClient_1.getRedisClient)();
    const cacheKey = generateCacheKey(namespace, key);
    let success = false;
    // Validate TTL - must be a positive integer
    if (!Number.isInteger(ttlSeconds) || ttlSeconds <= 0) {
        console.error(`[Cache] Invalid TTL ${ttlSeconds} for ${namespace}:${key} - must be positive integer`);
        // Fall through to in-memory cache
    }
    else if (redis && redis.status === 'ready') {
        // Try Redis first (only if it's actually connected)
        try {
            const serialized = JSON.stringify(value);
            await redis.setex(cacheKey, ttlSeconds, serialized);
            success = true;
            metrics.sets++;
        }
        catch (error) {
            // Only log if it's not a connection error (those are expected)
            if (!error.message?.includes('ECONNREFUSED') && !error.message?.includes('MaxRetriesPerRequestError')) {
                console.error(`[Cache] Error setting key ${key} in namespace ${namespace}:`, error);
            }
            metrics.errors++;
            // Fall through to in-memory cache
        }
    }
    // Fallback to in-memory cache if Redis is unavailable or failed
    if (!success && inMemoryCacheEnabled) {
        try {
            const expiresAt = Date.now() + (ttlSeconds * 1000);
            inMemoryCache.set(cacheKey, {
                value,
                expiresAt,
            });
            success = true;
            metrics.sets++;
            // Clean up expired entries periodically (simple cleanup)
            if (inMemoryCache.size > 1000) {
                const now = Date.now();
                for (const [key, entry] of inMemoryCache.entries()) {
                    if (now >= entry.expiresAt) {
                        inMemoryCache.delete(key);
                    }
                }
            }
        }
        catch (error) {
            console.error(`[Cache] Error setting in-memory cache:`, error);
            metrics.errors++;
        }
    }
    return success; // Return success status, but never throw
}
/**
 * Delete value from cache
 *
 * CRITICAL: This is OPTIONAL and must NEVER block operations
 * Also removes from in-memory cache if enabled
 *
 * @returns true if deleted successfully, false otherwise (but operation should continue)
 */
async function deleteFromCache(namespace, key) {
    const redis = (0, redisClient_1.getRedisClient)();
    const cacheKey = generateCacheKey(namespace, key);
    let success = false;
    // Try Redis first
    if (redis) {
        try {
            await redis.del(cacheKey);
            success = true;
            metrics.deletes++;
        }
        catch (error) {
            // Log but don't throw - cache deletion is optional
            console.error(`[Cache] Error deleting key ${key} from namespace ${namespace}:`, error);
            metrics.errors++;
        }
    }
    // Also remove from in-memory cache
    if (inMemoryCacheEnabled && inMemoryCache.has(cacheKey)) {
        inMemoryCache.delete(cacheKey);
        if (!success) {
            success = true;
            metrics.deletes++;
        }
    }
    return success; // Return success status, but never throw
}
/**
 * Delete all keys in a namespace (pattern matching)
 *
 * CRITICAL: This is OPTIONAL and must NEVER block operations
 * Uses SCAN for production safety (not KEYS which blocks)
 *
 * @returns Number of keys deleted (0 if error or no keys)
 */
async function invalidateNamespace(namespace) {
    const redis = (0, redisClient_1.getRedisClient)();
    if (!redis) {
        return 0;
    }
    try {
        const pattern = generateCacheKey(namespace, '*');
        let deletedCount = 0;
        let cursor = '0';
        // Use SCAN instead of KEYS for production safety (non-blocking)
        do {
            const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
            cursor = nextCursor;
            if (keys.length > 0) {
                const deleted = await redis.del(...keys);
                deletedCount += deleted;
                metrics.deletes += deleted;
            }
        } while (cursor !== '0');
        return deletedCount;
    }
    catch (error) {
        // Log but don't throw - cache invalidation is optional
        console.error(`[Cache] Error invalidating namespace ${namespace}:`, error);
        metrics.errors++;
        return 0;
    }
}
/**
 * Cache-aside pattern helper with validation support
 *
 * CRITICAL ARCHITECTURE:
 * 1. Always tries cache first (if not skipped)
 * 2. On cache miss or validation failure, fetches from DB
 * 3. Caches result AFTER successful DB fetch
 * 4. Never throws - always returns data from DB if cache fails
 *
 * Usage:
 * const data = await cacheAside(
 *   'user-profile',
 *   userId,
 *   async () => {
 *     // Fetch from database (source of truth)
 *     return await fetchUserProfile(userId);
 *   },
 *   1800, // 30 minutes TTL
 *   {
 *     // Optional: Validate cached data has required fields
 *     validator: (data) => data && data.id && data.email,
 *   }
 * );
 */
async function cacheAside(namespace, key, fetchFn, ttlSeconds, options) {
    const { validator, staleWhileRevalidate = false, skipCache = false } = options || {};
    // Skip cache if requested (for debugging or forcing fresh data)
    if (skipCache) {
        console.log(`[Cache] Skipping cache for ${namespace}:${key} (skipCache=true)`);
        const data = await fetchFn(); // Always fetch from DB
        // Still update cache for future requests (fire and forget)
        setInCache(namespace, key, data, ttlSeconds).catch((error) => {
            console.error(`[Cache] Failed to cache ${namespace}:${key}:`, error);
        });
        return data;
    }
    // Try to get from cache first
    const cached = await getFromCache(namespace, key);
    if (cached !== null) {
        // If no validator, return cached data as-is
        if (!validator) {
            return cached;
        }
        // Validate cached data
        const isValid = validator(cached);
        if (isValid) {
            return cached;
        }
        // Cached data is invalid/incomplete
        console.log(`[Cache] Cached data for ${namespace}:${key} failed validation, refreshing...`);
        metrics.misses++; // Count as a miss since we need to refetch
        // WARNING: staleWhileRevalidate should be false for analytics/conditional data
        if (staleWhileRevalidate) {
            // Return stale data immediately, refresh in background
            console.log(`[Cache] Returning stale data for ${namespace}:${key}, refreshing in background`);
            // Background refresh (don't await)
            (async () => {
                try {
                    const freshData = await fetchFn();
                    await setInCache(namespace, key, freshData, ttlSeconds);
                    console.log(`[Cache] Background refresh completed for ${namespace}:${key}`);
                }
                catch (error) {
                    console.error(`[Cache] Background refresh failed for ${namespace}:${key}:`, error);
                }
            })();
            return cached; // Return stale data
        }
        // Fall through to fetch fresh data (for analytics/conditional data)
    }
    // Cache miss or invalid data - fetch from source (DB is source of truth)
    const data = await fetchFn();
    // Validate fetched data before caching (if validator provided)
    if (validator && !validator(data)) {
        console.warn(`[Cache] Fetched data for ${namespace}:${key} also failed validation - not caching`);
        return data; // Return data but don't cache invalid data
    }
    // Store in cache (fire and forget - don't wait for it)
    // Cache write failure should NEVER affect the response
    setInCache(namespace, key, data, ttlSeconds).catch((error) => {
        console.error(`[Cache] Failed to cache ${namespace}:${key}:`, error);
    });
    return data;
}
/**
 * Force refresh cache for a specific key
 * Fetches fresh data from source and updates the cache
 *
 * CRITICAL: Always fetches from DB first, then updates cache
 */
async function forceRefreshCache(namespace, key, fetchFn, ttlSeconds) {
    // Delete existing cache entry first (optional, fire and forget)
    deleteFromCache(namespace, key).catch(() => {
        // Ignore errors - deletion is optional
    });
    // Fetch fresh data from DB (source of truth)
    const data = await fetchFn();
    // Store in cache (fire and forget)
    setInCache(namespace, key, data, ttlSeconds).catch((error) => {
        console.error(`[Cache] Failed to cache ${namespace}:${key}:`, error);
    });
    console.log(`[Cache] Force refreshed ${namespace}:${key}`);
    return data;
}
/**
 * Comprehensive cache invalidation helpers
 *
 * CRITICAL: These functions are OPTIONAL and must NEVER block operations
 * All invalidation happens AFTER successful DB commits
 *
 * CACHE DEPENDENCY MAP:
 *
 * User Data Changes → Invalidate:
 * - user-profile, user-profile-full, user (basic)
 * - dashboard-batch, dashboard-analytics, quick-stats, velric-stats
 * - analytics (all pagination keys)
 * - candidate-analytics
 *
 * Mission Changes → Invalidate:
 * - mission (specific mission)
 * - missions-list (all lists)
 * - dashboard-analytics, analytics (user's missions)
 * - velric-stats (score changes)
 *
 * Survey Changes → Invalidate:
 * - user-profile, user-profile-full
 * - dashboard-batch, dashboard-analytics
 * - All user-dependent caches
 */
exports.cacheInvalidation = {
    /**
     * Invalidate user profile cache
     * Called when: user profile updated, avatar changed, bio updated, etc.
     */
    async invalidateUserProfile(userId) {
        try {
            await Promise.all([
                deleteFromCache('user-profile', userId),
                deleteFromCache('user-profile-full', userId),
                deleteFromCache('user', userId),
            ]);
        }
        catch (error) {
            console.error(`[Cache] Error invalidating user profile for ${userId}:`, error);
            // Don't throw - invalidation is optional
        }
    },
    /**
     * Invalidate recruiter profile cache
     * Called when: recruiter profile updated
     */
    async invalidateRecruiterProfile(recruiterId) {
        try {
            await deleteFromCache('recruiter-profile', recruiterId);
        }
        catch (error) {
            console.error(`[Cache] Error invalidating recruiter profile for ${recruiterId}:`, error);
            // Don't throw - invalidation is optional
        }
    },
    /**
     * Invalidate mission cache
     * Called when: mission created, updated, deleted, status changed
     */
    async invalidateMission(missionId, userId) {
        try {
            await Promise.all([
                deleteFromCache('mission', missionId),
                invalidateNamespace('missions-list'), // Invalidate all mission lists
            ]);
            // If userId provided, also invalidate user-specific caches
            if (userId) {
                await exports.cacheInvalidation.invalidateUserDashboard(userId);
            }
        }
        catch (error) {
            console.error(`[Cache] Error invalidating mission ${missionId}:`, error);
            // Don't throw - invalidation is optional
        }
    },
    /**
     * Invalidate dashboard cache for a user
     * Called when: user data changes, missions change, scores change
     *
     * CRITICAL: This invalidates ALL analytics and dashboard-related caches
     */
    async invalidateUserDashboard(userId) {
        try {
            await Promise.all([
                // Dashboard caches
                deleteFromCache('dashboard', userId),
                deleteFromCache('dashboard-batch', userId),
                deleteFromCache('dashboard-analytics', userId),
                deleteFromCache('quick-stats', userId),
                deleteFromCache('velric-stats', userId),
                // Analytics caches (all pagination keys)
                invalidateNamespace(`analytics:${userId}`),
                // Candidate analytics
                deleteFromCache('candidate-analytics', userId),
                // Mission generation cache - invalidate when missions are completed
                // This forces fresh mission generation with new variations
                invalidateNamespace(`mission-generation`),
            ]);
        }
        catch (error) {
            console.error(`[Cache] Error invalidating dashboard for ${userId}:`, error);
            // Don't throw - invalidation is optional
        }
    },
    /**
     * Invalidate recruiter dashboard cache
     * Called when: recruiter data changes, candidate data changes
     */
    async invalidateRecruiterDashboard(recruiterId) {
        try {
            await Promise.all([
                deleteFromCache('recruiter-dashboard', recruiterId),
                invalidateNamespace('recruiter-dashboard-analytics'),
            ]);
        }
        catch (error) {
            console.error(`[Cache] Error invalidating recruiter dashboard for ${recruiterId}:`, error);
            // Don't throw - invalidation is optional
        }
    },
    /**
     * Invalidate ALL caches related to a user
     * Called when: major user data changes (survey, profile complete, etc.)
     *
     * CRITICAL: This is comprehensive - use when user state fundamentally changes
     */
    async invalidateAllUserData(userId) {
        try {
            await Promise.all([
                exports.cacheInvalidation.invalidateUserProfile(userId),
                exports.cacheInvalidation.invalidateUserDashboard(userId),
                invalidateNamespace(`user-missions-${userId}`),
            ]);
        }
        catch (error) {
            console.error(`[Cache] Error invalidating all user data for ${userId}:`, error);
            // Don't throw - invalidation is optional
        }
    },
    /**
     * Invalidate interview requests cache for a user
     * Called when: interview request created, updated, status changed
     */
    async invalidateInterviewRequests(userId) {
        try {
            await Promise.all([
                invalidateNamespace(`interview-requests-${userId}`),
                invalidateNamespace('interview-requests'),
            ]);
        }
        catch (error) {
            console.error(`[Cache] Error invalidating interview requests for ${userId}:`, error);
            // Don't throw - invalidation is optional
        }
    },
    /**
     * Invalidate candidate analytics cache
     * Called when: candidate data changes, scores change
     */
    async invalidateCandidateAnalytics(userId) {
        try {
            await deleteFromCache('candidate-analytics', userId);
        }
        catch (error) {
            console.error(`[Cache] Error invalidating candidate analytics for ${userId}:`, error);
            // Don't throw - invalidation is optional
        }
    },
    /**
     * Invalidate Velric stats cache
     * Called when: mission scores change, user completes mission
     */
    async invalidateVelricStats(userId) {
        try {
            await deleteFromCache('velric-stats', userId);
        }
        catch (error) {
            console.error(`[Cache] Error invalidating Velric stats for ${userId}:`, error);
            // Don't throw - invalidation is optional
        }
    },
    /**
     * Invalidate user cache (basic user endpoint)
     * Called when: user basic data changes (tour_completed, etc.)
     */
    async invalidateUser(userId) {
        try {
            await deleteFromCache('user', userId);
        }
        catch (error) {
            console.error(`[Cache] Error invalidating user ${userId}:`, error);
            // Don't throw - invalidation is optional
        }
    },
    /**
     * Invalidate pending feedback cache
     * Called when: feedback submitted, status changed
     */
    async invalidatePendingFeedback(userId) {
        try {
            // Invalidate for both recruiter and candidate roles
            await Promise.all([
                deleteFromCache('pending-feedback', `${userId}:true`),
                deleteFromCache('pending-feedback', `${userId}:false`),
            ]);
        }
        catch (error) {
            console.error(`[Cache] Error invalidating pending feedback for ${userId}:`, error);
            // Don't throw - invalidation is optional
        }
    },
    /**
     * Invalidate recruiter search cache
     * Called when: candidate data changes, new candidates added
     */
    async invalidateRecruiterSearch() {
        try {
            await invalidateNamespace('recruiter-search');
        }
        catch (error) {
            console.error(`[Cache] Error invalidating recruiter search:`, error);
            // Don't throw - invalidation is optional
        }
    },
};
/**
 * Common data validators for use with cacheAside
 * These help ensure cached data is complete and valid
 */
exports.cacheValidators = {
    /**
     * Validates that data exists and is an object with at least one key
     */
    isNonEmptyObject: (data) => {
        return data !== null &&
            data !== undefined &&
            typeof data === 'object' &&
            !Array.isArray(data) &&
            Object.keys(data).length > 0;
    },
    /**
     * Validates that data is a non-empty array
     */
    isNonEmptyArray: (data) => {
        return Array.isArray(data) && data.length > 0;
    },
    /**
     * Validates that data is an array (can be empty)
     */
    isArray: (data) => {
        return Array.isArray(data);
    },
    /**
     * Validates user data has required fields
     */
    isValidUser: (data) => {
        return data !== null &&
            data !== undefined &&
            typeof data === 'object' &&
            data.id !== undefined &&
            data.email !== undefined;
    },
    /**
     * Validates dashboard batch data has required structure
     */
    isValidDashboardBatch: (data) => {
        return data !== null &&
            data !== undefined &&
            typeof data === 'object' &&
            data.user !== undefined;
    },
    /**
     * Validates analytics data has missions array
     */
    isValidAnalytics: (data) => {
        return data !== null &&
            data !== undefined &&
            typeof data === 'object' &&
            Array.isArray(data.missions);
    },
    /**
     * Validates quick stats has required structure
     */
    isValidQuickStats: (data) => {
        return data !== null &&
            data !== undefined &&
            typeof data === 'object' &&
            data.scoreGrowth !== undefined &&
            data.profileCompleteness !== undefined;
    },
    /**
     * Validates velric stats has required structure
     */
    isValidVelricStats: (data) => {
        return data !== null &&
            data !== undefined &&
            typeof data === 'object';
    },
    /**
     * Validates interview requests data
     */
    isValidInterviewRequests: (data) => {
        return data !== null &&
            data !== undefined &&
            typeof data === 'object' &&
            Array.isArray(data.interviewRequests);
    },
    /**
     * Validates pending feedback data
     */
    isValidPendingFeedback: (data) => {
        return data !== null &&
            data !== undefined &&
            typeof data === 'object' &&
            Array.isArray(data.pendingFeedback);
    },
    /**
     * Creates a validator that checks for required fields
     */
    hasFields: (...fields) => (data) => {
        if (data === null || data === undefined || typeof data !== 'object') {
            return false;
        }
        return fields.every(field => data[field] !== undefined);
    },
    /**
     * Creates a validator that checks data freshness based on a timestamp field
     * @param timestampField - The field containing the timestamp
     * @param maxAgeMs - Maximum age in milliseconds
     */
    isFresh: (timestampField, maxAgeMs) => (data) => {
        if (data === null || data === undefined || typeof data !== 'object') {
            return false;
        }
        const timestamp = data[timestampField];
        if (!timestamp)
            return true; // If no timestamp, assume valid
        const age = Date.now() - new Date(timestamp).getTime();
        return age < maxAgeMs;
    },
};
/**
 * Predefined TTL constants (in seconds)
 *
 * CRITICAL TTL STRATEGY:
 * - Analytics/conditional data: VERY SHORT TTL (30s-2min) or NO CACHE
 * - User profiles: Medium TTL (30min-1hr) - changes infrequently
 * - Static data: Long TTL (12-24hr) - rarely changes
 *
 * Optimized for data consistency over cache hit rate for analytics
 */
exports.CACHE_TTL = {
    // User profiles: Medium TTL (changes infrequently)
    USER_PROFILE: 60 * 60, // 1 hour
    USER_PROFILE_SHORT: 30 * 60, // 30 minutes
    // Recruiter profiles: Medium TTL
    RECRUITER_PROFILE: 60 * 60, // 1 hour
    // Mission metadata: Medium TTL (mission content rarely changes)
    MISSION: 2 * 60 * 60, // 2 hours
    MISSIONS_LIST: 30 * 60, // 30 minutes
    // Dashboard aggregates: SHORT TTL (data changes frequently)
    // CRITICAL: These affect frontend conditional logic - must be fresh
    DASHBOARD: 2 * 60, // 2 minutes (reduced from 10 min for consistency)
    DASHBOARD_BATCH: 2 * 60, // 2 minutes (reduced from 10 min for consistency)
    DASHBOARD_ANALYTICS: 30, // 30 seconds (reduced from 5 min - analytics must be fresh)
    QUICK_STATS: 2 * 60, // 2 minutes (reduced from 10 min for consistency)
    VELRIC_STATS: 2 * 60, // 2 minutes (reduced for consistency)
    // Static configs: Long TTL (rarely changes)
    STATIC_CONFIG: 12 * 60 * 60, // 12 hours
    BLUEPRINTS: 24 * 60 * 60, // 24 hours
    // Interview data: SHORT TTL (status changes frequently)
    INTERVIEW_DATA: 2 * 60, // 2 minutes (reduced from 10 min for consistency)
    // Candidate analytics and search: SHORT TTL (data changes frequently)
    CANDIDATE_ANALYTICS: 2 * 60, // 2 minutes (reduced from 10 min for consistency)
    RECRUITER_SEARCH: 2 * 60, // 2 minutes (reduced from 10 min for consistency)
    // Query cache: SHORT TTL (for frequently accessed queries)
    QUERY_CACHE: 2 * 60, // 2 minutes (reduced from 5 min for consistency)
};
