import { Blueprint } from '@/types/blueprint';

export const nodeRateLimiter: Blueprint = {
  id: 'bp_node_rate_limiter_001',
  name: 'Node.js Rate Limiter',
  slug: 'node-rate-limiter',
  description: 'A simple in-memory rate limiter that tracks requests per IP address and blocks excessive requests within a time window.',

  category: 'backend',
  subcategory: 'security',
  language: 'javascript',
  framework: undefined,
  difficulty: 'beginner',

  code: `/**
 * Simple in-memory rate limiter
 * Tracks requests per IP and blocks if limit exceeded
 */

const requestCounts = new Map();

/**
 * Rate limiter configuration
 */
const config = {
  windowMs: 60000,  // 1 minute window
  maxRequests: 100  // Max 100 requests per window
};

/**
 * Get the current request count for an IP
 * @param {string} ip - The IP address
 * @returns {Object} - Count and window start time
 */
function getRequestInfo(ip) {
  const now = Date.now();
  const info = requestCounts.get(ip);

  // If no record or window expired, return fresh info
  if (!info || (now - info.windowStart) > config.windowMs) {
    return { count: 0, windowStart: now };
  }

  return info;
}

/**
 * Check if request should be allowed and update count
 * @param {string} ip - The IP address
 * @returns {Object} - { allowed: boolean, remaining: number, resetTime: number }
 */
function checkRateLimit(ip) {
  const now = Date.now();
  const info = getRequestInfo(ip);

  // Calculate remaining requests
  const remaining = config.maxRequests - info.count;
  const resetTime = info.windowStart + config.windowMs;

  // Check if limit exceeded
  if (info.count >= config.maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: resetTime
    };
  }

  // Increment count and store
  requestCounts.set(ip, {
    count: info.count + 1,
    windowStart: info.windowStart
  });

  return {
    allowed: true,
    remaining: remaining - 1,
    resetTime: resetTime
  };
}

/**
 * Express middleware for rate limiting
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 * @param {Function} next - Express next function
 */
function rateLimitMiddleware(req, res, next) {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const result = checkRateLimit(ip);

  // Set rate limit headers
  res.set('X-RateLimit-Limit', config.maxRequests);
  res.set('X-RateLimit-Remaining', result.remaining);
  res.set('X-RateLimit-Reset', result.resetTime);

  if (!result.allowed) {
    return res.status(429).json({
      error: 'Too Many Requests',
      message: 'Rate limit exceeded. Please try again later.',
      retryAfter: Math.ceil((result.resetTime - Date.now()) / 1000)
    });
  }

  next();
}

/**
 * Reset rate limit for an IP (useful for testing)
 * @param {string} ip - The IP address to reset
 */
function resetRateLimit(ip) {
  requestCounts.delete(ip);
}

/**
 * Clear all rate limit data
 */
function clearAllLimits() {
  requestCounts.clear();
}

module.exports = {
  checkRateLimit,
  rateLimitMiddleware,
  resetRateLimit,
  clearAllLimits,
  config
};`,

  codeFilename: 'rateLimiter.js',

  testCode: `const {
  checkRateLimit,
  rateLimitMiddleware,
  resetRateLimit,
  clearAllLimits,
  config
} = require('./rateLimiter');

describe('Rate Limiter', () => {
  beforeEach(() => {
    clearAllLimits();
  });

  describe('checkRateLimit', () => {
    test('should allow requests under the limit', () => {
      const ip = '192.168.1.1';

      for (let i = 0; i < 5; i++) {
        const result = checkRateLimit(ip);
        expect(result.allowed).toBe(true);
        expect(result.remaining).toBe(config.maxRequests - i - 1);
      }
    });

    test('should block requests after limit is exceeded', () => {
      const ip = '192.168.1.2';

      // Use up all requests
      for (let i = 0; i < config.maxRequests; i++) {
        checkRateLimit(ip);
      }

      // Next request should be blocked
      const result = checkRateLimit(ip);
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    test('should track different IPs separately', () => {
      const ip1 = '192.168.1.3';
      const ip2 = '192.168.1.4';

      // Use up all requests for ip1
      for (let i = 0; i < config.maxRequests; i++) {
        checkRateLimit(ip1);
      }

      // ip2 should still be allowed
      const result = checkRateLimit(ip2);
      expect(result.allowed).toBe(true);
    });

    test('should reset after window expires', () => {
      const ip = '192.168.1.5';

      // Use up all requests
      for (let i = 0; i < config.maxRequests; i++) {
        checkRateLimit(ip);
      }

      // Verify blocked
      expect(checkRateLimit(ip).allowed).toBe(false);

      // Reset for testing
      resetRateLimit(ip);

      // Should be allowed again
      expect(checkRateLimit(ip).allowed).toBe(true);
    });
  });

  describe('rateLimitMiddleware', () => {
    test('should call next() when under limit', () => {
      const req = { ip: '10.0.0.1' };
      const res = {
        set: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      const next = jest.fn();

      rateLimitMiddleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    test('should return 429 when limit exceeded', () => {
      const ip = '10.0.0.2';
      const req = { ip };
      const res = {
        set: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      const next = jest.fn();

      // Exhaust the limit
      for (let i = 0; i < config.maxRequests; i++) {
        checkRateLimit(ip);
      }

      rateLimitMiddleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(429);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ error: 'Too Many Requests' })
      );
      expect(next).not.toHaveBeenCalled();
    });

    test('should set rate limit headers', () => {
      const req = { ip: '10.0.0.3' };
      const res = {
        set: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      };
      const next = jest.fn();

      rateLimitMiddleware(req, res, next);

      expect(res.set).toHaveBeenCalledWith('X-RateLimit-Limit', config.maxRequests);
      expect(res.set).toHaveBeenCalledWith('X-RateLimit-Remaining', expect.any(Number));
      expect(res.set).toHaveBeenCalledWith('X-RateLimit-Reset', expect.any(Number));
    });
  });
});`,

  testFilename: 'rateLimiter.test.js',
  testFramework: 'jest',
  expectedTestCount: 7,
  testDependencies: {}, // No additional dependencies needed

  // Task description for hybrid code generation (does NOT show solution)
  taskDescription: `Implement a rate limiter with the following functionality:

1. **checkRateLimit(ip)**: Check if a request from an IP should be allowed
   - Track requests per IP address in a time window
   - Allow up to 100 requests per 60-second window
   - Return: { allowed: boolean, remaining: number, resetTime: number }
   - If allowed, increment the request count
   - If not allowed, return remaining=0

2. **getRequestInfo(ip)**: Get current request info for an IP
   - Return count and window start time
   - If no record exists OR window expired, return fresh info: { count: 0, windowStart: now }

3. **rateLimitMiddleware(req, res, next)**: Express middleware
   - Get IP from req.ip or req.connection.remoteAddress
   - Set rate limit headers (X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset)
   - If limit exceeded, return 429 status with error JSON
   - Otherwise call next()

4. **resetRateLimit(ip)** and **clearAllLimits()**: Utility functions for testing

Use a Map to store request counts. Config: windowMs=60000, maxRequests=100`,

  testDescriptions: [
    'checkRateLimit should allow requests under the limit and track remaining count',
    'checkRateLimit should block requests after limit is exceeded',
    'checkRateLimit should track different IPs separately',
    'checkRateLimit should reset after window expires (or when reset is called)',
    'rateLimitMiddleware should call next() when under limit',
    'rateLimitMiddleware should return 429 when limit exceeded',
    'rateLimitMiddleware should set rate limit headers'
  ],

  targetFunctions: [
    {
      name: 'checkRateLimit',
      startLine: 35,
      endLine: 60,
      sabotageIdeas: [
        'Use wrong comparison operator (> instead of >=) for limit check',
        'Forget to increment the count',
        'Return wrong remaining count (off by one)',
        'Use wrong time unit in window comparison'
      ]
    },
    {
      name: 'getRequestInfo',
      startLine: 20,
      endLine: 32,
      sabotageIdeas: [
        'Return stale info instead of fresh info when window expired',
        'Use wrong operator in time comparison'
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Fix the rate limiting bug in {{companyName}}'s {{apiType}} API",
    descriptionTemplate: "{{companyName}}'s API is either blocking legitimate users too early or allowing too many requests. The rate limiter has a bug that needs to be fixed.",
    contextTemplate: `You're a backend engineer at {{companyName}}, a {{industry}} company.

Your {{apiType}} API has been experiencing issues with rate limiting. Some users are complaining they get blocked after just a few requests, while others report they can make unlimited calls.

The QA team has identified that the rate limiter logic has a bug. Your task is to find and fix it.

The rate limiter should allow exactly 100 requests per minute per IP address.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        options: ['APIHub', 'DataStream', 'CloudAPI', 'ServiceMesh', 'EndpointPro']
      },
      {
        name: 'apiType',
        type: 'domain',
        options: ['public REST', 'internal microservice', 'partner integration', 'webhook delivery']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['API-first SaaS', 'cloud infrastructure', 'developer tools', 'enterprise software']
      }
    ]
  },

  skills: ['Node.js', 'Rate Limiting', 'API Security', 'Middleware', 'Performance'],
  industries: ['Technology', 'SaaS', 'Cloud Infrastructure'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
