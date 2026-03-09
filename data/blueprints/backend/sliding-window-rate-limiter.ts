import { Blueprint } from '@/types/blueprint';

export const slidingWindowRateLimiter: Blueprint = {
  id: 'bp_sliding_rate_limit_001',
  name: 'Sliding Window Rate Limiter',
  slug: 'sliding-window-rate-limiter',
  description: 'A sliding window rate limiter that provides smoother rate limiting than fixed windows. Tests algorithm correctness, timestamp handling, and edge cases.',

  category: 'backend',
  subcategory: 'security',
  language: 'javascript',
  framework: undefined,
  difficulty: 'advanced',

  code: `/**
 * Sliding Window Rate Limiter
 * Uses sliding window algorithm for smoother rate limiting
 * More accurate than fixed window, prevents burst at window boundaries
 */

class SlidingWindowRateLimiter {
  constructor(options = {}) {
    this.maxRequests = options.maxRequests || 100;
    this.windowSizeMs = options.windowSizeMs || 60000; // 1 minute default
    this.requests = new Map(); // key -> array of timestamps
  }

  /**
   * Check if request is allowed for given key
   * @param {string} key - Identifier (e.g., IP, user ID)
   * @returns {{ allowed: boolean, remaining: number, resetIn: number }}
   */
  isAllowed(key) {
    const now = Date.now();
    const windowStart = now - this.windowSizeMs;

    // Get existing timestamps for this key
    let timestamps = this.requests.get(key) || [];

    // Remove expired timestamps (outside current window)
    timestamps = timestamps.filter(ts => ts > windowStart);

    // Calculate remaining requests
    const currentCount = timestamps.length;
    const remaining = Math.max(0, this.maxRequests - currentCount);
    const allowed = currentCount < this.maxRequests;

    // Calculate reset time (when oldest request expires)
    let resetIn = this.windowSizeMs;
    if (timestamps.length > 0) {
      const oldestTimestamp = Math.min(...timestamps);
      resetIn = Math.max(0, oldestTimestamp + this.windowSizeMs - now);
    }

    // Add current request timestamp if allowed
    if (allowed) {
      timestamps.push(now);
      this.requests.set(key, timestamps);
    } else {
      // Still update the filtered timestamps
      this.requests.set(key, timestamps);
    }

    return {
      allowed,
      remaining: allowed ? remaining - 1 : 0,
      resetIn,
      currentCount: allowed ? currentCount + 1 : currentCount,
    };
  }

  /**
   * Get current status for a key without consuming a request
   * @param {string} key
   */
  getStatus(key) {
    const now = Date.now();
    const windowStart = now - this.windowSizeMs;

    let timestamps = this.requests.get(key) || [];
    timestamps = timestamps.filter(ts => ts > windowStart);

    const currentCount = timestamps.length;
    const remaining = Math.max(0, this.maxRequests - currentCount);

    let resetIn = this.windowSizeMs;
    if (timestamps.length > 0) {
      const oldestTimestamp = Math.min(...timestamps);
      resetIn = Math.max(0, oldestTimestamp + this.windowSizeMs - now);
    }

    return {
      remaining,
      resetIn,
      currentCount,
      limit: this.maxRequests,
    };
  }

  /**
   * Reset rate limit for a specific key
   * @param {string} key
   */
  reset(key) {
    this.requests.delete(key);
  }

  /**
   * Clear all rate limit data
   */
  clearAll() {
    this.requests.clear();
  }

  /**
   * Get all keys currently being tracked
   */
  getTrackedKeys() {
    return Array.from(this.requests.keys());
  }

  /**
   * Clean up expired entries (for memory management)
   * Should be called periodically in production
   */
  cleanup() {
    const now = Date.now();
    const windowStart = now - this.windowSizeMs;
    let cleaned = 0;

    for (const [key, timestamps] of this.requests.entries()) {
      const validTimestamps = timestamps.filter(ts => ts > windowStart);

      if (validTimestamps.length === 0) {
        this.requests.delete(key);
        cleaned++;
      } else if (validTimestamps.length !== timestamps.length) {
        this.requests.set(key, validTimestamps);
      }
    }

    return cleaned;
  }

  /**
   * Consume multiple requests at once (for batch operations)
   * @param {string} key
   * @param {number} count - Number of requests to consume
   */
  consumeMultiple(key, count) {
    if (count <= 0) return { allowed: true, remaining: this.maxRequests };

    const now = Date.now();
    const windowStart = now - this.windowSizeMs;

    let timestamps = this.requests.get(key) || [];
    timestamps = timestamps.filter(ts => ts > windowStart);

    const currentCount = timestamps.length;
    const available = this.maxRequests - currentCount;

    if (count > available) {
      return {
        allowed: false,
        remaining: available,
        requested: count,
      };
    }

    // Add timestamps for all consumed requests
    for (let i = 0; i < count; i++) {
      timestamps.push(now);
    }
    this.requests.set(key, timestamps);

    return {
      allowed: true,
      remaining: available - count,
      consumed: count,
    };
  }
}

// Express middleware factory
function createRateLimitMiddleware(options = {}) {
  const limiter = new SlidingWindowRateLimiter(options);
  const keyGenerator = options.keyGenerator || ((req) => req.ip);

  return (req, res, next) => {
    const key = keyGenerator(req);
    const result = limiter.isAllowed(key);

    // Set rate limit headers
    res.set('X-RateLimit-Limit', limiter.maxRequests);
    res.set('X-RateLimit-Remaining', result.remaining);
    res.set('X-RateLimit-Reset', Math.ceil(result.resetIn / 1000));

    if (!result.allowed) {
      return res.status(429).json({
        error: 'Too Many Requests',
        retryAfter: Math.ceil(result.resetIn / 1000),
      });
    }

    next();
  };
}

module.exports = { SlidingWindowRateLimiter, createRateLimitMiddleware };`,

  codeFilename: 'slidingWindowRateLimiter.js',

  testCode: `const { SlidingWindowRateLimiter, createRateLimitMiddleware } = require('./slidingWindowRateLimiter');

describe('SlidingWindowRateLimiter', () => {
  let limiter;

  beforeEach(() => {
    limiter = new SlidingWindowRateLimiter({
      maxRequests: 5,
      windowSizeMs: 1000, // 1 second for testing
    });
  });

  test('should allow requests within limit', () => {
    const result1 = limiter.isAllowed('user1');
    const result2 = limiter.isAllowed('user1');

    expect(result1.allowed).toBe(true);
    expect(result2.allowed).toBe(true);
    expect(result1.remaining).toBe(4);
    expect(result2.remaining).toBe(3);
  });

  test('should block requests over limit', () => {
    // Make 5 requests (at limit)
    for (let i = 0; i < 5; i++) {
      expect(limiter.isAllowed('user1').allowed).toBe(true);
    }

    // 6th request should be blocked
    const result = limiter.isAllowed('user1');
    expect(result.allowed).toBe(false);
    expect(result.remaining).toBe(0);
  });

  test('should track different keys separately', () => {
    // Fill up user1's quota
    for (let i = 0; i < 5; i++) {
      limiter.isAllowed('user1');
    }

    // user2 should still be allowed
    const result = limiter.isAllowed('user2');
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(4);
  });

  test('should reset after window expires', async () => {
    // Fill up quota
    for (let i = 0; i < 5; i++) {
      limiter.isAllowed('user1');
    }

    expect(limiter.isAllowed('user1').allowed).toBe(false);

    // Wait for window to expire
    await new Promise(r => setTimeout(r, 1100));

    // Should be allowed again
    expect(limiter.isAllowed('user1').allowed).toBe(true);
  });

  test('should provide accurate resetIn time', () => {
    limiter.isAllowed('user1');

    const status = limiter.getStatus('user1');
    expect(status.resetIn).toBeGreaterThan(0);
    expect(status.resetIn).toBeLessThanOrEqual(1000);
  });

  test('should handle getStatus without consuming request', () => {
    limiter.isAllowed('user1');

    const status1 = limiter.getStatus('user1');
    const status2 = limiter.getStatus('user1');

    expect(status1.currentCount).toBe(1);
    expect(status2.currentCount).toBe(1); // Same, not incremented
  });

  test('should reset specific key', () => {
    for (let i = 0; i < 5; i++) {
      limiter.isAllowed('user1');
    }

    expect(limiter.isAllowed('user1').allowed).toBe(false);

    limiter.reset('user1');

    expect(limiter.isAllowed('user1').allowed).toBe(true);
  });

  test('should clear all keys', () => {
    limiter.isAllowed('user1');
    limiter.isAllowed('user2');

    limiter.clearAll();

    expect(limiter.getTrackedKeys()).toEqual([]);
  });

  test('should cleanup expired entries', async () => {
    limiter.isAllowed('user1');
    limiter.isAllowed('user2');

    await new Promise(r => setTimeout(r, 1100));

    const cleaned = limiter.cleanup();
    expect(cleaned).toBe(2);
    expect(limiter.getTrackedKeys()).toEqual([]);
  });

  test('should handle consumeMultiple', () => {
    const result = limiter.consumeMultiple('user1', 3);

    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(2);
    expect(result.consumed).toBe(3);

    // Try to consume more than remaining
    const result2 = limiter.consumeMultiple('user1', 5);
    expect(result2.allowed).toBe(false);
    expect(result2.remaining).toBe(2);
  });

  test('should handle sliding window correctly (not fixed window)', async () => {
    // Make 3 requests
    for (let i = 0; i < 3; i++) {
      limiter.isAllowed('user1');
    }

    // Wait 500ms (half the window)
    await new Promise(r => setTimeout(r, 500));

    // Make 2 more requests
    limiter.isAllowed('user1');
    limiter.isAllowed('user1');

    // Now at limit
    expect(limiter.isAllowed('user1').allowed).toBe(false);

    // Wait another 600ms (first 3 requests expire)
    await new Promise(r => setTimeout(r, 600));

    // Should now have 3 slots available (the 2 recent requests still count)
    expect(limiter.isAllowed('user1').allowed).toBe(true);
    expect(limiter.getStatus('user1').remaining).toBe(2);
  });
});

describe('createRateLimitMiddleware', () => {
  test('should create working middleware', () => {
    const middleware = createRateLimitMiddleware({
      maxRequests: 2,
      windowSizeMs: 1000,
    });

    const req = { ip: '127.0.0.1' };
    const res = {
      set: jest.fn(),
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    middleware(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.set).toHaveBeenCalledWith('X-RateLimit-Limit', 2);
  });

  test('should block when limit exceeded', () => {
    const middleware = createRateLimitMiddleware({
      maxRequests: 1,
      windowSizeMs: 1000,
    });

    const req = { ip: '127.0.0.1' };
    const res = {
      set: jest.fn(),
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    const next = jest.fn();

    // First request
    middleware(req, res, next);
    expect(next).toHaveBeenCalled();

    next.mockClear();

    // Second request should be blocked
    middleware(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(429);
  });
});`,

  testFilename: 'slidingWindowRateLimiter.test.js',
  testFramework: 'jest',
  expectedTestCount: 14,
  testDependencies: {},

  targetFunctions: [
    {
      name: 'isAllowed',
      startLine: 20,
      endLine: 55,
      sabotageIdeas: [
        'Using >= instead of > for windowStart filter (off by one)',
        'Not filtering expired timestamps',
        'Adding timestamp even when not allowed',
        'Wrong remaining calculation (not subtracting 1 after adding)',
        'Using fixed window instead of sliding window logic',
      ]
    },
    {
      name: 'cleanup',
      startLine: 103,
      endLine: 120,
      sabotageIdeas: [
        'Wrong comparison for filtering timestamps',
        'Not deleting empty arrays',
        'Mutating while iterating incorrectly',
      ]
    },
    {
      name: 'consumeMultiple',
      startLine: 127,
      endLine: 153,
      sabotageIdeas: [
        'Not filtering expired timestamps first',
        'Wrong available calculation',
        'Adding count timestamps at same time instead of now',
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Fix the rate limiter at {{companyName}}'s {{systemType}}",
    descriptionTemplate: "{{companyName}}'s API is being abused because the rate limiter has a bug. Requests are leaking through at window boundaries. Fix the sliding window implementation.",
    contextTemplate: `You're a backend engineer at {{companyName}}, a {{industry}} company.

Your {{systemType}} is experiencing rate limiting issues:
- Users can burst requests at window boundaries
- Rate limits aren't resetting correctly
- Some users are getting blocked even when under the limit

The sliding window rate limiter should provide smoother limiting than fixed windows, but something is broken in the timestamp handling or window calculation.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        industryBased: true,
        options: ['APIShield', 'RateMaster', 'FlowControl', 'ThrottlePro', 'LimitGuard']
      },
      {
        name: 'systemType',
        type: 'domain',
        options: ['public API', 'payment gateway', 'authentication service', 'data sync API', 'webhook system']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['fintech', 'SaaS', 'e-commerce', 'infrastructure', 'developer tools']
      }
    ]
  },

  skills: ['Node.js', 'Rate Limiting', 'Algorithms', 'API Security', 'Distributed Systems'],
  industries: ['Technology', 'Fintech', 'SaaS', 'Infrastructure'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
