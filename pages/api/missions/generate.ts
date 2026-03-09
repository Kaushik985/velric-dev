// // pages/api/missions/generate.ts
// import { NextApiRequest, NextApiResponse } from "next";
// import { StaticMission } from "@/data/staticMissions";
// import {
//   generateMissionsFromParams,
//   MissionGenerationParams,
// } from "@/lib/ai";
// import { storeAIGeneratedMission, USE_DUMMY } from "@/lib/supabaseClient";
// import OpenAI from "openai";
// import { withAuth } from "@/lib/apiAuth";

// // Initialize OpenAI client
// let openai: OpenAI | null = null;
// if (process.env.OPENAI_API_KEY) {
//   openai = new OpenAI({
//     apiKey: process.env.OPENAI_API_KEY,
//   });
// }

// /**
//  * Step 2: Normalize user data to standard format using OpenAI
//  * Takes mission_prompt and resume_json, converts to standardized format
//  */
// async function normalizeUserData(
//   resume_json: any,
//   mission_prompt: string
// ): Promise<{ normalized_resume: string; normalized_prompt: string }> {
//   if (!openai) {
//     console.warn("[Mission Generation] OpenAI not configured, using input as-is");
//     return {
//       normalized_resume: String(resume_json).substring(0, 1000),
//       normalized_prompt: mission_prompt,
//     };
//   }

//   console.log("[Mission Generation] Step 2: Normalizing user data with OpenAI");

//   try {
//     const completion = await openai.chat.completions.create({
//       model: "gpt-4",
//       messages: [
//         {
//           role: "system",
//           content: `You are a data normalization assistant. Convert the provided resume and mission prompt into a clean, standardized format.

// Return ONLY valid JSON in this exact format:
// {
//   "normalized_resume": "Clean summary of professional background, skills, and experience",
//   "normalized_prompt": "Clear mission generation prompt that includes all context about user's goals, difficulty level, strengths, areas to improve, and learning preferences"
// }`,
//         },
//         {
//           role: "user",
//           content: `Please normalize this data:

// RESUME DATA:
// ${String(resume_json).substring(0, 1000)}

// MISSION CONTEXT:
// ${mission_prompt}`,
//         },
//       ],
//       temperature: 0.7,
//       max_tokens: 2000,
//     });

//     const response = completion.choices[0].message.content;
//     if (!response) {
//       throw new Error("No response from OpenAI normalization");
//     }

//     const cleaned = response
//       .replace(/^```(?:json)?/im, "")
//       .replace(/```$/m, "")
//       .trim();
//     const jsonMatch = cleaned.match(/\{[\s\S]*\}/m);
//     const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);

//     console.log("[Mission Generation] ✅ Data normalization successful");
//     return {
//       normalized_resume: parsed.normalized_resume || String(resume_json),
//       normalized_prompt: parsed.normalized_prompt || mission_prompt,
//     };
//   } catch (error) {
//     console.error("[Mission Generation] Data normalization failed:", error);
//     // Fallback: use input as-is
//     return {
//       normalized_resume: String(resume_json).substring(0, 1000),
//       normalized_prompt: mission_prompt,
//     };
//   }
// }

// // In-memory store for dummy-generated missions (persists across hot reloads)
// const globalForMissionStore = global as typeof globalThis & {
//   missionStore: Map<string, StaticMission>;
// };

// export const dummyMissionStore: Map<string, StaticMission> =
//   globalForMissionStore.missionStore || new Map<string, StaticMission>();

// if (process.env.NODE_ENV !== "production") {
//   globalForMissionStore.missionStore = dummyMissionStore;
// }

// export default async function handler(
//   req: NextApiRequest,
//   res: NextApiResponse
// ) {
//   if (req.method !== "POST") {
//     return res
//       .status(405)
//       .json({ success: false, error: "Method not allowed" });
//   }

//   try {
//     // Step 1: Extract input data (mission_prompt and resume_json ONLY)
//     const { resume_json, mission_prompt, count = 3 } = req.body;

//     // Validate required parameters
//     if (!resume_json || !mission_prompt) {
//       return res.status(400).json({
//         success: false,
//         error: 'Both resume_json and mission_prompt are required',
//       });
//     }

//     // Authenticate using token - get userId from token, not from body
//     const user = await withAuth(req, res);
//     if (!user) {
//       // Error response already sent by withAuth
//       return;
//     }

//     const userId = user.id;

