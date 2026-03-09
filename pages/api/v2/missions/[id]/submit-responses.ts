/**
 * V2 Mission Submit Responses API
 * Handles submission of non-technical missions (quizzes, case studies, written responses)
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { gradeNonTechnicalMission } from '@/lib/gradingEngine';
import { cacheInvalidation } from '@/lib/cache';

const supabase = getPooledSupabaseClient();

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const { id } = req.query;
  const { missionType, answers, response, score, wordCount } = req.body;

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ success: false, error: 'Mission ID is required' });
  }

  if (!missionType) {
    return res.status(400).json({ success: false, error: 'Mission type is required' });
  }

  try {
    // Get the mission
    const { data: mission, error: missionError } = await supabase
      .from('v2_missions')
      .select('*')
      .eq('id', id)
      .single();

    if (missionError || !mission) {
      console.error('[SubmitResponses] Mission not found:', missionError);
      return res.status(404).json({ success: false, error: 'Mission not found' });
    }

    // Check if mission is already completed
    if (mission.status === 'passed' || mission.status === 'failed') {
      return res.status(400).json({
        success: false,
        error: 'Mission already completed',
      });
    }

    // Check if timer has expired
    if (mission.started_at && mission.time_limit_minutes) {
      const startTime = new Date(mission.started_at).getTime();
      const durationMs = mission.time_limit_minutes * 60 * 1000;
      const now = Date.now();

      if (now > startTime + durationMs) {
        return res.status(400).json({
          success: false,
          error: 'Time has expired',
        });
      }
    }

    let gradeResult: any = null;
    let passed = false;
    let finalScore = 0;

    // Handle different mission types
    switch (missionType) {
      case 'quiz':
        // Quiz grading is deterministic
        if (!score) {
          return res.status(400).json({ success: false, error: 'Quiz score is required' });
        }

        const passingScore = mission.non_technical_content?.quiz?.passingScore || 70;
        passed = score.percentage >= passingScore;
        finalScore = score.percentage;

        gradeResult = {
          type: 'quiz',
          score: score.percentage,
          correct: score.correct,
          total: score.total,
          passed,
          passingScore,
        };
        break;

      case 'case_study':
      case 'written_response':
        // AI grading for open-ended responses
        if (!answers && !response) {
          return res.status(400).json({ success: false, error: 'Answers or response is required' });
        }

        try {
          gradeResult = await gradeNonTechnicalMission({
            missionType,
            mission,
            answers,
            response,
            wordCount,
          });

          finalScore = gradeResult.overallScore || 0;
          passed = finalScore >= 70; // 70% passing threshold for non-quizzes
        } catch (gradeError: any) {
          console.error('[SubmitResponses] Grading error:', gradeError);
          // Return success with pending grade
          gradeResult = {
            type: missionType,
            status: 'pending',
            message: 'Your response has been submitted and will be graded shortly.',
          };
          passed = true; // Mark as passed for now, can update later
          finalScore = 0;
        }
        break;

      default:
        return res.status(400).json({
          success: false,
          error: `Unknown mission type: ${missionType}`,
        });
    }

    // Calculate time taken
    const timeTaken = mission.started_at
      ? Math.floor((Date.now() - new Date(mission.started_at).getTime()) / 1000)
      : 0;

    // Update mission in database
    const { error: updateError } = await supabase
      .from('v2_missions')
      .update({
        status: passed ? 'passed' : 'failed',
        completed_at: new Date().toISOString(),
        user_response: missionType === 'quiz' ? answers : (response || answers),
        grade_result: gradeResult,
        final_score: finalScore,
        time_taken_seconds: timeTaken,
      })
      .eq('id', id);

    if (updateError) {
      console.error('[SubmitResponses] Update error:', updateError);
      return res.status(500).json({
        success: false,
        error: 'Failed to save submission',
      });
    }

    // Update user's Velric score for passed missions
    if (passed && mission.user_id) {
      const scoreDelta = Math.round(finalScore / 10); // Simple score calculation

      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          velric_score: supabase.rpc('increment_velric_score', { delta: scoreDelta }),
        })
        .eq('id', mission.user_id);

      if (profileError) {
        console.warn('[SubmitResponses] Profile update warning:', profileError);
      }

      gradeResult.velricScoreDelta = scoreDelta;

      // Invalidate user dashboard and analytics cache since mission completed
      await cacheInvalidation.invalidateUserDashboard(mission.user_id).catch((err) => {
        console.warn('[SubmitResponses] Failed to invalidate cache:', err);
      });
    }

    return res.status(200).json({
      success: true,
      passed,
      grade: gradeResult,
      mission: {
        ...mission,
        status: passed ? 'passed' : 'failed',
      },
    });
  } catch (error: any) {
    console.error('[SubmitResponses] Error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Internal server error',
    });
  }
}
