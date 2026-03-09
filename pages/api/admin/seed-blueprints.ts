// pages/api/admin/seed-blueprints.ts
// API endpoint to seed V2 blueprints into the database

import { NextApiRequest, NextApiResponse } from 'next';
import { allBlueprints } from '@/data/blueprints';
import { seedAllBlueprints, SeedResult } from '@/lib/blueprintClient';

interface SeedBlueprintsResponse {
  success: boolean;
  message: string;
  seeded?: number;
  failed?: number;
  details?: SeedResult['details'];
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<SeedBlueprintsResponse>
) {
  // Only allow POST requests
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      message: 'Method not allowed',
      error: 'Use POST to seed blueprints',
    });
  }

  try {
    // Optional admin key authentication
    const { adminKey } = req.body || {};
    if (process.env.ADMIN_SECRET_KEY && adminKey !== process.env.ADMIN_SECRET_KEY) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized',
        error: 'Invalid or missing admin key',
      });
    }

    // Check if we have blueprints to seed
    if (!allBlueprints || allBlueprints.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No blueprints found',
        error: 'The blueprint library is empty',
      });
    }

    console.log(`[SeedBlueprints] Starting seed of ${allBlueprints.length} blueprints...`);

    // Seed all blueprints
    const result = await seedAllBlueprints(allBlueprints);

    console.log(`[SeedBlueprints] Completed: ${result.seeded} seeded, ${result.failed} failed`);

    if (result.success) {
      return res.status(200).json({
        success: true,
        message: `Successfully seeded ${result.seeded} blueprints`,
        seeded: result.seeded,
        failed: result.failed,
        details: result.details,
      });
    } else {
      return res.status(207).json({
        success: false,
        message: `Partial success: ${result.seeded} seeded, ${result.failed} failed`,
        seeded: result.seeded,
        failed: result.failed,
        details: result.details,
      });
    }
  } catch (error: any) {
    console.error('[SeedBlueprints] Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message || 'Unknown error occurred',
    });
  }
}
