import type { NextApiRequest, NextApiResponse } from 'next';
import { computeNextStage } from '@/lib/interviewStages';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { transitionCandidateStatus } from '@/lib/status/statusService';

type ScheduleSmartRequest = {
  recruiterId: string;
  candidateId: string;
  jobPostingId: string;
  preferred_date?: string;
  preferred_time?: string;
  override_stage_index?: number; // optional 0-based index to force a stage
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const body = req.body as ScheduleSmartRequest;

  if (!body || !body.recruiterId || !body.candidateId || !body.jobPostingId) {
    return res.status(400).json({ success: false, error: 'Missing required fields' });
  }

  try {
    const supabase = getPooledSupabaseClient();

    // Fetch recruiter email
    const { data: recruiterData, error: recruiterError } = await supabase
      .from("users")
      .select("email")
      .eq("id", body.recruiterId)
      .single();

    if (recruiterError) {
      console.error('[schedule-smart] recruiter fetch error', recruiterError);
      return res.status(500).json({ success: false, error: 'Failed to fetch recruiter information' });
    }

    const recruiterEmail = recruiterData?.email;

    // Helper function to extract email domain
    const getEmailDomain = (email: string): string => {
      const parts = email.split('@');
      return parts.length > 1 ? parts[1].toLowerCase() : '';
    };

    const currentRecruiterDomain = getEmailDomain(recruiterEmail || '');

    // Check if candidate has already received an interview request from same organization
    if (currentRecruiterDomain) {
      const { data: existingRequests, error: checkError } = await supabase
        .from('interview_requests')
        .select('recruiter_email, recruiter_id, created_at')
        .eq('candidate_id', body.candidateId)
        .neq('recruiter_id', body.recruiterId) // Exclude current recruiter
        .in('status', ['pending', 'accepted', 'scheduled'])
        .limit(10);

      if (checkError && checkError.code !== 'PGRST116') {
        console.error('[schedule-smart] error checking existing requests:', checkError);
      } else if (existingRequests && existingRequests.length > 0) {
        // Check if any existing request is from same domain and within 30 days
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        
        for (const existing of existingRequests) {
          const existingDomain = getEmailDomain(existing.recruiter_email || '');
          if (existingDomain && existingDomain === currentRecruiterDomain) {
            const existingRequestDate = new Date(existing.created_at);
            
            // Check if the existing request is within the last 30 days
            if (existingRequestDate > thirtyDaysAgo) {
              // Calculate remaining days
              const timeElapsed = Date.now() - existingRequestDate.getTime();
              const daysElapsed = Math.floor(timeElapsed / (24 * 60 * 60 * 1000));
              const remainingDays = 30 - daysElapsed;
              
              console.log(`[schedule-smart] Duplicate organization request detected for candidate ${body.candidateId}, created on ${existing.created_at}. Remaining days: ${remainingDays}`);
              return res.status(409).json({
                success: false,
                error: `This candidate has already been sent an interview request by another recruiter from your organization. You can send the request after ${remainingDays} day(s).`,
                isDuplicateDomain: true,
                existingRecruiterEmail: existing.recruiter_email,
                existingRequestDate: existing.created_at,
                remainingDays: remainingDays,
              });
            } else {
              // Request is older than 30 days, allow new request
              console.log(`[schedule-smart] Previous organization request is older than 30 days (${existing.created_at}), allowing new request`);
            }
          }
        }
      }
    }

    // Compute next stage
    const stageResult = await computeNextStage(body.candidateId, body.jobPostingId);

    if ((stageResult as any).error) {
      return res.status(404).json({ success: false, error: 'Job not found or no stages configured' });
    }

    let stageIndex = (stageResult as any).nextStageIndex as number;
    let stageName = (stageResult as any).nextStageName as string | null;
    let isFinal = (stageResult as any).isFinal as boolean;

    // If override provided, use it
    if (body.override_stage_index !== undefined && Number.isInteger(body.override_stage_index)) {
      stageIndex = body.override_stage_index;
      // fetch job to get stage name
      const { data: job } = await supabase.from('job_postings').select('interview_stages').eq('id', body.jobPostingId).single();
      stageName = (job?.interview_stages && job.interview_stages[stageIndex]) || stageName;
      isFinal = !!job && stageIndex === (job.interview_stages?.length || 1) - 1;
    }

    const newInterview = {
      recruiter_id: body.recruiterId,
      recruiter_email: recruiterEmail, // Add recruiter email as foreign key
      candidate_id: body.candidateId,
      job_posting_id: body.jobPostingId,
      preferred_date: body.preferred_date || null,
      preferred_time: body.preferred_time || null,
      status: 'scheduled',
      current_stage: stageIndex + 1,
      stage_name: stageName,
      is_final_stage: isFinal,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const { data: inserted, error: insertError } = await supabase.from('interview_requests').insert(newInterview).select().single();

    if (insertError) {
      console.error('[schedule-smart] insert error', insertError);
      return res.status(500).json({ success: false, error: 'Failed to create interview request' });
    }

    // Update candidate_job_progress table (upsert)
    // Upsert progress: onConflict expects a comma-separated string of columns
    const { data: progress, error: progressError } = await supabase
      .from('candidate_job_progress')
      .upsert(
        {
          candidate_id: body.candidateId,
          job_posting_id: body.jobPostingId,
          recruiter_id: body.recruiterId,
          current_stage: newInterview.current_stage,
          max_stage_reached: newInterview.current_stage,
          last_interview_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'candidate_id,job_posting_id' }
      )
      .select()
      .single();

    if (progressError) {
      console.error('[schedule-smart] progress upsert error', progressError);
    }

    // Scheduling an interview moves the candidate to the interview stage.
    // The interview flow sends its own notifications, so skip the generic
    // status inbox message.
    const transition = await transitionCandidateStatus({
      candidateId: body.candidateId,
      jobPostingId: body.jobPostingId,
      toStatus: 'moved_to_interview',
      actorId: body.recruiterId,
      actorType: 'recruiter',
      recruiterId: body.recruiterId,
      httpServer: (res as any).socket?.server,
      skipInbox: true,
    });
    if (!transition.ok) {
      console.error('[schedule-smart] status transition failed:', transition.error);
    }

    return res.status(201).json({ success: true, data: inserted });
  } catch (err: any) {
    console.error('[schedule-smart] unexpected error', err);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
