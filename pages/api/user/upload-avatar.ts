import type { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { cacheInvalidation } from "@/lib/cache";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

type UploadAvatarResponse =
  | {
      success: true;
      imageUrl: string;
      message: string;
    }
  | {
      success: false;
      error: string;
    };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<UploadAvatarResponse>
) {
  if (req.method !== "POST") {
    return res
      .status(405)
      .json({ success: false, error: "Method not allowed" });
  }

  try {
    // Authenticate using token - get userId from token, not from body
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const userId = user.id;

    const { imageUrl } = req.body;

    if (!imageUrl || typeof imageUrl !== "string") {
      return res.status(400).json({
        success: false,
        error: "imageUrl is required",
      });
    }

    const supabase = getPooledSupabaseClient();

    // Update authenticated user's profile_image (userId from token)
    const { error } = await supabase
      .from("users")
      .update({ profile_image: imageUrl })
      .eq("id", userId);

    if (error) {
      console.error("[Upload Avatar API] Error updating profile image:", error);
      throw new Error(error.message || "Failed to update profile image");
    }

    // Invalidate user profile cache since profile data changed
    await cacheInvalidation.invalidateUserProfile(userId).catch((err) => {
      console.warn("[Upload Avatar API] Failed to invalidate cache:", err);
    });

    return res.status(200).json({
      success: true,
      imageUrl,
      message: "Profile image updated successfully",
    });
  } catch (err: any) {
    console.error("[Upload Avatar API] Unexpected error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}

