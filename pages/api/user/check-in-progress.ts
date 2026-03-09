import type { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

type Data = {
  success: boolean;
  hasInProgress: boolean;
  mission?: any;
  error?: string;
};

/**
 * GET /api/user/check-in-progress
 * Checks if user has any in_progress missions in both V1 (user_mission) and V2 (mission_submissions) tables
 * 
 * Headers:
 *   Authorization: Bearer <token>
 * 
 * Returns:
 *   hasInProgress: boolean - true if user has any in_progress missions
 *   mission: object - details of the in_progress mission if found
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Data>
) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, hasInProgress: false, error: "Method not allowed" });
  }

  try {
    // Authenticate using token
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const supabaseClient = getPooledSupabaseClient();
    const userId = user.id;

    // Check V1: user_mission table for in_progress status
    const { data: userMissionData, error: userMissionError } = await supabaseClient
      .from("user_mission")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "in_progress")
      .limit(1);

    if (userMissionData && userMissionData.length > 0) {
      console.log("[Check In Progress] Found in_progress mission in user_mission table:", userMissionData[0]);
      return res.status(200).json({
        success: true,
        hasInProgress: true,
        mission: {
          table: "user_mission",
          data: userMissionData[0],
        },
      });
    }

    // Check V2: mission_submissions table for in_progress status
    const { data: submissionData, error: submissionError } = await supabaseClient
      .from("mission_submissions")
      .select("*")
      .eq("user_id", userId)
      .eq("status", "in_progress")
      .limit(1);

    if (submissionData && submissionData.length > 0) {
      console.log("[Check In Progress] Found in_progress mission in mission_submissions table:", submissionData[0]);
      return res.status(200).json({
        success: true,
        hasInProgress: true,
        mission: {
          table: "mission_submissions",
          data: submissionData[0],
        },
      });
    }

    // No in-progress missions found in either table
    console.log("[Check In Progress] No in_progress missions found for user:", userId);
    return res.status(200).json({
      success: true,
      hasInProgress: false,
    });
  } catch (err: any) {
    console.error("[Check In Progress] Error:", err);
    return res.status(500).json({
      success: false,
      hasInProgress: false,
      error: err?.message || "Internal server error",
    });
  }
}
