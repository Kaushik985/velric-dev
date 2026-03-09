// pages/api/missions/feedback.ts
import { NextApiRequest, NextApiResponse } from "next";
import { supabase } from "@/lib/supabaseClient";

interface FeedbackItem {
  missionId: string;
  rating: number;
  comment: string;
}

interface ApiResponse {
  success: boolean;
  error?: string;
  savedCount?: number;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ApiResponse>
) {
  if (req.method !== "POST") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { feedbackList, userId } = req.body;

    if (!feedbackList || !Array.isArray(feedbackList) || feedbackList.length === 0) {
      return res.status(400).json({
        success: false,
        error: "Invalid feedback list",
      });
    }

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: "User ID is required",
      });
    }

    // Save each feedback item to the pre_generation_feedback table
    // user_id is varchar (accepts UUID strings)
    // mission_id is bigint (numeric ID from missions table), or null for generated missions
    const feedbackToInsert = feedbackList.map((feedback: FeedbackItem) => {
      // Try to parse missionId as a number; if it fails, set to null
      let missionId: number | null = null;
      if (feedback.missionId) {
        const parsed = parseInt(feedback.missionId, 10);
        if (!isNaN(parsed)) {
          missionId = parsed;
        }
      }

      return {
        user_id: userId,  // VARCHAR - accepts UUID string
        mission_id: missionId,  // BIGINT - numeric ID or null
        rating: feedback.rating,
        comment: feedback.comment || null,
        created_at: new Date().toISOString(),
      };
    });

    console.log('[Feedback Save] Inserting feedback:', feedbackToInsert);

    const { data, error } = await supabase
      .from("pre_generation_feedback")
      .insert(feedbackToInsert)
      .select();

    if (error) {
      console.error("[Feedback Save] Supabase error:", error);
      return res.status(500).json({
        success: false,
        error: `Failed to save feedback: ${error.message}`,
      });
    }

    console.log(`[Feedback Save] Successfully saved ${data?.length || 0} feedback items for user: ${userId}`);

    return res.status(200).json({
      success: true,
      savedCount: data?.length || feedbackList.length,
    });
  } catch (error) {
    console.error("[Feedback Save] Error:", error);
    return res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
}
