/**
 * V3 Missions List API
 * GET /api/v3/missions
 *
 * Returns all V3 problems for the authenticated user
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getPooledServiceClient } from '@/lib/pooledServiceClient';

interface V3MissionSummary {
  id: string;
  problem_id: string;
  status: string;
  challenge_title: string;
  challenge_difficulty: string;
  challenge_estimated_time_hours: string;
  starter_code_language: string;
  created_at: string;
  completed_at: string | null;
}

interface MissionsListResponse {
  success: boolean;
  missions?: V3MissionSummary[];
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<MissionsListResponse>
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

  try {
    const supabase = getPooledServiceClient();
    if (!supabase) {
      return res.status(500).json({ success: false, error: 'Database unavailable' });
    }

    // Fetch user's V3 missions
    const { data: missions, error: missionsError } = await supabase
      .from('v3_generated_problems')
      .select(`
        id,
        problem_id,
        status,
        challenge_title,
        challenge_difficulty,
        challenge_estimated_time_hours,
        starter_code_language,
        created_at,
        completed_at
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (missionsError) {
      console.error('[V3MissionsList] Error:', missionsError);
      return res.status(500).json({ success: false, error: 'Failed to fetch missions' });
    }

    return res.status(200).json({
      success: true,
      missions: missions || [],
    });

  } catch (error) {
    console.error('[V3MissionsList] Error:', error);
    return res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Internal server error',
    });
  }
}
