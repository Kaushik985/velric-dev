"use strict";
/**
 * Query Optimization Utilities
 *
 * Provides query timeout, monitoring, and optimization helpers
 * Target: <600ms query latency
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
exports.getQueryMetrics = getQueryMetrics;
exports.resetQueryMetrics = resetQueryMetrics;
exports.executeQueryWithTimeout = executeQueryWithTimeout;
exports.optimizeSelect = optimizeSelect;
exports.addPagination = addPagination;
exports.batchQueries = batchQueries;
exports.cachedQuery = cachedQuery;
const poolingConfig_1 = require("./poolingConfig");
const metrics = {
    queryCount: 0,
    totalLatency: 0,
    slowQueries: 0,
    errors: 0,
};
/**
 * Get query performance metrics
 */
function getQueryMetrics() {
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
function resetQueryMetrics() {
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
async function executeQueryWithTimeout(queryFn, timeoutMs = poolingConfig_1.POOLING_CONFIG.QUERY_TIMEOUT_MS, queryName) {
    const startTime = Date.now();
    metrics.queryCount++;
    try {
        // Create a timeout promise
        const timeoutPromise = new Promise((_, reject) => {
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
    }
    catch (error) {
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
function optimizeSelect(supabase, table, columns) {
    const query = supabase.from(table);
    if (columns && columns.length > 0) {
        return query.select(columns.join(', '));
    }
    return query.select('*');
}
/**
 * Add pagination to reduce query size
 */
function addPagination(query, page = 1, pageSize = 50) {
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    return query.range(from, to);
}
/**
 * Batch multiple queries and execute in parallel (with concurrency limit)
 */
async function batchQueries(queries, concurrency = 5) {
    const results = [];
    for (let i = 0; i < queries.length; i += concurrency) {
        const batch = queries.slice(i, i + concurrency);
        const batchResults = await Promise.all(batch.map(queryFn => queryFn()));
        results.push(...batchResults);
    }
    return results;
}
/**
 * Cache query result with automatic invalidation
 * Useful for frequently accessed, rarely changing data
 */
async function cachedQuery(cacheKey, queryFn, ttlSeconds = 300, // 5 minutes default
cacheNamespace = 'query-cache') {
    const { getFromCache, setInCache } = await Promise.resolve().then(() => __importStar(require('./cache')));
    // Try cache first
    const cached = await getFromCache(cacheNamespace, cacheKey);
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
