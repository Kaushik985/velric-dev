"use strict";
/**
 * Centralized Redis Client
 * Single instance used throughout the application
 * This ensures efficient resource management and connection pooling
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRedisClient = getRedisClient;
exports.isRedisAvailable = isRedisAvailable;
exports.closeRedisConnection = closeRedisConnection;
const ioredis_1 = __importDefault(require("ioredis"));
let redisInstance = null;
let connectionAttempted = false;
let lastErrorTime = 0;
const ERROR_THROTTLE_MS = 30000; // Only log errors every 30 seconds
/**
 * Initialize and return the Redis client
 * Creates instance only once on first call (lazy initialization)
 * Safe to call multiple times - returns same instance
 * Gracefully handles missing Redis configuration (returns null for graceful degradation)
 */
function getRedisClient() {
    if (redisInstance) {
        return redisInstance;
    }
    // Check if Redis is configured
    const redisUrl = process.env.REDIS_URL;
    const redisHost = process.env.REDIS_HOST || 'localhost';
    const redisPort = parseInt(process.env.REDIS_PORT || '6379', 10);
    const redisPassword = process.env.REDIS_PASSWORD;
    // If no Redis URL and not in production, allow graceful degradation
    if (!redisUrl && process.env.NODE_ENV !== 'production') {
        // Only log warning once
        if (!connectionAttempted) {
            console.warn('[Redis Client] ⚠️ REDIS_URL not configured. Using in-memory cache fallback. Set REDIS_URL or REDIS_HOST/REDIS_PORT in .env.local for production caching.');
            // Enable in-memory cache fallback
            const { enableInMemoryCache } = require('./cache');
            enableInMemoryCache();
            connectionAttempted = true;
        }
        return null;
    }
    try {
        const options = {
            // Connection retry strategy
            retryStrategy: (times) => {
                const delay = Math.min(times * 50, 2000);
                return delay;
            },
            // Max retry attempts - set to null to disable retries when Redis is unavailable
            // This prevents the "MaxRetriesPerRequestError" spam
            maxRetriesPerRequest: null, // Changed from 3 to null - will fail fast if Redis unavailable
            // Disable offline queue when Redis is not available
            enableOfflineQueue: false, // Changed from true - prevents queuing failed requests
            // Lazy connect (connect only when needed)
            lazyConnect: true,
            // Connection timeout
            connectTimeout: 5000, // Reduced from 10000 to fail faster
            // Don't retry on connection errors
            retryStrategyOnFailover: false,
        };
        if (redisUrl) {
            // Use Redis URL if provided (for services like Upstash, Redis Cloud, etc.)
            redisInstance = new ioredis_1.default(redisUrl, options);
        }
        else {
            // Use host/port configuration
            redisInstance = new ioredis_1.default({
                host: redisHost,
                port: redisPort,
                password: redisPassword,
                ...options,
            });
        }
        // Set up error handlers with throttling to reduce log noise
        redisInstance.on('error', (error) => {
            const now = Date.now();
            // Only log errors every 30 seconds to reduce noise
            if (now - lastErrorTime > ERROR_THROTTLE_MS) {
                console.warn('[Redis Client] ⚠️ Redis connection error (caching disabled, app continues normally):', error.message || error.code || 'Connection refused');
                lastErrorTime = now;
            }
            // Don't crash the app, just log the error
        });
        redisInstance.on('connect', () => {
            console.log('[Redis Client] ✅ Redis connected successfully');
            lastErrorTime = 0; // Reset error timer on successful connection
        });
        redisInstance.on('ready', () => {
            console.log('[Redis Client] ✅ Redis client ready');
        });
        redisInstance.on('close', () => {
            // Only log close events if we haven't logged an error recently
            const now = Date.now();
            if (now - lastErrorTime > ERROR_THROTTLE_MS) {
                // Don't log close events - they're usually followed by error events
                // This reduces log noise
            }
        });
        // Attempt to connect (but don't wait for it - lazy connect handles this)
        // The connection will be established on first command
        connectionAttempted = true;
        redisInstance.connect().catch((error) => {
            // Throttle connection error messages
            const now = Date.now();
            if (now - lastErrorTime > ERROR_THROTTLE_MS) {
                console.warn('[Redis Client] ⚠️ Failed to connect to Redis (caching disabled, app continues normally).', 'To enable caching, start Redis or set REDIS_URL in .env.local');
                lastErrorTime = now;
            }
            // Set to null so we can retry on next call
            redisInstance = null;
        });
        return redisInstance;
    }
    catch (error) {
        console.error('[Redis Client] ❌ Failed to initialize Redis client:', error);
        return null;
    }
}
/**
 * Check if Redis client is available
 * Useful for conditional logic without initializing
 */
function isRedisAvailable() {
    return getRedisClient() !== null;
}
/**
 * Gracefully close Redis connection
 * Useful for cleanup in tests or shutdown procedures
 */
async function closeRedisConnection() {
    if (redisInstance) {
        try {
            // Check if connection is ready before trying to quit
            if (redisInstance.status === 'ready' || redisInstance.status === 'connect') {
                await redisInstance.quit();
            }
            else {
                // If not connected, just disconnect
                redisInstance.disconnect();
            }
            redisInstance = null;
            console.log('[Redis Client] ✅ Redis connection closed');
        }
        catch (error) {
            // Ignore errors during cleanup
            redisInstance = null;
        }
    }
}
