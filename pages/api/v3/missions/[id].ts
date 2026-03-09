/**
 * V3 Mission Detail API
 * GET /api/v3/missions/[id]
 *
 * Fetches a V3 problem from v3_generated_problems table
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getPooledServiceClient } from '@/lib/pooledServiceClient';

interface V3Mission {
  id: string;
  user_id: string;
  problem_id: string;
  status: string;
  challenge_title: string;
  challenge_description: string;
  challenge_difficulty: string;
  challenge_estimated_time_hours: string;
  requirements_summary: string;
  requirements_specifications: string[];
  requirements_constraints: string[];
  starter_code_text: string;
  starter_code_language: string;
  solution_text: string;
  solution_language: string;
  tests_code: string;
  tests_language: string;
  tests_dependencies: Record<string, string>;
  hints: string[];
  learning_objectives: string[];
  created_at: string;
  completed_at: string | null;
}

interface MissionDetailResponse {
  success: boolean;
  mission?: V3Mission;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<MissionDetailResponse>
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

  const { id: missionId } = req.query;
  if (!missionId || typeof missionId !== 'string') {
    return res.status(400).json({ success: false, error: 'Mission ID required' });
  }

  try {
    const supabase = getPooledServiceClient();
    if (!supabase) {
      return res.status(500).json({ success: false, error: 'Database unavailable' });
    }

    // Fetch mission
    const { data: mission, error: missionError } = await supabase
      .from('v3_generated_problems')
      .select('*')
      .eq('id', missionId)
      .single();

    if (missionError || !mission) {
      return res.status(404).json({ success: false, error: 'Mission not found' });
    }

    // Verify ownership
    if (mission.user_id !== user.id) {
      return res.status(403).json({ success: false, error: 'Access denied' });
    }

    // Don't expose solution to client (unless completed)
    const missionForClient: V3Mission = {
      id: mission.id,
      user_id: mission.user_id,
      problem_id: mission.problem_id,
      status: mission.status,
      challenge_title: mission.challenge_title,
      challenge_description: mission.challenge_description,
      challenge_difficulty: mission.challenge_difficulty,
      challenge_estimated_time_hours: mission.challenge_estimated_time_hours,
      requirements_summary: mission.requirements_summary,
      requirements_specifications: mission.requirements_specifications || [],
      requirements_constraints: mission.requirements_constraints || [],
      starter_code_text: mission.starter_code_text,
      starter_code_language: mission.starter_code_language || 'javascript',
      // Only include solution if mission is completed
      solution_text: mission.status === 'completed' ? mission.solution_text : '',
      solution_language: mission.solution_language || 'javascript',
      tests_code: mission.tests_code,
      tests_language: mission.tests_language || 'javascript',
      tests_dependencies: mission.tests_dependencies || {},
      hints: mission.hints || [],
      learning_objectives: mission.learning_objectives || [],
      created_at: mission.created_at,
      completed_at: mission.completed_at,
    };

    return res.status(200).json({
      success: true,
      mission: missionForClient,
    });

  } catch (error) {
    console.error('[V3MissionDetail] Error:', error);
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
}
