"use strict";
// Pooled Service Role Supabase Client - Singleton pattern with service role key
// Used for admin-level operations requiring elevated privileges
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPooledServiceClient = getPooledServiceClient;
const supabase_js_1 = require("@supabase/supabase-js");
let serviceClient = null;
/**
 * Get or create a pooled Supabase client with service role key
 * Reuses the same client instance across requests for connection pooling
 *
 * Use cases:
 * - Admin operations requiring service role privileges
 * - User profile creation/updates during signup
 * - Database operations that need elevated access
 * - Batch operations and migrations
 *
 * WARNING: This client has elevated privileges. Use with caution.
 * Only use on backend/server-side code, NEVER expose to client.
 */
function getPooledServiceClient() {
    // Return existing client if already initialized
    if (serviceClient) {
        return serviceClient;
    }
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseServiceRoleKey) {
        throw new Error("Missing Supabase credentials for service client: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY required");
    }
    serviceClient = (0, supabase_js_1.createClient)(supabaseUrl, supabaseServiceRoleKey, {
        auth: {
            persistSession: false,
            autoRefreshToken: false,
        },
    });
    return serviceClient;
}
