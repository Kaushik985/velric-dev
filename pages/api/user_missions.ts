// pages/api/user_missions.ts
import { NextApiRequest, NextApiResponse } from 'next';
import { updateUserMissionStatus } from '@/lib/supabaseClient';
import { UserMissionActionRequest, UserMissionActionResponse } from '@/types';
import { withAuth } from '@/lib/apiAuth';
import { cacheInvalidation } from '@/lib/cache';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<UserMissionActionResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed',
      userMission: {} as any
    });
  }

  try {
    // Authenticate using token - get userId from token, not from body
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const userId = user.id;
    const { missionId, action } = req.body;
    
    // Validation
    if (!missionId || !action) {
      return res.status(400).json({
        success: false,
        error: 'missionId and action are required',
        userMission: {} as any
      });
    }
    
    if (!['star', 'start', 'submit', 'complete'].includes(action)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid action. Must be one of: star, start, submit, complete',
        userMission: {} as any
      });
    }
    
    // Update authenticated user's mission status (userId from token)
    const userMission = await updateUserMissionStatus(userId, missionId, action);
    
    // Invalidate dashboard cache when mission status changes (affects stats)
    if (['submit', 'complete'].includes(action)) {
      await cacheInvalidation.invalidateUserDashboard(userId).catch((err) => {
        console.warn("[User Missions API] Failed to invalidate cache:", err);
      });
    }
    
    res.status(200).json({
      success: true,
      userMission
    });
  } catch (error) {
    console.error('Error updating user mission:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update user mission',
      userMission: {} as any
    });
  }
}