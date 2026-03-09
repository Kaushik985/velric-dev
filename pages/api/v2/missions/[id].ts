/**
 * Mission Detail API
 * GET /api/v2/missions/[id] - Get mission by ID
 * PATCH /api/v2/missions/[id] - Update mission (start, etc.)
 * DELETE /api/v2/missions/[id] - Delete mission
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { withAuth } from '@/lib/apiAuth';
import {
  getMutatedMissionById,
  updateMissionStatus,
  startMission,
  deleteMutatedMission,
} from '@/lib/mutatedMissionClient';
import { MutatedMission, MutatedMissionStatus } from '@/types/blueprint';

interface MissionResponse {
  success: boolean;
  mission?: MutatedMission;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<MissionResponse>
) {
  // Authenticate user
  const user = await withAuth(req, res);
  if (!user) return;

  const { id } = req.query;

  if (!id || typeof id !== 'string') {
    return res.status(400).json({
      success: false,
      error: 'Mission ID is required',
    });
  }

  switch (req.method) {
    case 'GET':
      return handleGet(req, res, id, user.id);
    case 'PATCH':
      return handlePatch(req, res, id, user.id);
    case 'DELETE':
      return handleDelete(req, res, id, user.id);
    default:
      return res.status(405).json({
        success: false,
        error: 'Method not allowed. Use GET, PATCH, or DELETE.',
      });
  }
}

/**
 * GET - Fetch mission by ID
 */
async function handleGet(
  req: NextApiRequest,
  res: NextApiResponse<MissionResponse>,
  missionId: string,
  userId: string
) {
  try {
    const mission = await getMutatedMissionById(missionId);

    if (!mission) {
      return res.status(404).json({
        success: false,
        error: 'Mission not found',
      });
    }

    // Security check: User can only view their own missions
    if (mission.userId !== userId) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. This mission belongs to another user.',
      });
    }

    // Sanitize response based on mission status
    const sanitizedMission = sanitizeMissionForResponse(mission);

    return res.status(200).json({
      success: true,
      mission: sanitizedMission,
    });

  } catch (error: any) {
    console.error('[GetMission] Error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch mission',
    });
  }
}

/**
 * PATCH - Update mission (start, abandon, etc.)
 */
async function handlePatch(
  req: NextApiRequest,
  res: NextApiResponse<MissionResponse>,
  missionId: string,
  userId: string
) {
  try {
    const { action } = req.body;

    // First fetch the mission
    const mission = await getMutatedMissionById(missionId);

    if (!mission) {
      return res.status(404).json({
        success: false,
        error: 'Mission not found',
      });
    }

    // Security check
    if (mission.userId !== userId) {
      return res.status(403).json({
        success: false,
        error: 'Access denied. This mission belongs to another user.',
      });
    }

    // Handle different actions
    switch (action) {
      case 'start':
        return handleStartMission(res, mission, userId);
      case 'abandon':
        return handleAbandonMission(res, mission);
      default:
        return res.status(400).json({
          success: false,
          error: 'Invalid action. Use "start" or "abandon".',
        });
    }

  } catch (error: any) {
    console.error('[PatchMission] Error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to update mission',
    });
  }
}

/**
 * Start a mission (set started_at timestamp)
 */
async function handleStartMission(
  res: NextApiResponse<MissionResponse>,
  mission: MutatedMission,
  userId: string
) {
  // Check if already started
  if (mission.status !== 'pending') {
    return res.status(400).json({
      success: false,
      error: `Cannot start mission. Current status: ${mission.status}`,
    });
  }

  const result = await startMission(mission.id, userId);

  if (!result.success) {
    return res.status(500).json({
      success: false,
      error: result.error || 'Failed to start mission',
    });
  }

  // Return updated mission
  const updatedMission = await getMutatedMissionById(mission.id);
  const sanitizedMission = updatedMission ? sanitizeMissionForResponse(updatedMission) : undefined;

  return res.status(200).json({
    success: true,
    mission: sanitizedMission,
  });
}

/**
 * Abandon a mission
 */
async function handleAbandonMission(
  res: NextApiResponse<MissionResponse>,
  mission: MutatedMission
) {
  // Check if can be abandoned
  if (mission.status === 'passed' || mission.status === 'failed') {
    return res.status(400).json({
      success: false,
      error: 'Cannot abandon a completed mission.',
    });
  }

  const result = await updateMissionStatus(mission.id, 'failed');

  if (!result.success) {
    return res.status(500).json({
      success: false,
      error: result.error || 'Failed to abandon mission',
    });
  }

  return res.status(200).json({
    success: true,
    mission: { ...mission, status: 'failed' as MutatedMissionStatus },
  });
}

/**
 * DELETE - Delete a mission
 */
async function handleDelete(
  req: NextApiRequest,
  res: NextApiResponse<MissionResponse>,
  missionId: string,
  userId: string
) {
  try {
    const result = await deleteMutatedMission(missionId, userId);

    if (!result.success) {
      const statusCode = result.error?.includes('not found') ? 404
        : result.error?.includes('Unauthorized') ? 403
        : 500;

      return res.status(statusCode).json({
        success: false,
        error: result.error || 'Failed to delete mission',
      });
    }

    return res.status(200).json({
      success: true,
    });

  } catch (error: any) {
    console.error('[DeleteMission] Error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to delete mission',
    });
  }
}

/**
 * Sanitize mission for response (hide solution until completed)
 */
function sanitizeMissionForResponse(mission: MutatedMission): MutatedMission {
  const isCompleted = mission.status === 'passed' || mission.status === 'failed';

  return {
    ...mission,
    // Only reveal solution after completion
    solutionCode: isCompleted ? mission.solutionCode : '[HIDDEN - Complete the mission to see the solution]',
    // Don't reveal exact sabotage details
    sabotageDescription: isCompleted ? mission.sabotageDescription : 'Find and fix the bug!',
    sabotageLines: isCompleted ? mission.sabotageLines : undefined,
  };
}
