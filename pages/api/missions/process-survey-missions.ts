// pages/api/missions/process-survey-missions.ts
/**
 * Background job endpoint for processing mission generation
 * Called asynchronously after survey submission
 * Generates mission_prompt and resume_json, then creates missions
 * No database table tracking - updates survey_responses with mission_prompt
 */

import type { NextApiRequest, NextApiResponse } from 'next';
import { supabase } from '@/lib/supabaseClient';
import { getOpenAIClient } from '@/lib/openaiClient';
import { generateMissionsFromParams } from '@/lib/ai';

interface ProcessingRequest {
  userId: string;
  surveyResponseId: string;
  surveyData: {
    fullName: string;
    educationLevel: string;
    industry: string;
    type: string;
    level: string;
    missionFocus: string[];
    missionSubareas: string[];
    strengthAreas: string[];
    learningPreference: string;
    experienceSummary?: string;
  };
  pdfText?: string;
}

interface ProcessingResponse {
  success: boolean;
  message: string;
  error?: string;
}

/**
 * Generate mission prompt from survey data
 */
async function generateMissionPrompt(surveyData: ProcessingRequest['surveyData']): Promise<string | null> {
  const openai = getOpenAIClient();
  if (!openai) {
    console.warn('[Mission Background] ⚠️ OpenAI API not configured');
    return null;
  }

  try {
    const prompt = `You are an expert career development consultant. Based on the following survey data, generate a personalized mission prompt that can be used to generate tailored professional development missions.

User Profile:
- Name: ${surveyData.fullName}
- Education Level: ${surveyData.educationLevel}
- Industry Focus: ${surveyData.industry}
- Type Focus: ${surveyData.type}
- Difficulty Level: ${surveyData.level}
- Mission Focus Areas: ${surveyData.missionFocus.join(', ')}
- Mission Sub-Areas: ${surveyData.missionSubareas.join(', ')}
- Strength Areas: ${surveyData.strengthAreas.join(', ')}
- Learning Preference: ${surveyData.learningPreference}
${surveyData.experienceSummary ? `- Experience Summary: ${surveyData.experienceSummary}` : ''}

Generate a comprehensive, concise and personalized prompt. The prompt should feel personal and specific to this individual's profile. Return ONLY the prompt, nothing else.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 1024,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
    });

    return completion.choices[0]?.message?.content || null;
  } catch (error) {
    console.error('[Mission Background] ❌ Error generating mission prompt:', error);
    return null;
  }
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ProcessingResponse>
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'Method not allowed' });
  }

  // Verify internal request (skip check if secret not configured - allows development without .env)
  const internalSecret = req.headers['x-internal-secret'];
  const expectedSecret = process.env.INTERNAL_API_SECRET;
  
  // Log authorization attempt for debugging
  console.log('[Mission Background] 🔐 Authorization check:', {
    hasInternalSecret: !!process.env.INTERNAL_API_SECRET,
    receivedHeader: !!internalSecret,
    secretMatch: internalSecret === expectedSecret,
    isProduction: process.env.NODE_ENV === 'production',
  });
  
  // If secret is configured, require it to match
  if (expectedSecret && internalSecret !== expectedSecret) {
    console.error('[Mission Background] ❌ Unauthorized request - invalid secret', {
      hasConfiguredSecret: !!expectedSecret,
      receivedSecret: !!internalSecret,
    });
    return res.status(401).json({ success: false, message: 'Unauthorized - invalid secret' });
  }
  
  // In development/staging without secret configured, allow but warn
  if (!expectedSecret) {
    console.warn('[Mission Background] ⚠️ No INTERNAL_API_SECRET configured - allowing request without verification');
  }

  const { userId, surveyResponseId, surveyData }: ProcessingRequest = req.body;

  if (!userId || !surveyResponseId) {
    return res.status(400).json({ success: false, message: 'Missing required fields' });
  }

  try {
    console.log('[Mission Background] 🚀 Starting background mission processing for user:', userId);

    // Step 1: Generate mission prompt
    console.log('[Mission Background] 🎯 Generating mission prompt...');
    const mission_prompt = await generateMissionPrompt(surveyData);

    if (!mission_prompt) {
      throw new Error('Failed to generate mission prompt');
    }

    console.log('[Mission Background] ✅ Mission prompt generated, length:', mission_prompt.length);

    // Step 2: Update survey with mission prompt
    console.log('[Mission Background] 💾 Updating survey with mission prompt...');
    const { error: updateError } = await supabase
      .from('survey_responses')
      .update({
        mission_prompt,
        updated_at: new Date().toISOString(),
      })
      .eq('id', surveyResponseId);

    if (updateError) {
      throw new Error(`Failed to update survey: ${updateError.message}`);
    }

    console.log('[Mission Background] ✅ Survey updated with mission prompt');

    // Step 3: Generate missions
    console.log('[Mission Background] 🎲 Generating personalized missions...');
    try {
      const missions = await generateMissionsFromParams(
        {
          resume_json: surveyData,
          mission_prompt,
        },
        3 // Generate 3 missions
      );

      if (missions && missions.length > 0) {
        console.log('[Mission Background] ✅ Successfully generated', missions.length, 'missions');
      }

      // Success - mission_prompt is now in database, which signals to UI that processing is complete
      console.log('[Mission Background] ✅ Mission processing completed successfully for user:', userId);
      return res.status(200).json({
        success: true,
        message: 'Missions generated successfully',
      });
    } catch (missionError) {
      console.error('[Mission Background] ⚠️ Error generating missions (but prompt was saved):', missionError);
      // Don't fail entirely if mission generation fails - prompt is already saved
      return res.status(200).json({
        success: true,
        message: 'Mission prompt generated (mission generation had issues but will retry)',
      });
    }
  } catch (error) {
    console.error('[Mission Background] ❌ Error processing missions:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    return res.status(500).json({
      success: false,
      message: 'Failed to process missions',
      error: errorMessage,
    });
  }
}
