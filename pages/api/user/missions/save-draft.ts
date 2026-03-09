import type { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

type Data = {
  success: boolean;
  error?: string;
};

/**
 * API endpoint to save non-tech mission task drafts
 * This endpoint saves task responses incrementally to prevent data loss
 * 
 * POST /api/user/missions/save-draft
 * Body: {
 *   missionId: string;
 *   taskNumber: 1 | 2 | 3 | 4;
 *   content: string;
 * }
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Data>
) {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  // Authenticate using token
  const user = await withAuth(req, res);
  if (!user) {
    return; // Error response already sent by withAuth
  }

  const userId = user.id;
  const { missionId, taskNumber, content } = req.body as {
    missionId?: string;
    taskNumber?: number;
    content?: string;
  };

  // Validate inputs
  if (!missionId) {
    return res.status(400).json({ success: false, error: "Missing missionId" });
  }

  if (!taskNumber || taskNumber < 1 || taskNumber > 4) {
    return res.status(400).json({ success: false, error: "Invalid taskNumber (must be 1-4)" });
  }

  try {
    const supabase = getPooledSupabaseClient();

    // Map task number to column name
    const columnMap: Record<number, string> = {
      1: "submission_text",
      2: "task_two",
      3: "task_three",
      4: "task_four",
    };

    const columnName = columnMap[taskNumber];
    const missionIdInt = parseInt(missionId, 10);

    if (isNaN(missionIdInt)) {
      return res.status(400).json({ success: false, error: "Invalid missionId format" });
    }

    // Check if user_mission record exists
    const { data: existingMission, error: fetchError } = await supabase
      .from("user_mission")
      .select("id, status")
      .eq("user_id", userId)
      .eq("mission_id", missionIdInt)
      .single();

    if (fetchError && fetchError.code !== "PGRST116") {
      // PGRST116 = no rows found, which is ok - we'll create
      console.error("[SaveDraft] Error fetching mission:", fetchError);
      return res.status(500).json({ success: false, error: "Failed to check mission status" });
    }

    // Prepare update payload dynamically
    const updatePayload: Record<string, any> = {
      [columnName]: content || "",
    };

    if (!existingMission) {
      // Create new user_mission record with in_progress status
      const { error: insertError } = await supabase
        .from("user_mission")
        .insert({
          user_id: userId,
          mission_id: missionIdInt,
          status: "in_progress",
          ...updatePayload,
        });

      if (insertError) {
        console.error("[SaveDraft] Error creating mission record:", insertError);
        return res.status(500).json({ success: false, error: "Failed to save draft" });
      }
    } else {
      // Update existing record
      const { error: updateError } = await supabase
        .from("user_mission")
        .update(updatePayload)
        .eq("user_id", userId)
        .eq("mission_id", missionIdInt);

      if (updateError) {
        console.error("[SaveDraft] Error updating mission:", updateError);
        return res.status(500).json({ success: false, error: "Failed to save draft" });
      }
    }

    console.log(`[SaveDraft] Saved task ${taskNumber} for mission ${missionId}, user ${userId}`);
    return res.status(200).json({ success: true });
  } catch (error: any) {
    console.error("[SaveDraft] Unexpected error:", error);
    return res.status(500).json({ success: false, error: "Internal server error" });
  }
}
