// pages/api/user/missions/[missionId].ts
import { NextApiRequest, NextApiResponse } from 'next';
import { getUserMissionStatus } from '@/lib/supabaseClient';
import { withAuth } from '@/lib/apiAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    // Authenticate using token - get userId from token, not from query
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const userId = user.id;
    const { missionId } = req.query;

    if (!missionId || typeof missionId !== 'string') {
      return res.status(400).json({ success: false, error: 'Mission ID is required' });
    }

    // Get authenticated user's mission status (userId from token)
    const userMission = await getUserMissionStatus(userId, missionId);

    res.status(200).json({ 
      success: true, 
      userMission: userMission || null
    });
  } catch (error) {
    console.error('Error fetching user mission status:', error);
    res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to fetch mission status' 
    });
  }
}