import type { NextApiRequest, NextApiResponse } from "next";
import { supabase } from "@/lib/supabaseClient";

type CandidateScheduledInterviewsResponse =
  | {
      success: true;
      interviews: Array<{
        id: string;
        candidate_id: string;
        recruiter_id: string;
        interview_type: string;
        preferred_date: string;
        start_time: string | null;
        end_time: string | null;
        status: string;
        interview_status?: string;
      }>;
    }
  | { success: false; error: string };

/**
 * GET /api/recruiter/candidate-scheduled-interviews?candidateId=...
 * Returns all scheduled/pending interviews for a candidate (across all recruiters)
 * Used to check for time conflicts when scheduling new interviews
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CandidateScheduledInterviewsResponse>
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { candidateId } = req.query;

    if (!candidateId || typeof candidateId !== "string") {
      return res.status(400).json({
        success: false,
        error: "Candidate ID is required",
      });
    }

    // Fetch all scheduled/pending interviews for this candidate
    const { data: interviews, error } = await supabase
      .from("interview_requests")
      .select("id, candidate_id, recruiter_id, interview_type, preferred_date, start_time, end_time, status, interview_status")
      .eq("candidate_id", candidateId)
      .in("status", ["pending", "accepted", "scheduled"])
      .not("start_time", "is", null)
      .not("end_time", "is", null)
      .order("preferred_date", { ascending: true });

    if (error && error.code !== "PGRST116") {
      console.error("[CANDIDATE-SCHEDULED-INTERVIEWS] Error fetching interviews:", error);
      return res.status(500).json({
        success: false,
        error: "Failed to fetch scheduled interviews",
      });
    }

    return res.status(200).json({
      success: true,
      interviews: interviews || [],
    });
  } catch (err: any) {
    console.error("[CANDIDATE-SCHEDULED-INTERVIEWS] Error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}
