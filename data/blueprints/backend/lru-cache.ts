import { Blueprint } from '@/types/blueprint';

export const lruCache: Blueprint = {
  id: 'bp_lru_cache_001',
  name: 'LRU Cache Implementation',
  slug: 'lru-cache',
  description: 'A Least Recently Used cache with O(1) get/put operations, capacity management, and TTL support. Tests data structure efficiency and edge cases.',

  category: 'backend',
  subcategory: 'data-structures',
  language: 'javascript',
  framework: undefined,
  difficulty: 'intermediate',

  code: `/**
 * LRU Cache with TTL support
 * Uses Map for O(1) operations while maintaining insertion order
 */

class LRUCache {
  constructor(capacity, options = {}) {
    if (capacity <= 0) {
      throw new Error('Capacity must be positive');
    }

    this.capacity = capacity;
    this.cache = new Map();
    this.ttl = options.ttl || null; // milliseconds, null means no expiry
    this.timestamps = new Map(); // Track insertion time for TTL
  }

  /**
   * Get value from cache
   * @param {string} key
   * @returns {*} value or undefined if not found/expired
   */
  get(key) {
    if (!this.cache.has(key)) {
      return undefined;
    }

    // Check TTL
    if (this.ttl && this._isExpired(key)) {
      this.delete(key);
      return undefined;
    }

    // Move to end (most recently used)
    const value = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, value);

    return value;
  }

  /**
   * Put value in cache
   * @param {string} key
   * @param {*} value
   */
  put(key, value) {
    // If key exists, delete it first (to update position)
    if (this.cache.has(key)) {
      this.cache.delete(key);
    }

    // Evict LRU if at capacity
    if (this.cache.size >= this.capacity) {
      const lruKey = this.cache.keys().next().value;
      this.delete(lruKey);
    }

    this.cache.set(key, value);
    this.timestamps.set(key, Date.now());
  }

  /**
   * Delete key from cache
   * @param {string} key
   * @returns {boolean} true if deleted
   */
  delete(key) {
    const deleted = this.cache.delete(key);
    this.timestamps.delete(key);
    return deleted;
  }

  /**
   * Check if key exists (and not expired)
   * @param {string} key
   * @returns {boolean}
   */
  has(key) {
    if (!this.cache.has(key)) {
      return false;
    }

    if (this.ttl && this._isExpired(key)) {
      this.delete(key);
      return false;
    }

    return true;
  }

  /**
   * Get current cache size
   * @returns {number}
   */
  size() {
    // Clean expired entries first
    if (this.ttl) {
      this._cleanExpired();
    }
    return this.cache.size;
  }

  /**
   * Clear all cache entries
   */
  clear() {
    this.cache.clear();
    this.timestamps.clear();
  }

  /**
   * Get all keys (excluding expired)
   * @returns {Array<string>}
   */
  keys() {
    if (this.ttl) {
      this._cleanExpired();
    }
    return Array.from(this.cache.keys());
  }

  /**
   * Get all values (excluding expired)
   * @returns {Array<*>}
   */
  values() {
    if (this.ttl) {
      this._cleanExpired();
    }
    return Array.from(this.cache.values());
  }

  /**
   * Get all entries as key-value pairs
   * @returns {Array<[string, *]>}
   */
  entries() {
    if (this.ttl) {
      this._cleanExpired();
    }
    return Array.from(this.cache.entries());
  }

  /**
   * Check if a key is expired
   * @private
   */
  _isExpired(key) {
    const insertTime = this.timestamps.get(key);
    if (!insertTime) return true;
    return Date.now() - insertTime > this.ttl;
  }

  /**
   * Clean all expired entries
   * @private
   */
  _cleanExpired() {
    for (const key of this.cache.keys()) {
      if (this._isExpired(key)) {
        this.delete(key);
      }
    }
  }

  /**
   * Get cache statistics
   * @returns {Object}
   */
  getStats() {
    return {
      size: this.cache.size,
      capacity: this.capacity,
      ttl: this.ttl,
      utilizationPercent: Math.round((this.cache.size / this.capacity) * 100),
    };
  }
}

module.exports = { LRUCache };`,

  codeFilename: 'lruCache.js',

  testCode: `const { LRUCache } = require('./lruCache');

describe('LRUCache', () => {
  test('should store and retrieve values', () => {
    const cache = new LRUCache(3);
    cache.put('a', 1);
    cache.put('b', 2);

    expect(cache.get('a')).toBe(1);
    expect(cache.get('b')).toBe(2);
  });

  test('should return undefined for missing keys', () => {
    const cache = new LRUCache(3);
    expect(cache.get('missing')).toBeUndefined();
  });

  test('should evict LRU item when at capacity', () => {
    const cache = new LRUCache(3);
    cache.put('a', 1);
    cache.put('b', 2);
    cache.put('c', 3);
    cache.put('d', 4); // Should evict 'a'

    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe(2);
    expect(cache.get('c')).toBe(3);
    expect(cache.get('d')).toBe(4);
  });

  test('should update LRU order on get', () => {
    const cache = new LRUCache(3);
    cache.put('a', 1);
    cache.put('b', 2);
    cache.put('c', 3);

    cache.get('a'); // Move 'a' to most recent
    cache.put('d', 4); // Should evict 'b' now, not 'a'

    expect(cache.get('a')).toBe(1);
    expect(cache.get('b')).toBeUndefined();
  });

  test('should update value for existing key', () => {
    const cache = new LRUCache(3);
    cache.put('a', 1);
    cache.put('a', 2);

    expect(cache.get('a')).toBe(2);
    expect(cache.size()).toBe(1);
  });

  test('should respect capacity of 1', () => {
    const cache = new LRUCache(1);
    cache.put('a', 1);
    cache.put('b', 2);

    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe(2);
    expect(cache.size()).toBe(1);
  });

  test('should handle TTL expiration', async () => {
    const cache = new LRUCache(3, { ttl: 50 });
    cache.put('a', 1);

    expect(cache.get('a')).toBe(1);

    await new Promise(r => setTimeout(r, 60));

    expect(cache.get('a')).toBeUndefined();
  });

  test('should correctly report has() for existing and missing keys', () => {
    const cache = new LRUCache(3);
    cache.put('a', 1);

    expect(cache.has('a')).toBe(true);
    expect(cache.has('b')).toBe(false);
  });

  test('should delete keys', () => {
    const cache = new LRUCache(3);
    cache.put('a', 1);
    cache.put('b', 2);

    expect(cache.delete('a')).toBe(true);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.delete('nonexistent')).toBe(false);
  });

  test('should clear all entries', () => {
    const cache = new LRUCache(3);
    cache.put('a', 1);
    cache.put('b', 2);
    cache.clear();

    expect(cache.size()).toBe(0);
    expect(cache.get('a')).toBeUndefined();
  });

  test('should return correct keys, values, and entries', () => {
    const cache = new LRUCache(3);
    cache.put('a', 1);
    cache.put('b', 2);

    expect(cache.keys()).toEqual(['a', 'b']);
    expect(cache.values()).toEqual([1, 2]);
    expect(cache.entries()).toEqual([['a', 1], ['b', 2]]);
  });

  test('should throw error for invalid capacity', () => {
    expect(() => new LRUCache(0)).toThrow('Capacity must be positive');
    expect(() => new LRUCache(-1)).toThrow('Capacity must be positive');
  });

  test('should return correct stats', () => {
    const cache = new LRUCache(5, { ttl: 1000 });
    cache.put('a', 1);
    cache.put('b', 2);

    const stats = cache.getStats();
    expect(stats.size).toBe(2);
    expect(stats.capacity).toBe(5);
    expect(stats.ttl).toBe(1000);
    expect(stats.utilizationPercent).toBe(40);
  });
});`,

  testFilename: 'lruCache.test.js',
  testFramework: 'jest',
  expectedTestCount: 13,
  testDependencies: {},

  // Task description for hybrid code generation
  taskDescription: `Implement an LRU (Least Recently Used) Cache with the following functionality:

1. **constructor(capacity, options)**: Initialize the cache
   - capacity: Maximum number of items (must be positive, throw error if <= 0)
   - options.ttl: Optional time-to-live in milliseconds

2. **get(key)**: Get a value from the cache
   - Return the value if key exists and not expired
   - Return undefined if key doesn't exist or is expired
   - Move accessed item to end (most recently used)
   - If TTL expired, delete the item and return undefined

3. **set(key, value)**: Add/update a value
   - If key exists, update value and move to end
   - If at capacity, evict the LEAST recently used item (first in map)
   - Track timestamp for TTL if configured

4. **has(key)**: Check if key exists (and not expired)
5. **delete(key)**: Remove a key
6. **clear()**: Remove all entries
7. **keys()**, **values()**, **entries()**: Return iterators
8. **stats()**: Return { size, capacity, hitRate }

Use Map for O(1) operations. Map maintains insertion order, so first item is LRU.`,

  testDescriptions: [
    'LRUCache should store and retrieve values',
    'LRUCache should return undefined for missing keys',
    'LRUCache should evict LRU item when at capacity',
    'LRUCache should update LRU order on get (move to end)',
    'LRUCache should update value for existing key',
    'LRUCache should respect capacity of 1',
    'LRUCache should handle TTL expiration',
    'LRUCache has() should correctly report existing and missing keys',
    'LRUCache should delete keys',
    'LRUCache should clear all entries',
    'LRUCache should return correct keys, values, and entries',
    'LRUCache should throw error for invalid capacity',
    'LRUCache should return correct stats'
  ],

  targetFunctions: [
    {
      name: 'get',
      startLine: 22,
      endLine: 40,
      sabotageIdeas: [
        'Forget to move accessed item to end (breaks LRU order)',
        'Not checking TTL before returning value',
        'Return the key instead of the value',
        'Not deleting before re-setting (leaves duplicate)',
      ]
    },
    {
      name: 'put',
      startLine: 47,
      endLine: 62,
      sabotageIdeas: [
        'Use > instead of >= for capacity check (off by one)',
        'Not updating timestamp when key already exists',
        'Evicting after adding instead of before (exceeds capacity)',
        'Not deleting existing key before re-adding',
      ]
    },
    {
      name: '_isExpired',
      startLine: 136,
      endLine: 140,
      sabotageIdeas: [
        'Wrong comparison operator (< instead of >)',
        'Not handling missing timestamp',
        'Comparing timestamp directly without Date.now()',
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Fix the caching bug in {{companyName}}'s {{systemType}}",
    descriptionTemplate: "{{companyName}}'s cache is causing performance issues. Items are being evicted incorrectly or not expiring properly. Debug and fix the LRU cache implementation.",
    contextTemplate: `You're working at {{companyName}}, a {{industry}} company.

Your {{systemType}} uses an LRU cache to reduce database load and improve response times for {{dataType}}.

Users are reporting strange issues:
- Sometimes they see stale data
- The cache seems to evict items too early or too late
- Memory usage is growing unexpectedly

The tests reveal that something is wrong with the cache logic. Find and fix the bug.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        industryBased: true,
        options: ['CacheCorp', 'SpeedyData', 'FastAPI', 'MemStore', 'QuickFetch']
      },
      {
        name: 'systemType',
        type: 'domain',
        options: ['API gateway', 'user profile service', 'product catalog', 'session manager', 'content delivery']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['e-commerce', 'social media', 'streaming', 'gaming', 'fintech']
      },
      {
        name: 'dataType',
        type: 'custom',
        options: ['user sessions', 'product details', 'API responses', 'search results', 'config settings']
      }
    ]
  },

  skills: ['JavaScript', 'Data Structures', 'Caching', 'Performance', 'Algorithm Design'],
  industries: ['Technology', 'E-commerce', 'Social Media', 'Gaming'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