//     const level = (req.body as any)?.level || "Intermediate";
//     const safeCount = Math.min(Math.max(count, 1), 5);
    
//     console.log("[Mission Generation] Step 1: Input data extracted");
//     console.log("[Mission Generation] Received parameters:", {
//       hasResumeJson: !!resume_json,
//       hasMissionPrompt: !!mission_prompt,
//       count: safeCount,
//       userId: userId || "anonymous",
//     });

//     // Step 2: Normalize data using OpenAI
//     console.log("[Mission Generation] Step 2: Normalizing user data");
//     const { normalized_resume, normalized_prompt } = await normalizeUserData(
//       resume_json,
//       mission_prompt
//     );

//     // Extract level from mission_prompt - look for "Difficulty Level: {level}"
//     let userLevel = "Beginner"; // default
//     const levelMatch = mission_prompt.match(/Difficulty\s+Level:\s+(Beginner|Intermediate|Professional|Advanced)/i);
//     if (levelMatch) {
//       userLevel = levelMatch[1].charAt(0).toUpperCase() + levelMatch[1].slice(1).toLowerCase();
//     }

//     console.log(`[Mission Generation] Extracted level: ${userLevel}`);

//     // Step 3: Generate missions using normalized format only
//     console.log(
//       `[Mission Generation] Step 3: Generating ${safeCount} missions for level: ${userLevel}`
//     );
//     const startTime = Date.now();

//     const params: MissionGenerationParams = {
//       resume_json: normalized_resume,
//       mission_prompt: normalized_prompt,
//     };

//     const generated = await generateMissionsFromParams(params, safeCount);

//     // Add user level to all generated missions
//     generated.forEach((mission) => {
//       mission.level = userLevel;
//     });

//     // Store all missions in parallel
//     const storedIds: string[] = [];
//     const storagePromises: Promise<void>[] = [];

//     generated.forEach((current, index) => {
//       const storagePromise = (async () => {
//         if (!USE_DUMMY) {
//           try {
//             const dbId = await storeAIGeneratedMission(
//               {
//                 title: current.title,
//                 description: current.description,
//                 field: current.field,
//                 level: current.level,
//                 timeEstimate: current.timeEstimate,
//                 category: current.category,
//                 company: current.company,
//                 context: current.context,
//                 skills: current.skills || [],
//                 industries: current.industries || [],
//                 tasks: current.tasks || [],
//                 objectives: current.objectives || [],
//                 resources: current.resources || [],
//                 evaluationMetrics: current.evaluationMetrics || [],
//               },
//               userId
//             );
//             storedIds[index] = dbId;
//             current.id = dbId;
//             console.log(
//               `[Mission Storage] Stored mission ${index + 1}/${safeCount} to DB with ID: ${dbId}`
//             );
//           } catch (e) {
//             console.error(`[Mission Storage] Failed to store mission ${index + 1}:`, e);
//             dummyMissionStore.set(current.id, current);
//             storedIds[index] = current.id;
//           }
//         } else {
//           dummyMissionStore.set(current.id, current);
//           storedIds[index] = current.id;
//         }
//       })();

//       storagePromises.push(storagePromise);
//     });

//     await Promise.all(storagePromises);

//     const totalTime = Date.now() - startTime;
//     console.log(
//       `[Mission Generation] ✅ Completed in ${totalTime}ms: ${generated.length} missions generated and stored`
//     );

//     return res.status(200).json({
//       success: true,
//       missions: generated,
//       storedIds: storedIds.filter(Boolean),
//       usedDatabase: !USE_DUMMY,
//       processingTimeMs: totalTime,
//       userLevel,
//       userId: userId || "anonymous",
//     });
//   } catch (error) {
//     console.error("[Mission Generation] Error:", error);
//     return res.status(500).json({
//       success: false,
//       error: "Failed to generate missions",
//     });
//   }
// }






















// pages/api/missions/generate.ts
import { NextApiRequest, NextApiResponse } from "next";
import { StaticMission } from "@/data/staticMissions";
import {
  generateMissionsFromParams,
  MissionGenerationParams,
} from "@/lib/ai";
import { storeAIGeneratedMission, USE_DUMMY } from "@/lib/supabaseClient";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import OpenAI from "openai";
import { withAuth } from "@/lib/apiAuth";
import { cacheAside, getFromCache, setInCache, CACHE_TTL, cacheValidators } from "@/lib/cache";
import { createHash } from "crypto";
import { determineUserType } from "@/lib/missionHelpers";
import { getUserMissions } from "@/lib/mutatedMissionClient";

