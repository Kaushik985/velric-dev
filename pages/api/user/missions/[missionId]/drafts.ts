import type { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

type Data = {
  success: boolean;
  drafts?: {
    task1: string;
    task2: string;
    task3: string;
    task4: string;
  };
  error?: string;
};

/**
 * API endpoint to get saved non-tech mission task drafts
 * This endpoint retrieves task responses to restore user progress
 * 
 * GET /api/user/missions/[missionId]/drafts
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Data>
) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  // Authenticate using token
  const user = await withAuth(req, res);
  if (!user) {
    return; // Error response already sent by withAuth
  }

  const userId = user.id;
  const { missionId } = req.query as { missionId?: string };

  if (!missionId) {
    return res.status(400).json({ success: false, error: "Missing missionId" });
  }

  try {
    const supabase = getPooledSupabaseClient();
    const missionIdInt = parseInt(missionId, 10);

    if (isNaN(missionIdInt)) {
      return res.status(400).json({ success: false, error: "Invalid missionId format" });
    }

    // Fetch the user_mission record
    const { data: mission, error } = await supabase
      .from("user_mission")
      .select("submission_text, task_two, task_three, task_four, status")
      .eq("user_id", userId)
      .eq("mission_id", missionIdInt)
      .single();

    if (error && error.code !== "PGRST116") {
      console.error("[GetDrafts] Error fetching mission:", error);
      return res.status(500).json({ success: false, error: "Failed to fetch drafts" });
    }

    if (!mission) {
      // No draft exists yet - return empty drafts
      return res.status(200).json({
        success: true,
        drafts: {
          task1: "",
          task2: "",
          task3: "",
          task4: "",
        },
      });
    }

    // Return saved drafts
    return res.status(200).json({
      success: true,
      drafts: {
        task1: mission.submission_text || "",
        task2: mission.task_two || "",
        task3: mission.task_three || "",
        task4: mission.task_four || "",
      },
    });
  } catch (error: any) {
    console.error("[GetDrafts] Unexpected error:", error);
    return res.status(500).json({ success: false, error: "Internal server error" });
  }
}
