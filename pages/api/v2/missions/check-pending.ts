/**
 * Check Pending Missions API
 * GET /api/v2/missions/check-pending
 *
 * Checks if user has any pending missions without triggering generation
 * Returns pending missions status to prevent duplicate generation
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import { getActiveMissionsForUser } from '@/lib/mutatedMissionClient';
import { MutatedMission } from '@/types/blueprint';

interface CheckPendingResponse {
  success: boolean;
  hasPending: boolean;
  pendingCount: number;
  missions?: MutatedMission[];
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
    // Fetch all active missions for the user
    const activeMissions = await getActiveMissionsForUser(user.id);

    console.log(
      `[CheckPending] User ${user.id} has ${activeMissions.length} pending missions`
    );

    return res.status(200).json({
      success: true,
      hasPending: activeMissions.length > 0,
      pendingCount: activeMissions.length,
      missions: activeMissions,
    });
  } catch (error: any) {
    console.error('[CheckPending] Error checking pending missions:', error);
    return res.status(500).json({
      success: false,
      hasPending: false,
      pendingCount: 0,
      error: 'Failed to check pending missions',
    });
  }
}
