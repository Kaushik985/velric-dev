// pages/api/survey-based-missions.ts
/**
 * Mission Generation Endpoint
 * Generates missions using resume_json and mission_prompt
 * mission_prompt contains all survey context (education, industry, level, skills, etc.)
 */
import { NextApiRequest, NextApiResponse } from 'next';
import { supabase } from '@/lib/supabaseClient';
import { generateMissionsFromParams, MissionGenerationParams } from '@/lib/ai';
import type { StaticMission } from '@/data/staticMissions';
import { withAuth } from '@/lib/apiAuth';

interface SurveyBasedMissionsRequest {
  count?: number;
  resume_json: any; // User's resume data
  mission_prompt: string; // Complete survey context
}

interface MissionGenerationResponse {
  missions: StaticMission[];
  success: boolean;
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<MissionGenerationResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed',
      missions: []
    });
  }

  try {
    const { resume_json, mission_prompt, count = 3 }: SurveyBasedMissionsRequest = req.body;

    // Validate required parameters
    if (!resume_json) {
      return res.status(400).json({
        success: false,
        error: 'resume_json is required',
        missions: []
      });
    }

    if (!mission_prompt) {
      return res.status(400).json({
        success: false,
        error: 'mission_prompt is required',
        missions: []
      });
    }
    // Authenticate using token - get userId from token, not from body
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const userId = user.id;


    console.log('[Mission Generation] Received request with mission_prompt and resume_json');

    const safeCount = Math.min(Math.max(count, 1), 5);

    console.log(
      `[Mission Generation] Starting parallel generation of ${safeCount} missions`
    );

    // Generate missions in parallel using resume_json and mission_prompt
    const params: MissionGenerationParams = {
      resume_json,
      mission_prompt
    };

    const generatedMissions = await generateMissionsFromParams(
      params,
      safeCount
    );

    if (generatedMissions.length === 0) {
      return res.status(500).json({
        success: false,
        error: 'Failed to generate missions. Please try again.',
        missions: []
      });
    }

    console.log(
      `[Mission Generation] ✅ Successfully generated ${generatedMissions.length} missions in parallel`
    );

    // Optionally store missions in database
    for (const mission of generatedMissions) {
      try {
        // Parse timeEstimate to numeric minutes
        // timeEstimate is now generated as integer minutes (e.g., 45, 60, 90)
        let timeLimitMinutes = 60; // default
        if (mission.timeEstimate) {
          const parsed = parseInt(String(mission.timeEstimate), 10);
          if (!isNaN(parsed) && parsed > 0) {
            timeLimitMinutes = parsed;
          }
        }

        const { data, error: insertError } = await supabase.from('missions').insert({
          title: mission.title,
          description: mission.description,
          field: mission.field,
          time_estimate: mission.timeEstimate,
          time_limit_minutes: timeLimitMinutes,
          category: mission.category,
          company: mission.company,
          context: mission.context,
          type: mission.type,
          language: mission.language,
          topics: mission.topics || null,
          is_ai_generated: true,
          generated_by: 'openai',
          status: 'pending'
        }).select('id').single();

        if (insertError) {
          console.warn('[Mission Generation] Failed to store mission:', insertError);
        } else if (data) {
          console.log('[Mission Generation] ✅ Stored mission:', mission.title, '| ID:', data.id);
        }
      } catch (error) {
        console.error('[Mission Generation] Error storing mission:', error);
      }
    }

    res.status(200).json({
      success: true,
      missions: generatedMissions
    });
  } catch (error) {
    console.error('[Mission Generation] Error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate missions',
      missions: []
    });
  }
}
