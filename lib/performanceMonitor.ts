import { getQueryMetrics } from './queryOptimizer';
import { getCacheMetrics, getCacheHitRatio } from './cache';

interface PerformanceReport {
  timestamp: number;
  queries: {
    total: number;
    averageLatency: number;
    slowQueries: number;
    slowQueryRate: number;
    errors: number;
  };
  cache: {
    hits: number;
    misses: number;
    hitRatio: number;
    sets: number;
    deletes: number;
    errors: number;
  };
  health: 'healthy' | 'degraded' | 'unhealthy';
}

/**
 * Generate performance report
 */
export function generatePerformanceReport(): PerformanceReport {
  const queryMetrics = getQueryMetrics();
  const cacheMetrics = getCacheMetrics();
  const cacheHitRatio = getCacheHitRatio();

  // Determine health status
  let health: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';
  
  if (queryMetrics.averageLatency > 600 || queryMetrics.slowQueryRate > 0.1) {
    health = 'unhealthy';
  } else if (queryMetrics.averageLatency > 400 || queryMetrics.slowQueryRate > 0.05 || cacheHitRatio < 0.5) {
    health = 'degraded';
  }

  return {
    timestamp: Date.now(),
    queries: {
      total: queryMetrics.queryCount,
      averageLatency: queryMetrics.averageLatency,
      slowQueries: queryMetrics.slowQueries,
      slowQueryRate: queryMetrics.slowQueryRate,
      errors: queryMetrics.errors,
    },
    cache: {
      hits: cacheMetrics.hits,
      misses: cacheMetrics.misses,
      hitRatio: cacheHitRatio,
      sets: cacheMetrics.sets,
      deletes: cacheMetrics.deletes,
      errors: cacheMetrics.errors,
    },
    health,
  };
}

/**
 * Log performance metrics (call periodically)
 */
export function logPerformanceMetrics(): void {
  const report = generatePerformanceReport();
  
  console.log('[Performance Monitor]', {
    health: report.health,
    queries: {
      avgLatency: `${report.queries.averageLatency.toFixed(2)}ms`,
      slowRate: `${(report.queries.slowQueryRate * 100).toFixed(2)}%`,
    },
    cache: {
      hitRatio: `${(report.cache.hitRatio * 100).toFixed(2)}%`,
    },
  });
}

/**
 * Check if system is performing within targets
 */
export function isPerformanceHealthy(): boolean {
  const report = generatePerformanceReport();
  return report.health === 'healthy';
}

/**
 * Get performance recommendations
 */
export function getPerformanceRecommendations(): string[] {
  const report = generatePerformanceReport();
  const recommendations: string[] = [];

  if (report.queries.averageLatency > 600) {
    recommendations.push('Query latency exceeds 600ms target. Consider optimizing slow queries or adding indexes.');
  }

  if (report.queries.slowQueryRate > 0.1) {
    recommendations.push('More than 10% of queries are slow. Review query patterns and add missing indexes.');
  }

  if (report.cache.hitRatio < 0.8) {
    recommendations.push(`Cache hit rate (${(report.cache.hitRatio * 100).toFixed(2)}%) is below 80% target. Consider increasing TTLs or caching more queries.`);
  }

  if (report.queries.errors > 0) {
    recommendations.push(`Query errors detected: ${report.queries.errors}. Review error logs.`);
  }

  if (report.cache.errors > 0) {
    recommendations.push(`Cache errors detected: ${report.cache.errors}. Check Redis connection.`);
  }

  return recommendations;
}


