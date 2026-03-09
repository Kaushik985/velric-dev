// pages/api/missions/[id]/feedback.ts
import { NextApiRequest, NextApiResponse } from "next";
import { supabase } from "@/lib/supabaseClient";

interface ApiResponse {
  exists: boolean;
  feedbackCount?: number;
  error?: string;
  success: boolean;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ApiResponse>
) {
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
      exists: false,
    });
  }

  try {
    const { id, userId } = req.query;

    if (typeof id !== "string") {
      return res.status(400).json({
        success: false,
        error: "Invalid mission ID",
        exists: false,
      });
    }

    // Convert mission ID to number since mission_id is bigint in the table
    const numericMissionId = parseInt(id, 10);
    
    // Build the query - check for feedback by mission_id and optionally by user_id
    let query = supabase
      .from("pre_generation_feedback")
      .select("*", { count: "exact" });

    // If mission_id is numeric, query by it
    if (!isNaN(numericMissionId)) {
      query = query.eq("mission_id", numericMissionId);
      console.log(`[Feedback Check] Checking by numeric mission_id: ${numericMissionId}`);
    } else {
      // If not numeric, mission might have null mission_id in DB, so check by user_id and created_at
      if (typeof userId === "string") {
        query = query.eq("user_id", userId);
        console.log(`[Feedback Check] Checking by user_id: ${userId}`);
      } else {
        console.log(`[Feedback Check] Cannot check - invalid mission ID and no user_id`);
        return res.status(200).json({
          success: true,
          exists: false,
          feedbackCount: 0,
        });
      }
    }

    const { data, error, count } = await query.limit(1);

    if (error) {
      console.error("[Feedback Check] Supabase error:", error);
      return res.status(500).json({
        success: false,
        error: "Failed to check feedback",
        exists: false,
      });
    }

    const exists = (count || 0) > 0;
    console.log(`[Feedback Check] Mission: ${id} (numeric: ${numericMissionId}), Exists: ${exists}, Count: ${count}`);

    return res.status(200).json({
      success: true,
      exists,
      feedbackCount: count || 0,
    });
  } catch (error) {
    console.error("[Feedback Check] Error:", error);
    return res.status(500).json({
      success: false,
      error: "Internal server error",
      exists: false,
    });
  }
}
