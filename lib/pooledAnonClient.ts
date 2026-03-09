// Pooled Anonymous Supabase Client - Singleton pattern with public/anon key
// Used for client-side operations (signup, login, public data queries)

import { createClient, SupabaseClient } from "@supabase/supabase-js";

let anonClient: SupabaseClient | null = null;

/**
 * Get or create a pooled Supabase client with anonymous key
 * Reuses the same client instance across requests for connection pooling
 * 
 * Use cases:
 * - Authentication operations (signup, login, password reset)
 * - Public data access
 * - Client-side operations that don't require admin privileges
 */
export function getPooledAnonClient(): SupabaseClient {
  // Return existing client if already initialized
  if (anonClient) {
    return anonClient;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      "Missing Supabase credentials for anon client: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY required"
    );
  }

  anonClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return anonClient;
}
