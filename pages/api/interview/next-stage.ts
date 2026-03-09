import type { NextApiRequest, NextApiResponse } from 'next';
import { computeNextStage } from '@/lib/interviewStages';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const { candidateId, jobPostingId } = req.query;

  if (!candidateId || !jobPostingId || Array.isArray(candidateId) || Array.isArray(jobPostingId)) {
    return res.status(400).json({ success: false, error: 'candidateId and jobPostingId are required' });
  }

  try {
    const supabase = getPooledSupabaseClient();

    // Fetch job posting stages (for client to render full list)
    const { data: job, error: jobErr } = await supabase
      .from('job_postings')
      .select('interview_stages')
      .eq('id', jobPostingId)
      .single();

    if (jobErr) {
      console.error('[next-stage] job fetch error', jobErr);
      return res.status(500).json({ success: false, error: 'Failed to fetch job posting' });
    }

    const stages: string[] = job?.interview_stages || [];

    // Check if candidate's latest interview for this job is already at final stage
    const { data: latestInterview } = await supabase
      .from('interview_requests')
      .select('is_final_stage, current_stage')
      .eq('candidate_id', candidateId)
      .eq('job_posting_id', jobPostingId)
      .order('current_stage', { ascending: false })
      .limit(1)
      .single();

    // If already at final stage, no next stage exists
    if (latestInterview?.is_final_stage === true) {
      return res.status(200).json({
        success: true,
        data: {
          interviewStages: stages,
          nextStageIndex: null,
          nextStageName: null,
          isFinal: true,
        },
      });
    }

    // Compute next stage using server helper
    const result = await computeNextStage(candidateId as string, jobPostingId as string);

    if ((result as any).error) {
      return res.status(404).json({ success: false, error: 'Job not found or no stages configured' });
    }

    return res.status(200).json({
      success: true,
      data: {
        interviewStages: stages,
        nextStageIndex: (result as any).nextStageIndex,
        nextStageName: (result as any).nextStageName,
        isFinal: (result as any).isFinal,
      },
    });
  } catch (err: any) {
    console.error('[next-stage] unexpected error', err);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
}
