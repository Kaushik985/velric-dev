import type { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { cacheInvalidation } from "@/lib/cache";
import { sendSuccess, handleApiError, validateMethod } from "@/lib/apiResponse";

/**
 * PATCH /api/user/profile
 * Update authenticated user's profile (name, location, bio, skills).
 * Body: { name?, location?, bio?, skills? (string[]) }
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!validateMethod(req, res, ["PATCH"])) return;

  try {
    const user = await withAuth(req, res);
    if (!user) return;

    const body = req.body || {};
    const { name, location, bio, skills } = body;

    const updates: Record<string, unknown> = {};
    if (typeof name === "string") updates.name = name.trim() || null;
    if (typeof location === "string") updates.location = location.trim() || null;
    if (typeof bio === "string") updates.bio = bio.trim() || null;
    if (Array.isArray(skills)) {
      updates.tools_skills = skills.filter((s): s is string => typeof s === "string").map((s) => s.trim()).filter(Boolean);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, error: "No valid fields to update" });
    }

    const supabase = getPooledSupabaseClient();
    const { error } = await supabase
      .from("users")
      .update(updates)
      .eq("id", user.id);

    if (error) {
      console.error("[Profile API] Update error:", error);
      throw new Error(error.message || "Failed to update profile");
    }

    await cacheInvalidation.invalidateUserProfile(user.id).catch((err) => {
      console.warn("[Profile API] Cache invalidation failed:", err);
    });

    sendSuccess(res, undefined, 200, undefined, { updated: true });
  } catch (err: unknown) {
    handleApiError(res, err, "Failed to update profile");
  }
}
