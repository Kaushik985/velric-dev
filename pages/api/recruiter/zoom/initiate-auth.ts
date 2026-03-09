import type { NextApiRequest, NextApiResponse } from "next";
import { supabase } from "@/lib/supabaseClient";

/**
 * Initiates Zoom OAuth flow by redirecting to Zoom login page
 * 
 * Flow:
 * 1. Recruiter (with Supabase or NextAuth session) clicks "Connect Zoom" button
 * 2. Frontend sends auth token in Authorization header
 * 3. This endpoint verifies the token and gets the user's email
 * 4. Includes email in the state parameter
 * 5. Redirects to Zoom login page with state containing user info
 * 6. After login, Zoom redirects to /api/recruiter/zoom/auth/callback with authorization code
 * 
 * NOTE: This endpoint accepts auth via Authorization header (Supabase) or NextAuth session
 */

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const clientId = process.env.ZOOM_CLIENT_ID;
    const redirectUri = process.env.ZOOM_REDIRECT_URI;

    if (!clientId || !redirectUri) {
      console.error("[Zoom Auth] Missing Zoom credentials in environment");
      return res.status(500).json({
        error: "Zoom configuration error. Please contact support.",
      });
    }

    // Get user email from Authorization header
    let userEmail: string | undefined;
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.substring(7);
      try {
        const { data, error } = await supabase.auth.getUser(token);
        if (error || !data.user) {
          console.error("[Zoom Auth] Failed to get user from token:", error);
          return res.status(401).json({ error: "Unauthorized" });
        }
        userEmail = data.user.email;
        console.log("[Zoom Auth] User authenticated:", { userEmail });
      } catch (err) {
        console.error("[Zoom Auth] Token verification failed:", err);
        return res.status(401).json({ error: "Invalid token" });
      }
    } else {
      console.error("[Zoom Auth] No authorization token provided");
      return res.status(401).json({ error: "Authorization required" });
    }

    // Generate state parameter with user email for CSRF protection
    const state = Buffer.from(
      JSON.stringify({
        userEmail,
        timestamp: Date.now(),
        nonce: Math.random().toString(36).substring(7),
      })
    ).toString("base64");

    // Construct Zoom authorization URL
    // Include granular scopes for user-level OAuth
    const zoomAuthUrl = new URL("https://zoom.us/oauth/authorize");
    zoomAuthUrl.searchParams.append("client_id", clientId);
    zoomAuthUrl.searchParams.append("response_type", "code");
    zoomAuthUrl.searchParams.append("redirect_uri", redirectUri);
    zoomAuthUrl.searchParams.append("scope", "meeting:write:meeting meeting:read:meeting meeting:update:meeting meeting:delete:meeting user:read:user");
    zoomAuthUrl.searchParams.append("state", state);

    console.log("[Zoom Auth] Redirecting to Zoom authorization page");

    // Return the Zoom URL for the client to redirect to
    res.status(200).json({ 
      redirectUrl: zoomAuthUrl.toString() 
    });
  } catch (error: any) {
    console.error("[Zoom Auth] Error initiating auth:", error);
    res.status(500).json({
      error: error.message || "Failed to initiate Zoom authentication",
    });
  }
}
