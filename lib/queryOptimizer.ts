/**
 * Query Optimization Utilities
 * 
 * Provides query timeout, monitoring, and optimization helpers
 * Target: <600ms query latency
 */

import { SupabaseClient } from '@supabase/supabase-js';
import { POOLING_CONFIG } from './poolingConfig';

interface QueryMetrics {
  queryCount: number;
  totalLatency: number;
  slowQueries: number; // queries > 600ms
  errors: number;
}

const metrics: QueryMetrics = {
  queryCount: 0,
  totalLatency: 0,
  slowQueries: 0,
  errors: 0,
};

/**
 * Get query performance metrics
 */
export function getQueryMetrics(): QueryMetrics & {
  averageLatency: number;
  slowQueryRate: number;
} {
  return {
    ...metrics,
    averageLatency: metrics.queryCount > 0 
      ? metrics.totalLatency / metrics.queryCount 
      : 0,
    slowQueryRate: metrics.queryCount > 0 
      ? metrics.slowQueries / metrics.queryCount 
      : 0,
  };
}

/**
 * Reset query metrics
 */
export function resetQueryMetrics(): void {
  metrics.queryCount = 0;
  metrics.totalLatency = 0;
  metrics.slowQueries = 0;
  metrics.errors = 0;
}

/**
 * Execute a query with timeout and monitoring
 * 
 * @param queryFn - Function that returns a Supabase query promise
 * @param timeoutMs - Maximum time to wait (default: 3000ms)
 * @param queryName - Name for logging/monitoring
 */
export async function executeQueryWithTimeout<T>(
  queryFn: () => Promise<{ data: T | null; error: any }>,
  timeoutMs: number = POOLING_CONFIG.QUERY_TIMEOUT_MS,
  queryName?: string
): Promise<{ data: T | null; error: any }> {
  const startTime = Date.now();
  metrics.queryCount++;

  try {
    // Create a timeout promise
    const timeoutPromise = new Promise<{ data: null; error: any }>((_, reject) => {
      setTimeout(() => {
        reject(new Error(`Query timeout after ${timeoutMs}ms${queryName ? ` (${queryName})` : ''}`));
      }, timeoutMs);
    });

    // Race between query and timeout
    const result = await Promise.race([
      queryFn(),
      timeoutPromise,
    ]);

    const latency = Date.now() - startTime;
    metrics.totalLatency += latency;

    // Track slow queries
    if (latency > 600) {
      metrics.slowQueries++;
      if (queryName) {
        console.warn(`[Query Optimizer] Slow query detected: ${queryName} took ${latency}ms`);
      }
    }

    return result;
  } catch (error: any) {
    metrics.errors++;
    const latency = Date.now() - startTime;
    
    if (error.message?.includes('timeout')) {
      console.error(`[Query Optimizer] Query timeout${queryName ? ` (${queryName})` : ''}: ${latency}ms`);
      return {
        data: null,
        error: { message: `Query timeout after ${timeoutMs}ms`, code: 'TIMEOUT' },
      };
    }

    console.error(`[Query Optimizer] Query error${queryName ? ` (${queryName})` : ''}:`, error);
    return {
      data: null,
      error: { message: error.message || 'Query failed', code: 'QUERY_ERROR' },
    };
  }
}

/**
 * Optimize Supabase query with select optimization
 * Only select needed columns to reduce payload size
 */
export function optimizeSelect(
  supabase: SupabaseClient,
  table: string,
  columns?: string[]
): ReturnType<SupabaseClient['from']> {
  const query = supabase.from(table);
  
  if (columns && columns.length > 0) {
    return query.select(columns.join(', '));
  }
  
  return query.select('*');
}

/**
 * Add pagination to reduce query size
 */
export function addPagination(
  query: any,
  page: number = 1,
  pageSize: number = 50
): any {
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  return query.range(from, to);
}

/**
 * Batch multiple queries and execute in parallel (with concurrency limit)
 */
export async function batchQueries<T>(
  queries: Array<() => Promise<T>>,
  concurrency: number = 5
): Promise<T[]> {
  const results: T[] = [];
  
  for (let i = 0; i < queries.length; i += concurrency) {
    const batch = queries.slice(i, i + concurrency);
    const batchResults = await Promise.all(
      batch.map(queryFn => queryFn())
    );
    results.push(...batchResults);
  }
  
  return results;
}

/**
 * Cache query result with automatic invalidation
 * Useful for frequently accessed, rarely changing data
 */
export async function cachedQuery<T>(
  cacheKey: string,
  queryFn: () => Promise<T>,
  ttlSeconds: number = 300, // 5 minutes default
  cacheNamespace: string = 'query-cache'
): Promise<T> {
  const { getFromCache, setInCache } = await import('./cache');
  
  // Try cache first
  const cached = await getFromCache<T>(cacheNamespace, cacheKey);
  if (cached !== null) {
    return cached;
  }
  
  // Execute query
  const result = await queryFn();
  
  // Cache result (fire and forget)
  setInCache(cacheNamespace, cacheKey, result, ttlSeconds).catch(err => {
    console.error(`[Query Optimizer] Failed to cache query result:`, err);
  });
  
  return result;
}


