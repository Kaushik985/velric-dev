// pages/api/user/missions/start.ts
import { NextApiRequest, NextApiResponse } from 'next';
import { updateUserMissionStatus } from '@/lib/supabaseClient';
import { withAuth } from '@/lib/apiAuth';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    // Authenticate using token - get userId from token, not from body
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const userId = user.id;
    const { missionId } = req.body;

    if (!missionId) {
      return res.status(400).json({ 
        success: false, 
        error: 'Mission ID is required' 
      });
    }

    const supabase = getPooledSupabaseClient();

    // Fetch mission to get time_limit_minutes and time_estimate as fallback
    const { data: mission, error: missionError } = await supabase
      .from('missions')
      .select('time_limit_minutes, time_estimate')
      .eq('id', missionId)
      .single();

    if (missionError || !mission) {
      console.error('[Start Mission] Error fetching mission:', missionError);
      return res.status(404).json({
        success: false,
        error: 'Mission not found'
      });
    }

    // Calculate time limit: use time_limit_minutes, fallback to parsing time_estimate, default 60
    let timeLimitMinutes = mission.time_limit_minutes;
    
    if (!timeLimitMinutes && mission.time_estimate) {
      // Parse time_estimate as integer minutes (e.g., "45" -> 45 minutes)
      const parsed = parseInt(String(mission.time_estimate), 10);
      if (!isNaN(parsed) && parsed > 0) {
        timeLimitMinutes = parsed;
        console.log('[Start Mission] Parsed time_estimate to minutes:', timeLimitMinutes);
      }
    }
    
    // Final fallback to 60 minutes if still not determined
    if (!timeLimitMinutes) {
      timeLimitMinutes = 60;
    }
    
    const deadline = new Date();
    deadline.setMinutes(deadline.getMinutes() + timeLimitMinutes);

    // Update authenticated user's mission status to 'in_progress' (userId from token)
    const userMission = await updateUserMissionStatus(userId, missionId, 'start');

    // Update the user_mission with deadline
    const { error: updateError } = await supabase
      .from('user_mission')
      .update({ 
        deadline: deadline.toISOString(),
        time_expired: false
      })
      .eq('user_id', userId)
      .eq('mission_id', missionId);

    if (updateError) {
      console.error('[Start Mission] Error setting deadline:', updateError);
    }

    console.log(`[Start Mission] Mission started with ${timeLimitMinutes} minute deadline:`, deadline.toISOString());

    res.status(200).json({
      success: true,
      userMission: {
        ...userMission,
        deadline: deadline.toISOString(),
        time_limit_minutes: timeLimitMinutes
      },
      startedAt: userMission.started_at || new Date().toISOString(),
      message: 'Mission started successfully'
    });
  } catch (error) {
    console.error('Error starting mission:', error);
    res.status(500).json({ 
      success: false, 
      error: error instanceof Error ? error.message : 'Failed to start mission' 
    });
  }
}