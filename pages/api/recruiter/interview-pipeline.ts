import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

interface InterviewPipelineItem {
  id: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email?: string;
  interview_type: string;
  interview_date: string;
  interview_time: string;
  status: string; // pending, completed, cancelled, etc.
  interview_took_place?: boolean;
  interview_decision?: 'pass' | 'fail' | 'maybe';
  next_step_intent?: 'offer' | 'second-round' | 'reject' | 'consider-later';
  recommendation?: string;
  overall_rating?: number;
  action_taken?: string; // What action was taken after the interview
  current_stage?: number;
  next_stage?: string;
  job_title?: string;
  job_posting_id?: string;
  total_stages?: number;
  recruiter_id?: string;
  recruiter_name?: string;
  created_at: string;
  updated_at: string;
}

interface InterviewPipelineResponse {
  success: boolean;
  data?: InterviewPipelineItem[];
  total?: number;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<InterviewPipelineResponse>
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  const supabase = getPooledSupabaseClient();
  const { recruiterId, limit = "20", offset = "0", companyWide = "false" } = req.query;

  // For now, get recruiterId from query param
  // In production, this should come from authenticated session
  if (!recruiterId) {
    return res.status(400).json({
      success: false,
      error: "Recruiter ID is required",
    });
  }

  try {
    let recruiterIds: string[] = [recruiterId as string];

    // If company-wide view is requested, get all recruiters in the company
    if (companyWide === "true") {
      // First, get the company_code for the current recruiter
      const { data: recruiterData, error: recruiterError } = await supabase
        .from("users")
        .select("company_code")
        .eq("id", recruiterId)
        .single();

      if (recruiterError || !recruiterData?.company_code) {
        console.error("[Interview Pipeline API] Error fetching recruiter company:", recruiterError);
        return res.status(400).json({
          success: false,
          error: "Could not fetch recruiter company information",
        });
      }

      // Get all recruiters in the same company
      const { data: companyRecruiters, error: recruitersError } = await supabase
        .from("users")
        .select("id")
        .eq("company_code", recruiterData.company_code)
        .eq("is_recruiter", true);

      if (recruitersError) {
        console.error("[Interview Pipeline API] Error fetching company recruiters:", recruitersError);
        return res.status(400).json({
          success: false,
          error: "Could not fetch company recruiters",
        });
      }

      recruiterIds = companyRecruiters?.map((r: any) => r.id) || [recruiterId as string];
      console.log(`[Interview Pipeline API] Company-wide mode: found ${recruiterIds.length} recruiters in company`);
    }

    // Get interview requests for the recruiter(s)
    const { data: interviews, error: interviewError } = await supabase
      .from("interview_requests")
      .select(`
        id,
        candidate_id,
        recruiter_id,
        interview_type,
        preferred_date,
        preferred_time,
        start_time,
        end_time,
        status,
        interview_status,
        job_posting_id,
        current_stage,
        created_at,
        updated_at
      `)
      .in("recruiter_id", recruiterIds)
      .order("preferred_date", { ascending: false })
      .range(parseInt(offset as string), parseInt(offset as string) + parseInt(limit as string) - 1);

    if (interviewError) {
      console.error("[Interview Pipeline API] Error fetching interviews:", interviewError);
      return res.status(500).json({
        success: false,
        error: `Database error: ${interviewError.message}`,
      });
    }

    console.log(`[Interview Pipeline API] Found ${interviews?.length || 0} interviews for recruiter(s)`);

    // Get recruiter information if company-wide
    let recruitersData: any[] = [];
    let recruitersMap = new Map();
    
    if (companyWide === "true" && interviews && interviews.length > 0) {
      const uniqueRecruiterIds = [...new Set(interviews.map(i => i.recruiter_id))];
      const { data: recruiters, error: recruitersDataError } = await supabase
        .from("users")
        .select("id, name, email")
        .in("id", uniqueRecruiterIds);

      if (!recruitersDataError && recruiters) {
        recruitersData = recruiters;
        recruiters.forEach(recruiter => {
          recruitersMap.set(recruiter.id, recruiter);
        });
      }
    }

    // Get candidate information for these interviews
    let candidatesData: any[] = [];
    if (interviews && interviews.length > 0) {
      const candidateIds = [...new Set(interviews.map(i => i.candidate_id))]; // Remove duplicates
      const { data: candidates, error: candidatesError } = await supabase
        .from("users")
        .select("id, name, email")
        .in("id", candidateIds);

      if (candidatesError) {
        console.error("[Interview Pipeline API] Error fetching candidates:", candidatesError);
      } else {
        candidatesData = candidates || [];
      }
    }

    // Create candidates map for easy lookup
    const candidatesMap = new Map();
    candidatesData.forEach(candidate => {
      candidatesMap.set(candidate.id, candidate);
    });

    // Get job posting information for these interviews
    let jobPostingsData: any[] = [];
    if (interviews && interviews.length > 0) {
      const jobPostingIds = [...new Set(interviews.map(i => i.job_posting_id).filter(Boolean))];
      if (jobPostingIds.length > 0) {
        const { data: jobPostings, error: jobPostingsError } = await supabase
          .from("job_postings")
          .select("id, job_title, interview_stages, total_stages")
          .in("id", jobPostingIds);

        if (jobPostingsError) {
          console.error("[Interview Pipeline API] Error fetching job postings:", jobPostingsError);
        } else {
          jobPostingsData = jobPostings || [];
        }
      }
    }

    // Create job postings map for easy lookup
    const jobPostingsMap = new Map();
    jobPostingsData.forEach(jobPosting => {
      jobPostingsMap.set(jobPosting.id, jobPosting);
    });

    // Get feedback for these interviews
    let feedbackData: any[] = [];
    if (interviews && interviews.length > 0) {
      const interviewIds = interviews.map(i => i.id);
      const { data: feedback, error: feedbackError } = await supabase
        .from("interview_feedback")
        .select("*")
        .in("interview_request_id", interviewIds)
        .eq("submitted_by_type", "recruiter");

      if (feedbackError) {
        console.error("[Interview Pipeline API] Error fetching feedback:", feedbackError);
      } else {
        feedbackData = feedback || [];
      }
    }

    // Create feedback map for easy lookup
    const feedbackMap = new Map();
    feedbackData.forEach(feedback => {
      feedbackMap.set(feedback.interview_request_id, feedback);
    });

    // Check for actions taken (offers, rejections, second rounds)  
    const allCandidateIds = (interviews || []).map(i => i.candidate_id);

    let actionsData: any[] = [];
    if (allCandidateIds.length > 0) {
      let query = supabase
        .from("recruiter_decisions")
        .select("candidate_id, decision_type, created_at, recruiter_id")
        .in("candidate_id", allCandidateIds);

      // For company-wide, get all actions from all recruiters; for individual, just from this recruiter
      if (companyWide !== "true") {
        query = query.eq("recruiter_id", recruiterId);
      } else {
        query = query.in("recruiter_id", recruiterIds);
      }

      const { data: actions, error: actionsError } = await query
        .order("created_at", { ascending: false });

      if (actionsError) {
        console.error("[Interview Pipeline API] Error fetching actions:", actionsError);
      } else {
        actionsData = actions || [];
      }
    }

    // Create a map of latest action per candidate
    const actionsMap = new Map<string, string>();
    actionsData.forEach(action => {
      if (!actionsMap.has(action.candidate_id)) {
        actionsMap.set(action.candidate_id, action.decision_type);
      }
    });

    // Transform data to match interface
    const transformInterview = (interview: any): InterviewPipelineItem => {
      const feedback = feedbackMap.get(interview.id);
      const candidate = candidatesMap.get(interview.candidate_id);
      const jobPosting = jobPostingsMap.get(interview.job_posting_id);
      const actionTaken = actionsMap.get(interview.candidate_id);

      // Compute next stage (only if no final action taken)
      let nextStage = undefined;
      // Don't show next stage if rejection or offer already sent (process is complete)
      if (actionTaken !== "rejection" && actionTaken !== "offer" && actionTaken !== "job_offer") {
        if (jobPosting && jobPosting.interview_stages && interview.current_stage) {
          const stages: string[] = jobPosting.interview_stages;
          const currentStageIndex = interview.current_stage - 1; // current_stage is 1-based
          const nextStageIndex = currentStageIndex + 1;

          if (nextStageIndex < stages.length) {
            nextStage = stages[nextStageIndex];
          }
        }
      }

      return {
        id: interview.id,
        candidate_id: interview.candidate_id,
        candidate_name: candidate?.name || "Unknown Candidate",
        candidate_email: candidate?.email || undefined,
        interview_type: interview.interview_type,
        interview_date: interview.preferred_date,
        interview_time: interview.start_time || interview.preferred_time,
        status: getInterviewStatus(interview, feedback, actionTaken),
        interview_took_place: feedback?.interview_took_place,
        interview_decision: feedback?.interview_decision,
        next_step_intent: feedback?.next_step_intent,
        recommendation: feedback?.recommendation,
        overall_rating: feedback?.overall_rating,
        action_taken: actionTaken,
        current_stage: interview.current_stage,
        next_stage: nextStage,
        job_title: jobPosting?.job_title,
        job_posting_id: interview.job_posting_id,
        total_stages: jobPosting?.total_stages,
        recruiter_id: interview.recruiter_id,
        recruiter_name: recruitersMap.get(interview.recruiter_id)?.name || "Unknown Recruiter",
        created_at: interview.created_at,
        updated_at: interview.updated_at,
      };
    };

    const pipelineData: InterviewPipelineItem[] = (interviews || []).map(i => transformInterview(i));

    // Filter out rejected candidates and offers sent (keep only active pipeline items)
    const activePipelineData = pipelineData.filter(item => {
      // Remove if rejection or offer sent (process complete)
      if (item.action_taken === "rejection") return false;
      if (item.action_taken === "offer" || item.action_taken === "job_offer") return false;
      return true;
    });

    // Sort by date (most recent first)
    activePipelineData.sort((a, b) => new Date(b.interview_date).getTime() - new Date(a.interview_date).getTime());

    console.log(`[Interview Pipeline API] Returning ${activePipelineData.length} active pipeline items (filtered from ${pipelineData.length} total)`);

    return res.status(200).json({
      success: true,
      data: activePipelineData,
      total: activePipelineData.length,
    });

  } catch (error: any) {
    console.error("[Interview Pipeline API] Unexpected error:", error);
    return res.status(500).json({
      success: false,
      error: "Internal server error",
    });
  }
}

// Helper function to determine interview status
function getInterviewStatus(interview: any, feedback: any, actionTaken?: string): string {
  // Priority 1: Check if action has been taken (offer/rejection sent)
  if (actionTaken) {
    if (actionTaken === "rejection") {
      return "Rejected";
    } else if (actionTaken === "offer" || actionTaken === "job_offer") {
      return "Offer Sent";
    } else if (actionTaken === "second_round" || actionTaken === "second_interview") {
      return "Advanced to Next Round";
    }
  }

  // Priority 2: Check interview feedback
  if (feedback?.interview_took_place === false) {
    return "No Show";
  }

  if (feedback?.interview_took_place === true) {
    if (feedback.interview_decision) {
      return "Decision Made";
    }
    return "Completed - Pending Decision";
  }

  // Priority 3: Check interview status
  if (interview.interview_status === "completed") {
    return "Pending Feedback";
  }

  if (interview.status === "accepted" || interview.interview_status === "scheduled") {
    const interviewDate = new Date(interview.preferred_date);
    const now = new Date();

    if (interviewDate < now) {
      return "Pending Feedback";
    }
    return "Scheduled";
  }

  if (interview.status === "pending") {
    return "Pending Response";
  }

  return interview.status || "Unknown";
}