// ============================================
// GENERATION LOCK - Prevents concurrent generation requests
// ============================================
const generationLocks = new Map<string, number>();
const LOCK_TIMEOUT_MS = 60000; // 1 minute timeout

function acquireGenerationLock(userId: string): boolean {
  const now = Date.now();
  const existingLock = generationLocks.get(userId);
  
  if (existingLock && now - existingLock < LOCK_TIMEOUT_MS) {
    console.log(`[V1Generate] Lock already held for user ${userId} - blocking concurrent request`);
    return false;
  }
  
  generationLocks.set(userId, now);
  return true;
}

function releaseGenerationLock(userId: string): void {
  generationLocks.delete(userId);
}

// Initialize OpenAI client
let openai: OpenAI | null = null;
if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
}

/**
 * Generate cache key from resume_json, mission_prompt, and user's completed missions
 * Uses SHA-256 hash with timestamp component to ensure variety across generations
 *
 * IMPORTANT: Includes timestamp buckets (hourly) to allow fresh generations while maintaining
 * some caching benefits. This prevents repetitive missions from being served to the same user.
 */
function generateCacheKey(resume_json: any, mission_prompt: string, count: number, userId?: string): string {
  // Add hourly timestamp bucket to force cache refresh every hour
  // This ensures users get different missions even with same profile
  const hourBucket = Math.floor(Date.now() / (1000 * 60 * 60)); // Changes every hour

  const input = JSON.stringify({
    resume: typeof resume_json === 'string' ? resume_json : JSON.stringify(resume_json),
    prompt: mission_prompt,
    count,
    hourBucket, // Force different cache key each hour
    userId: userId || 'anonymous', // Include user ID for user-specific caching
  });
  return createHash('sha256').update(input).digest('hex');
}

/**
 * Step 2: Normalize user data to standard format using OpenAI
 * Takes mission_prompt and resume_json, converts to standardized format
 */
async function normalizeUserData(
  resume_json: any,
  mission_prompt: string
): Promise<{ normalized_resume: string; normalized_prompt: string }> {
  if (!openai) {
    console.warn("[Mission Generation] OpenAI not configured, using input as-is");
    return {
      normalized_resume: String(resume_json).substring(0, 1000),
      normalized_prompt: mission_prompt,
    };
  }

  console.log("[Mission Generation] Step 2: Normalizing user data with OpenAI");

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        {
          role: "system",
          content: `You are a data normalization assistant. Convert the provided resume and mission prompt into a clean, standardized format.

Return ONLY valid JSON in this exact format:
{
  "normalized_resume": "Clean summary of professional background, skills, and experience",
  "normalized_prompt": "Clear mission generation prompt that includes all context about user's goals, difficulty level, strengths, areas to improve, and learning preferences"
}`,
        },
        {
          role: "user",
          content: `Please normalize this data:

RESUME DATA:
${String(resume_json).substring(0, 1000)}

MISSION CONTEXT:
${mission_prompt}`,
        },
      ],
      temperature: 0.7,
      max_tokens: 2000,
    });

    const response = completion.choices[0].message.content;
    if (!response) {
      throw new Error("No response from OpenAI normalization");
    }

    const cleaned = response
      .replace(/^```(?:json)?/im, "")
      .replace(/```$/m, "")
      .trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/m);
    const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : cleaned);

    console.log("[Mission Generation] ✅ Data normalization successful");
    return {
      normalized_resume: parsed.normalized_resume || String(resume_json),
      normalized_prompt: parsed.normalized_prompt || mission_prompt,
    };
  } catch (error) {
    console.error("[Mission Generation] Data normalization failed:", error);
    // Fallback: use input as-is
    return {
      normalized_resume: String(resume_json).substring(0, 1000),
      normalized_prompt: mission_prompt,
    };
  }
}

// In-memory store for dummy-generated missions (persists across hot reloads)
const globalForMissionStore = global as typeof globalThis & {
  missionStore: Map<string, StaticMission>;
};

export const dummyMissionStore: Map<string, StaticMission> =
  globalForMissionStore.missionStore || new Map<string, StaticMission>();

