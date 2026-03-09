/**
 * V3 Mission Submission API
 * GET /api/v3/missions/[id]/submission
 *
 * Returns the submission data for a completed mission.
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getPooledServiceClient } from '@/lib/pooledServiceClient';

interface SubmissionResponse {
  success: boolean;
  submission?: Record<string, unknown>;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<SubmissionResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  // Authenticate
  const user = await withAuth(req, res);
  if (!user) {
    return;
  }

  const { id } = req.query;

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ success: false, error: 'Mission ID is required' });
  }

  try {
    const supabase = getPooledServiceClient();
    if (!supabase) {
      return res.status(500).json({ success: false, error: 'Database connection failed' });
    }

    // Fetch the submission for this mission
    const { data: submission, error } = await supabase
      .from('v3_submissions')
      .select('*')
      .eq('mission_id', id)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No submission found
        return res.status(404).json({ success: false, error: 'No submission found for this mission' });
      }
      console.error('[V3Submission] Error fetching submission:', error);
      return res.status(500).json({ success: false, error: 'Failed to fetch submission' });
    }

    // Extract penalties from JSONB
    const penalties = submission.penalties || {};

    return res.status(200).json({
      success: true,
      submission: {
        id: submission.id,
        mission_id: submission.mission_id,
        submitted_code: submission.submitted_code,
        attempt_number: submission.attempt_number,
        tab_switch_count: submission.tab_switch_count,
        tests_passed: submission.tests_passed,
        tests_total: submission.tests_total,
        tests_passed_count: submission.tests_succeeded,
        tests_failed_count: submission.tests_failed,
        test_results: submission.test_details,
        ai_grade: submission.ai_grade,
        final_score: submission.final_score,
        letter_grade: submission.letter_grade,
        grades: submission.grades,
        feedback: submission.feedback,
        summary: submission.summary,
        strengths: submission.strengths,
        improvements: submission.improvements,
        tab_switch_penalty: penalties.tab_switch || 0,
        attempt_penalty: penalties.attempts || 0,
        created_at: submission.created_at,
      },
    });
  } catch (err: unknown) {
    console.error('[V3Submission] Unexpected error:', err);
    const errorMessage = err instanceof Error ? err.message : 'Internal server error';
    return res.status(500).json({ success: false, error: errorMessage });
  }
}
