import type { NextApiRequest, NextApiResponse } from "next";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/pages/api/auth/[...nextauth]";
import { supabase } from "@/lib/supabaseClient";

/**
 * Check if recruiter has connected their Zoom account
 * Supports both NextAuth (Google OAuth) and Supabase authentication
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
    // Try NextAuth session first
    let session = await getServerSession(req, res, authOptions);
    let userEmail: string | undefined;

    if (session && session.user && session.user.email) {
      // Authenticated via NextAuth
      userEmail = session.user.email;
      console.log("[Zoom Status] Authenticated via NextAuth:", { userEmail });
    } else {
      // Try Supabase auth
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.substring(7);
        try {
          const { data, error } = await supabase.auth.getUser(token);
          if (error || !data.user) {
            console.warn("[Zoom Status] Supabase auth failed:", error);
            return res.status(401).json({ 
              error: "Unauthorized",
              connected: false,
            });
          }
          userEmail = data.user.email;
          console.log("[Zoom Status] Authenticated via Supabase:", { userEmail });
        } catch (err) {
          console.warn("[Zoom Status] Token verification failed:", err);
          return res.status(401).json({ 
            error: "Unauthorized",
            connected: false,
          });
        }
      } else {
        console.warn("[Zoom Status] No NextAuth session or auth header found");
        return res.status(401).json({ 
          error: "Unauthorized",
          connected: false,
        });
      }
    }

    if (!userEmail) {
      return res.status(401).json({ 
        error: "Unauthorized",
        connected: false,
      });
    }

    // Get recruiter's zoom status from database
    const { data: recruiter, error } = await supabase
      .from("users")
      .select("zoom_connected, zoom_user_id")
      .eq("email", userEmail)
      .single();

    if (error || !recruiter) {
      console.error("[Zoom Status] Recruiter not found:", error);
      return res.status(404).json({ 
        error: "Recruiter not found",
        connected: false,
      });
    }

    console.log("[Zoom Status] Result:", {
      email: userEmail,
      connected: recruiter.zoom_connected,
    });

    res.status(200).json({
      connected: recruiter.zoom_connected || false,
      zoomUserId: recruiter.zoom_user_id || null,
    });
  } catch (error: any) {
    console.error("[Zoom Status] Error:", error);
    res.status(500).json({
      error: error.message || "Failed to fetch Zoom status",
      connected: false,
    });
  }
}
