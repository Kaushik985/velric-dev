/**
 * User Missions List API
 * GET /api/v2/missions - List user's V2 missions
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getUserMissions } from '@/lib/mutatedMissionClient';
import { MutatedMission, MutatedMissionStatus } from '@/types/blueprint';

interface MissionListItem {
  id: string;
  title: string;
  description: string;
  status: MutatedMissionStatus;
  difficulty: string;
  sabotageType: string;
  category: string;
  language: string;
  timeLimitMinutes: number;
  attemptCount: number;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  letterGrade?: string;
}

interface MissionsResponse {
  success: boolean;
  missions?: MissionListItem[];
  total?: number;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<MissionsResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed. Use GET.',
    });
  }

  // Authenticate user
  const user = await withAuth(req, res);
  if (!user) return;

  try {
    const { status, limit = '10' } = req.query;

    // Fetch user's missions
    // If no status filter, return all missions (no limit) so client can filter properly
    // If status filter is provided, apply the limit
    const missions = await getUserMissions(user.id, {
      status: status as string,
      limit: status ? parseInt(limit as string, 10) : undefined, // Only limit when status filter is used
    });

    // Transform to list items
    const missionList: MissionListItem[] = missions.map((mission: MutatedMission) => ({
      id: mission.id,
      title: mission.title,
      description: mission.description,
      status: mission.status as MutatedMissionStatus,
      difficulty: mission.sabotageDifficulty,
      sabotageType: mission.sabotageType,
      category: mission.category,
      language: mission.language,
      timeLimitMinutes: mission.timeLimitMinutes,
      attemptCount: mission.attemptCount,
      createdAt: mission.createdAt,
      startedAt: mission.startedAt,
      completedAt: mission.completedAt,
      // letterGrade would come from submission - for now just indicate passed/failed
      letterGrade: mission.status === 'passed' ? 'Passed' : undefined,
    }));

    return res.status(200).json({
      success: true,
      missions: missionList,
      total: missionList.length,
    });

  } catch (error: any) {
    console.error('[ListMissions] Error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch missions',
    });
  }
}
