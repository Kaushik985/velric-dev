// Pooled Supabase Client - Singleton pattern to reuse connections
// This prevents connection pool exhaustion in serverless/high-load environments

import { createClient, SupabaseClient } from "@supabase/supabase-js";

let serverSupabaseClient: SupabaseClient | null = null;

/**
 * Get or create a pooled Supabase client for backend operations
 * Reuses the same client instance across requests to maximize connection pooling efficiency
 * 
 * Benefits:
 * - Connection reuse: Single connection pool shared across requests
 * - Reduced connection overhead: No new connections per request
 * - Lower latency: Connections already established
 * - Prevents pool exhaustion: Fixed number of connections
 */
export function getPooledSupabaseClient(): SupabaseClient {
  // Return existing client if already initialized
  if (serverSupabaseClient) {
    return serverSupabaseClient;
  }

  // Always use HTTP/HTTPS REST endpoint - NOT the raw PostgreSQL pooler URL
  // The pooler URL is for direct database connections only (e.g., raw SQL drivers)
  // Supabase JS client uses the REST API which is already optimized
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "Missing Supabase environment variables: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY"
    );
  }

  // Create client with REST endpoint and optimization settings
  serverSupabaseClient = createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    // Singleton pattern allows connection reuse across requests
    global: {
      headers: {
        "Connection": "keep-alive",
      },
      // Fetch timeout (should be less than connection timeout)
      fetch: (url, options = {}) => {
        return fetch(url, {
          ...options,
          // Add timeout to prevent hanging requests
          signal: AbortSignal.timeout(3000), // 3 second timeout
        });
      },
    },
    db: {
      schema: "public",
    },
  });

  return serverSupabaseClient;
}

/**
 * Reset the pooled client (use for testing or graceful shutdown)
 */
export function resetPooledSupabaseClient(): void {
  serverSupabaseClient = null;
}
