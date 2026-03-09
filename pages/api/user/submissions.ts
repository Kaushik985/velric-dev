/**
 * GET /api/user/submissions?status=grading
 * Fetch user's submissions with a specific status (for grading notifications)
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { supabase } from '@/lib/supabaseClient';
import { getActiveMissionsForUser } from '@/lib/mutatedMissionClient';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { determineUserType } from '@/lib/missionHelpers';

interface SubmissionData {
  id: string;
  missionId: string;
  missionTitle?: string; // Mission title (if available)
  userId: string;
  testsPassed: boolean;
  testsRun: number;
  testsSucceeded: number;
  testsFailed: number;
  aiGrade?: number;
  finalScore?: number;
  letterGrade?: string;
  createdAt: string;
  updatedAt: string;
  isLast?: boolean; // True if this submission was for the last active mission
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const user = await withAuth(req, res);
  if (!user) return;

  const { status } = req.query;

  try {
    if (!status || typeof status !== 'string') {
      return res.status(400).json({ error: 'Status parameter required' });
    }

    const pooledSupabase = getPooledSupabaseClient();
    const submissions: SubmissionData[] = [];

    // Query V2 submissions from mission_submissions table
    let v2Query = supabase
      .from('mission_submissions')
      .select('*')
      .eq('user_id', user.id);

    // Filter by status
    // 'graded' = has graded_at timestamp
    // 'in_progress' = has submitted_at but no graded_at
    if (status === 'graded') {
      v2Query = v2Query.not('graded_at', 'is', null);
    } else if (status === 'in_progress') {
      v2Query = v2Query.is('graded_at', null);
    }

    // Order by graded_at DESC for graded, submitted_at DESC for in_progress
    const orderColumn = status === 'graded' ? 'graded_at' : 'submitted_at';
    const { data: v2Data, error: v2Error } = await v2Query
      .order(orderColumn, { ascending: false })
      .limit(50);

    if (v2Error) {
      console.error('[SubmissionsAPI] V2 Supabase error:', v2Error);
      // Continue even if V2 fails, we'll still try V1
    }

    // Transform V2 submissions
    if (v2Data && v2Data.length > 0) {
      const v2Submissions: SubmissionData[] = v2Data.map((submission: any) => ({
        id: submission.id,
        missionId: submission.mutated_mission_id || submission.mission_id || '',
        missionTitle: '', // Will be fetched below
        userId: submission.user_id,
        testsPassed: submission.tests_passed,
        testsRun: submission.tests_run,
        testsSucceeded: submission.tests_succeeded,
        testsFailed: submission.tests_failed,
        aiGrade: submission.ai_grade,
        finalScore: submission.final_score,
        letterGrade: submission.letter_grade,
        createdAt: submission.submitted_at,
        updatedAt: submission.graded_at || submission.submitted_at,
        isLast: false, // Will be determined below
      }));
      submissions.push(...v2Submissions);
    }

    // Query V1 submissions from user_mission table
    if (status === 'graded') {
      const { data: v1Data, error: v1Error } = await pooledSupabase
        .from('user_mission')
        .select('*')
        .eq('user_id', user.id)
        .eq('status', 'graded')
        .order('completed_at', { ascending: false })
        .limit(50);

      if (v1Error) {
        console.warn('[SubmissionsAPI] V1 Supabase error:', v1Error);
        // Continue even if V1 fails
      }

      // Transform V1 submissions
      if (v1Data && v1Data.length > 0) {
        const v1Submissions: SubmissionData[] = v1Data.map((mission: any) => ({
          id: mission.id,
          missionId: mission.mission_id ? String(mission.mission_id) : '',
          missionTitle: '', // Will be fetched below
          userId: mission.user_id,
          testsPassed: false, // V1 doesn't use test-based grading
          testsRun: 0,
          testsSucceeded: 0,
          testsFailed: 0,
          aiGrade: mission.grade,
          finalScore: mission.grade,
          letterGrade: mission.letter_grade,
          createdAt: mission.created_at,
          updatedAt: mission.completed_at || mission.created_at,
          isLast: false, // Will be determined below
        }));
        submissions.push(...v1Submissions);
      }
    }

    // Fetch mission titles for each submission
    for (const submission of submissions) {
      if (!submission.missionId) continue;

      try {
        // For V2 missions (UUID format), try mutated_missions first
        if (submission.missionId.length > 10) {
          const { data: v2Mission } = await pooledSupabase
            .from('mutated_missions')
            .select('title')
            .eq('id', submission.missionId)
            .single();

          if (v2Mission?.title) {
            submission.missionTitle = v2Mission.title;
            continue;
          }
        }

        // For V1 missions (numeric ID), fetch from missions table
        const missionIdNum = parseInt(submission.missionId, 10);
        if (!isNaN(missionIdNum)) {
          const { data: v1Mission } = await pooledSupabase
            .from('missions')
            .select('title')
            .eq('id', missionIdNum)
            .single();

          if (v1Mission?.title) {
            submission.missionTitle = v1Mission.title;
            continue;
          }
        }
      } catch (err) {
        console.warn(`[SubmissionsAPI] Could not fetch title for mission ${submission.missionId}:`, err);
        // Use a default title if fetch fails
        submission.missionTitle = `Mission ${submission.missionId}`;
      }

      // Fallback if not found
      if (!submission.missionTitle) {
        submission.missionTitle = `Mission ${submission.missionId}`;
      }
    }

    // Check if any submission represents the last active mission
    // Only check for recently graded submissions (within last 30 seconds) to avoid unnecessary checks
    const now = Date.now();
    const recentThreshold = 30000; // 30 seconds
    const recentSubmissions = submissions.filter(sub => {
      const gradedAt = new Date(sub.updatedAt).getTime();
      return (now - gradedAt) < recentThreshold;
    });

    if (recentSubmissions.length > 0) {
      try {
        // Get user type to determine which missions to check
        const pooledSupabase = getPooledSupabaseClient();
        const { data: surveyData } = await pooledSupabase
          .from("survey_responses")
          .select("industry, mission_focus")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        const userType = surveyData 
          ? determineUserType(surveyData.industry, surveyData.mission_focus)
          : 'non-technical'; // Default to non-technical

        // Check each recent submission to see if it was the last active mission
        for (const sub of recentSubmissions) {
          let isLast = false;
          
          if (userType === 'technical' && sub.missionId) {
            // For V2 missions: check remaining active missions (excluding the one that was just graded)
            try {
              const activeMissions = await getActiveMissionsForUser(user.id);
              const remainingActiveMissions = activeMissions.filter(m => m.id !== sub.missionId);
              isLast = remainingActiveMissions.length === 0;
              console.log(`[SubmissionsAPI] V2 mission ${sub.missionId}: ${activeMissions.length} total active, ${remainingActiveMissions.length} remaining. isLast: ${isLast}`);
            } catch (error) {
              console.error(`[SubmissionsAPI] Error checking V2 active missions for submission ${sub.id}:`, error);
            }
          } else if (userType === 'non-technical' && sub.missionId) {
            // For V1 missions: check remaining pending missions
            try {
              const { data: allUserMissions } = await pooledSupabase
                .from("user_mission")
                .select("id, status, mission_id")
                .eq("user_id", user.id);

              const v1Pending = (allUserMissions || []).filter((m: any) => {
                const status = m.status?.toLowerCase();
                return (status === 'suggested' || status === 'starred') && String(m.mission_id) !== String(sub.missionId);
              });

              // Get newly generated missions from missions table (excluding current)
              let newlyGeneratedMissions: any[] = [];
              try {
                const { data: generatedMissions } = await pooledSupabase
                  .from("missions")
                  .select("id")
                  .eq("user_id", user.id)
                  .neq("id", sub.missionId);

                if (generatedMissions && generatedMissions.length > 0) {
                  const userMissionIds = new Set(
                    (allUserMissions || []).map((um: any) => String(um.mission_id))
                  );
                  newlyGeneratedMissions = generatedMissions.filter((m: any) => 
                    !userMissionIds.has(String(m.id))
                  );
                }
              } catch (err) {
                console.warn("[SubmissionsAPI] Error checking generated missions:", err);
              }

              const remainingCount = v1Pending.length + newlyGeneratedMissions.length;
              isLast = remainingCount === 0;
              console.log(`[SubmissionsAPI] V1 mission ${sub.missionId}: ${v1Pending.length} pending + ${newlyGeneratedMissions.length} newly generated = ${remainingCount} remaining. isLast: ${isLast}`);
            } catch (error) {
              console.error(`[SubmissionsAPI] Error checking V1 active missions for submission ${sub.id}:`, error);
            }
          }

          // Update the submission with isLast flag
          const submissionIndex = submissions.findIndex(s => s.id === sub.id);
          if (submissionIndex !== -1) {
            submissions[submissionIndex].isLast = isLast;
          }
        }
      } catch (error) {
        console.error('[SubmissionsAPI] Error checking last mission status:', error);
        // Continue without isLast flags if check fails
      }
    }

    // Check if any submission was the last mission
    const hasLastMission = submissions.some(sub => sub.isLast === true);

    // Deduplicate submissions by missionId - keep only the most recent one per mission
    const submissionsByMission = new Map<string, SubmissionData>();
    for (const submission of submissions) {
      const key = submission.missionId;
      const existing = submissionsByMission.get(key);
      
      // Keep the submission with the most recent update time
      if (!existing || new Date(submission.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
        submissionsByMission.set(key, submission);
      }
    }

    const deduplicatedSubmissions = Array.from(submissionsByMission.values());

    return res.status(200).json({
      success: true,
      submissions: deduplicatedSubmissions,
      count: deduplicatedSubmissions.length,
      isLast: hasLastMission, // True if any submission represents the last active mission
    });
  } catch (error: any) {
    console.error('[SubmissionsAPI] Error:', error);
    return res.status(500).json({
      error: 'Failed to fetch submissions',
    });
  }
}
