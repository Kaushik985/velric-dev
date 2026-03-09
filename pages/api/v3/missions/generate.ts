/**
 * V3 Mission Generation API
 * POST /api/v3/missions/generate
 *
 * Creates a generation job and triggers velric-agentic in the background.
 * Returns immediately with job_id - client polls for completion.
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import https from 'https';
import { withAuth } from '@/lib/apiAuth';
import { getPooledServiceClient } from '@/lib/pooledServiceClient';

// velric-agentic API URL
const VELRIC_AGENTIC_URL = process.env.VELRIC_AGENTIC_URL || 'http://localhost:8000';

// HTTPS agent that bypasses SSL verification (for ngrok tunnels)
const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
});

// Helper to fetch with SSL bypass for HTTPS URLs
async function fetchWithSSLBypass(url: string, options: RequestInit): Promise<Response> {
  if (url.startsWith('https://')) {
    // @ts-ignore - Node.js fetch supports agent option
    return fetch(url, { ...options, agent: httpsAgent });
  }
  return fetch(url, options);
}

interface GenerateV3Request {
  count?: number;
}

interface GenerateV3Response {
  success: boolean;
  job_id?: string;
  status?: string;
  message?: string;
  error?: string;
  resumed?: boolean;
}

/**
 * Check if user has any active V3 problems
 */
async function hasActiveV3Problems(userId: string): Promise<boolean> {
  const supabase = getPooledServiceClient();
  if (!supabase) return false;

  const { count, error } = await supabase
    .from('v3_generated_problems')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('status', 'active');

  if (error) {
    console.error('[V3Generate] Error checking active problems:', error);
    return false;
  }

  return (count || 0) > 0;
}

/**
 * Check if user has a pending/generating job
 * Returns the job_id if found, null otherwise
 */
async function getPendingJob(userId: string): Promise<{ id: string; status: string; created_at: string } | null> {
  const supabase = getPooledServiceClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('generation_jobs')
    .select('id, status, created_at')
    .eq('user_id', userId)
    .in('status', ['pending', 'generating'])
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (error) {
    // No pending job found is not an error
    if (error.code === 'PGRST116') return null;
    console.error('[V3Generate] Error checking pending jobs:', error);
    return null;
  }

  return data;
}

/**
 * Create a generation job record
 */
async function createGenerationJob(userId: string, params: object = {}): Promise<string | null> {
  const supabase = getPooledServiceClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('generation_jobs')
    .insert({
      user_id: userId,
      status: 'pending',
      generation_params: params,
    })
    .select('id')
    .single();

  if (error) {
    console.error('[V3Generate] Error creating job:', error);
    return null;
  }

  return data?.id || null;
}

/**
 * Update job status
 */
async function updateJobStatus(
  jobId: string,
  status: string,
  extras: { problem_id?: string; error_message?: string; started_at?: string; completed_at?: string } = {}
): Promise<void> {
  const supabase = getPooledServiceClient();
  if (!supabase) return;

  const updateData: Record<string, unknown> = { status, ...extras };

  await supabase
    .from('generation_jobs')
    .update(updateData)
    .eq('id', jobId);
}

/**
 * Trigger velric-agentic generation (fire-and-forget)
 * This runs in the background - we don't await the full response
 */
async function triggerAgenticGeneration(jobId: string, userId: string): Promise<void> {
  try {
    // Update job to "generating"
    await updateJobStatus(jobId, 'generating', {
      started_at: new Date().toISOString(),
    });

    console.log(`[V3Generate] Triggering velric-agentic for job ${jobId}, user ${userId}`);

    // Fire-and-forget: Call velric-agentic but don't wait for full response
    // velric-agentic will update the job status when done
    fetchWithSSLBypass(`${VELRIC_AGENTIC_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: userId,
        job_id: jobId,
        count: 1,
        max_iterations: 3,
      }),
    })
      .then(async (response) => {
        if (!response.ok) {
          const errorText = await response.text();
          console.error(`[V3Generate] velric-agentic error for job ${jobId}:`, errorText);
          // For gateway/proxy timeouts (e.g. 502/504), velric-agentic may still be working
          // and will PATCH the job to 'completed' itself. In those cases, leave the job
          // in 'generating' state so the frontend can continue polling.
          if (response.status === 502 || response.status === 504) {
            console.warn(
              `[V3Generate] Received ${response.status} from velric-agentic for job ${jobId} - treating as transient gateway error and keeping status 'generating'.`
            );
            return;
          }
          await updateJobStatus(jobId, 'failed', {
            error_message: `velric-agentic returned ${response.status}: ${errorText}`,
            completed_at: new Date().toISOString(),
          });
        }
        // If successful, velric-agentic updates the job itself
      })
      .catch(async (error) => {
        console.error(`[V3Generate] velric-agentic connection error for job ${jobId}:`, error);
        await updateJobStatus(jobId, 'failed', {
          error_message: `Connection error: ${error.message}`,
          completed_at: new Date().toISOString(),
        });
      });

  } catch (error) {
    console.error(`[V3Generate] Error triggering generation for job ${jobId}:`, error);
    await updateJobStatus(jobId, 'failed', {
      error_message: error instanceof Error ? error.message : 'Unknown error',
      completed_at: new Date().toISOString(),
    });
  }
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<GenerateV3Response>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  // Authenticate using token
  const user = await withAuth(req, res);
  if (!user) {
    // Error response already sent by withAuth
    return;
  }

  const userId = user.id;

  try {
    // Check if user already has an active problem
    const hasActive = await hasActiveV3Problems(userId);
    if (hasActive) {
      return res.status(409).json({
        success: false,
        error: 'You have an active mission. Complete it before generating a new one.',
      });
    }

    // Check if user has a pending generation job
    const pendingJob = await getPendingJob(userId);
    if (pendingJob) {
      // Return the existing job so the client can resume polling
      return res.status(200).json({
        success: true,
        job_id: pendingJob.id,
        status: pendingJob.status,
        message: 'Resuming existing generation job.',
        resumed: true,
      });
    }

    // Create generation job
    const { count = 1 } = req.body as GenerateV3Request;
    const jobId = await createGenerationJob(userId, { count });

    if (!jobId) {
      return res.status(500).json({
        success: false,
        error: 'Failed to create generation job',
      });
    }

    // Trigger generation in background (fire-and-forget)
    // Don't await - return immediately
    triggerAgenticGeneration(jobId, userId);

    // Return immediately with job_id
    return res.status(202).json({
      success: true,
      job_id: jobId,
      status: 'pending',
      message: 'Mission generation started. Poll /api/v3/jobs/{job_id} for status.',
    });

  } catch (error) {
    console.error('[V3Generate] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
}