if (process.env.NODE_ENV !== "production") {
  globalForMissionStore.missionStore = dummyMissionStore;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "POST") {
    return res
      .status(405)
      .json({ success: false, error: "Method not allowed" });
  }

  // Authenticate using token - get userId from token, not from body
  const user = await withAuth(req, res);
  if (!user) {
    // Error response already sent by withAuth
    return;
  }

  const userId = user.id;

  // Acquire lock to prevent concurrent generation requests
  if (!acquireGenerationLock(userId)) {
    return res.status(429).json({
      success: false,
      error: 'Mission generation already in progress. Please wait.',
    });
  }

  try {
    // CRITICAL: Check if user already has pending missions before generating new ones
    // This prevents duplicate generation when missions already exist
    // Use the same logic as missions retrieval to check pending missions
    const supabase = getPooledSupabaseClient();
    
    // Determine user type (same logic as missions.tsx)
    let userType: 'technical' | 'non-technical' = 'non-technical'; // Default to non-technical for V1 API
    try {
      const { data: surveyData } = await supabase
        .from("survey_responses")
        .select("industry, mission_focus")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (surveyData) {
        userType = determineUserType(
          surveyData.industry,
          surveyData.mission_focus
        );
      }
    } catch (err) {
      console.warn("[V1Generate] Error fetching survey data, assuming non-technical:", err);
    }

    // Check pending missions based on user type (same logic as missions retrieval)
    let hasPendingMissions = false;
    let pendingMissionsCount = 0;

    if (userType === 'technical') {
      // For technical users: check V2 missions with status 'pending' (same as /api/v2/missions)
      const pendingV2Missions = await getUserMissions(userId, {
        status: 'pending',
        // No limit - we want to check ALL pending missions
      });
      hasPendingMissions = pendingV2Missions.length > 0;
      pendingMissionsCount = pendingV2Missions.length;
    } else {
      // For non-technical users: check V1 missions with status 'suggested' or 'starred', plus newly generated missions (same as /api/missions/user)
      const { data: allUserMissions } = await supabase
        .from("user_mission")
        .select("id, status, mission_id")
        .eq("user_id", userId);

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
          .eq("user_id", userId);

        if (generatedMissions && generatedMissions.length > 0) {
          const userMissionIds = new Set(
            (allUserMissions || []).map((um: any) => String(um.mission_id))
          );
          newlyGeneratedMissions = generatedMissions.filter((m: any) => 
            !userMissionIds.has(String(m.id))
          );
        }
      } catch (err) {
        console.warn("[V1Generate] Error checking generated missions:", err);
      }

      hasPendingMissions = v1Pending.length > 0 || newlyGeneratedMissions.length > 0;
      pendingMissionsCount = v1Pending.length + newlyGeneratedMissions.length;
    }

    console.log(`[V1Generate] User type: ${userType}, Has pending missions: ${hasPendingMissions} (${pendingMissionsCount})`);

    if (hasPendingMissions) {
      console.log(`[V1Generate] User ${userId} already has ${pendingMissionsCount} pending missions, skipping generation`);
      
      return res.status(200).json({
        success: false,
        error: `You have ${pendingMissionsCount} pending mission${pendingMissionsCount !== 1 ? 's' : ''}. Please complete them before generating new ones.`,
        missions: [],
        skipped: true,
      });
    }

    // Step 1: Extract input data (mission_prompt and resume_json ONLY)
    const { resume_json, mission_prompt, count = 3 } = req.body;

    // Validate required parameters
    if (!resume_json || !mission_prompt) {
      return res.status(400).json({
        success: false,
        error: 'Both resume_json and mission_prompt are required',
      });
    }

    const level = (req.body as any)?.level || "Intermediate";
    const safeCount = Math.min(Math.max(count, 1), 5);
    
    console.log("[Mission Generation] Step 1: Input data extracted");
    console.log("[Mission Generation] Received parameters:", {
      hasResumeJson: !!resume_json,
      hasMissionPrompt: !!mission_prompt,
      count: safeCount,
      userId: userId || "anonymous",
    });

    // Step 2: Normalize data using OpenAI
    console.log("[Mission Generation] Step 2: Normalizing user data");
    const { normalized_resume, normalized_prompt } = await normalizeUserData(
      resume_json,
      mission_prompt
    );

    // Extract level from mission_prompt - look for "Difficulty Level: {level}"
    let userLevel = "Beginner"; // default
    const levelMatch = mission_prompt.match(/Difficulty\s+Level:\s+(Beginner|Intermediate|Professional|Advanced)/i);
    if (levelMatch) {
      userLevel = levelMatch[1].charAt(0).toUpperCase() + levelMatch[1].slice(1).toLowerCase();
    }

    console.log(`[Mission Generation] Extracted level: ${userLevel}`);

    // Step 3: Check cache before generating missions (use original inputs for cache key)
    // IMPORTANT: Include userId to create user-specific cache keys with hourly rotation
    const cacheKey = generateCacheKey(resume_json, mission_prompt, safeCount, userId);
    console.log(`[Mission Generation] Cache key: ${cacheKey.substring(0, 16)}... (user: ${userId.substring(0, 8)}, hourly bucket)`);

    const startTime = Date.now();

    // Use cache-aside pattern for mission generation
    const generated = await cacheAside(
      'mission-generation',
      cacheKey,
      async () => {
        console.log(
          `[Mission Generation] Step 3: Generating ${safeCount} missions for level: ${userLevel} (cache miss)`
        );

        const params: MissionGenerationParams = {
          resume_json: normalized_resume,
          mission_prompt: normalized_prompt,
        };

        const missions = await generateMissionsFromParams(params, safeCount);
        return missions;
      },
      CACHE_TTL.MISSION, // Use MISSION TTL (2 hours)
      {
        // Validate cached data is an array of missions - if not, regenerate
        validator: cacheValidators.isNonEmptyArray,
      }
    );

    const cacheStatus = Date.now() - startTime < 1000 ? 'hit' : 'miss';
    console.log(
      `[Mission Generation] Step 3: Retrieved ${generated.length} missions (cache: ${cacheStatus}, time: ${Date.now() - startTime}ms)`
    );

    // Add user level to all generated missions
    generated.forEach((mission) => {
      mission.level = userLevel;
    });

    // Store all missions in parallel
    const storedIds: string[] = [];
    const storagePromises: Promise<void>[] = [];

    generated.forEach((current, index) => {
      const storagePromise = (async () => {
        if (!USE_DUMMY) {
          try {
            const dbId = await storeAIGeneratedMission(
              {
                title: current.title,
                description: current.description,
                field: current.field,
                level: current.level,
                difficulty: current.difficulty || current.level || 'Intermediate',
                timeEstimate: current.timeEstimate,
                category: current.category,
                company: current.company,
                context: current.context,
                type: current.type,
                language: current.language,
                skills: current.skills || [],
                industries: current.industries || [],
                tasks: current.tasks || [],
                topics: current.topics || [],
                objectives: current.objectives || [],
                resources: current.resources || [],
                evaluationMetrics: current.evaluationMetrics || [],
              },
              userId
            );
            storedIds[index] = dbId;
            current.id = dbId;
            console.log(
              `[Mission Storage] Stored mission ${index + 1}/${safeCount} to DB with ID: ${dbId}`
            );
          } catch (e) {
            console.error(`[Mission Storage] Failed to store mission ${index + 1}:`, e);
            dummyMissionStore.set(current.id, current);
            storedIds[index] = current.id;
          }
        } else {
          dummyMissionStore.set(current.id, current);
          storedIds[index] = current.id;
        }
      })();

      storagePromises.push(storagePromise);
    });

    await Promise.all(storagePromises);

    // CRITICAL: Invalidate cache AFTER successful DB writes
    // New missions affect: missions-list, dashboard-analytics, analytics
    if (storedIds.filter(Boolean).length > 0) {
      try {
        const { cacheInvalidation } = await import('@/lib/cache');
        // Invalidate all mission-related caches for this user
        await Promise.all([
          cacheInvalidation.invalidateMission(storedIds[0], userId), // Invalidate first mission + user dashboard
          // Additional invalidations handled by invalidateMission
        ]).catch((err) => {
          console.warn('[Mission Generation] Cache invalidation failed (non-blocking):', err);
          // Don't throw - cache invalidation is optional
        });
      } catch (err) {
        console.warn('[Mission Generation] Failed to import cache invalidation:', err);
        // Don't throw - cache invalidation is optional
      }
    }

    const totalTime = Date.now() - startTime;
    console.log(
      `[Mission Generation] ✅ Completed in ${totalTime}ms: ${generated.length} missions generated and stored`
    );

    return res.status(200).json({
      success: true,
      missions: generated,
      storedIds: storedIds.filter(Boolean),
      usedDatabase: !USE_DUMMY,
      processingTimeMs: totalTime,
      userLevel,
      userId: userId || "anonymous",
    });
  } catch (error) {
    console.error("[Mission Generation] Error:", error);
    return res.status(500).json({
      success: false,
      error: "Failed to generate missions",
    });
  } finally {
    releaseGenerationLock(userId);
  }
}