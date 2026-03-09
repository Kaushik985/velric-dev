/**
 * GET /api/v2/missions/submissions/[id]/status
 * Check the status of a submission (for polling during grading)
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getSubmissionById } from '@/lib/mutatedMissionClient';

type StatusResponse = {
  success: boolean;
  submission?: {
    id: string;
    status: string;
    tests_passed: boolean | null;
    ai_grade: number | null;
    final_score: number | null;
    graded_at: string | null;
  };
  error?: string;
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<StatusResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed',
    });
  }

  try {
    // Authenticate
    const user = await withAuth(req, res);
    if (!user) {
      return;
    }

    const { id } = req.query;

    if (!id || typeof id !== 'string') {
      return res.status(400).json({
        success: false,
        error: 'Submission ID is required',
      });
    }

    // Fetch submission status
    const submission = await getSubmissionById(id);

    if (!submission) {
      return res.status(404).json({
        success: false,
        error: 'Submission not found',
      });
    }

    // Verify user owns this submission
    if (submission.user_id !== user.id) {
      return res.status(403).json({
        success: false,
        error: 'Unauthorized',
      });
    }

    // Return submission status
    return res.status(200).json({
      success: true,
      submission: {
        id: submission.id,
        status: submission.status || 'in_progress',
        tests_passed: submission.tests_passed,
        ai_grade: submission.ai_grade,
        final_score: submission.final_score,
        graded_at: submission.graded_at,
      },
    });
  } catch (error: any) {
    console.error('[SubmissionStatus] Error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch submission status',
    });
  }
}
