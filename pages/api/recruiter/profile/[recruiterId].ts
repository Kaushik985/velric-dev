import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { cacheAside, CACHE_TTL } from "@/lib/cache";

interface RecruiterProfileResponse {
  success: boolean;
  data?: {
    id: string;
    name: string;
    email: string;
    company: string | null;
    profile_image: string | null;
    bio: string | null;
    verification_status: string | null;
    created_at: string;
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<RecruiterProfileResponse>
) {
  const supabase = getPooledSupabaseClient();
  const { recruiterId } = req.query;

  if (!recruiterId || typeof recruiterId !== "string") {
    return res.status(400).json({
      success: false,
      error: "Recruiter ID is required",
    });
  }

  if (req.method === "GET") {
    try {
      // Fetch public recruiter profile information
      const { data: recruiter, error } = await supabase
        .from("users")
        .select(
          `
          id,
          name,
          email,
          company,
          profile_image,
          bio,
          verification_status,
          created_at
        `
        )
        .eq("id", recruiterId)
        .eq("is_recruiter", true) // Verify this is actually a recruiter
        .single();

      if (error) {
        if (error.code === "PGRST116") {
          return res.status(404).json({
            success: false,
            error: "Recruiter not found",
          });
        }
        console.error("[Recruiter Profile API] Error fetching:", error);
        return res.status(500).json({
          success: false,
          error: error.message || "Failed to fetch recruiter profile",
        });
      }

      // Return public profile information only
      return res.status(200).json({
        success: true,
        data: {
          id: recruiter.id,
          name: recruiter.name,
          email: recruiter.email,
          company: recruiter.company,
          profile_image: recruiter.profile_image,
          bio: recruiter.bio,
          verification_status: recruiter.verification_status,
          created_at: recruiter.created_at,
        },
      });
    } catch (err: any) {
      console.error("[Recruiter Profile API] Error:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "Server error",
      });
    }
  } else {
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }
}
