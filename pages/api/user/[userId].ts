import type { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { supabase } from "@/lib/supabaseClient";
import { cacheAside, CACHE_TTL, cacheValidators } from "@/lib/cache";

type GetUserResponse =
  | {
      success: true;
      user: {
        id: string;
        email: string;
        name: string;
        onboarded: boolean;
        created_at: string;
        updated_at: string | null;
        survey_completed_at: string | null;
        profile_complete: boolean;
        profile_image: string | null;
      };
    }
  | { success: false; error: string };

/**
 * GET /api/user/[userId]
 * Returns the user's data for the given userId
 * Requires authentication - user must be logged in to access this endpoint
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<GetUserResponse>
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    // Authenticate request - user must be logged in
    const authenticatedUser = await withAuth(req, res);
    if (!authenticatedUser) {
      // Error response already sent by withAuth
      return;
    }

    // Extract userId from query parameters
    const { userId } = req.query;

    // Validation
    if (!userId || typeof userId !== "string") {
      return res.status(400).json({
        success: false,
        error: "User ID is required",
      });
    }

    // Use cache-aside pattern for user data
    const userData = await cacheAside(
      'user-profile',
      userId,
      async () => {
        const { data, error: dbError } = await supabase
          .from("users")
          .select("*")
          .eq("id", userId)
          .single();

        if (dbError) {
          console.error("Supabase users table fetch error:", dbError);
          // Handle not found error
          if (dbError.code === "PGRST116") {
            throw new Error("User not found");
          }
          throw new Error(dbError.message || "Failed to fetch user data");
        }

        if (!data) {
          throw new Error("User not found");
        }

        return {
          id: data.id,
          email: data.email,
          name: data.name || "",
          onboarded: data.onboarded || false,
          created_at: data.created_at,
          updated_at: data.updated_at || null,
          survey_completed_at: data.survey_completed_at || null,
          profile_complete: data.profile_complete || false,
          profile_image: data.profile_image || null,
        };
      },
      CACHE_TTL.USER_PROFILE_SHORT,
      {
        // Validate cached user data has required fields - if not, refetch from DB
        validator: cacheValidators.isValidUser,
      }
    );

    // Return user data
    return res.status(200).json({
      success: true,
      user: userData,
    });
  } catch (err: any) {
    console.error("/api/user/[userId] error:", err);
    // Handle "User not found" error specifically
    if (err.message === "User not found") {
      return res.status(404).json({
        success: false,
        error: "User not found",
      });
    }
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}

