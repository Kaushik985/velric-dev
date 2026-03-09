import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

interface BatchStatusResponse {
  success: boolean;
  data?: {
    interviews: { [candidateId: string]: any[] };
    eligibility: { [candidateId: string]: { canSchedule: boolean; reason?: string } };
    permissions: { [candidateId: string]: any };
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<BatchStatusResponse>
) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { recruiterId, candidateIds, candidatesData } = req.body;

    if (!recruiterId || !candidateIds || !Array.isArray(candidateIds)) {
      return res.status(400).json({
        success: false,
        error: "recruiterId and candidateIds (array) are required",
      });
    }

    // candidatesData is optional but recommended for better performance
    // Format: { [candidateId]: { velricScore: number, missionsCompleted: number } }

    if (candidateIds.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          interviews: {},
          eligibility: {},
          permissions: {},
        },
      });
    }

    const supabase = getPooledSupabaseClient();

    // Fetch all active interviews for these candidates in ONE query
    // JOIN with job_postings to get job details
    // Exclude no-show interviews (both "no-show" and "no-show-both")
    const { data: interviews, error: interviewsError } = await supabase
      .from("interview_requests")
      .select(`
        *,
        job_posting:job_postings!job_posting_id (
          id,
          job_title,
          department,
          location,
          employment_type,
          salary_range
        )
      `)
      .eq("recruiter_id", recruiterId)
      .in("candidate_id", candidateIds)
      .in("status", ["pending", "accepted", "scheduled", "in-progress", "awaiting-feedback"])
      .not("interview_status", "in", '("no-show","no-show-both")');

    if (interviewsError) {
      console.error("[Batch Status] Error fetching interviews:", interviewsError);
      return res.status(500).json({
        success: false,
        error: "Failed to fetch interview status",
      });
    }

    // Fetch feedback for all interviews to check for no-shows
    const interviewIds = (interviews || []).map((i) => i.id);
    let feedbackMap: { [interviewId: string]: any } = {};

    if (interviewIds.length > 0) {
      const { data: feedbackData, error: feedbackError } = await supabase
        .from("interview_feedback")
        .select("interview_request_id, interview_took_place")
        .in("interview_request_id", interviewIds)
        .eq("submitted_by_type", "recruiter");

      if (!feedbackError && feedbackData) {
        feedbackData.forEach((feedback) => {
          feedbackMap[feedback.interview_request_id] = feedback;
        });
      }
    }

    // Build data structures
    const interviewsMap: { [candidateId: string]: any[] } = {};
    const eligibilityMap: { [candidateId: string]: { canSchedule: boolean; reason?: string } } = {};
    const permissionsMap: { [candidateId: string]: any } = {};

    // Group interviews by candidate, filtering out no-shows
    (interviews || []).forEach((interview) => {
      const candidateId = interview.candidate_id;
      const feedback = feedbackMap[interview.id];

      // Skip interviews that didn't take place (no-shows)
      if (feedback && feedback.interview_took_place === false) {
        return;
      }

      if (!interviewsMap[candidateId]) {
        interviewsMap[candidateId] = [];
      }
      interviewsMap[candidateId].push(interview);
    });

    // Fetch completed interviews for all candidates in ONE query
    const { data: completedInterviews, error: completedError } = await supabase
      .from("interview_completion_tracking")
      .select("*")
      .eq("recruiter_id", recruiterId)
      .in("candidate_id", candidateIds)
      .eq("completion_status", "completed");

    if (completedError) {
      console.error("[Batch Status] Error fetching completed interviews:", completedError);
      // Continue anyway - permissions will default to false
    }

    // Group completed interviews by candidate
    const completedInterviewsMap: { [candidateId: string]: any[] } = {};
    (completedInterviews || []).forEach((completed) => {
      const candidateId = completed.candidate_id;
      if (!completedInterviewsMap[candidateId]) {
        completedInterviewsMap[candidateId] = [];
      }
      completedInterviewsMap[candidateId].push(completed);
    });

    // Determine eligibility and permissions for each candidate
    candidateIds.forEach((candidateId) => {
      const candidateInterviews = interviewsMap[candidateId] || [];
      const candidateCompletedInterviews = completedInterviewsMap[candidateId] || [];
      const candidateInfo = candidatesData?.[candidateId];

      const velricScore = candidateInfo?.velricScore ?? 0;
      const missionsCompleted = candidateInfo?.missionsCompleted ?? 0;

      // Check scheduling eligibility
      if (candidateInterviews.length > 0) {
        // Has pending/active interviews
        eligibilityMap[candidateId] = {
          canSchedule: false,
          reason: `You have ${candidateInterviews.length} pending interview request(s) with this candidate`,
        };
      } else if (missionsCompleted === 0) {
        // No missions completed
        eligibilityMap[candidateId] = {
          canSchedule: false,
          reason: "Candidate has not completed any missions yet",
        };
      } else if (velricScore === 0) {
        // No Velric score
        eligibilityMap[candidateId] = {
          canSchedule: false,
          reason: "Candidate has 0 Velric score. They need to complete missions to get a score.",
        };
      } else {
        // Eligible
        eligibilityMap[candidateId] = {
          canSchedule: true,
        };
      }

      // Determine action permissions based on COMPLETED interviews (not pending)
      const completedCount = candidateCompletedInterviews.length;
      const pendingCount = candidateInterviews.length;
      const round1Completed = candidateCompletedInterviews.some((i) => i.round_number === 1);

      // CORRECT LOGIC: Check COMPLETED interviews
      const canSendOffer = completedCount >= 1;
      const canSendRejection = pendingCount === 0;
      const canRequestSecondRound = round1Completed;

      permissionsMap[candidateId] = {
        canSendOffer,
        canSendRejection,
        canRequestSecondRound,
        reasons: {
          offer: !canSendOffer
            ? "You must complete at least one interview before sending an offer"
            : undefined,
          rejection: !canSendRejection
            ? `You have ${pendingCount} pending interview(s). Complete or cancel them before sending a rejection`
            : undefined,
          secondRound: !canRequestSecondRound
            ? "You must complete the first interview round before requesting a second round"
            : undefined,
        },
      };
    });

    return res.status(200).json({
      success: true,
      data: {
        interviews: interviewsMap,
        eligibility: eligibilityMap,
        permissions: permissionsMap,
      },
    });
  } catch (err: any) {
    console.error("[Batch Status] Error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Server error",
    });
  }
}
