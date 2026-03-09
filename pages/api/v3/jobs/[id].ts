/**
 * V3 Job Status API
 * GET /api/v3/jobs/[id]
 *
 * Returns the status of a generation job.
 * Used for polling to check when mission generation is complete.
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getPooledServiceClient } from '@/lib/pooledServiceClient';

interface JobStatusResponse {
  success: boolean;
  job?: {
    id: string;
    status: 'pending' | 'generating' | 'completed' | 'failed';
    problem_id: string | null;
    error_message: string | null;
    created_at: string;
    started_at: string | null;
    completed_at: string | null;
  };
  problem?: {
    id: string;
    challenge_title: string;
    challenge_difficulty: string;
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<JobStatusResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  // Authenticate using token
  const user = await withAuth(req, res);
  if (!user) {
    // Error response already sent by withAuth
    return;
  }

  const { id: jobId } = req.query;
  if (!jobId || typeof jobId !== 'string') {
    return res.status(400).json({ success: false, error: 'Job ID required' });
  }

  try {
    const supabase = getPooledServiceClient();
    if (!supabase) {
      return res.status(500).json({ success: false, error: 'Database unavailable' });
    }

    // Fetch job
    const { data: job, error: jobError } = await supabase
      .from('generation_jobs')
      .select('id, status, problem_id, error_message, created_at, started_at, completed_at, user_id')
      .eq('id', jobId)
      .single();

    if (jobError || !job) {
      return res.status(404).json({ success: false, error: 'Job not found' });
    }

    // Verify ownership
    if (job.user_id !== user.id) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }

    // If completed, fetch basic problem info
    let problem = undefined;
    if (job.status === 'completed' && job.problem_id) {
      const { data: problemData } = await supabase
        .from('v3_generated_problems')
        .select('id, challenge_title, challenge_difficulty')
        .eq('id', job.problem_id)
        .single();

      if (problemData) {
        problem = {
          id: problemData.id,
          challenge_title: problemData.challenge_title,
          challenge_difficulty: problemData.challenge_difficulty,
        };
      }
    }

    return res.status(200).json({
      success: true,
      job: {
        id: job.id,
        status: job.status,
        problem_id: job.problem_id,
        error_message: job.error_message,
        created_at: job.created_at,
        started_at: job.started_at,
        completed_at: job.completed_at,
      },
      problem,
    });

  } catch (error) {
    console.error('[V3JobStatus] Error:', error);
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
}
