import type { NextApiRequest, NextApiResponse } from "next";
import { supabase, USE_DUMMY } from "@/lib/supabaseClient";
import { demoCandidates } from "@/data/demoCandidates";

type CandidateMissionsResponse =
  | {
      success: true;
      count: number;
    }
  | { success: false; error: string };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CandidateMissionsResponse>
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== "string") {
      return res.status(400).json({
        success: false,
        error: "User ID is required",
      });
    }

    // Handle dummy mode - check for demo candidates
    if (USE_DUMMY) {
      // Check if this is a demo candidate
      if (userId.startsWith("demo_")) {
        const demoCandidate = demoCandidates.find(c => c.id === userId);
        if (demoCandidate) {
          return res.status(200).json({
            success: true,
            count: demoCandidate.missionsCompleted || 0,
          });
        }
      }
      
      // Fallback for other dummy requests
      return res.status(200).json({
        success: true,
        count: 3,
      });
    }

    // Fetch V1 completed missions count
    const { count: v1Count, error: v1Error } = await supabase
      .from("user_mission")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .in("status", ["completed", "graded"]);

    if (v1Error) {
      console.error("Error fetching V1 completed missions:", v1Error);
    }

    // Fetch V2 completed missions count (status 'passed' or 'failed')
    const { count: v2Count, error: v2Error } = await supabase
      .from("mutated_missions")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .in("status", ["passed", "failed"]);

    if (v2Error) {
      console.error("Error fetching V2 completed missions:", v2Error);
    }

    // Fetch V3 completed problems count (status 'completed')
    const { count: v3ProblemsCount, error: v3ProblemsError } = await supabase
      .from("v3_generated_problems")
      .select("*", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "completed");

    if (v3ProblemsError) {
      console.error("Error fetching V3 completed problems:", v3ProblemsError);
    }

    // Fetch V3 submissions to count unique missions with submissions
    const { data: v3SubmissionsData, error: v3SubmissionsError } = await supabase
      .from("v3_submissions")
      .select("mission_id")
      .eq("user_id", userId);

    if (v3SubmissionsError) {
      console.error("Error fetching V3 submissions:", v3SubmissionsError);
    }

    // Count unique V3 mission IDs from submissions
    const uniqueV3Missions = new Set((v3SubmissionsData || []).map(s => s.mission_id));
    const v3SubmissionsCount = uniqueV3Missions.size;

    // Use the higher count between v3_generated_problems completed and v3_submissions
    // to avoid double counting (a completed problem likely has a submission)
    const v3Count = Math.max(v3ProblemsCount || 0, v3SubmissionsCount);

    const totalCount = (v1Count || 0) + (v2Count || 0) + v3Count;

    return res.status(200).json({
      success: true,
      count: totalCount,
    });
  } catch (err: any) {
    console.error("/api/recruiter/candidate-missions error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}

