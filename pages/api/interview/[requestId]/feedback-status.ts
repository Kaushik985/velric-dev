import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

interface FeedbackStatusResponse {
  success: boolean;
  data?: {
    canSubmit: boolean;
    hasSubmitted: boolean;
    reason?: string;
    interviewRequest?: any;
    recruiterFeedback?: any;
    candidateFeedback?: any;
    canMakeDecision?: boolean; // For recruiters who submitted feedback but haven't made final action
    nextStage?: string | null;
    hasNextStage?: boolean;
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<FeedbackStatusResponse>
) {
  const supabase = getPooledSupabaseClient();
  const { requestId } = req.query;
  const { userId } = req.query;

  if (!requestId || typeof requestId !== "string") {
    return res.status(400).json({
      success: false,
      error: "Interview request ID is required",
    });
  }

  if (!userId || typeof userId !== "string") {
    return res.status(400).json({
      success: false,
      error: "User ID is required",
    });
  }

  if (req.method === "GET") {
    try {
      // Fetch the interview request with candidate, recruiter, and job posting details
      const { data: interviewRequest, error: fetchError} = await supabase
        .from("interview_requests")
        .select(`
          *,
          candidate:users!interview_requests_candidate_id_fkey(id, name, email),
          recruiter:users!interview_requests_recruiter_id_fkey(id, name, email),
          job_posting:job_postings!job_posting_id(id, job_title, department, total_stages)
        `)
        .eq("id", requestId)
        .single();

      if (fetchError || !interviewRequest) {
        return res.status(404).json({
          success: false,
          error: "Interview request not found",
        });
      }

      // Verify user is part of this interview
      if (
        interviewRequest.recruiter_id !== userId &&
        interviewRequest.candidate_id !== userId
      ) {
        return res.status(403).json({
          success: false,
          error: "You are not authorized to view this interview",
        });
      }

      // Fetch ALL feedback for this interview (both recruiter and candidate)
      const { data: allFeedback, error: feedbackError } = await supabase
        .from("interview_feedback")
        .select("*")
        .eq("interview_request_id", requestId);

      if (feedbackError) {
        console.error("[Feedback Status API] Error fetching feedback:", feedbackError);
        return res.status(500).json({
          success: false,
          error: "Failed to fetch feedback",
        });
      }

      const recruiterFeedback = allFeedback?.find(f => f.submitted_by_type === 'recruiter');
      const candidateFeedback = allFeedback?.find(f => f.submitted_by_type === 'candidate');
      const userIsRecruiter = interviewRequest.recruiter_id === userId;
      const hasSubmitted = allFeedback?.some(f => f.submitted_by_user_id === userId);

      // Fetch next stage if this is a recruiter viewing
      let nextStageInfo = { hasNextStage: false, nextStageName: null };
      if (userIsRecruiter && interviewRequest.job_posting_id) {
        try {
          const { data: jobPosting } = await supabase
            .from("job_postings")
            .select("interview_stages, total_stages")
            .eq("id", interviewRequest.job_posting_id)
            .single();

          if (jobPosting?.interview_stages && interviewRequest.current_stage) {
            const stages = jobPosting.interview_stages;
            const currentStageIndex = interviewRequest.current_stage - 1;
            const nextStageIndex = currentStageIndex + 1;

            if (nextStageIndex < stages.length) {
              nextStageInfo = {
                hasNextStage: true,
                nextStageName: stages[nextStageIndex],
              };
            }
          }
        } catch (err) {
          console.error("[Feedback Status API] Error fetching next stage:", err);
        }
      }

      // Check if next stage interview already exists
      let nextStageInterviewScheduled = null;
      if (userIsRecruiter && interviewRequest.job_posting_id && interviewRequest.current_stage) {
        const { data: nextInterview } = await supabase
          .from("interview_requests")
          .select("id, current_stage, stage_name, scheduled_start_time, status")
          .eq("candidate_id", interviewRequest.candidate_id)
          .eq("job_posting_id", interviewRequest.job_posting_id)
          .gt("current_stage", interviewRequest.current_stage)
          .order("current_stage", { ascending: true })
          .limit(1)
          .maybeSingle();

        if (nextInterview) {
          nextStageInterviewScheduled = {
            id: nextInterview.id,
            stageName: nextInterview.stage_name,
            scheduledTime: nextInterview.scheduled_start_time,
            status: nextInterview.status,
          };
        }
      }

      // Check if offer or rejection has been sent
      let actionTaken = null;
      if (userIsRecruiter) {
        const { data: decision } = await supabase
          .from("recruiter_decisions")
          .select("decision_type, created_at")
          .eq("recruiter_id", interviewRequest.recruiter_id)
          .eq("candidate_id", interviewRequest.candidate_id)
          .in("decision_type", ["offer", "reject"])
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (decision) {
          actionTaken = {
            type: decision.decision_type,
            sentAt: decision.created_at,
          };
        }
      }

      // If user has already submitted feedback, return feedback view
      if (hasSubmitted) {
        // Check if recruiter can make a decision (submitted feedback but no next_step_intent yet)
        const canMakeDecision = userIsRecruiter
          && recruiterFeedback
          && !recruiterFeedback.next_step_intent
          && !nextStageInterviewScheduled
          && !actionTaken;

        return res.status(200).json({
          success: true,
          data: {
            canSubmit: false,
            hasSubmitted: true,
            reason: "Feedback already submitted",
            interviewRequest,
            recruiterFeedback,
            candidateFeedback,
            canMakeDecision,
            nextStage: nextStageInfo.nextStageName,
            hasNextStage: nextStageInfo.hasNextStage,
            nextStageInterviewScheduled,
            actionTaken,
          },
        });
      }

      // Check if interview has passed scheduled time
      if (interviewRequest.scheduled_end_time) {
        const endTime = new Date(interviewRequest.scheduled_end_time);
        const now = new Date();

        // Allow feedback submission 15 minutes before scheduled end time
        const fifteenMinutes = 15 * 60 * 1000;
        const allowSubmitFrom = new Date(endTime.getTime() - fifteenMinutes);

        if (now < allowSubmitFrom) {
          return res.status(200).json({
            success: true,
            data: {
              canSubmit: false,
              hasSubmitted: false,
              reason: "Interview has not ended yet",
              interviewRequest,
            },
          });
        }
      }

      // Can submit feedback
      return res.status(200).json({
        success: true,
        data: {
          canSubmit: true,
          hasSubmitted: false,
          interviewRequest,
        },
      });
    } catch (err: any) {
      console.error("[Feedback Status API] Error:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "Server error",
      });
    }
  } else {
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }
}
