import { NextApiRequest, NextApiResponse } from 'next';
import { USE_DUMMY } from '@/lib/supabaseClient';
import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';
import { getPooledAnonClient } from '@/lib/pooledAnonClient';
import { getPooledServiceClient } from '@/lib/pooledServiceClient';
import { getOpenAIClient } from '@/lib/openaiClient';
import { withAuth } from '@/lib/apiAuth';
import { cacheInvalidation } from '@/lib/cache';
import {
  EDUCATION_LEVELS,
  INDUSTRIES,
  VALID_LEARNING_PREFERENCES,
} from '@/data/surveyConstants';
import { validateStrengthAreas as validateStrengthAreasShared } from '@/utils/surveyValidation';

/**
 * Step 1: Generate initial mission prompt using GPT-4o mini (fast & cost-effective)
 */
async function generateInitialMissionPrompt(surveyData: {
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
}): Promise<string | null> {
  const openai = getOpenAIClient();
  if (!openai) {
    console.warn('[Mission Prompt - Generation] ⚠️ OpenAI API key not configured');
    return null;
  }

  try {

    const generationPrompt = `You are an expert career development consultant. Based on the following survey data, generate a personalized mission prompt that can be used to generate tailored professional development missions for another LLM Model.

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

Generate a comprehensive, concise and personalized prompt that:
1. Summarizes this user's professional profile and aspirations
2. Highlights their key strengths and areas for growth
3. Incorporates their industry focus, mission focus areas, specific sub-areas, and type focus (technical or non-technical)
4. Respects their learning preference
5. Suggests types of missions that would be most valuable for their development based on their selected sub-areas and focus type
6. Includes context about their difficulty level and expected outcomes
7. Can be used later to generate highly personalized missions aligned with their goals
8. Mention in the prompt that missions are to be generated in such a way that they can be responded by candidate in simple words for approach and simple codes for technical implementation.

The prompt should be self-explanatory and detailed enough for mission generation. It should feel personal and specific to this individual's profile. Return ONLY the prompt, nothing else.`;

    console.log('[Mission Prompt - Generation] 🚀 Step 1: Generating initial prompt using GPT-4o mini...');
    
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      max_tokens: 1024,
      messages: [
        {
          role: 'user',
          content: generationPrompt,
        },
      ],
      temperature: 0.7,
    });

    const generatedPrompt = completion.choices[0]?.message?.content || null;
    
    if (generatedPrompt) {
      console.log('[Mission Prompt - Generation] ✅ Initial prompt generated, length:', generatedPrompt.length, 'chars');
      return generatedPrompt;
    } else {
      console.warn('[Mission Prompt - Generation] ⚠️ No content in response');
      return null;
    }
  } catch (error) {
    console.error('[Mission Prompt - Generation] ❌ Error generating initial prompt:', {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

/**
 * Step 2: Verify and improve mission prompt using GPT-4 (if not 10/10, refine it)
 */
async function verifyAndImproveMissionPrompt(
  generatedPrompt: string,
  surveyData: {
    fullName: string;
    educationLevel: string;
    industry: string;
    type: string;
    level: string;
    missionFocus: string[];
    strengthAreas: string[];
    learningPreference: string;
    experienceSummary?: string;
  }
): Promise<string> {
  const openai = getOpenAIClient();
  if (!openai) {
    console.warn('[Mission Prompt - Verification] ⚠️ OpenAI API key not configured');
    return generatedPrompt; // Return original if API key missing
  }

  try {

    const verificationPrompt = `You are an expert career development consultant and quality assurance specialist. Review the following mission prompt and rate it out of 10 based on these criteria:
1. Does it clearly summarize the user's professional profile and aspirations?
2. Does it highlight their key strengths and areas for growth?
3. Does it incorporate their industry focus and mission focus areas?
4. Does it respect their learning preference?
5. Does it suggest appropriate mission types for their development?
6. Does it include context about difficulty level and expected outcomes?
7. Is it self-explanatory and detailed enough for mission generation?
8. Does it mention that missions should be simple in approach/code for candidate understanding?
9. Is the prompt flexible for various mission types?
10. Does it feel personal and specific to this individual's profile?

USER DATA FOR CONTEXT:
- Name: ${surveyData.fullName}
- Education Level: ${surveyData.educationLevel}
- Industry Focus: ${surveyData.industry}
- Type Focus: ${surveyData.type}
- Difficulty Level: ${surveyData.level}
- Mission Focus Areas: ${surveyData.missionFocus.join(', ')}
- Strength Areas: ${surveyData.strengthAreas.join(', ')}
- Learning Preference: ${surveyData.learningPreference}
${surveyData.experienceSummary ? `- Experience Summary: ${surveyData.experienceSummary}` : ''}

MISSION PROMPT TO REVIEW:
${generatedPrompt}

If the prompt scores 10/10, respond with:
{
  "rating": 10,
  "feedback": "Excellent prompt that meets all criteria",
  "finalPrompt": "${generatedPrompt}"
}

If the prompt scores less than 10/10, improve it using ONLY the user data provided above (do not add extra information) and respond with:
{
  "rating": <score>,
  "feedback": "<brief feedback on improvements>",
  "finalPrompt": "<improved prompt here>"
}

Return ONLY valid JSON, nothing else.`;

    console.log('[Mission Prompt - Verification] 🔍 Step 2: Verifying and improving prompt using GPT-4...');
    
    const completion = await openai.chat.completions.create({
      model: 'gpt-4',
      max_tokens: 1500,
      messages: [
        {
          role: 'user',
          content: verificationPrompt,
        },
      ],
      temperature: 0.3, // Lower temperature for consistent review
    });

    const responseContent = completion.choices[0]?.message?.content || null;
    
    if (!responseContent) {
      console.warn('[Mission Prompt - Verification] ⚠️ No response from GPT-4');
      return generatedPrompt;
    }

    // Parse JSON response
    const cleaned = responseContent
      .replace(/^```(?:json)?/im, '')
      .replace(/```$/m, '')
      .trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/m);
    const jsonText = jsonMatch ? jsonMatch[0] : cleaned;

    let verificationResult: any;
    try {
      verificationResult = JSON.parse(jsonText);
    } catch (e) {
      console.warn('[Mission Prompt - Verification] ⚠️ Failed to parse verification response');
      return generatedPrompt;
    }

    const rating = verificationResult.rating || 0;
    const finalPrompt = verificationResult.finalPrompt || generatedPrompt;

    if (rating === 10) {
      console.log('[Mission Prompt - Verification] ✅ Prompt rated 10/10 - No improvements needed');
    } else {
      console.log(`[Mission Prompt - Verification] 📈 Prompt rated ${rating}/10 - Improvements applied`);
      console.log('[Mission Prompt - Verification] Feedback:', verificationResult.feedback);
    }

    return finalPrompt;
  } catch (error) {
    console.error('[Mission Prompt - Verification] ❌ Error during verification:', {
      error: error instanceof Error ? error.message : String(error),
    });
    return generatedPrompt; // Return original if verification fails
  }
}

/**
 * Main function: Generate, verify, and improve mission prompt
 * Step 1: GPT-4o mini generates the initial prompt (fast & cheap)
 * Step 2: GPT-4 verifies and improves if not 10/10
 */
async function generateMissionPrompt(surveyData: {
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
}): Promise<string | null> {
  try {
    // Step 1: Generate initial prompt using GPT-4o mini
    const initialPrompt = await generateInitialMissionPrompt(surveyData);
    
    if (!initialPrompt) {
      console.warn('[Mission Prompt] ⚠️ Failed to generate initial prompt');
      return null;
    }

    // Step 2: Verify and improve using GPT-4
    const finalPrompt = await verifyAndImproveMissionPrompt(initialPrompt, surveyData);
    
    console.log('[Mission Prompt] ✅ Mission prompt generation and verification complete');
    return finalPrompt;
  } catch (error) {
    console.error('[Mission Prompt] ❌ Error in mission prompt pipeline:', {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}
// Create admin client for updating users table (requires service role key)
// Uses pooled connection for better performance under 

const supabaseAdmin = getPooledSupabaseClient();


// Rate limiting store (in production, use Redis or database)
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

// Rate limiting function
function checkRateLimit(identifier: string, maxRequests: number = 10, windowMs: number = 3600000): boolean {
  const now = Date.now();
  const userLimit = rateLimitStore.get(identifier);
  
  if (!userLimit || now > userLimit.resetTime) {
    rateLimitStore.set(identifier, { count: 1, resetTime: now + windowMs });
    return true;
  }
  
  if (userLimit.count >= maxRequests) {
    return false;
  }
  
  userLimit.count++;
  return true;
}

// Use constants from centralized file
const VALID_EDUCATION_LEVELS = EDUCATION_LEVELS;
const VALID_INDUSTRIES = INDUSTRIES;
// VALID_LEARNING_PREFERENCES is already imported and can be used directly

// Validation functions
function validateFullName(name: string): string | null {
  if (!name || typeof name !== 'string') return 'Name is required';
  const trimmed = name.trim();
  if (trimmed.length < 2) return 'Name must be at least 2 characters';
  if (trimmed.length > 50) return 'Name must be under 50 characters';
  if (!/^[a-zA-Z\s'-]+$/.test(trimmed)) return 'Name contains invalid characters';
  return null;
}

function validateEducationLevel(level: string): string | null {
  if (!level || !EDUCATION_LEVELS.includes(level)) {
    return 'Invalid education level';
  }
  return null;
}

function validateIndustry(industry: string): string | null {
  if (!industry || !INDUSTRIES.includes(industry)) {
    return 'Invalid industry';
  }
  return null;
}

function validateMissionFocus(focus: string[], industry: string): string | null {
  if (!Array.isArray(focus) || focus.length === 0) {
    return 'Please select at least 1 mission focus';
  }
  
  // In a real implementation, validate against industry-specific options
  if (focus.some(item => typeof item !== 'string' || item.length > 100)) {
    return 'Invalid mission focus options';
  }
  
  return null;
}

function validateStrengthAreas(strengths: string[], industry?: string, type?: string): string | null {
  return validateStrengthAreasShared(strengths, industry, type);
}

function validateLearningPreference(preference: string): string | null {
  if (!preference || !VALID_LEARNING_PREFERENCES.includes(preference)) {
    return 'Invalid learning preference';
  }
  return null;
}

function validatePortfolioFile(file: any): string | null {
  if (!file) return null; // Optional
  
  // Accept string (filename) or object format
  if (typeof file === 'string') {
    // Just a filename string - acceptable for already-uploaded files
    if (file.length > 255) return 'Filename too long';
    return null;
  }
  
  if (typeof file !== 'object') return 'Invalid file format';
  
  const { filename, size, type } = file;
  
  if (!filename || typeof filename !== 'string') return 'Invalid filename';
  if (!size || typeof size !== 'number' || size > 10 * 1024 * 1024) {
    return 'File too large (max 10MB)';
  }
  
  const allowedTypes = [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];
  
  if (type && !allowedTypes.includes(type)) {
    return 'Invalid file type';
  }
  
  return null;
}

function validatePortfolioUrl(url: string): string | null {
  if (!url) return null; // Optional
  
  try {
    const urlObj = new URL(url);
    if (!['http:', 'https:'].includes(urlObj.protocol)) {
      return 'URL must use HTTP or HTTPS';
    }
    return null;
  } catch {
    return 'Invalid URL format';
  }
}

function sanitizeInput(input: string): string {
  if (typeof input !== 'string') return '';
  // Remove null characters and invalid Unicode sequences
  return input
    .replace(/\u0000/g, '') // Remove null characters
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, '') // Remove control characters
    .trim()
    .slice(0, 1000); // Prevent extremely long inputs
}

// Sanitize JSON objects to remove null characters and invalid Unicode
function sanitizeJsonObject(obj: any): any {
  if (obj === null || obj === undefined) return null;
  if (typeof obj === 'string') {
    return obj
      .replace(/\u0000/g, '') // Remove null characters
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g, ''); // Remove control characters
  }
  if (Array.isArray(obj)) {
    return obj.map(item => sanitizeJsonObject(item));
  }
  if (typeof obj === 'object') {
    const sanitized: any = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        sanitized[key] = sanitizeJsonObject(obj[key]);
      }
    }
    return sanitized;
  }
  return obj;
}

// Main handler
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST' && req.method !== 'PUT') {
    return res.status(405).json({
      success: false,
      code: 'METHOD_NOT_ALLOWED',
      message: 'Method not allowed'
    });
  }

  try {
    // Rate limiting
    const clientIp = req.headers['x-forwarded-for'] || req.connection.remoteAddress || 'unknown';
    const identifier = Array.isArray(clientIp) ? clientIp[0] : clientIp;
    
    if (!checkRateLimit(identifier, 10, 3600000)) { // 10 requests per hour
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please try again later.'
      });
    }

    // Authenticate using token - get userId from token, not from body
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    // Get user ID from authenticated user
    const userId = user.id;

    // Extract token to create authenticated Supabase client for RLS
    // This ensures we query and update with the correct user context
    const token = req.headers.authorization?.replace('Bearer ', '') || null;
    // Use pooled anon client for authenticated requests
    // Supabase automatically uses Bearer token from Authorization header in request
    // RLS policies enforce row-level security based on token user
    const authenticatedSupabase = getPooledAnonClient(); // No fallback - require authentication

    console.log('[Survey Submit] Authenticated user:', { userId, email: user.email });

    // Fetch user's company information if available
    let userCompany: string | null = null;
    try {
      const { data: userData, error: userError } = await authenticatedSupabase
        .from("users")
        .select("company")
        .eq("id", userId)
        .single();
      
      if (!userError && userData?.company) {
        userCompany = userData.company;
        console.log('[Survey Submit] User company found:', userCompany);
      }
    } catch (err) {
      console.warn('[Survey Submit] Error fetching user company:', err);
    }

    // Parse and validate request body
    const {
      fullName,
      educationLevel,
      industry,
      type,
      level,
      missionFocus,
      subAreas,
      strengthAreas,
      learningPreference,
      portfolioFile,
      portfolioUrl,
      headshotUrl,
      platformConnections,
      logisticsPreferences,
      metadata,
      experienceSummary,
      interviewAvailability,
      yearOfGraduation,
      joiningAvailability,
      year_of_graduation,
      joining_availability,
      programmingLanguages,
      programming_languages
    } = req.body;

    // Use camelCase or snake_case for programming languages
    const programmingLanguagesValue = programmingLanguages || programming_languages || [];

    // Use camelCase versions if provided, otherwise fall back to snake_case
    const yearOfGraduationValue = yearOfGraduation || year_of_graduation;
    const joiningAvailabilityValue = joiningAvailability || joining_availability;

    console.log('[Survey Submit] All keys in req.body:', Object.keys(req.body));
    console.log('[Survey Submit] Full request body portfolioFile:', JSON.stringify(portfolioFile, null, 2));
    console.log('[Survey Submit] Full request body portfolioUrl:', portfolioUrl);
    console.log('[Survey Submit] Level received:', level);
    console.log('[Survey Submit] Type received:', type);
    console.log('[Survey Submit] Full request body headshotUrl:', headshotUrl);
    console.log('[Survey Submit] LogisticsPreferences received:', JSON.stringify(logisticsPreferences, null, 2));
    console.log('[Survey Submit] Mission Focus received:', missionFocus);
    console.log('[Survey Submit] Sub Areas received:', subAreas);
    console.log('[Survey Submit] Experience Summary received:', experienceSummary ? `✅ Length: ${experienceSummary.length}` : '❌ null/undefined');
    console.log('[Survey Submit] Year of Graduation received:', yearOfGraduationValue);
    console.log('[Survey Submit] Joining Availability received:', joiningAvailabilityValue);

      // Debug: Log level value from request
      console.log('[Survey Submit] Incoming level value:', req.body.level);

    // Validation errors collection
    const errors: { [key: string]: string } = {};

    // Validate required fields
    const nameError = validateFullName(fullName);
    if (nameError) errors.fullName = nameError;

    const educationError = validateEducationLevel(educationLevel);
    if (educationError) errors.educationLevel = educationError;

    const industryError = validateIndustry(industry);
    if (industryError) errors.industry = industryError;

    const missionError = validateMissionFocus(missionFocus, industry);
    if (missionError) errors.missionFocus = missionError;

    // Strength areas are now optional - only validate if provided
    if (Array.isArray(strengthAreas) && strengthAreas.length > 0) {
      const strengthError = validateStrengthAreas(strengthAreas, industry, type);
      if (strengthError) errors.strengthAreas = strengthError;
    }

    // Learning preference is now optional - only validate if provided
    if (learningPreference) {
      const learningError = validateLearningPreference(learningPreference);
      if (learningError) errors.learningPreference = learningError;
    }

    // Validate optional fields
    const fileError = validatePortfolioFile(portfolioFile);
    if (fileError) errors.portfolioFile = fileError;

    const urlError = validatePortfolioUrl(portfolioUrl);
    if (urlError) errors.portfolioUrl = urlError;

    // Return validation errors if any
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        errors
      });
    }

    // Sanitize inputs
    const sanitizedData = {
      fullName: sanitizeInput(fullName),
      educationLevel: sanitizeInput(educationLevel),
      industry: sanitizeInput(industry),
      type: sanitizeInput(type),
      level: sanitizeInput(level),
      missionFocus: Array.isArray(missionFocus) ? missionFocus.map(sanitizeInput) : [],
      subAreas: Array.isArray(subAreas) ? subAreas.map(sanitizeInput) : [],
      strengthAreas: Array.isArray(strengthAreas) ? strengthAreas.map(sanitizeInput) : [],
      learningPreference: sanitizeInput(learningPreference),
      portfolioFile,
      portfolioUrl: portfolioUrl ? sanitizeInput(portfolioUrl) : null,
      platformConnections: platformConnections || {},
      logisticsPreferences: logisticsPreferences || null,
      yearOfGraduation: yearOfGraduationValue ? parseInt(String(yearOfGraduationValue)) : null,
      joiningAvailability: joiningAvailabilityValue ? sanitizeInput(joiningAvailabilityValue) : null,
      programmingLanguages: Array.isArray(programmingLanguagesValue) ? programmingLanguagesValue.map(sanitizeInput) : [],
      metadata: metadata || {}
    };

    console.log('[Survey Submit] Sanitized data:', {
      missionFocus: sanitizedData.missionFocus,
      subAreas: sanitizedData.subAreas,
      subAreasCount: sanitizedData.subAreas.length,
      subAreasIsArray: Array.isArray(sanitizedData.subAreas),
      yearOfGraduation: sanitizedData.yearOfGraduation,
      joiningAvailability: sanitizedData.joiningAvailability
    });

    // Extract filename from portfolio URL if provided
    let portfolioFilename = null;
    console.log('[Survey Submit] sanitizedData.portfolioFile:', JSON.stringify(sanitizedData.portfolioFile, null, 2));
    
    if (sanitizedData.portfolioFile?.url) {
      // URL format: https://yzszgcnuxpkvxueivbyx.supabase.co/storage/v1/object/public/portfolio_uploads/1763534928307_HarshGupta_Resume.pdf
      // Extract the filename part
      try {
        const urlParts = sanitizedData.portfolioFile.url.split('/');
        portfolioFilename = urlParts[urlParts.length - 1]; // e.g., "1763534928307_HarshGupta_Resume.pdf"
        console.log('[Survey Submit] ✅ Extracted portfolio filename from URL:', portfolioFilename);
      } catch (e) {
        console.warn('[Survey Submit] Failed to extract filename from portfolio URL', e);
      }
    } else {
      console.log('[Survey Submit] ⚠️ No portfolio URL found in sanitizedData.portfolioFile');
    }

    // NOTE: Mission prompt and missions generation moved to BACKGROUND PROCESSING
    // This prevents timeouts and bad gateway errors from long-running AI operations
    console.log('[Survey Submit] ℹ️ Mission generation will be processed in background (async)');
    const missionPrompt = null; // Will be generated asynchronously

    // Handle dummy mode
    if (USE_DUMMY) {
      const completedAt = new Date().toISOString();
      return res.status(200).json({
        success: true,
        userId,
        message: 'Survey submitted successfully (demo mode - not persisted)',
        profile: {
          onboarded: true,
          completedAt,
          surveyData: sanitizedData
        },
        redirectUrl: '/dashboard',
        completedAt: Date.now()
      });
    }

    // Prepare payload for Supabase
    const payload = {
      user_id: userId,
      full_name: sanitizedData.fullName,
      education_level: sanitizedData.educationLevel,
      industry: sanitizedData.industry,
      type: sanitizedData.type,
      level: sanitizedData.level,
      mission_focus: sanitizedData.missionFocus,
      mission_subareas: sanitizedData.subAreas,
      strength_areas: sanitizedData.strengthAreas,
      learning_preference: sanitizedData.learningPreference,
      programming_languages: sanitizedData.programmingLanguages,
      portfolio: {
        file: portfolioFilename, // Store just the filename, not the full object
        url: sanitizedData.portfolioUrl,
      },
      experience_summary: experienceSummary
        ? sanitizeInput(experienceSummary)
        : (sanitizedData.metadata?.experienceSummary ? sanitizeInput(sanitizedData.metadata.experienceSummary) : null),
      year_of_graduation: sanitizedData.yearOfGraduation,
      joining_availability: sanitizedData.joiningAvailability,
      mission_prompt: missionPrompt, // Store the generated mission prompt
      interview_availability: interviewAvailability ? {
        timeSlots: (interviewAvailability.timeSlots || []).map((slot: any) => ({
          day: sanitizeInput(slot.day || ''),
          startTime: sanitizeInput(slot.startTime || ''),
          endTime: sanitizeInput(slot.endTime || ''),
        })),
        timezone: interviewAvailability.timezone ? sanitizeInput(interviewAvailability.timezone) : null,
      } : null,
      platform_connections: sanitizeJsonObject(sanitizedData.platformConnections),
      logistics_preferences: sanitizedData.logisticsPreferences ? sanitizeJsonObject(sanitizedData.logisticsPreferences) : null,
      metadata: sanitizeJsonObject(sanitizedData.metadata),
      created_at: new Date().toISOString(),
      ...(userCompany && { company: userCompany }),
    };

    console.log('[Survey Submit] ✅ Payload prepared with mission_prompt:', {
      hasMissionPrompt: !!payload.mission_prompt,
      missionPromptLength: (payload.mission_prompt as string | null)?.length || 0,
      missionPromptPreview: (payload.mission_prompt as string | null)?.substring(0, 50) || 'N/A',
      mission_subareas: payload.mission_subareas,
      mission_subareas_length: payload.mission_subareas?.length || 0
    });

    console.log('[Survey Submit] ✅ Level and Logistics in payload:', {
      level: payload.level,
      hasLogisticsPreferences: !!payload.logistics_preferences,
      logisticsPreferencesPreview: payload.logistics_preferences ? JSON.stringify(payload.logistics_preferences).substring(0, 100) : 'null'
    });
    
    console.log('[Survey Submit] experience_summary in payload:', payload.experience_summary ? `✅ Length: ${payload.experience_summary.length}` : '❌ null/undefined');
    
    console.log('[Survey Submit] Final payload:', JSON.stringify(payload, null, 2));

    console.log('[Survey Submit] Storing portfolio data:', {
      portfolioFilename: portfolioFilename,
      portfolioUrl: sanitizedData.portfolioUrl,
      fullPayloadPortfolio: payload.portfolio,
    });

    // Check if survey exists for this authenticated user
    // Use authenticated client to ensure RLS policies are respected
    if (!authenticatedSupabase) {
      return res.status(401).json({ success: false, error: 'Authentication required' });
    }
    const { data: existingSurvey, error: fetchError } = await authenticatedSupabase
      .from("survey_responses")
      .select("id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let surveyData;
    let dbError;

    if (fetchError && fetchError.code !== 'PGRST116') {
      // PGRST116 is "not found" which is fine, other errors are not
      console.error('Error checking for existing survey:', fetchError);
      return res.status(500).json({
        success: false,
        code: 'DATABASE_ERROR',
        message: fetchError.message || 'Failed to check existing survey'
      });
    }

    // If survey exists, update it using survey ID; otherwise insert new one
    // Use authenticated client to ensure RLS policies are respected
    if (existingSurvey && existingSurvey.id) {
      console.log('[Survey Submit] Updating existing survey with ID:', existingSurvey.id, 'for userId:', userId);
      // Remove created_at from update payload (don't update creation time)
      const { created_at, ...updatePayload } = payload;
      // Add updated_at timestamp
      const updatePayloadWithTimestamp = {
        ...updatePayload,
        updated_at: new Date().toISOString()
      };
      
      console.log('[Survey Submit] Update payload mission_subareas:', {
        mission_subareas: updatePayloadWithTimestamp.mission_subareas,
        length: updatePayloadWithTimestamp.mission_subareas?.length || 0
      });
      
      console.log('[Survey Submit] Full update payload keys:', Object.keys(updatePayloadWithTimestamp));
      
      // Update by survey ID, not user_id (more precise)
      // Use authenticated client to ensure we can only update our own survey
      if (!authenticatedSupabase) {
        throw new Error('Authentication required');
      }
      const updateResult = await authenticatedSupabase
        .from("survey_responses")
        .update(updatePayloadWithTimestamp)
        .eq("id", existingSurvey.id)
        .select()
        .single();

      surveyData = updateResult.data;
      dbError = updateResult.error;
      
      console.log('[Survey Submit] Update result:', {
        hasError: !!dbError,
        error: dbError?.message,
        mission_subareas_in_result: surveyData?.mission_subareas
      });
    } else {
      console.log('[Survey Submit] Creating new survey for userId:', userId,payload);
      // Use authenticated client to ensure we can only create surveys for ourselves
      if (!authenticatedSupabase) {
        throw new Error('Authentication required');
      }
      const insertResult = await authenticatedSupabase
        .from("survey_responses")
        .insert([payload])
        .select()
        .single();

      surveyData = insertResult.data;
      dbError = insertResult.error;
    }

    if (dbError) {
      console.error('Supabase database error:', dbError);
      return res.status(500).json({
        success: false,
        code: 'DATABASE_ERROR',
        message: dbError.message || 'Failed to save survey data to database'
      });
    }

    // TRIGGER BACKGROUND MISSION PROCESSING ASYNCHRONOUSLY
    // This doesn't block the survey submission response
    // The button will be disabled in the UI until mission_prompt appears in survey_responses
    if (surveyData?.id) {
      console.log('[Survey Submit] 🔄 Triggering background mission processing for survey:', surveyData.id);
      
      // Fire off background job without awaiting (non-blocking)
      const protocol = req.headers['x-forwarded-proto'] || 'https';
      const host = req.headers['x-forwarded-host'] || req.headers['host'];
      const jobUrl = `${protocol}://${host}/api/missions/process-survey-missions`;
      
      fetch(jobUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-internal-secret': process.env.INTERNAL_API_SECRET || '',
        },
        body: JSON.stringify({
          userId,
          surveyResponseId: surveyData.id,
          surveyData: {
            fullName: sanitizedData.fullName,
            educationLevel: sanitizedData.educationLevel,
            industry: sanitizedData.industry,
            type: sanitizedData.type,
            level: sanitizedData.level,
            missionFocus: sanitizedData.missionFocus,
            missionSubareas: sanitizedData.subAreas,
            strengthAreas: sanitizedData.strengthAreas,
            learningPreference: sanitizedData.learningPreference,
            experienceSummary: experienceSummary || sanitizedData.metadata?.experienceSummary,
          },
        }),
      }).then(async (res) => {
        if (!res.ok) {
          const errorText = await res.text();
          console.error('[Survey Submit] ⚠️ Background job returned error:', {
            status: res.status,
            statusText: res.statusText,
            body: errorText,
            hasInternalSecret: !!process.env.INTERNAL_API_SECRET,
          });
        } else {
          console.log('[Survey Submit] ✅ Background mission processing job queued successfully');
        }
      }).catch((err) => {
        console.error('[Survey Submit] ⚠️ Failed to queue background job:', err.message);
      });
    }

    // Update user's onboarded status and survey_completed_at in users table
    // This field is used by the login API to determine if user should be redirected to survey or dashboard
    // Updated on both survey creation and update
    // Use admin client (service role) to ensure we have permissions to update users table
    const completedAt = new Date().toISOString();
    console.log('[Survey Submit] Updating user record:', { userId, onboarded: true, survey_completed_at: completedAt, profile_image: headshotUrl });
    
    // Use admin client (service role) to ensure we have permissions to update users table
    const clientToUse = supabaseAdmin || authenticatedSupabase;
    const usingAdminClient = !!supabaseAdmin;
    
    console.log('[Survey Submit] Using client:', {
      hasSupabaseAdmin: !!supabaseAdmin,
      hasAuthenticatedSupabase: !!authenticatedSupabase,
      usingAdminClient,
      userId,
    });
    
    if (!supabaseAdmin) {
      console.warn('[Survey Submit] Service role key not available, using regular client (may fail due to RLS)');
    }

    // Prepare user update payload - include profile_image if headshot was uploaded
    const userUpdatePayload: any = {
      onboarded: true,
      survey_completed_at: completedAt,
      profile_complete: true,
    };
    
    // If headshot URL is provided, update profile_image
    if (headshotUrl) {
      userUpdatePayload.profile_image = headshotUrl;
      console.log('[Survey Submit] Setting profile_image to headshot URL:', headshotUrl);
    }

    const { error: updateError, data: updateData } = await clientToUse
      .from("users")
      .update(userUpdatePayload)
      .eq("id", userId)
      .select('id, survey_completed_at, onboarded, profile_complete, profile_image')
      .single();

    if (updateError) {
      console.error('Failed to update user onboarded status:', updateError);
      console.error('Update error details:', {
        code: updateError.code,
        message: updateError.message,
        details: updateError.details,
        hint: updateError.hint,
        userId,
        usingAdminClient,
        hasServiceRoleKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
      });
    } else {
      console.log('Successfully updated user onboarded status and survey_completed_at');
      if (updateData) {
        console.log('[Survey Submit] Verified update - user data:', {
          id: updateData.id,
          survey_completed_at: updateData.survey_completed_at,
          onboarded: updateData.onboarded,
          profile_complete: updateData.profile_complete,
          profile_image: updateData.profile_image,
        });
      }
    }

    // Prepare response - limit surveyData size to prevent large JSON responses
    const responseSurveyData = surveyData ? {
      id: surveyData.id,
      user_id: surveyData.user_id,
      full_name: surveyData.full_name,
      industry: surveyData.industry,
      created_at: surveyData.created_at,
      updated_at: surveyData.updated_at
    } : null;

    console.log('[Survey Submit] ✅ Response prepared with survey ID:', responseSurveyData?.id);

    // Invalidate user profile and dashboard cache after survey submission/update
    await cacheInvalidation.invalidateAllUserData(userId).catch((err) => {
      console.warn('[Survey Submit] Failed to invalidate cache:', err);
    });

    // Success response
    // Include instruction to set localStorage flag for mission processing tracking
    return res.status(200).json({
      success: true,
      userId,
      message: existingSurvey ? 'Survey updated successfully' : 'Survey submitted successfully',
      profile: {
        onboarded: true,
        completedAt,
        surveyData: responseSurveyData
      },
      redirectUrl: '/dashboard',
      completedAt: Date.now(),
      setLocalStorage: {
        key: `processing_mission_${userId}`,
        value: 'true'
      }
    });

  } catch (error) {
    console.error('Survey submission error:', error);
    
    return res.status(500).json({
      success: false,
      code: 'SERVER_ERROR',
      message: 'An unexpected error occurred. Please try again later.'
    });
  }
}

// Increase body size limit for large survey payloads with interactions data
export const config = {
  api: {
    bodyParser: {
      sizeLimit: '2mb', // Increase from default 1mb to 2mb
    },
  },
};