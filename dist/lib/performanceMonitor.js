"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generatePerformanceReport = generatePerformanceReport;
exports.logPerformanceMetrics = logPerformanceMetrics;
exports.isPerformanceHealthy = isPerformanceHealthy;
exports.getPerformanceRecommendations = getPerformanceRecommendations;
const queryOptimizer_1 = require("./queryOptimizer");
const cache_1 = require("./cache");
/**
 * Generate performance report
 */
function generatePerformanceReport() {
    const queryMetrics = (0, queryOptimizer_1.getQueryMetrics)();
    const cacheMetrics = (0, cache_1.getCacheMetrics)();
    const cacheHitRatio = (0, cache_1.getCacheHitRatio)();
    // Determine health status
    let health = 'healthy';
    if (queryMetrics.averageLatency > 600 || queryMetrics.slowQueryRate > 0.1) {
        health = 'unhealthy';
    }
    else if (queryMetrics.averageLatency > 400 || queryMetrics.slowQueryRate > 0.05 || cacheHitRatio < 0.5) {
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
function logPerformanceMetrics() {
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
function isPerformanceHealthy() {
    const report = generatePerformanceReport();
    return report.health === 'healthy';
}
/**
 * Get performance recommendations
 */
function getPerformanceRecommendations() {
    const report = generatePerformanceReport();
    const recommendations = [];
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
