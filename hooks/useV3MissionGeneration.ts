/**
 * Hook for V3 mission generation with background processing
 *
 * V3 uses velric-agentic which takes 2-5 minutes to generate.
 * This hook handles:
 * 1. Triggering generation (returns immediately with job_id)
 * 2. Polling for job status
 * 3. Notifying when complete or failed
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/router';
import { api } from '@/utils/apiClient';

type GenerationStatus = 'idle' | 'pending' | 'generating' | 'completed' | 'failed';

interface JobStatus {
  id: string;
  status: GenerationStatus;
  problem_id: string | null;
  error_message: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

interface ProblemPreview {
  id: string;
  challenge_title: string;
  challenge_difficulty: string;
}

interface UseV3MissionGenerationOptions {
  pollIntervalMs?: number;
  maxPollAttempts?: number;
  onGenerationStart?: () => void;
  onGenerationComplete?: (problemId: string) => void;
  onGenerationError?: (error: string) => void;
  autoRedirect?: boolean;
}

interface UseV3MissionGenerationReturn {
  status: GenerationStatus;
  jobId: string | null;
  problem: ProblemPreview | null;
  error: string | null;
  elapsedTime: number;
  generate: () => Promise<void>;
  cancel: () => void;
  reset: () => void;
}

const POLL_INTERVAL_MS = 5000; // Poll every 5 seconds
const MAX_POLL_ATTEMPTS = 120; // Max 10 minutes (120 * 5s)

export function useV3MissionGeneration(
  options: UseV3MissionGenerationOptions = {}
): UseV3MissionGenerationReturn {
  const {
    pollIntervalMs = POLL_INTERVAL_MS,
    maxPollAttempts = MAX_POLL_ATTEMPTS,
    onGenerationStart,
    onGenerationComplete,
    onGenerationError,
    autoRedirect = true,
  } = options;

  const router = useRouter();

  const [status, setStatus] = useState<GenerationStatus>('idle');
  const [jobId, setJobId] = useState<string | null>(null);
  const [problem, setProblem] = useState<ProblemPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);

  const pollCountRef = useRef(0);
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const elapsedIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const isCancelledRef = useRef(false);

  /**
   * Poll job status
   */
  const pollJobStatus = useCallback(async (id: string) => {
    if (isCancelledRef.current) return;

    try {
      pollCountRef.current += 1;

      const response = await api.get(`/api/v3/jobs/${id}`);
      const data = response.data || response;

      if (!data.success) {
        console.error('[V3Generation] Poll error:', data.error);
        return;
      }

      const job = data.job as JobStatus;

      // Update status
      if (job.status === 'completed') {
        setStatus('completed');
        if (data.problem) {
          setProblem(data.problem);
        }

        // Stop polling
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }
        if (elapsedIntervalRef.current) {
          clearInterval(elapsedIntervalRef.current);
          elapsedIntervalRef.current = null;
        }

        onGenerationComplete?.(job.problem_id || '');

        // Auto-redirect to mission page (unified /missions flow)
        if (autoRedirect && job.problem_id) {
          router.push(`/missions/${job.problem_id}`);
        }

      } else if (job.status === 'failed') {
        setStatus('failed');
        setError(job.error_message || 'Generation failed');

        // Stop polling
        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }
        if (elapsedIntervalRef.current) {
          clearInterval(elapsedIntervalRef.current);
          elapsedIntervalRef.current = null;
        }

        onGenerationError?.(job.error_message || 'Generation failed');

      } else if (job.status === 'generating') {
        setStatus('generating');
      }

      // Check max poll attempts
      if (pollCountRef.current >= maxPollAttempts) {
        setStatus('failed');
        setError('Generation timed out. Please try again.');

        if (pollIntervalRef.current) {
          clearInterval(pollIntervalRef.current);
          pollIntervalRef.current = null;
        }
        if (elapsedIntervalRef.current) {
          clearInterval(elapsedIntervalRef.current);
          elapsedIntervalRef.current = null;
        }

        onGenerationError?.('Generation timed out');
      }

    } catch (err: any) {
      console.error('[V3Generation] Poll error:', err);
      // Don't stop polling on transient errors
    }
  }, [maxPollAttempts, onGenerationComplete, onGenerationError, autoRedirect, router]);

  /**
   * Start polling for a job (used for both new and resumed jobs)
   */
  const startPolling = useCallback((jobIdToPolls: string, startTime: number) => {
    setJobId(jobIdToPolls);
    setStatus('generating');
    startTimeRef.current = startTime;

    // Calculate initial elapsed time
    setElapsedTime(Math.floor((Date.now() - startTime) / 1000));

    // Start elapsed time counter
    elapsedIntervalRef.current = setInterval(() => {
      if (startTimeRef.current) {
        setElapsedTime(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }
    }, 1000);

    // Start polling
    pollIntervalRef.current = setInterval(() => {
      pollJobStatus(jobIdToPolls);
    }, pollIntervalMs);

    // Also poll immediately
    setTimeout(() => pollJobStatus(jobIdToPolls), 1000);
  }, [pollIntervalMs, pollJobStatus]);

  /**
   * Start mission generation
   */
  const generate = useCallback(async () => {
    // Reset state
    setStatus('pending');
    setJobId(null);
    setProblem(null);
    setError(null);
    setElapsedTime(0);
    pollCountRef.current = 0;
    isCancelledRef.current = false;

    try {
      onGenerationStart?.();

      // Call generate endpoint
      const response = await api.post('/api/v3/missions/generate', { count: 1 });
      const data = response.data || response;

      if (!data.success) {
        setStatus('failed');
        setError(data.error || 'Failed to start generation');
        onGenerationError?.(data.error || 'Failed to start generation');
        return;
      }

      const newJobId = data.job_id;

      // Check if this is a resumed job - need to fetch job details for correct start time
      if (data.resumed) {
        console.log('[V3Generation] Resuming existing job:', newJobId);
        // Fetch job details to get the correct start time
        try {
          const jobResponse = await api.get(`/api/v3/jobs/${newJobId}`);
          const jobData = jobResponse.data || jobResponse;
          if (jobData.success && jobData.job) {
            const jobStartTime = jobData.job.started_at
              ? new Date(jobData.job.started_at).getTime()
              : new Date(jobData.job.created_at).getTime();
            startPolling(newJobId, jobStartTime);
          } else {
            // Fallback: use current time
            startPolling(newJobId, Date.now());
          }
        } catch {
          // Fallback: use current time
          startPolling(newJobId, Date.now());
        }
      } else {
        console.log('[V3Generation] Started new job:', newJobId);
        startPolling(newJobId, Date.now());
      }

    } catch (err: any) {
      console.error('[V3Generation] Error:', err);
      setStatus('failed');
      setError(err.message || 'Failed to start generation');
      onGenerationError?.(err.message || 'Failed to start generation');
    }
  }, [startPolling, onGenerationStart, onGenerationError]);

  /**
   * Cancel generation (stops polling, doesn't cancel server-side)
   */
  const cancel = useCallback(() => {
    isCancelledRef.current = true;

    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    if (elapsedIntervalRef.current) {
      clearInterval(elapsedIntervalRef.current);
      elapsedIntervalRef.current = null;
    }

    setStatus('idle');
  }, []);

  /**
   * Reset to initial state
   */
  const reset = useCallback(() => {
    cancel();
    setJobId(null);
    setProblem(null);
    setError(null);
    setElapsedTime(0);
    pollCountRef.current = 0;
  }, [cancel]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
      }
      if (elapsedIntervalRef.current) {
        clearInterval(elapsedIntervalRef.current);
      }
    };
  }, []);

  return {
    status,
    jobId,
    problem,
    error,
    elapsedTime,
    generate,
    cancel,
    reset,
  };
}

/**
 * Format elapsed time as MM:SS
 */
export function formatElapsedTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
