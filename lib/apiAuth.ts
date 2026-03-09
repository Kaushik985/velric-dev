import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledAnonClient } from "./pooledAnonClient";

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string | null;
  onboarded: boolean;
  is_recruiter: boolean;
  created_at: string;
  survey_completed_at: string | null;
  profile_complete: boolean;
  profile_image: string | null;
  tour_completed?: boolean;
  /** Company name for recruiters; used to restrict candidate visibility to same company */
  company?: string | null;
};

/**
 * Extract token from request (Authorization header only)
 * Format: Authorization: Bearer <token>
 */
function extractToken(req: NextApiRequest): string | null {
  // Check Authorization header (Bearer token format)
  const authHeader = req.headers.authorization;
  if (authHeader && typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const token = authHeader.substring(7).trim();
    if (token && token.length > 0) {
      return token;
    }
  }

  return null;
}

/**
 * Authenticate request and return user information
 * Verifies Supabase JWT token from Authorization header
 * 
 * @param req Next.js API request
 * @returns Authenticated user or null if authentication fails
 */
export async function authenticateRequest(
  req: NextApiRequest
): Promise<AuthenticatedUser | null> {
  const token = extractToken(req);
  if (!token) {
    return null;
  }

  try {
    // Verify as Supabase JWT token
    const supabase = getPooledAnonClient();
    const { data: { user }, error: jwtError } = await supabase.auth.getUser(token);
    
    if (jwtError || !user) {
      return null;
    }

    // IMPORTANT:
    // In Supabase Auth, the user identifier is `user.id` (UUID).
    // In this repo, the `users` table may use a different id in some flows (legacy/email-based),
    // so we try multiple lookups in priority order.
    //
    // Also: with RLS enabled, we must query using the user's JWT context.
    const supabaseAuthed = getPooledAnonClient();

    const authUserId = (user as any)?.id as string | undefined;
    const legacyUserId = (user as any)?.user_metadata?.sub as string | undefined;
    const email = user.email ?? undefined;

    // Try: users.id == auth user id (best/standard)
    let userProfile: any = null;
    let profileError: any = null;

    if (authUserId) {
      const res = await supabaseAuthed
        .from("users")
        .select("*")
        .eq("id", authUserId)
        .maybeSingle();
      userProfile = res.data;
      profileError = res.error;
    }

    // Try: users.id == user_metadata.sub (legacy)
    if (!userProfile && legacyUserId && (!profileError || profileError.code === "PGRST116")) {
      const res = await supabaseAuthed
        .from("users")
        .select("*")
        .eq("id", legacyUserId)
        .maybeSingle();
      userProfile = res.data;
      profileError = res.error;
    }

    // Try: users.email == auth email (last resort)
    if (!userProfile && email && (!profileError || profileError.code === "PGRST116")) {
      const res = await supabaseAuthed
        .from("users")
        .select("*")
        .eq("email", email)
        .maybeSingle();
      userProfile = res.data;
      profileError = res.error;
    }

    if (profileError && profileError.code !== "PGRST116") {
      console.error('[Auth] Error fetching user profile:', profileError);
      return null;
    }
    if (userProfile) {
      return {
        id: userProfile.id,
        email: userProfile.email,
        name: userProfile.name,
        onboarded: userProfile.onboarded ?? false,
        is_recruiter: Boolean(userProfile.is_recruiter),
        created_at: userProfile.created_at,
        survey_completed_at: userProfile.survey_completed_at ?? null,
        profile_complete: userProfile.profile_complete ?? false,
        profile_image: userProfile.profile_image ?? null,
        tour_completed: userProfile.tour_completed ?? false,
        company: userProfile.company ?? null,
      };
    }

    // If user exists in auth but not in users table, return basic info
    return {
      id: user.id,
      email: user.email ?? "",
      name: (user.user_metadata?.name as string | undefined) || null,
      onboarded: false,
      is_recruiter: Boolean(user.user_metadata?.is_recruiter),
      created_at: user.created_at,
      survey_completed_at: null,
      profile_complete: false,
      profile_image: user.user_metadata?.avatar_url || null,
      tour_completed: false,
    };
  } catch (error: any) {
    return null;
  }
}

/**
 * Middleware function to authenticate API requests
 * Returns authenticated user or sends 401 error response
 * 
 * Usage:
 * ```typescript
 * const user = await withAuth(req, res);
 * if (!user) return; // Error response already sent
 * // Use user.id, user.email, etc.
 * ```
 */
export async function withAuth(
  req: NextApiRequest,
  res: NextApiResponse
): Promise<AuthenticatedUser | null> {
  const user = await authenticateRequest(req);
  
  if (!user) {
    res.status(401).json({
      success: false,
      error: "Unauthorized. Please provide a valid authentication token.",
    });
    return null;
  }
  
  return user;
}

