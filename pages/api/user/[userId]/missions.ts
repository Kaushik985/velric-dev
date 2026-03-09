import { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { MissionsData, MissionSummary, CombinedMission } from '@/types';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<MissionsData | { success: false; error: string }>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { userId } = req.query;

    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ success: false, error: 'User ID is required' });
    }

    // Get the requesting user from the session
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({ success: false, error: 'Unauthorized' });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user: requestingUser }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !requestingUser) {
      return res.status(401).json({ success: false, error: 'Unauthorized' });
    }

    // Fetch V1 missions (completed and graded)
    const { data: v1Missions, error: v1Error } = await supabase
      .from('user_mission')
      .select(`
        id,
        mission_id,
        completed_at,
        grade,
        velric_score,
        created_at,
        missions (
          id,
          title,
          category,
          difficulty
        )
      `)
      .eq('user_id', userId)
      .not('velric_score', 'is', null)
      .order('created_at', { ascending: false });

    if (v1Error) {
      console.error('Error fetching V1 missions:', v1Error);
    }

    // Fetch V2 missions - get ALL user missions, we'll filter by score later
    const { data: v2Missions, error: v2Error } = await supabase
      .from('mutated_missions')
      .select(`
        id,
        completed_at,
        status,
        created_at,
        blueprints (
          id,
          name,
          category,
          difficulty
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (v2Error) {
      console.error('Error fetching V2 missions:', v2Error);
    }

    // Fetch V2 submissions to get final scores
    const v2MissionIds = v2Missions?.map(m => m.id) || [];
    let v2Submissions: any[] = [];

    if (v2MissionIds.length > 0) {
      const { data: submissions, error: submissionsError } = await supabase
        .from('mission_submissions')
        .select('mutated_mission_id, final_score, attempt_number')
        .in('mutated_mission_id', v2MissionIds)
        .not('final_score', 'is', null)
        .order('attempt_number', { ascending: false });

      if (!submissionsError && submissions) {
        v2Submissions = submissions;
      }
    }

    // Process V1 missions
    const v1MissionsSummary: MissionSummary[] = (v1Missions || []).map((mission: any) => {
      const missionData = mission.missions;

      // Handle case where missions record is missing
      const title = missionData?.title || `Mission #${mission.mission_id || mission.id}`;
      const category = missionData?.category || 'Unknown';

      return {
        id: mission.id,
        title: title,
        category: category,
        score: mission.velric_score || 0, // Keep 0-10 scale
        completedAt: mission.completed_at,
        type: 'v1' as const,
      };
    });

    // Process V2 missions - get latest submission score for each
    const v2MissionsSummary: CombinedMission[] = (v2Missions || [])
      .map((mission: any) => {
        const blueprintData = mission.blueprints;

        // Find the latest submission for this mission
        const latestSubmission = v2Submissions.find(
          (sub) => sub.mutated_mission_id === mission.id
        );

        // Only include missions that have a submission with a final_score (including 0)
        if (!latestSubmission || latestSubmission.final_score == null) {
          return null;
        }

        const finalScore = parseFloat(latestSubmission.final_score);

        return {
          id: mission.id,
          title: blueprintData?.name || 'Untitled V2 Mission',
          category: blueprintData?.category || 'General',
          score: finalScore, // Keep 0-10 scale
          completedAt: mission.completed_at,
          type: 'v2' as const,
          difficulty: blueprintData?.difficulty || undefined,
        };
      })
      .filter((mission): mission is CombinedMission => mission !== null);

    // Fetch V3 problems (completed OR with any submissions)
    const { data: v3Problems, error: v3ProblemsError } = await supabase
      .from('v3_generated_problems')
      .select(`
        id,
        problem_id,
        challenge_title,
        challenge_difficulty,
        key_concepts,
        completed_at,
        status,
        created_at
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (v3ProblemsError) {
      console.error('Error fetching V3 problems:', v3ProblemsError);
    }

    // Also fetch V3 submissions directly by user_id
    const { data: v3SubmissionsByUser, error: v3SubmissionsUserError } = await supabase
      .from('v3_submissions')
      .select('mission_id, final_score, letter_grade, attempt_number, submitted_at')
      .eq('user_id', userId)
      .order('attempt_number', { ascending: false });

    if (v3SubmissionsUserError) {
      console.error('Error fetching V3 submissions by user:', v3SubmissionsUserError);
    }

    let v3Submissions: any[] = v3SubmissionsByUser || [];

    // Get all problem IDs that have submissions
    const v3SubmittedProblemIds = new Set(v3Submissions.map(s => s.mission_id));

    // Filter V3 problems to only those that are completed OR have submissions
    const v3ProblemsWithSubmissions = (v3Problems || []).filter((problem: any) => 
      problem.status === 'completed' || v3SubmittedProblemIds.has(problem.id)
    );

    // Process V3 missions
    const v3MissionsSummary: CombinedMission[] = v3ProblemsWithSubmissions
      .map((problem: any) => {
        // Find the latest submission for this problem
        const latestSubmission = v3Submissions.find(
          (sub) => sub.mission_id === problem.id
        );

        const finalScore = latestSubmission?.final_score != null
          ? parseFloat(latestSubmission.final_score)
          : 0;

        // Determine category from key_concepts
        const category = problem.key_concepts?.[0] || 'General';

        return {
          id: problem.id,
          title: problem.challenge_title || `Problem #${problem.problem_id}`,
          category,
          score: finalScore,
          completedAt: problem.completed_at || latestSubmission?.submitted_at,
          type: 'v3' as const,
          difficulty: problem.challenge_difficulty || undefined,
          grade: latestSubmission?.letter_grade || undefined,
        };
      })
      .filter((mission): mission is CombinedMission => mission !== null);

    // Combine and sort by completion date
    const combined: CombinedMission[] = [
      ...v1MissionsSummary,
      ...v2MissionsSummary,
      ...v3MissionsSummary,
    ].sort((a, b) => {
      // Handle null dates - put them at the end
      const dateA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
      const dateB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
      return dateB - dateA;
    });

    // Calculate stats
    const allScores = combined.map(m => m.score).filter(s => s > 0);
    const averageScore = allScores.length > 0
      ? allScores.reduce((sum, score) => sum + score, 0) / allScores.length
      : 0;

    const response: MissionsData = {
      success: true,
      missions: {
        v1: v1MissionsSummary,
        v2: v2MissionsSummary,
        v3: v3MissionsSummary,
        combined,
      },
      stats: {
        totalCompleted: combined.length,
        v1Count: v1MissionsSummary.length,
        v2Count: v2MissionsSummary.length,
        v3Count: v3MissionsSummary.length,
        averageScore: Math.round(averageScore * 10) / 10, // Round to 1 decimal
      },
    };

    return res.status(200).json(response);
  } catch (error) {
    console.error('Error in missions API:', error);
    return res.status(500).json({
      success: false,
      error: 'Internal server error',
    });
  }
}
