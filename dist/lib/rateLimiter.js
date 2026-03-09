"use strict";
/**
 * Rate Limiting Middleware
 *
 * Implements per-user and per-IP rate limiting using Redis
 * Prevents abuse and ensures fair resource usage
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.RATE_LIMITS = void 0;
exports.rateLimitMiddleware = rateLimitMiddleware;
exports.checkUserRateLimit = checkUserRateLimit;
exports.checkIPRateLimit = checkIPRateLimit;
const redisClient_1 = require("./redisClient");
/**
 * Default rate limit configurations
 */
exports.RATE_LIMITS = {
    // Per-user limits (authenticated requests)
    USER: {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 100, // 100 requests per minute
    },
    // Per-IP limits (unauthenticated requests)
    IP: {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 60, // 60 requests per minute
    },
    // Strict limits for sensitive endpoints
    STRICT: {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 20, // 20 requests per minute
    },
    // Login/authentication endpoints
    AUTH: {
        windowMs: 15 * 60 * 1000, // 15 minutes
        maxRequests: 5, // 5 attempts per 15 minutes
    },
    // API endpoints with higher limits
    API: {
        windowMs: 60 * 1000, // 1 minute
        maxRequests: 200, // 200 requests per minute
    },
};
/**
 * Check rate limit for a given key
 */
async function checkRateLimit(key, config) {
    const redis = (0, redisClient_1.getRedisClient)();
    // If Redis is not available, allow the request (graceful degradation)
    if (!redis) {
        console.warn('[Rate Limiter] Redis not available, rate limiting disabled');
        return {
            allowed: true,
            remaining: config.maxRequests,
            resetTime: Date.now() + config.windowMs,
        };
    }
    try {
        const windowKey = `${config.keyPrefix}:${key}`;
        const windowStart = Math.floor(Date.now() / config.windowMs);
        const redisKey = `${windowKey}:${windowStart}`;
        // Get current count
        const currentCount = await redis.get(redisKey);
        const count = currentCount ? parseInt(currentCount, 10) : 0;
        if (count >= config.maxRequests) {
            // Rate limit exceeded
            const resetTime = (windowStart + 1) * config.windowMs;
            const retryAfter = Math.ceil((resetTime - Date.now()) / 1000);
            return {
                allowed: false,
                remaining: 0,
                resetTime,
                retryAfter,
            };
        }
        // Increment counter
        const newCount = await redis.incr(redisKey);
        // Set expiration on first request in this window
        if (newCount === 1) {
            await redis.expire(redisKey, Math.ceil(config.windowMs / 1000));
        }
        const resetTime = (windowStart + 1) * config.windowMs;
        return {
            allowed: true,
            remaining: config.maxRequests - newCount,
            resetTime,
        };
    }
    catch (error) {
        console.error('[Rate Limiter] Error checking rate limit:', error);
        // On error, allow the request (fail open)
        return {
            allowed: true,
            remaining: config.maxRequests,
            resetTime: Date.now() + config.windowMs,
        };
    }
}
/**
 * Get client IP address from request
 */
function getClientIP(req) {
    // Check various headers for IP (handles proxies/load balancers)
    const forwarded = req.headers['x-forwarded-for'];
    const realIP = req.headers['x-real-ip'];
    const remoteAddress = req.socket.remoteAddress;
    if (forwarded) {
        // x-forwarded-for can contain multiple IPs, take the first one
        return Array.isArray(forwarded) ? forwarded[0] : forwarded.split(',')[0].trim();
    }
    if (realIP) {
        return Array.isArray(realIP) ? realIP[0] : realIP;
    }
    return remoteAddress || 'unknown';
}
/**
 * Rate limit middleware factory
 *
 * Usage:
 *   export default rateLimitMiddleware(
 *     async (req, res) => {
 *       // Your handler
 *     },
 *     { windowMs: 60000, maxRequests: 100 }
 *   );
 */
function rateLimitMiddleware(handler, config) {
    return async (req, res) => {
        // Get identifier (user ID if authenticated, IP otherwise)
        let identifier;
        let limitConfig = config;
        // Try to get user ID from auth (if available)
        try {
            const { authenticateRequest } = await Promise.resolve().then(() => __importStar(require('./apiAuth')));
            const user = await authenticateRequest(req);
            if (user) {
                identifier = `user:${user.id}`;
                // Use user limits if not explicitly configured
                if (!config.keyPrefix) {
                    limitConfig = {
                        ...exports.RATE_LIMITS.USER,
                        ...config,
                        keyPrefix: 'ratelimit:user',
                    };
                }
            }
            else {
                identifier = `ip:${getClientIP(req)}`;
                // Use IP limits if not explicitly configured
                if (!config.keyPrefix) {
                    limitConfig = {
                        ...exports.RATE_LIMITS.IP,
                        ...config,
                        keyPrefix: 'ratelimit:ip',
                    };
                }
            }
        }
        catch {
            // If auth fails, use IP
            identifier = `ip:${getClientIP(req)}`;
            if (!config.keyPrefix) {
                limitConfig = {
                    ...exports.RATE_LIMITS.IP,
                    ...config,
                    keyPrefix: 'ratelimit:ip',
                };
            }
        }
        // Check rate limit
        const result = await checkRateLimit(identifier, limitConfig);
        if (!result.allowed) {
            // Set rate limit headers
            res.setHeader('X-RateLimit-Limit', limitConfig.maxRequests.toString());
            res.setHeader('X-RateLimit-Remaining', '0');
            res.setHeader('X-RateLimit-Reset', new Date(result.resetTime).toISOString());
            if (result.retryAfter) {
                res.setHeader('Retry-After', result.retryAfter.toString());
            }
            return res.status(429).json({
                success: false,
                error: config.message || 'Too many requests. Please try again later.',
                retryAfter: result.retryAfter,
            });
        }
        // Set rate limit headers for successful requests
        res.setHeader('X-RateLimit-Limit', limitConfig.maxRequests.toString());
        res.setHeader('X-RateLimit-Remaining', result.remaining.toString());
        res.setHeader('X-RateLimit-Reset', new Date(result.resetTime).toISOString());
        // Execute handler
        return handler(req, res);
    };
}
/**
 * Quick rate limit check for inline use
 *
 * Usage:
 *   const limitResult = await checkUserRateLimit(userId, RATE_LIMITS.USER);
 *   if (!limitResult.allowed) {
 *     return res.status(429).json({ error: 'Rate limit exceeded' });
 *   }
 */
async function checkUserRateLimit(userId, config = exports.RATE_LIMITS.USER) {
    return checkRateLimit(`user:${userId}`, {
        ...config,
        keyPrefix: 'ratelimit:user',
    });
}
async function checkIPRateLimit(ip, config = exports.RATE_LIMITS.IP) {
    return checkRateLimit(`ip:${ip}`, {
        ...config,
        keyPrefix: 'ratelimit:ip',
    });
}
