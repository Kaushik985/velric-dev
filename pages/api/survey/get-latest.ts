// pages/api/survey/get-latest.ts
/**
 * Get the latest survey response for the authenticated user
 * Used to check if mission_prompt has been generated
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { supabase } from '@/lib/supabaseClient';

interface GetLatestResponse {
  success: boolean;
  data?: {
    id: string;
    mission_prompt: string | null;
    mission_focus: string[];
    mission_subareas: string[];
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<GetLatestResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed',
    });
  }

  try {
    // Get the user ID from the auth session
    const userId = req.headers['x-user-id'] as string;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
      });
    }

    // Get the latest survey response
    const { data: survey, error } = await supabase
      .from('survey_responses')
      .select('id, mission_prompt, mission_focus, mission_subareas')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error && error.code !== 'PGRST116') {
      console.error('[Get Latest Survey] Error:', error);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch survey',
      });
    }

    if (!survey) {
      return res.status(404).json({
        success: false,
        error: 'No survey found',
      });
    }

    return res.status(200).json({
      success: true,
      data: survey,
    });
  } catch (error) {
    console.error('[Get Latest Survey] Unexpected error:', error);
    return res.status(500).json({
      success: false,
      error: 'Unexpected error',
    });
  }
}
