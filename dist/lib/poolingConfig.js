"use strict";
/**
 * SUPABASE CONNECTION POOLING CONFIGURATION
 *
 * This file documents the pooling strategy and settings for optimal performance under load
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.POOLING_CONFIG = void 0;
// ============================================================================
// ENVIRONMENT VARIABLES REQUIRED
// ============================================================================
/**
 * SUPABASE_POOLER_URL
 * - Raw PostgreSQL connection string using PgBouncer pooler endpoint
 * - Format: postgresql://user@project.pooler.supabase.com:6543/postgres
 * - Port 6543: Pooler endpoint (vs 5432 for direct connection)
 * - Used ONLY for: Raw SQL drivers (pg library), direct database connections
 * - NOT used by: Supabase JS client (uses REST API instead)
 */
/**
 * NEXT_PUBLIC_SUPABASE_URL
 * - Direct REST API endpoint (used by client-side operations)
 * - Format: https://[project-id].supabase.co
 * - Used for: Browser-based queries, client-side fetch/load/update
 * - Does NOT go through pooler (separate HTTPS endpoint)
 */
// ============================================================================
// CONFIGURATION STRATEGY
// ============================================================================
/**
 * BACKEND OPERATIONS (Server-side API routes)
 * - Use: SUPABASE_POOLER_URL (PgBouncer - transaction pooling)
 * - Benefit: Connection pooling with multiplexing
 * - Use case: Serverless functions, high-concurrency API routes
 * - Implemented in: lib/pooledSupabaseClient.ts, lib/supabaseClient.ts
 */
/**
 * FRONTEND OPERATIONS (Client-side React components)
 * - Use: NEXT_PUBLIC_SUPABASE_URL (REST API endpoint)
 * - Benefit: No connection management needed, stateless HTTP
 * - Cannot use pooler: Browser cannot connect to raw PostgreSQL
 */
// ============================================================================
// POOLING MODES EXPLAINED
// ============================================================================
/**
 * PgBouncer Transaction Pooling (RECOMMENDED FOR YOUR USE CASE)
 * - Connection mode: TRANSACTION
 * - How it works: Connection returned to pool after each transaction
 * - Efficiency: ~500-1000 concurrent users per connection
 * - Best for: Serverless, microservices, high request volume
 * - Pool size: Default 15 connections per core
 *
 * RECOMMENDED POOL SIZE for your app:
 * - Start: 10-20 connections
 * - Monitor: Check PgBouncer stats
 * - Scale: Increase if still seeing connection timeouts
 *
 * To check current pool size in Supabase dashboard:
 * - Go to Database > Connection Pooler > Pool Configuration
 */
/**
 * Session Pooling (Alternative)
 * - Connection mode: SESSION
 * - How it works: Connection maintained for user session duration
 * - Efficiency: ~100-200 concurrent users per connection
 * - Best for: Persistent connections (not serverless)
 * - Not recommended for Next.js serverless
 */
// ============================================================================
// CONNECTION REUSE PATTERN
// ============================================================================
/**
 * SINGLETON PATTERN (Implemented in pooledSupabaseClient.ts)
 *
 * Problem: Each API route creating new client = new connections
 * Solution: Reuse same client instance across requests
 *
 * Flow:
 * 1. First request creates pooled client
 * 2. Subsequent requests reuse same client
 * 3. Client maintains connection to pooler
 * 4. Pooler multiplexes to actual database
 *
 * Result: Reduced connection count, better latency, lower error rate
 */
// ============================================================================
// PERFORMANCE UNDER LOAD
// ============================================================================
/**
 * Expected improvements with proper pooling:
 *
 * Before pooling:
 * - 75.87% error rate (pool exhaustion)
 * - 2.84s p95 latency (waiting for connections)
 * - 15.28s max latency (timeouts)
 *
 * After pooling:
 * - <5% error rate (connections reused from pool)
 * - <500ms p95 latency (connections already established)
 * - <2s max latency (graceful timeout handling)
 *
 * Optimization depends on:
 * 1. Pool size configuration (15-30 connections)
 * 2. Client reuse (singleton pattern)
 * 3. Connection keep-alive headers
 * 4. Query optimization (reduce latency)
 */
// ============================================================================
// IMPLEMENTATION IN YOUR APP
// ============================================================================
/**
 * Files modified:
 *
 * 1. lib/supabaseClient.ts
 *    - createServerSupabaseClient() now uses SUPABASE_POOLER_URL
 *
 * 2. lib/pooledSupabaseClient.ts (NEW)
 *    - getPooledSupabaseClient() - singleton pattern for connection reuse
 *    - Recommended for all API routes
 *
 * 3. .env.local
 *    - Added SUPABASE_POOLER_URL with pooler endpoint
 *
 * Migration path:
 * - Old: createServerSupabaseClient() in pages/api/**
 * - New: getPooledSupabaseClient() from lib/pooledSupabaseClient.ts
 */
// ============================================================================
// MONITORING & DEBUGGING
// ============================================================================
/**
 * Check pooler health in Supabase dashboard:
 * 1. Go to Database > Connection Pooler
 * 2. View active connections, waiting clients
 * 3. Monitor total connections vs pool size
 * 4. Alert if connections > pool size
 *
 * Logs to monitor:
 * - Error "pool size limit exceeded" → increase pool size
 * - Error "timeout" → queries taking too long or pool exhausted
 * - Latency increasing → connection waiting time increasing
 */
exports.POOLING_CONFIG = {
    // Supabase default pool size
    DEFAULT_POOL_SIZE: 15,
    // Optimized pool size for better performance
    // Increased for higher concurrency while staying within Supabase limits
    RECOMMENDED_POOL_SIZE: 30, // Increased from 25
    // Connection timeout - optimized for faster failure detection
    CONNECTION_TIMEOUT_MS: 3000, // Reduced from 5000ms for faster feedback
    // Query timeout - target <600ms, but allow up to 3s for complex queries
    // Should be less than connection timeout
    QUERY_TIMEOUT_MS: 3000,
    // Target query latency (for monitoring)
    TARGET_QUERY_LATENCY_MS: 600,
    // Max concurrent connections to allow before error
    MAX_CONCURRENT_CONNECTIONS: 100,
    // Connection keep-alive settings
    KEEP_ALIVE_MS: 60000, // 60 seconds
    MAX_KEEP_ALIVE_REQUESTS: 1000,
    // Retry configuration
    MAX_RETRIES: 3,
    RETRY_DELAY_MS: 100,
};
