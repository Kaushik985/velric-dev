import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/pages/api/auth/[...nextauth]";
import { supabase } from "@/lib/supabaseClient";
import { disconnectRecruiterZoom } from "@/lib/zoom";

/**
 * Disconnects recruiter's Zoom account
 * Removes all Zoom tokens from database
 * 
 * Flow:
 * 1. Recruiter clicks "Disconnect Zoom" button
 * 2. Frontend calls DELETE on this endpoint
 * 3. Tokens removed from database
 * 4. zoom_connected flag set to false
 */

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "DELETE") {
    res.setHeader("Allow", "DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    // Try NextAuth session first
    let session = await getServerSession(req, res, authOptions);
    let userEmail: string | undefined;

    console.log("[Zoom Disconnect] Checking authentication methods...");
    console.log("[Zoom Disconnect] NextAuth session:", !!session);

    if (session && session.user && session.user.email) {
      // Authenticated via NextAuth
      userEmail = session.user.email;
      console.log("[Zoom Disconnect] Authenticated via NextAuth:", userEmail);
    } else {
      // Try Supabase auth
      const authHeader = req.headers.authorization;
      console.log("[Zoom Disconnect] Authorization header present:", !!authHeader);
      
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.substring(7);
        console.log("[Zoom Disconnect] Attempting Supabase auth with token:", token.substring(0, 20) + "...");
        try {
          const { data, error } = await supabase.auth.getUser(token);
          if (error || !data.user) {
            console.error("[Zoom Disconnect] Supabase auth failed:", error);
            return res.status(401).json({ error: "Unauthorized - Invalid Supabase token" });
          }
          userEmail = data.user.email;
          console.log("[Zoom Disconnect] Authenticated via Supabase:", userEmail);
        } catch (err) {
          console.error("[Zoom Disconnect] Token verification failed:", err);
          return res.status(401).json({ error: "Unauthorized - Token verification failed" });
        }
      } else {
        console.error("[Zoom Disconnect] No NextAuth session or auth header found");
        return res.status(401).json({ error: "Unauthorized - No authentication provided" });
      }
    }

    if (!userEmail) {
      console.error("[Zoom Disconnect] No user email found");
      return res.status(401).json({ error: "Unauthorized - No user email" });
    }

    console.log(`[Zoom] Disconnecting Zoom for recruiter: ${userEmail}`);

    // Get recruiter's user ID from database
    const { data: recruiter, error: recruiterError } = await supabase
      .from("users")
      .select("id")
      .eq("email", userEmail)
      .single();

    if (recruiterError || !recruiter) {
      console.error("[Zoom] Recruiter not found:", recruiterError);
      return res.status(404).json({ error: "Recruiter not found" });
    }

    // Disconnect Zoom
    const result = await disconnectRecruiterZoom(recruiter.id);

    if (!result.success) {
      return res.status(500).json({ error: result.error });
    }

    res.status(200).json({
      success: true,
      message: "Zoom account disconnected successfully",
    });
  } catch (error: any) {
    console.error("[Zoom] Error disconnecting:", error);
    res.status(500).json({
      error: error.message || "Failed to disconnect Zoom account",
    });
  }
}
