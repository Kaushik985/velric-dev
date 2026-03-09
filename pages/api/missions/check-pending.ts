/**
 * Check Pending Missions API for Non-Technical Users
 * GET /api/missions/check-pending
 *
 * Checks if non-technical user has any pending V1 missions
 * Returns pending missions status to prevent duplicate generation
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';

interface CheckPendingResponse {
  success: boolean;
  hasPending: boolean;
  pendingCount: number;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<CheckPendingResponse>
) {
  // Only allow GET
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      hasPending: false,
      pendingCount: 0,
      error: 'Method not allowed. Use GET.',
    });
  }

  // Authenticate user
  const user = await withAuth(req, res);
  if (!user) return; // Response already sent by withAuth

  try {
    const supabase = getPooledSupabaseClient();
    
    // Check V1 missions with status 'suggested' or 'starred'
    const { data: allUserMissions } = await supabase
      .from("user_mission")
      .select("id, status, mission_id")
      .eq("user_id", user.id);

    const v1Pending = (allUserMissions || []).filter((m: any) => {
      const status = m.status?.toLowerCase();
      return status === 'suggested' || status === 'starred';
    });

    // Get newly generated missions from missions table (without user_mission records)
    let newlyGeneratedMissions: any[] = [];
    try {
      const { data: generatedMissions } = await supabase
        .from("missions")
        .select("id")
        .eq("user_id", user.id);

      if (generatedMissions && generatedMissions.length > 0) {
        const userMissionIds = new Set(
          (allUserMissions || []).map((um: any) => String(um.mission_id))
        );
        newlyGeneratedMissions = generatedMissions.filter((m: any) => 
          !userMissionIds.has(String(m.id))
        );
      }
    } catch (err) {
      console.warn("[CheckPending V1] Error checking generated missions:", err);
    }

    const totalPendingCount = v1Pending.length + newlyGeneratedMissions.length;
    const hasPending = totalPendingCount > 0;

    console.log(
      `[CheckPending V1] User ${user.id} has ${totalPendingCount} pending missions`
    );

    return res.status(200).json({
      success: true,
      hasPending,
      pendingCount: totalPendingCount,
    });
  } catch (error: any) {
    console.error('[CheckPending V1] Error checking pending missions:', error);
    return res.status(500).json({
      success: false,
      hasPending: false,
      pendingCount: 0,
      error: 'Failed to check pending missions',
    });
  }
}
