import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  try {
    const { userId, feedbackList } = req.body;

    // Validate input
    if (!userId) {
      return res.status(400).json({ success: false, error: "User ID is required" });
    }

    if (!feedbackList || !Array.isArray(feedbackList) || feedbackList.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: "Feedback list is required" 
      });
    }

    // Validate each feedback entry
    for (const feedback of feedbackList) {
      if (!feedback.missionId) {
        return res.status(400).json({ 
          success: false, 
          error: "Mission ID is required for each feedback entry" 
        });
      }

      if (!feedback.rating || feedback.rating < 1 || feedback.rating > 5) {
        return res.status(400).json({ 
          success: false, 
          error: `Rating must be between 1 and 5 for mission ${feedback.missionId}` 
        });
      }

      if (feedback.comment && feedback.comment.length > 500) {
        return res.status(400).json({ 
          success: false, 
          error: `Comment must be 500 characters or less for mission ${feedback.missionId}` 
        });
      }
    }

    const supabaseClient = getPooledSupabaseClient();

    // Create feedback entries for each mission with its specific rating and comment
    const feedbackEntries = feedbackList.map(feedback => ({
      user_id: userId,
      mission_id: feedback.missionId,
      rating: parseInt(feedback.rating, 10),
      comment: feedback.comment || null,
    }));

    // Insert feedback into database
    const { data, error } = await supabaseClient
      .from("pre_generation_feedback")
      .insert(feedbackEntries)
      .select();

    if (error) {
      console.error("[Pre-Gen Feedback API] Error inserting feedback:", error);
      return res.status(500).json({ 
        success: false, 
        error: "Failed to save feedback" 
      });
    }

    console.log("[Pre-Gen Feedback API] Feedback saved successfully:", {
      userId,
      missionCount: feedbackList.length,
      ratings: feedbackList.map(f => f.rating),
    });

    return res.status(201).json({ 
      success: true, 
      data,
      message: `Feedback submitted successfully for ${feedbackList.length} mission(s)` 
    });
  } catch (error) {
    console.error("[Pre-Gen Feedback API] Unexpected error:", error);
    return res.status(500).json({ 
      success: false, 
      error: "Internal server error" 
    });
  }
}
