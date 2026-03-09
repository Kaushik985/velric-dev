import type { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const supabase = getPooledSupabaseClient();
    const { candidateId, jobPostingId } = req.query;

    // Validate required parameters
    if (!candidateId || typeof candidateId !== 'string') {
      return res.status(400).json({ success: false, error: 'candidateId is required' });
    }

    if (!jobPostingId || typeof jobPostingId !== 'string') {
      return res.status(400).json({ success: false, error: 'jobPostingId is required' });
    }

    // 1. Fetch candidate basic info
    const { data: candidate, error: candidateError } = await supabase
      .from('users')
      .select('id, name, email')
      .eq('id', candidateId)
      .single();

    if (candidateError || !candidate) {
      return res.status(404).json({
        success: false,
        error: 'Candidate not found'
      });
    }

    // 2. Fetch job posting with stages
    const { data: jobPosting, error: jobError } = await supabase
      .from('job_postings')
      .select('id, job_title, department, interview_stages, total_stages, created_by_recruiter_id')
      .eq('id', jobPostingId)
      .single();

    if (jobError || !jobPosting) {
      return res.status(404).json({
        success: false,
        error: 'Job posting not found'
      });
    }

    // 3. Fetch ALL interview_requests for this candidate+job
    const { data: interviewRequests, error: interviewsError } = await supabase
      .from('interview_requests')
      .select(`
        id,
        candidate_id,
        recruiter_id,
        interview_type,
        current_stage,
        stage_name,
        is_final_stage,
        scheduled_datetime,
        interview_status,
        preferred_date,
        preferred_time,
        google_meet_link,
        created_at,
        updated_at
      `)
      .eq('candidate_id', candidateId)
      .eq('job_posting_id', jobPostingId)
      .order('current_stage', { ascending: true });

    if (interviewsError) {
      console.error('Error fetching interviews:', interviewsError);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch interview requests'
      });
    }

    // 4. For each interview, fetch associated feedback (recruiter + candidate)
    const interviewsWithFeedback = await Promise.all(
      (interviewRequests || []).map(async (interview) => {
        // Fetch recruiter feedback
        const { data: recruiterFeedback } = await supabase
          .from('interview_feedback')
          .select('*')
          .eq('interview_request_id', interview.id)
          .eq('submitted_by_type', 'recruiter')
          .single();

        // Fetch candidate feedback
        const { data: candidateFeedback } = await supabase
          .from('interview_feedback')
          .select('*')
          .eq('interview_request_id', interview.id)
          .eq('submitted_by_type', 'candidate')
          .single();

        return {
          ...interview,
          recruiterFeedback: recruiterFeedback || null,
          candidateFeedback: candidateFeedback || null,
        };
      })
    );

    // 5. Compute decision-making eligibility and progress
    const stages: string[] = jobPosting.interview_stages || [];
    const totalStages = jobPosting.total_stages || stages.length;

    // Only count interviews as completed if they actually took place
    const completedInterviews = interviewsWithFeedback.filter(
      (interview) => {
        // If interview has recruiter feedback, check if it actually took place
        if (interview.recruiterFeedback !== null) {
          return interview.recruiterFeedback.interview_took_place === true;
        }
        // Otherwise, only count if status is completed
        return interview.interview_status === 'completed';
      }
    );

    const completedStages = completedInterviews.length;
    const allStagesComplete = completedStages >= totalStages;

    // Get the latest interview
    const latestInterview = interviewsWithFeedback[interviewsWithFeedback.length - 1] || null;
    const currentStage = latestInterview?.current_stage || 0;

    // Determine if recruiter can make decision
    // Can make decision if latest interview has recruiter feedback submitted
    // Candidate feedback is optional and doesn't block recruiter decisions
    const canMakeDecision = latestInterview
      ? (latestInterview.recruiterFeedback !== null)
      : false;

    // Determine next stage info
    const nextStageIndex = currentStage; // currentStage is 1-based, array is 0-based
    const hasNextStage = nextStageIndex < stages.length;
    const nextStageName = hasNextStage ? stages[nextStageIndex] : null;

    // Check if any decision has been made (by any recruiter for this candidate)
    const { data: decisions } = await supabase
      .from('recruiter_decisions')
      .select('decision_type, created_at')
      .eq('candidate_id', candidateId)
      .in('decision_type', ['offer', 'reject'])
      .order('created_at', { ascending: false })
      .limit(1);

    const latestDecision = decisions && decisions.length > 0 ? decisions[0] : null;

    return res.status(200).json({
      success: true,
      data: {
        candidate,
        jobPosting: {
          id: jobPosting.id,
          job_title: jobPosting.job_title,
          department: jobPosting.department,
          interview_stages: jobPosting.interview_stages,
          total_stages: jobPosting.total_stages,
        },
        interviews: interviewsWithFeedback,
        currentStage,
        completedStages,
        totalStages,
        allStagesComplete,
        canMakeDecision,
        nextStageName,
        hasNextStage,
        latestDecision,
      },
    });
  } catch (error) {
    console.error('Interview overview API error:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
}
