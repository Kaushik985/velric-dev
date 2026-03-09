/**
 * Mission Grade API
 * GET /api/v2/missions/[id]/grade - Get grade details for a completed mission
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getMutatedMissionById, getLatestSubmission, getSubmissionsForMission } from '@/lib/mutatedMissionClient';

interface GradeResponse {
  success: boolean;
  missionId?: string;
  status?: string;
  grade?: {
    finalScore: {
      finalScore: number;
      letterGrade: string;
      penalties: {
        tabSwitch: number;
        attempts: number;
      };
    };
    aiGrade: {
      codeQuality: number;
      efficiency: number;
      security: number;
      bestPractices: number;
      strengths: string[];
      improvements: string[];
      feedback: string;
    };
    velricScoreDelta: number;
  };
  submittedCode?: string; // User's submitted code
  attempts?: {
    attemptNumber: number;
    testsPassed: boolean;
    testsRun: number;
    testsSucceeded: number;
    testsFailed: number;
    submittedAt: string;
  }[];
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<GradeResponse>
) {
  // Only allow GET
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed. Use GET.',
    });
  }

  // Authenticate user
  const user = await withAuth(req, res);
  if (!user) return;

  const { id } = req.query;

  if (!id || typeof id !== 'string') {
    return res.status(400).json({
      success: false,
      error: 'Mission ID is required',
    });
  }

  try {
    // Step 1: Fetch mission
    const mission = await getMutatedMissionById(id);

    if (!mission) {
      return res.status(404).json({
        success: false,
        error: 'Mission not found',
      });
    }

    // Step 2: Security check
    if (mission.userId !== user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. This mission belongs to another user.',
      });
    }

    // Step 3: Check if mission is completed
    if (mission.status !== 'passed' && mission.status !== 'failed') {
      return res.status(400).json({
        success: false,
        error: 'Mission is not yet completed. Complete the mission to see grades.',
      });
    }

    // Step 4: Get all submissions for this mission
    const submissions = await getSubmissionsForMission(id);

    // Step 5: Get the latest (passing) submission with grade
    const latestSubmission = await getLatestSubmission(id);

    // Build attempts summary
    const attempts = submissions.map((sub) => ({
      attemptNumber: sub.attempt_number,
      testsPassed: sub.tests_passed || false,
      testsRun: sub.tests_run || 0,
      testsSucceeded: sub.tests_succeeded || 0,
      testsFailed: sub.tests_failed || 0,
      submittedAt: sub.submitted_at,
    }));

    // If no submission, return error
    if (!latestSubmission) {
      return res.status(200).json({
        success: true,
        missionId: id,
        status: mission.status,
        attempts,
        grade: {
          finalScore: {
            finalScore: 0,
            letterGrade: 'N/A',
            penalties: {
              tabSwitch: 0,
              attempts: 0,
            },
          },
          aiGrade: {
            codeQuality: 0,
            efficiency: 0,
            security: 0,
            bestPractices: 0,
            strengths: [],
            improvements: [],
            feedback: mission.status === 'failed'
              ? 'Mission was not completed successfully. No grade available.'
              : 'Grade not available yet.',
          },
          velricScoreDelta: 0,
        },
        error: mission.status === 'failed'
          ? 'Mission was not completed successfully. No grade available.'
          : 'Grade not available yet.',
      });
    }

    // Parse AI analysis
    const aiAnalysis = latestSubmission.ai_analysis as {
      codeQuality?: number;
      efficiency?: number;
      security?: number;
      bestPractices?: number;
      strengths?: string[];
      improvements?: string[];
    } | null;

    // Database stores final_score as 0-10 scale
    const dbFinalScore = latestSubmission.final_score || 0;
    
    // Calculate penalty percentages for response
    const tabSwitchCount = latestSubmission.tab_switch_count || 0;
    const tabPenaltyPercent = tabSwitchCount === 0 ? 0 : 
                             tabSwitchCount === 1 ? 10 :
                             tabSwitchCount === 2 ? 20 : 50;
    
    const attemptCount = mission.attemptCount || 1;
    const attemptPenaltyPercent = attemptCount <= 1 ? 0 :
                                 attemptCount <= 3 ? 5 :
                                 attemptCount <= 5 ? 10 : 15;

    return res.status(200).json({
      success: true,
      missionId: id,
      status: mission.status,
      grade: {
        finalScore: {
          finalScore: dbFinalScore, // Already 0-10 scale from database
          letterGrade: latestSubmission.letter_grade || 'N/A',
          penalties: {
            tabSwitch: tabPenaltyPercent,
            attempts: attemptPenaltyPercent,
          },
        },
        aiGrade: {
          codeQuality: aiAnalysis?.codeQuality || 0,
          efficiency: aiAnalysis?.efficiency || 0,
          security: aiAnalysis?.security || 0,
          bestPractices: aiAnalysis?.bestPractices || 0,
          strengths: aiAnalysis?.strengths || [],
          improvements: aiAnalysis?.improvements || [],
          feedback: latestSubmission.ai_feedback || '',
        },
        velricScoreDelta: latestSubmission.velric_score_delta || 0,
      },
      submittedCode: latestSubmission.submitted_code, // Include user's submitted code
      attempts,
    });

  } catch (error: any) {
    console.error('[GetGrade] Error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch grade',
    });
  }
}
