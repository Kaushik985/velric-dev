"use strict";
/**
 * API ROUTE POOLING MIGRATION GUIDE
 *
 * Convert existing API routes to use pooled connections for better performance under load
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.EXPECTED_IMPROVEMENTS = exports.MIGRATION_STEPS = void 0;
exports.withPoolingErrorHandling = withPoolingErrorHandling;
// ============================================================================
// BEFORE: Using createServerSupabaseClient() (creates new connection per request)
// ============================================================================
// pages/api/example-old.ts
// import { createServerSupabaseClient } from '@/lib/supabaseClient';
// 
// export default async function handler(req, res) {
//   const supabase = createServerSupabaseClient(); // NEW CONNECTION EVERY TIME
//   const { data } = await supabase.from('table').select();
//   res.json(data);
// }
// ============================================================================
// AFTER: Using getPooledSupabaseClient() (reuses existing connection)
// ============================================================================
// pages/api/example-new.ts
// import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
// 
// export default async function handler(req, res) {
//   const supabase = getPooledSupabaseClient(); // REUSES POOL CONNECTION
//   const { data } = await supabase.from('table').select();
//   res.json(data);
// }
// ============================================================================
// HIGH-LOAD API ROUTES TO PRIORITIZE FOR MIGRATION
// ============================================================================
/**
 * HIGH PRIORITY - These routes likely cause your 75.87% error rate:
 *
 * 1. pages/api/recruiter/candidates.ts
 *    - Called frequently during dashboard load
 *    - Multiple nested queries
 *    - Solution: Replace all createServerSupabaseClient() calls with getPooledSupabaseClient()
 *
 * 2. pages/api/submissions.ts
 *    - High traffic endpoint
 *    - Complex filtering and pagination
 *    - Solution: Use pooled client
 *
 * 3. pages/api/survey/[userId].ts
 *    - User-specific data fetching
 *    - Concurrent requests from multiple users
 *    - Solution: Use pooled client
 *
 * 4. pages/api/user/percentile.ts, score-growth.ts
 *    - Triggered on every dashboard view
 *    - Solution: Use pooled client
 */
// ============================================================================
// MIGRATION CHECKLIST
// ============================================================================
exports.MIGRATION_STEPS = `
Step 1: Replace import statements
  OLD: import { createServerSupabaseClient } from '@/lib/supabaseClient';
  NEW: import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';

Step 2: Replace client creation
  OLD: const supabase = createServerSupabaseClient();
  NEW: const supabase = getPooledSupabaseClient();

Step 3: Everything else stays the same
  - All queries work identically
  - No logic changes needed
  - Only backend routes need changes (not client components)

Step 4: Test and monitor
  - Load test with pooled client
  - Monitor Supabase dashboard for connection stats
  - Verify error rate drops below 5%
`;
// ============================================================================
// OPTIONAL: ERROR HANDLING FOR POOL EXHAUSTION
// ============================================================================
/**
 * Add graceful error handling for pool exhaustion scenarios
 *
 * Use in API routes that expect high load:
 */
async function withPoolingErrorHandling(fn, maxRetries = 2) {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            return await fn();
        }
        catch (error) {
            const isPoolError = error?.code === "ECONNREFUSED" ||
                error?.message?.includes("pool") ||
                error?.message?.includes("timeout");
            if (isPoolError && attempt < maxRetries) {
                // Exponential backoff before retry
                const delayMs = Math.pow(2, attempt) * 100;
                await new Promise((resolve) => setTimeout(resolve, delayMs));
                continue;
            }
            throw error;
        }
    }
}
/**
 * Example usage in API route:
 *
 * export default async function handler(req, res) {
 *   try {
 *     const data = await withPoolingErrorHandling(async () => {
 *       const supabase = getPooledSupabaseClient();
 *       return await supabase.from('table').select();
 *     });
 *     res.json(data);
 *   } catch (error) {
 *     res.status(503).json({ error: 'Service temporarily unavailable' });
 *   }
 * }
 */
// ============================================================================
// PERFORMANCE EXPECTATIONS
// ============================================================================
exports.EXPECTED_IMPROVEMENTS = {
    errorRate: {
        before: "75.87%",
        after: "<5%",
        cause: "Connection pool reuse prevents exhaustion",
    },
    p95Latency: {
        before: "2.84s",
        after: "<500ms",
        cause: "Connections already established in pool",
    },
    maxLatency: {
        before: "15.28s",
        after: "<2s",
        cause: "Reduced queue wait time",
    },
};
