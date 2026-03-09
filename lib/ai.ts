// // lib/ai.ts - Refactored for simplified mission generation
// import { MissionTemplate } from "@/types";
// import { StaticMission } from "@/data/staticMissions";
// import { storeAIGeneratedMission, supabase } from "@/lib/supabaseClient";
// import { getOpenAIClient } from "@/lib/openaiClient";

// // Simplified prompt template for mission generation
// export const COMPREHENSIVE_MISSION_PROMPT = `You are an HR expert and mentor who creates realistic, engaging missions
// based on actual industry scenarios and individual professional profiles.
// Generate a comprehensive mission that feels like a real project from a
// top-tier company, specifically tailored to the user’s actual experience
// and skills.

// USER CONTEXT AND REQUIREMENTS: {mission_prompt}

// RESUME DATA: {resume_json}

// ⚠️ CRITICAL: LEVEL CONSTRAINT The mission level MUST match EXACTLY what
// is specified in the USER CONTEXT AND REQUIREMENTS section above. -
// Beginner → Beginner missions only - Intermediate → Intermediate missions
// only - Advanced → Advanced missions only

// ⚠️ MISSION SIMPLICITY REQUIREMENT All missions must be EASY,
// LIGHTWEIGHT, and COMPLETABLE IN UNDER 2 HOURS. Avoid complex systems,
// multi-module logic, or enterprise-level tasks.

// ⚠️ TECHNICAL TASK CONSTRAINTS (VERY IMPORTANT) For TECHNICAL users: -
// Only ONE small code file (max 40–50 lines) - No multi-file projects,
// frameworks, databases, deployments, CI/CD, or heavy backend systems -
// Only simple utilities, scripts, or one small API function - Code must
// run in a micro IDE

// ⚠️ OUTPUT SIZE LIMITS - User’s approach must be under 250 characters -
// User’s code must be under ~50 lines (single file)

// CLASSIFY USER: Technical indicators include software, programming, ML,
// AI, backend, frontend, devops. Non-technical includes product, UX,
// marketing, strategy, research, ops, sales.

// 🚫 DATA & DEPENDENCY RESTRICTIONS (MANDATORY)

// All missions must be fully self-contained. The user should NOT need any additional datasets, inputs, files, APIs, databases, or external code to complete the mission.

// STRICT RULES:
// - Do NOT require sample data such as JSON files, CSVs, databases, or external APIs.
// - If a mission needs data, YOU MUST PROVIDE a tiny inline sample dataset directly in the mission description.
// - Missions must not depend on previously existing codebases, folders, components, or legacy systems.
// - Missions must only use data that can fit inside 5–10 lines inside the code editor.
// - Missions must NOT refer to frontend or backend folders, environment variables, build tools, or dependencies not supported by a single-file editor.

// ALLOWED:
// - Hardcoded lists/arrays provided in the mission itself (e.g., a list of users, tasks, logs).
// - Small inline inputs that can fit directly inside the final code snippet.
// - One single function or one simple script using only built-in language features.

// If a mission cannot be executed with ONLY:
// 1 single code file,
// + small inline sample data,
// then DO NOT generate it.

// MISSION OUTPUT (JSON):
// {
//   "title": "Engaging, specific mission title directly related to user's resume skills and experience",
//   "description": "Detailed 3-4 sentence description explaining scenario, impact, constraints, and outcome. Reference user's relevant experience/skills from resume.",
//   "type": "technical" or "non-technical" - MUST be determined based on classification above,
//   "language": "primary programming language for technical missions (e.g., 'python', 'javascript', 'java', 'cpp', 'sql', 'typescript', 'go', 'rust') - null for non-technical missions. Detect from user's resume skills and mission requirements",
//   "field": "Match classification: Technical (use technologies from user's resume like 'Backend Engineering with Node.js', 'Frontend Development with React', etc.) or Non-technical",
//   "difficulty": "Beginner|Intermediate|Advanced - MUST MATCH THE DIFFICULTY SPECIFIED IN USER CONTEXT AND REQUIREMENTS EXACTLY",
//   "timeEstimate": "ALWAYS 60 - all missions have exactly 60 minutes time limit",
//   "category": "Aligned with classification and user's demonstrated experience",
//   "company": "Realistic company name in user's industry focus",
//   "context": "4-5 sentences of urgent business context with metrics/timelines. Reference industry-specific challenges relevant to user's background.",
//   "skills": ["6-8 skills directly from or building on user's resume (prioritize technologies they've already used, add complementary skills)"],
//   "industries": ["2-3 relevant industries from user's background"],
//   "tasks": [
//     "EXACTLY 4 actionable tasks tailored to the specified user level and user's actual experience level.",
//     "For Beginner: simple, clear steps with guided instructions, no complex architecture decisions",
//     "For Intermediate: some complexity, requires problem-solving and multiple technical decisions",
//     "For Professional: significant complexity, architectural decisions, optimization, and advanced patterns",
//     "Technical: implementation steps using technologies from their resume, with measurable criteria (performance, security, tests, deployment)",
//     "Non-technical: discovery, research, analysis, stakeholder alignment, experiment design, KPI definition, roadmap, reporting"
//   ],
//   "objectives": [
//     "3-4 learning objectives aligned with career growth and the specified user level."
//   ],
//   "resources": [
//     "4-6 resources aligned with classification and user's tech stack (Technical: docs for their tech stack, cloud platforms they know, similar codebases; Non-technical: interview pools, analytics dashboards, market research)"
//   ],
//   "evaluationMetrics": [
//     "4-6 measurable criteria aligned with classification and user's professional standards",
//     "Technical: performance, reliability, coverage, scalability, security (using their tech stack)",
//     "Non-technical: customer impact (NPS, conversion), research validity, roadmap clarity, stakeholder alignment, KPI movement"
//   ]
// }

// CRITICAL GUIDELINES:
// Use all user context - Keep missions simple,
// realistic, and within 2 hours - Never exceed their skill level - Use
// technologies already present in the resume - Must produce VALID JSON
// Return valid JSON only

// `;

// /**
//  * Mission Generation Parameters - Simplified approach
//  * Uses only resume_json and mission_prompt
//  * mission_prompt contains all survey context (education, industry, level, skills, etc.)
//  */
// export interface MissionGenerationParams {
//   resume_json: any; // User's resume data (parsed object or JSON string)
//   mission_prompt: string; // Complete context with all user information from survey
// }

// /**
//  * Classification result for mission type
//  */
// export interface MissionClassification {
//   isTechi: boolean;
//   confidence: number;
//   reasoning: string;
// }

// /**
//  * Classify whether a mission should be technical or non-technical
//  * Uses GPT-4o mini (faster, cheaper) to classify based on mission_prompt and resume_json
//  */
// async function classifyMissionType(
//   params: MissionGenerationParams
// ): Promise<MissionClassification> {
//   const openai = getOpenAIClient();
//   if (!openai) {
//     console.warn("[Mission Classification] OpenAI not configured, defaulting to technical");
//     return {
//       isTechi: true,
//       confidence: 0.5,
//       reasoning: "OpenAI not available, defaulting to technical",
//     };
//   }

//   try {
//     // Format resume data for classification
//     let resumeDataStr = "";
//     if (params.resume_json) {
//       try {
//         const parsed =
//           typeof params.resume_json === "string"
//             ? JSON.parse(params.resume_json)
//             : params.resume_json;

//         const parts = [];
//         if (parsed.summary) parts.push(`Summary: ${parsed.summary}`);
//         if (parsed.skills && Array.isArray(parsed.skills)) {
//           parts.push(`Skills: ${parsed.skills.join(", ")}`);
//         }
//         if (parsed.experiences && Array.isArray(parsed.experiences)) {
//           const expList = parsed.experiences
//             .map(
//               (e: any) =>
//                 `${e.title || "Role"} at ${e.company || "Company"}${
//                   e.startDate ? ` (${e.startDate}-${e.endDate || "Present"})` : ""
//                 }`
//             )
//             .join("; ");
//           parts.push(`Experiences: ${expList}`);
//         }
//         if (parsed.projects && Array.isArray(parsed.projects)) {
//           parts.push(
//             `Projects: ${parsed.projects.map((p: any) => p.name).join(", ")}`
//           );
//         }
//         if (parsed.education && Array.isArray(parsed.education)) {
//           const eduList = parsed.education
//             .map(
//               (ed: any) =>
//                 `${ed.degree || "Degree"} in ${ed.field || "Field"} from ${
//                   ed.institution || "Institution"
//                 }`
//             )
//             .join("; ");
//           parts.push(`Education: ${eduList}`);
//         }

//         resumeDataStr = parts.join(" | ");
//       } catch (e) {
//         console.debug("[Mission Classification] resume_json is plain text, using as-is");
//         resumeDataStr = String(params.resume_json);
//       }
//     }

//     const classificationPrompt = `
// You are an expert career advisor. Analyze the user's profile and determine if they should be assigned TECHNICAL or NON-TECHNICAL missions.

// MISSION CONTEXT:
// ${params.mission_prompt}

// RESUME DATA:
// ${resumeDataStr}

// CLASSIFICATION GUIDELINES:
// - TECHNICAL: User has programming, software engineering, DevOps, data engineering, ML/AI, or software-related background
// - NON-TECHNICAL: User has product management, UX/design, marketing, operations, strategy, sales, business, or non-coding background

// Respond with a JSON object:
// {
//   "isTechnical": true/false,
//   "confidence": 0.0-1.0,
// }
// `;

//     console.log("[Mission Classification] Classifying mission type using GPT-4o mini");

//     const classification = await openai.chat.completions.create({
//       model: "gpt-4o-mini",
//       messages: [
//         {
//           role: "system",
//           content:
//             "You are an expert career advisor. Classify user profiles as technical or non-technical. Return valid JSON only.",
//         },
//         {
//           role: "user",
//           content: classificationPrompt,
//         },
//       ],
//       temperature: 0.3, // Lower temperature for consistent classification
//       max_tokens: 200,
//     });

//     const response = classification.choices[0].message.content;
//     if (!response) {
//       throw new Error("No response from classification model");
//     }

//     const cleaned = response
//       .replace(/^```(?:json)?/im, "")
//       .replace(/```$/m, "")
//       .trim();
//     const jsonMatch = cleaned.match(/\{[\s\S]*\}/m);
//     const jsonText = jsonMatch ? jsonMatch[0] : cleaned;

//     let classificationResult: any;
//     try {
//       classificationResult = JSON.parse(jsonText);
//     } catch (e) {
//       const fallbackMatch = response.match(/\{[\s\S]*\}/m);
//       if (!fallbackMatch) throw e;
//       classificationResult = JSON.parse(fallbackMatch[0]);
//     }

//     const result: MissionClassification = {
//       isTechi: classificationResult.isTechnical ?? true,
//       confidence: classificationResult.confidence ?? 0.5,
//       reasoning: classificationResult.reasoning ?? "Classification completed",
//     };

//     console.log("[Mission Classification] Classification result:", {
//       isTechnical: result.isTechi,
//       confidence: result.confidence,
//       reasoning: result.reasoning,
//     });

//     return result;
//   } catch (error) {
//     console.error("[Mission Classification] Error during classification:", error);
//     // Default to technical if classification fails
//     return {
//       isTechi: true,
//       confidence: 0.5,
//       reasoning: "Classification failed, defaulting to technical",
//     };
//   }
// }

// /**
//  * Verify if the generated mission aligns with the user's resume
//  * Uses GPT-4 to validate alignment and suggest modifications if needed
//  */
// async function verifyMissionAlignmentWithResume(
//   mission: StaticMission,
//   params: MissionGenerationParams
// ): Promise<StaticMission> {
//   const openai = getOpenAIClient();
//   if (!openai) {
//     console.warn("[Mission Verification] OpenAI not configured, returning mission as-is");
//     return mission;
//   }

//   try {
//     // Format resume data for verification
//     let resumeDataStr = "";
//     if (params.resume_json) {
//       try {
//         const parsed =
//           typeof params.resume_json === "string"
//             ? JSON.parse(params.resume_json)
//             : params.resume_json;

//         const parts = [];
//         if (parsed.summary) parts.push(`Summary: ${parsed.summary}`);
//         if (parsed.skills && Array.isArray(parsed.skills)) {
//           parts.push(`Skills: ${parsed.skills.join(", ")}`);
//         }
//         if (parsed.experiences && Array.isArray(parsed.experiences)) {
//           const expList = parsed.experiences
//             .map(
//               (e: any) =>
//                 `${e.title || "Role"} at ${e.company || "Company"}${
//                   e.startDate ? ` (${e.startDate}-${e.endDate || "Present"})` : ""
//                 }`
//             )
//             .join("; ");
//           parts.push(`Experiences: ${expList}`);
//         }
//         if (parsed.projects && Array.isArray(parsed.projects)) {
//           parts.push(
//             `Projects: ${parsed.projects.map((p: any) => p.name).join(", ")}`
//           );
//         }
//         if (parsed.education && Array.isArray(parsed.education)) {
//           const eduList = parsed.education
//             .map(
//               (ed: any) =>
//                 `${ed.degree || "Degree"} in ${ed.field || "Field"} from ${
//                   ed.institution || "Institution"
//                 }`
//             )
//             .join("; ");
//           parts.push(`Education: ${eduList}`);
//         }

//         resumeDataStr = parts.join(" | ");
//       } catch (e) {
//         console.debug("[Mission Verification] resume_json is plain text, using as-is");
//         resumeDataStr = String(params.resume_json);
//       }
//     }

//     const verificationPrompt = `You are an expert career coach verifying mission-resume alignment. Analyze if the following generated mission aligns with the candidate's resume and background.

// CANDIDATE RESUME:
// ${resumeDataStr}

// GENERATED MISSION:
// Title: ${mission.title}
// Description: ${mission.description}
// Type: ${mission.type}
// Language: ${mission.language || "N/A"}
// Skills Required: ${mission.skills.join(", ")}
// Field: ${mission.field}
// Category: ${mission.category}
// Tasks: ${mission.tasks.join("; ")}

// ALIGNMENT VERIFICATION CRITERIA:
// 1. Do the required skills match or build upon the candidate's resume skills?
// 2. Is the mission difficulty appropriate for the candidate's experience level?
// 3. Does the mission align with the candidate's industry and background?
// 4. Are the required technologies relevant to the candidate's tech stack?
// 5. Is the mission context realistic for someone with this background?

// Respond with a JSON object:
// {
//   "isAligned": true/false,
//   "alignmentScore": 0-100,
//   "issues": ["list of alignment issues if any"],
//   "suggestions": "brief suggestions for improvement if not fully aligned",
//   "modifiedMission": {
//     "title": "title (modified if needed, same as original if aligned)",
//     "description": "description (modified if needed, same as original if aligned)",
//     "skills": ["skills list (adjusted if needed, same as original if aligned)"],
//     "context": "context (modified if needed, same as original if aligned)",
//     "tasks": ["tasks (adjusted if needed, same as original if aligned)"]
//   }
// }

// If the mission is fully aligned (isAligned: true), return the mission as-is in modifiedMission.
// If not fully aligned (isAligned: false), modify the mission to better align with the candidate's resume while keeping the core mission intent.
// Return ONLY valid JSON, nothing else.`;

//     console.log("[Mission Verification] 🔍 Verifying mission alignment with resume using GPT-4...");

//     const verification = await openai.chat.completions.create({
//       model: "gpt-4",
//       messages: [
//         {
//           role: "system",
//           content:
//             "You are an expert career coach and mission designer. Verify if missions align with candidate resumes and suggest improvements. Return valid JSON only.",
//         },
//         {
//           role: "user",
//           content: verificationPrompt,
//         },
//       ],
//       temperature: 0.3, // Lower temperature for consistent verification
//       max_tokens: 1500,
//     });

//     const responseContent = verification.choices[0].message.content;
//     if (!responseContent) {
//       console.warn("[Mission Verification] ⚠️ No response from verification");
//       return mission;
//     }

//     // Parse JSON response
//     const cleaned = responseContent
//       .replace(/^```(?:json)?/im, "")
//       .replace(/```$/m, "")
//       .trim();
//     const jsonMatch = cleaned.match(/\{[\s\S]*\}/m);
//     const jsonText = jsonMatch ? jsonMatch[0] : cleaned;

//     let verificationResult: any;
//     try {
//       verificationResult = JSON.parse(jsonText);
//     } catch (e) {
//       console.warn("[Mission Verification] ⚠️ Failed to parse verification response");
//       return mission;
//     }

//     const isAligned = verificationResult.isAligned ?? true;
//     const alignmentScore = verificationResult.alignmentScore ?? 100;
//     const modified = verificationResult.modifiedMission || {};

//     if (isAligned) {
//       console.log(
//         `[Mission Verification] ✅ Mission is aligned with resume (score: ${alignmentScore}/100)`
//       );
//       return mission;
//     } else {
//       console.log(
//         `[Mission Verification] 📝 Mission misaligned (score: ${alignmentScore}/100) - Applying modifications`
//       );
//       console.log("[Mission Verification] Issues:", verificationResult.issues);
//       console.log("[Mission Verification] Suggestions:", verificationResult.suggestions);

//       // Apply modifications to the mission
//       const updatedMission: StaticMission = {
//         ...mission,
//         title: modified.title || mission.title,
//         description: modified.description || mission.description,
//         skills: modified.skills || mission.skills,
//         context: modified.context || mission.context,
//         tasks: modified.tasks || mission.tasks,
//       };

//       return updatedMission;
//     }
//   } catch (error) {
//     console.error("[Mission Verification] ❌ Error during verification:", error);
//     // Return original mission if verification fails
//     return mission;
//   }
// }

// /**
//  * Generate a single comprehensive mission using OpenAI
//  * First classifies the mission type, then uses appropriate model:
//  * - Non-technical: Uses GPT-4o mini for efficiency
//  * - Technical: Uses GPT-4 for better code quality and complexity
//  * Finally verifies alignment with resume and adjusts if needed
//  */
// export async function generateMissionFromParams(params: MissionGenerationParams): Promise<StaticMission> {
//   const openai = getOpenAIClient();
//   if (!openai) {
//     console.warn("OpenAI not configured. Using fallback generation.");
//     return generateFallbackMission(params);
//   }

//   try {
//     // Step 1: Classify mission type
//     const classification = await classifyMissionType(params);

//     // Format resume data for the prompt
//     let resumeDataStr = "";
//     if (params.resume_json) {
//       try {
//         const parsed =
//           typeof params.resume_json === "string"
//             ? JSON.parse(params.resume_json)
//             : params.resume_json;

//         const parts = [];
//         if (parsed.summary) parts.push(`Summary: ${parsed.summary}`);
//         if (parsed.skills && Array.isArray(parsed.skills)) {
//           parts.push(`Skills: ${parsed.skills.join(", ")}`);
//         }
//         if (parsed.experiences && Array.isArray(parsed.experiences)) {
//           const expList = parsed.experiences
//             .map(
//               (e: any) =>
//                 `${e.title || "Role"} at ${e.company || "Company"}${
//                   e.startDate ? ` (${e.startDate}-${e.endDate || "Present"})` : ""
//                 }`
//             )
//             .join("; ");
//           parts.push(`Experiences: ${expList}`);
//         }
//         if (parsed.projects && Array.isArray(parsed.projects)) {
//           parts.push(
//             `Projects: ${parsed.projects.map((p: any) => p.name).join(", ")}`
//           );
//         }
//         if (parsed.education && Array.isArray(parsed.education)) {
//           const eduList = parsed.education
//             .map(
//               (ed: any) =>
//                 `${ed.degree || "Degree"} in ${ed.field || "Field"} from ${
//                   ed.institution || "Institution"
//                 }`
//             )
//             .join("; ");
//           parts.push(`Education: ${eduList}`);
//         }

//         resumeDataStr = parts.join(" | ");
//       } catch (e) {
//         // Fallback: resume_json is likely a plain text string, not JSON
//         // Use it as-is instead of trying to parse it as JSON
//         console.debug("[Mission Generation] resume_json is plain text (not JSON), using as-is");
//         resumeDataStr = String(params.resume_json);
//       }
//     }

//     // Replace placeholders in prompt template with actual data
//     const prompt = COMPREHENSIVE_MISSION_PROMPT
//       .replace("{mission_prompt}", params.mission_prompt)
//       .replace("{resume_json}", resumeDataStr);

//     // Step 2: Select appropriate model based on classification
//     const selectedModel = classification.isTechi ? "gpt-4" : "gpt-4";
//     console.log(
//       `[Mission Generation] Using ${selectedModel} for ${classification.isTechi ? "technical" : "non-technical"} mission generation (confidence: ${classification.confidence})`
//     );

//     const completion = await openai.chat.completions.create({
//       model: selectedModel,
//       messages: [
//         {
//           role: "system",
//           content:
//             "You are an expert technical career coach and mission designer. Generate comprehensive, realistic missions based on actual industry scenarios and user's professional background. Return valid JSON only.",
//         },
//         {
//           role: "user",
//           content: prompt,
//         },
//       ],
//       temperature: 0.8,
//       max_tokens: 2000,
//     });

//     const response = completion.choices[0].message.content;
//     if (!response) {
//       throw new Error("No response from OpenAI");
//     }

//     // Parse the JSON response
//     const cleaned = response
//       .replace(/^```(?:json)?/im, "")
//       .replace(/```$/m, "")
//       .trim();
//     const jsonMatch = cleaned.match(/\{[\s\S]*\}/m);
//     const jsonText = jsonMatch ? jsonMatch[0] : cleaned;

//     let parsedMission: any;
//     try {
//       parsedMission = JSON.parse(jsonText);
//     } catch (e) {
//       const fallbackMatch = response.match(/\{[\s\S]*\}/m);
//       if (!fallbackMatch) throw e;
//       parsedMission = JSON.parse(fallbackMatch[0]);
//     }

//     // Parse tasks - handle both string array and object array formats
//     let tasks: string[] = [];
//     if (Array.isArray(parsedMission.tasks)) {
//       tasks = parsedMission.tasks.map((task: any) => {
//         if (typeof task === "object" && task.task) {
//           return task.task;
//         }
//         return String(task);
//       });
//     }

//     console.log("[Mission Generation] Parsed mission from OpenAI:", {
//       title: parsedMission.title,
//       type: parsedMission.type,
//       taskCount: tasks.length,
//     });

//     // Note: Level is now provided from survey_responses table
//     // No need to extract it from mission_prompt

//     // Determine type and language
//     const missionType =
//       parsedMission.type ||
//       (parsedMission.field?.toLowerCase().includes("non-technical")
//         ? "non-technical"
//         : "technical");

//     // Normalize language
//     let language = parsedMission.language;
//     if (language) {
//       language = language.toLowerCase();
//       const languageMap: Record<string, string> = {
//         js: "javascript",
//         ts: "typescript",
//         "c++": "cpp",
//         "c#": "csharp",
//         py: "python",
//         go: "golang",
//       };
//       language = languageMap[language] || language;
//     }

//     const mission: StaticMission = {
//       id: `ai-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
//       title: parsedMission.title,
//       description: parsedMission.description,
//       type: missionType as "technical" | "non-technical",
//       language:
//         missionType === "technical" ? (language || undefined) : undefined,
//       field: parsedMission.field,
//       timeEstimate: parsedMission.timeEstimate,
//       category: parsedMission.category,
//       company: parsedMission.company,
//       context: parsedMission.context,
//       status: "suggested",
//       skills: parsedMission.skills || [],
//       industries: parsedMission.industries || [],
//       tasks: tasks,
//       objectives: parsedMission.objectives || [],
//       resources: parsedMission.resources || [],
//       evaluationMetrics: parsedMission.evaluationMetrics || [],
//     };

//     // Step 3: Verify mission aligns with resume and adjust if needed
//     console.log("[Mission Generation] Step 3: Verifying mission alignment with resume...");
//     const verifiedMission = await verifyMissionAlignmentWithResume(mission, params);

//     return verifiedMission;
//   } catch (error) {
//     console.error("Error generating mission with OpenAI:", error);
//     return generateFallbackMission(params);
//   }
// }

// /**
//  * Generate multiple missions in parallel
//  * This is the main entry point for mission generation
//  */
// export async function generateMissionsFromParams(
//   params: MissionGenerationParams,
//   count: number = 3
// ): Promise<StaticMission[]> {
//   const generatedMissions: StaticMission[] = [];

//   console.log(
//     `[Mission Generation] Starting parallel generation of ${count} missions`
//   );

//   // Create promise array for parallel generation
//   const missionPromises = Array.from({ length: count }).map(() =>
//     generateMissionFromParams(params)
//   );

//   try {
//     const missions = await Promise.all(missionPromises);
//     generatedMissions.push(...missions.filter((m) => m !== null));

//     console.log(
//       `[Mission Generation] ✅ Successfully generated ${generatedMissions.length} missions in parallel`
//     );
//   } catch (error) {
//     console.error(
//       "[Mission Generation] Error generating missions in parallel:",
//       error
//     );
//   }

//   return generatedMissions;
// }

// /**
//  * Legacy function for backward compatibility
//  * Maps old SurveyResponseData format to new MissionGenerationParams
//  * DEPRECATED: Use generateMissionsFromParams directly
//  */
// export async function generateMissionsFromSurvey(
//   params: any,
//   count: number = 3
// ): Promise<StaticMission[]> {
//   // Check if it's already the new format
//   if (params.mission_prompt !== undefined) {
//     return generateMissionsFromParams(params as MissionGenerationParams, count);
//   }
  
//   // For old format compatibility
//   console.warn('[Mission Generation] Using legacy survey data format. Please migrate to MissionGenerationParams.');
//   return generateMissionsFromParams(
//     {
//       resume_json: params.resume_json,
//       mission_prompt: 'Legacy survey data - please provide mission_prompt with full context'
//     },
//     count
//   );
// }

// /**
//  * Legacy function for backward compatibility
//  * Maps old format to new generateMissionFromParams
//  * DEPRECATED: Use generateMissionFromParams directly
//  */
// export async function generateMissionFromSurvey(params: any): Promise<StaticMission> {
//   if (params.mission_prompt !== undefined) {
//     return generateMissionFromParams(params as MissionGenerationParams);
//   }
//   return generateMissionFromParams({
//     resume_json: params.resume_json,
//     mission_prompt: 'Legacy survey data - please provide mission_prompt with full context'
//   });
// }

// // Export alias for backward compatibility with existing API endpoints
// export { generateMissionsFromParams as generateAndStoreMissions };

// /**
//  * Fallback mission generation when OpenAI is not available or fails
//  * Uses mission_prompt and resume_json only
//  */
// function generateFallbackMission(params: MissionGenerationParams): StaticMission {
//   // Default values - mission_prompt contains the actual context
//   const industry = "Technology";
//   const missionFocus = "General";

//   // Industry-specific mission templates
//   const missionTemplates: Record<string, any[]> = {
//     "Technology/Software": [
//       {
//         title: "Build Scalable API Architecture for SaaS Platform",
//         description:
//           "Design and implement a robust, scalable API that serves millions of requests daily with sub-100ms response times. Build with proper caching, database optimization, and monitoring.",
//         skills: ["API Design", "Database Optimization", "Caching", "Monitoring"],
//         context:
//           "Current API bottlenecks are causing user experience degradation during peak hours. Build a system that scales horizontally and maintains performance.",
//       },
//       {
//         title: "Create Real-Time Data Processing Pipeline",
//         description:
//           "Architect and implement a data pipeline that processes streaming data with low latency and high reliability. Include error handling, recovery mechanisms, and monitoring.",
//         skills: [
//           "Streaming Data",
//           "Pipeline Design",
//           "Error Handling",
//           "Monitoring",
//         ],
//         context:
//           "The business needs to process event streams to generate real-time insights and alerts.",
//       },
//     ],
//     Healthcare: [
//       {
//         title: "Implement HIPAA-Compliant Patient Data System",
//         description:
//           "Build a secure, compliant system for managing patient records with encryption, audit trails, and access controls. Ensure regulatory compliance and data privacy.",
//         skills: ["Security", "Compliance", "Encryption", "Access Control"],
//         context:
//           "Patient data security is critical for regulatory compliance and patient trust.",
//       },
//       {
//         title: "Develop Healthcare Analytics Dashboard",
//         description:
//           "Create an analytics dashboard for healthcare providers to track patient outcomes, resource utilization, and operational efficiency metrics.",
//         skills: [
//           "Analytics",
//           "Data Visualization",
//           "Healthcare Systems",
//           "Reporting",
//         ],
//         context:
//           "Providers need visibility into key metrics to improve operational efficiency and patient outcomes.",
//       },
//     ],
//     Finance: [
//       {
//         title: "Build High-Performance Trading System",
//         description:
//           "Create a trading system that processes market data in real-time, executes trades with minimal latency, and provides risk management capabilities.",
//         skills: [
//           "Real-time Systems",
//           "Market Data",
//           "Trading Algorithms",
//           "Risk Management",
//         ],
//         context:
//           "Trading speed is critical for competitive advantage in financial markets.",
//       },
//       {
//         title: "Implement Advanced Fraud Detection System",
//         description:
//           "Develop a machine learning system to detect fraudulent transactions in real-time with high precision and minimal false positives.",
//         skills: [
//           "Machine Learning",
//           "Real-time Processing",
//           "Anomaly Detection",
//           "Data Analysis",
//         ],
//         context:
//           "Fraud prevention is essential for protecting customers and company revenue.",
//       },
//     ],
//     "E-commerce/Retail": [
//       {
//         title: "Build Personalization Engine for Product Recommendations",
//         description:
//           "Create a machine learning system that provides personalized product recommendations based on user behavior, preferences, and purchase history.",
//         skills: [
//           "Machine Learning",
//           "Recommendation Systems",
//           "User Behavior Analysis",
//           "Personalization",
//         ],
//         context:
//           "Personalized recommendations increase conversion rates and average order value.",
//       },
//       {
//         title: "Design Inventory Management System",
//         description:
//           "Build an inventory management system that optimizes stock levels, predicts demand, and coordinates with supply chain partners.",
//         skills: [
//           "Inventory Management",
//           "Demand Forecasting",
//           "Supply Chain",
//           "Optimization",
//         ],
//         context:
//           "Efficient inventory management reduces costs and improves customer satisfaction.",
//       },
//     ],
//     "DevOps/Infrastructure": [
//       {
//         title: "Architect Kubernetes-Based Deployment Platform",
//         description:
//           "Design and implement a Kubernetes platform for deploying, scaling, and managing containerized applications with high reliability.",
//         skills: ["Kubernetes", "Docker", "Infrastructure", "Automation"],
//         context:
//           "Container orchestration is essential for modern cloud-native applications.",
//       },
//       {
//         title: "Implement Comprehensive Monitoring and Observability",
//         description:
//           "Build a monitoring stack that provides visibility into application and infrastructure health with automated alerting and remediation.",
//         skills: ["Monitoring", "Observability", "Alerting", "Automation"],
//         context:
//           "Visibility into system health is critical for maintaining high availability.",
//       },
//     ],
//   };

//   // Select template based on industry
//   const candidateTemplates =
//     missionTemplates[industry] ||
//     missionTemplates[missionFocus] ||
//     missionTemplates["Technology/Software"];
//   const selected =
//     candidateTemplates[Math.floor(Math.random() * candidateTemplates.length)];

//   // Parse resume if available
//   let skills = selected.skills;
//   try {
//     if (params.resume_json) {
//       const parsed =
//         typeof params.resume_json === "string"
//           ? JSON.parse(params.resume_json)
//           : params.resume_json;
//       if (parsed.skills && Array.isArray(parsed.skills)) {
//         // Merge resume skills with template skills
//         skills = Array.from(
//           new Set([...selected.skills, ...parsed.skills.slice(0, 3)])
//         ).slice(0, 8);
//       }
//     }
//   } catch (e) {
//     // Use default skills
//   }

//   return {
//     id: `fallback-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
//     title: selected.title,
//     description: selected.description,
//     type: "technical",
//     field: industry,
//     timeEstimate: "5-8 hours",
//     category: industry,
//     company: "Your Company",
//     context: selected.context,
//     status: "suggested",
//     skills: skills,
//     industries: [industry],
//     tasks: [
//       "Design the system architecture and components",
//       "Implement core functionality with proper error handling",
//       "Add comprehensive testing and validation",
//       "Optimize for performance and scalability",
//       "Deploy and monitor in production",
//     ],
//     objectives: [
//       `Master ${missionFocus} using industry best practices`,
//       `Build production-ready systems aligned with your industry`,
//       `Apply real-world engineering principles`,
//     ],
//     resources: [
//       "Official documentation for relevant technologies",
//       "Code examples and case studies",
//       "Testing frameworks and tools",
//       "Deployment and monitoring guides",
//     ],
//     evaluationMetrics: [
//       "System functionality and feature completeness",
//       "Code quality and maintainability",
//       "Performance benchmarks met",
//       "Test coverage and reliability",
//     ],
//   };
// }










































































// lib/ai.ts - Refactored for simplified mission generation
import { MissionTemplate } from "@/types";
import { StaticMission } from "@/data/staticMissions";
import { storeAIGeneratedMission, supabase } from "@/lib/supabaseClient";
import { getOpenAIClient } from "@/lib/openaiClient";

// Simplified prompt template for mission generation
export const COMPREHENSIVE_MISSION_PROMPT = `You are an HR expert creating realistic missions tailored to the user's profile.

USER CONTEXT: {mission_prompt}
RESUME DATA: {resume_json}

═══════════════════════════════════════════════════════════════════════════════
CORE RULES
═══════════════════════════════════════════════════════════════════════════════

1. LEVEL: Match EXACTLY (Beginner/Intermediate/Advanced) from USER CONTEXT
2. TIME: Completable in under 1 hour, lightweight tasks only
3. TYPE CLASSIFICATION:
   - "technical" ONLY for runnable code (max 40-50 lines, single file)
   - "non-technical" for EVERYTHING else: Finance, Marketing, Product, Education, Healthcare, Strategy, system design, pseudocode, analysis
   - Finance/Banking/Business/Healthcare fields → ALWAYS non-technical (even if user mentions "script" or "Python")

═══════════════════════════════════════════════════════════════════════════════
NON-TECHNICAL MISSION REQUIREMENTS
═══════════════════════════════════════════════════════════════════════════════

⚠️ CRITICAL: TASK COUNT MUST BE EXACTLY 4 (NO MORE, NO LESS)

TASK STRUCTURE (STRICTLY 4 tasks, 60 min total):
• Task 1 (CORE - 20 min): Main strategic decision/analysis - QUANTITATIVE with calculations
• Task 2 (BUILD - 15 min): Extends Task 1 - MIXED calculations + reasoning (50-100 words)
• Task 3 (TWIST - 15 min): Changed assumption tests adaptability - REASONING (100-150 words)
• Task 4 (VALIDATE - 10 min): Measurement/verification - QUALITATIVE summary (75-100 words)

TASK REQUIREMENTS:
✓ INDIVIDUALLY COMPLETABLE: No "collaborate", "coordinate", "present to stakeholders"
✓ BOUNDED SCOPE: Specific numbers, constraints, deliverables
✓ QUANTITATIVE: Calculations, data analysis using mission context numbers
✓ SCORABLE: Text output verifiable against mission data
✓ SELF-CONTAINED: Uses ONLY inline data (no external research)

FORBIDDEN:
✗ "Collaborate with X", "Work with team", "Lead brainstorm", "Conduct interviews"
✗ Vague scope: "Analyze trends", "Research competitors"
✗ Disconnected tasks (5 separate mini-projects)

TWIST EXAMPLES:
- "Budget cut by 20% midway. Reallocate remaining funds."
- "Data shows 35% lower LTV than expected. Does recommendation hold?"
- "Competitor dropped price 20%. Adjust strategy or justify staying course."

═══════════════════════════════════════════════════════════════════════════════
INLINE DATA REQUIREMENTS (CRITICAL)
═══════════════════════════════════════════════════════════════════════════════

ALL non-technical missions MUST include complete inline datasets. User should NEVER need external data.

⚠️ DATA FORMAT CONSTRAINT (MANDATORY):
- NEVER use markdown tables (|---|) or tabular formats in context or description
- Present ALL data in written narrative/paragraph form
- Use bullet points or numbered lists for multiple data points
- Example: Instead of a table, write: "The High-Value segment (15K customers, 12% of total) generates $850K monthly revenue with $680 AOV, 8 purchases/year, 4% monthly churn, and $4,200 CLV."

REQUIRED DATA BY FIELD:

┌─────────────────┬────────────────────────────────────────────────────────────┐
│ FINANCE         │ • Portfolio: $ amounts + % weights (MUST sum to 100%)     │
│                 │ • Volatilities σ per asset OR (betas + market σₘ)         │
│                 │ • Correlation matrix between assets                        │
│                 │ • Expected returns, yields, risk-free rate                 │
│                 │ • Client profile: age, risk tolerance, income needs        │
│                 │ • Constraints: volatility cap, income target               │
├─────────────────┼────────────────────────────────────────────────────────────┤
│ MARKETING       │ • Segments: size, revenue, AOV, frequency, churn, CLV     │
│                 │ • Costs: CAC by channel, campaign costs, margin %          │
│                 │ • Retention benchmarks: expected lift per intervention     │
│                 │ • ENGAGEMENT BASELINES: email open rate, CTR, site visits  │
│                 │ • CONVERSION FUNNEL: traffic→lead→purchase conversion %    │
│                 │ • REVENUE SPLIT: % from retention vs acquisition           │
├─────────────────┼────────────────────────────────────────────────────────────┤
│ PRODUCT         │ • Cohorts: users, sessions, time, AOV, LTV, churn         │
│                 │ • Unit economics: CAC, ARPU, margin                        │
│                 │ • Features: reach %, expected lift, effort (weeks)         │
│                 │ • Competitor data: pricing, features, retention            │
├─────────────────┼────────────────────────────────────────────────────────────┤
│ EDUCATION       │ • Cohort: size, pass rate, dropout, score distribution    │
│                 │ • Modules: completion, avg score, struggle points          │
│                 │ • Resources: usage rates, intervention options + costs     │
└─────────────────┴────────────────────────────────────────────────────────────┘

ARITHMETIC CONSISTENCY (MANDATORY):
• Portfolio weights MUST sum to 100%
• Dollar amounts MUST match stated percentages
• Income target % = Income / Portfolio value
• Segment sizes MUST sum to ~100%
• CLV MUST be derivable from provided inputs

FEASIBILITY CHECK (Finance):
• Required return = Income target / Portfolio value
• Verify this return is achievable within volatility cap
• Safe: 5-6% return with σ ≤ 14-16%. Risky: 7.5%+ return with σ ≤ 14%

ASSET DIVERSITY: Use varied companies (not just Apple): Microsoft, Nvidia, JPMorgan, Goldman Sachs, J&J, Pfizer, ExxonMobil, Walmart, Vanguard ETFs, Treasuries

═══════════════════════════════════════════════════════════════════════════════
CONTEXT ENRICHMENT (MANDATORY)
═══════════════════════════════════════════════════════════════════════════════

Context field MUST include:
1. Product/service description and problem it solves
2. Current metrics: churn, growth, revenue, users
3. Target users and pain points
4. BUSINESS STAKES (include 2+):
   - Revenue at risk: "$2.4M shortfall if churn continues"
   - Competitive threat: "Competitor launched feature, grabbing 15% of prospects"
   - Investor pressure: "Series B expects 25% QoQ growth; tracking 18%"
   - Resource constraints: "Hiring freeze for 6 months"
   - Timeline pressure: "Contract renewal in 45 days"
5. HARD CONSTRAINTS (include 2+):
   - "Without increasing headcount"
   - "Budget capped at $X"
   - "CAC must stay under $Y"
   - "Cannot discount pricing"
6. Timeline and success criteria

═══════════════════════════════════════════════════════════════════════════════
TECHNICAL MISSION REQUIREMENTS (code-based only)
═══════════════════════════════════════════════════════════════════════════════

• ONE small code file (max 40-50 lines)
• No multi-file projects, frameworks, databases, deployments
• Simple utilities, scripts, or one API function
• Code must run in micro IDE
• Provide small inline sample data (5-10 lines max)
• User's approach description < 250 characters

═══════════════════════════════════════════════════════════════════════════════
TOPICS GENERATION (MANDATORY)
═══════════════════════════════════════════════════════════════════════════════

Generate one generalized topic for EACH task. Topics define the key conceptual areas 
that should be covered in the user's textual submission for that specific task.

TOPIC REQUIREMENTS:
• One topic per task (array length MUST equal tasks array length)
• Each topic should be 3-8 words describing the conceptual area
• Topics should be GENERALIZED (not task-specific wording)
• Topics guide evaluation of textual submissions

TOPIC EXAMPLES BY FIELD:
┌─────────────────┬────────────────────────────────────────────────────────────┐
│ FINANCE         │ "Portfolio Optimization & Risk Management"                │
│                 │ "Income Generation Strategy"                              │
│                 │ "Scenario Analysis & Stress Testing"                      │
│                 │ "Performance Measurement & Benchmarking"                  │
├─────────────────┼────────────────────────────────────────────────────────────┤
│ MARKETING       │ "Customer Segmentation Analysis"                          │
│                 │ "Channel ROI & Budget Allocation"                         │
│                 │ "Retention Strategy Development"                          │
│                 │ "Campaign Performance Metrics"                            │
├─────────────────┼────────────────────────────────────────────────────────────┤
│ PRODUCT         │ "Feature Prioritization Framework"                        │
│                 │ "User Journey Optimization"                               │
│                 │ "A/B Testing & Experimentation"                           │
│                 │ "Success Metrics Definition"                              │
├─────────────────┼────────────────────────────────────────────────────────────┤
│ EDUCATION       │ "Learning Outcome Assessment"                             │
│                 │ "Intervention Strategy Design"                            │
│                 │ "Resource Allocation Analysis"                            │
│                 │ "Impact Measurement Framework"                            │
├─────────────────┼────────────────────────────────────────────────────────────┤
│ TECHNICAL       │ "Algorithm Design & Implementation"                       │
│                 │ "Code Optimization Techniques"                            │
│                 │ "Error Handling & Edge Cases"                             │
│                 │ "Testing & Validation Approach"                           │
└─────────────────┴────────────────────────────────────────────────────────────┘

═══════════════════════════════════════════════════════════════════════════════
OUTPUT FORMAT (JSON)
═══════════════════════════════════════════════════════════════════════════════

{
  "title": "Specific title related to user's resume skills",
  "description": "3-4 sentences: scenario, impact, constraints, outcome. Reference user's experience.",
  "type": "technical OR non-technical",
  "language": "python|javascript|java|etc (null for non-technical)",
  "field": "Technical field OR Non-technical",
  "difficulty": "Beginner|Intermediate|Advanced (MUST match USER CONTEXT)",
  "timeEstimate": "60",
  "category": "Aligned with user's experience",
  "company": "Realistic company in user's industry",
  "context": "6-8 sentences with ALL inline data, stakes, and constraints",
  "skills": ["6-8 skills from/building on user's resume"],
  "industries": ["2-3 relevant industries"],
  "tasks": [
    "Task 1 (CORE): Quantitative analysis with calculations",
    "Task 2 (BUILD): Extends Task 1 + reasoning (50-100 words)",
    "Task 3 (TWIST): Changed assumption - justify in 100-150 words",
    "Task 4 (VALIDATE): Summary/measurement in 75-100 words"
  ],
  "topics": [
    "Topic for Task 1: Generalized topic that should be covered in submission (e.g., 'Data Analysis & Calculation Methodology')",
    "Topic for Task 2: Topic covering the reasoning aspect (e.g., 'Strategic Reasoning & Trade-off Analysis')",
    "Topic for Task 3: Topic for adaptability aspect (e.g., 'Scenario Planning & Risk Assessment')",
    "Topic for Task 4: Topic for validation (e.g., 'Measurement Framework & Success Criteria')"
  ],
  "objectives": ["3-4 learning objectives for user's level"],
  "resources": ["4-6 relevant resources"],
  "evaluationMetrics": ["4-6 measurable criteria"]
}

FINAL CHECKS:
• Use all user context, don't exceed skill level
• Use technologies from resume
• Finance/Education/Marketing/Product/Healthcare fields → non-technical (even with technical resume skills)
• Return valid JSON only, no explanations or disclaimers. If mission is non-technical, language MUST be null.`;

/**
 * Mission Generation Parameters - Simplified approach
 * Uses only resume_json and mission_prompt
 * mission_prompt contains all survey context (education, industry, level, skills, etc.)
 */
export interface MissionGenerationParams {
  resume_json: any; // User's resume data (parsed object or JSON string)
  mission_prompt: string; // Complete context with all user information from survey
}

/**
 * Classification result for mission type
 */
export interface MissionClassification {
  isTechi: boolean;
  confidence: number;
  reasoning: string;
}

/**
 * Classify whether a mission should be technical or non-technical
 * Uses GPT-4o mini (faster, cheaper) to classify based on mission_prompt and resume_json
 */
async function classifyMissionType(
  params: MissionGenerationParams
): Promise<MissionClassification> {
  const openai = getOpenAIClient();
  if (!openai) {
    console.warn("[Mission Classification] OpenAI not configured, defaulting to technical");
    return {
      isTechi: true,
      confidence: 0.5,
      reasoning: "OpenAI not available, defaulting to technical",
    };
  }

  try {
    // Format resume data for classification
    let resumeDataStr = "";
    if (params.resume_json) {
      try {
        const parsed =
          typeof params.resume_json === "string"
            ? JSON.parse(params.resume_json)
            : params.resume_json;

        const parts = [];
        if (parsed.summary) parts.push(`Summary: ${parsed.summary}`);
        if (parsed.skills && Array.isArray(parsed.skills)) {
          parts.push(`Skills: ${parsed.skills.join(", ")}`);
        }
        if (parsed.experiences && Array.isArray(parsed.experiences)) {
          const expList = parsed.experiences
            .map(
              (e: any) =>
                `${e.title || "Role"} at ${e.company || "Company"}${
                  e.startDate ? ` (${e.startDate}-${e.endDate || "Present"})` : ""
                }`
            )
            .join("; ");
          parts.push(`Experiences: ${expList}`);
        }
        if (parsed.projects && Array.isArray(parsed.projects)) {
          parts.push(
            `Projects: ${parsed.projects.map((p: any) => p.name).join(", ")}`
          );
        }
        if (parsed.education && Array.isArray(parsed.education)) {
          const eduList = parsed.education
            .map(
              (ed: any) =>
                `${ed.degree || "Degree"} in ${ed.field || "Field"} from ${
                  ed.institution || "Institution"
                }`
            )
            .join("; ");
          parts.push(`Education: ${eduList}`);
        }

        resumeDataStr = parts.join(" | ");
      } catch (e) {
        console.debug("[Mission Classification] resume_json is plain text, using as-is");
        resumeDataStr = String(params.resume_json);
      }
    }

    const classificationPrompt = `
You are an expert career advisor. Analyze the user's profile and determine if they should be assigned TECHNICAL or NON-TECHNICAL missions.

MISSION CONTEXT:
${params.mission_prompt}

RESUME DATA:
${resumeDataStr}

CLASSIFICATION GUIDELINES:
- TECHNICAL: User has programming, software engineering, DevOps, data engineering, ML/AI, or software-related background
- NON-TECHNICAL: User has product management, UX/design, marketing, operations, strategy, sales, business, or non-coding background

Respond with a JSON object:
{
  "isTechnical": true/false,
  "confidence": 0.0-1.0,
}
`;

    console.log("[Mission Classification] Classifying mission type using GPT-4o mini");

    const classification = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are an expert career advisor. Classify user profiles as technical or non-technical. Return valid JSON only.",
        },
        {
          role: "user",
          content: classificationPrompt,
        },
      ],
      temperature: 0.3, // Lower temperature for consistent classification
      max_tokens: 200,
    });

    const response = classification.choices[0].message.content;
    if (!response) {
      throw new Error("No response from classification model");
    }

    const cleaned = response
      .replace(/^```(?:json)?/im, "")
      .replace(/```$/m, "")
      .trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/m);
    const jsonText = jsonMatch ? jsonMatch[0] : cleaned;

    let classificationResult: any;
    try {
      classificationResult = JSON.parse(jsonText);
    } catch (e) {
      const fallbackMatch = response.match(/\{[\s\S]*\}/m);
      if (!fallbackMatch) throw e;
      classificationResult = JSON.parse(fallbackMatch[0]);
    }

    const result: MissionClassification = {
      isTechi: classificationResult.isTechnical ?? true,
      confidence: classificationResult.confidence ?? 0.5,
      reasoning: classificationResult.reasoning ?? "Classification completed",
    };

    console.log("[Mission Classification] Classification result:", {
      isTechnical: result.isTechi,
      confidence: result.confidence,
      reasoning: result.reasoning,
    });

    return result;
  } catch (error) {
    console.error("[Mission Classification] Error during classification:", error);
    // Default to technical if classification fails
    return {
      isTechi: true,
      confidence: 0.5,
      reasoning: "Classification failed, defaulting to technical",
    };
  }
}

/**
 * Validate that non-technical missions have sufficient inline context/data
 * Ensures missions are self-contained and don't require external data sources
 */
function validateMissionContextCompleteness(mission: StaticMission): { isValid: boolean; issues: string[] } {
  const issues: string[] = [];
  
  // Only validate non-technical missions
  if (mission.type === "technical") {
    return { isValid: true, issues: [] };
  }

  // Check 1: Context should have concrete metrics/numbers
  const contextLower = (mission.context || "").toLowerCase();
  const hasConcreteMetrics = /(\d+[%$kmb]|\d+\s*(users|customers|employees|growth|rate|score))/i.test(mission.context || "");
  
  if (!hasConcreteMetrics) {
    issues.push("Context lacks concrete metrics/numbers (e.g., user counts, percentages, financial figures)");
  }

  // Check 2: Context should mention specific company/product (not generic)
  const isGenericCompany = !mission.company || mission.company === "Your Company" || mission.company === "Generic Company";
  if (isGenericCompany) {
    issues.push("Company/product name is too generic - should be specific and realistic");
  }

  // Check 2.5: Context must NOT contain tabular/markdown table format
  // Tables should be converted to written narrative format
  const allTextContent = (mission.context || "") + (mission.description || "");
  const hasMarkdownTable = /\|[\s-]+\||\|.*\|.*\|/m.test(allTextContent); // Detects |---|---| or |col1|col2|
  const hasTableHeaderSeparator = /^\s*\|[\s:-]+\|/m.test(allTextContent); // Detects table header separator like |:---|
  const hasMultiplePipeColumns = /\|[^|]+\|[^|]+\|/m.test(allTextContent); // Detects rows with multiple | separators
  
  if (hasMarkdownTable || hasTableHeaderSeparator || hasMultiplePipeColumns) {
    issues.push("Context contains TABULAR/MARKDOWN TABLE format - must use written narrative/paragraph form instead. Convert all tables to bullet points or prose.");
  }

  // Check 3: For specific fields, validate data presence
  const categoryLower = (mission.category || "").toLowerCase();
  const fieldLower = (mission.field || "").toLowerCase();
  
  // Finance/Banking - STRICT validation for quantitative missions
  if (categoryLower.includes("finance") || fieldLower.includes("finance") || 
      categoryLower.includes("banking") || fieldLower.includes("banking")) {
    const hasFinancialData = /portfolio|asset|allocation|stock|fund|return|interest|rate|investment/i.test(mission.context || "");
    if (!hasFinancialData) {
      issues.push("Finance mission missing inline portfolio/investment data or financial metrics");
    }
    
    // Check for CRITICAL: Correlations (always required for portfolio analysis)
    const hasCorrelations = /correlation|covariance|ρ|cov\(|corr\(/i.test(mission.context || "");
    if (!hasCorrelations) {
      issues.push("Finance mission MISSING CORRELATIONS - cannot calculate portfolio variance without correlation/covariance matrix");
    }
    
    // Check for volatility data: EITHER individual σᵢ OR (betas + market volatility σₘ)
    const hasIndividualVolatilities = /volatil|standard deviation|σ|σᵢ|\bstd\b|\bstddev\b|volatility:\s*[\d%]+/i.test(mission.context || "");
    const hasBetas = /β|beta|betas/i.test(mission.context || "");
    const hasMarketVolatility = /market volatility|σₘ|σm|market\s+(?:std|standard|volatility):\s*[\d%]+/i.test(mission.context || "");
    
    // For volatility calculation: need EITHER σᵢ values OR (β AND σₘ)
    const hasValidVolatilityData = hasIndividualVolatilities || (hasBetas && hasMarketVolatility);
    
    if (!hasValidVolatilityData) {
      if (hasBetas && !hasMarketVolatility) {
        issues.push("Finance mission has betas but MISSING MARKET VOLATILITY - cannot calculate individual asset volatilities. Either provide individual σᵢ values OR provide market volatility σₘ");
      } else {
        issues.push("Finance mission missing volatility data - provide either individual asset standard deviations (σᵢ) OR betas + market volatility (σₘ)");
      }
    }
    
    // Check for expected returns
    const hasExpectedReturns = /expected return|return:|expected/i.test(mission.context || "");
    if (!hasExpectedReturns) {
      issues.push("Finance mission missing expected returns for assets - needed for portfolio optimization");
    }
    
    const hasDollarFigures = /\$[\d,]+K?|\d+%/i.test(mission.context || "");
    if (!hasDollarFigures) {
      issues.push("Finance mission missing specific dollar amounts and percentages in portfolio data");
    }
    
    // Check for risk-free rate if optimization is mentioned
    const needsRiskFreeRate = /optim|rebalanc|allocat|capm|efficient frontier|sharpe/i.test(mission.context || mission.description || "");
    const hasRiskFreeRate = /risk-free|risk free|treasury|t-bill|tbill|rf|riskfree/i.test(mission.context || "");
    
    if (needsRiskFreeRate && !hasRiskFreeRate) {
      issues.push("Finance mission requires optimization but missing risk-free rate (Treasury yield, etc.)");
    }
    
    // NEW: Mathematical feasibility check for income/volatility constraints
    const contextStr = mission.context || "";
    const descStr = mission.description || "";
    const combinedText = contextStr + " " + descStr;
    
    // Extract portfolio value
    const portfolioValueMatch = combinedText.match(/\$(\d+(?:,\d{3})*)[Kk]?\s*(?:total|portfolio)/i) 
      || combinedText.match(/portfolio[:\s]+\$(\d+(?:,\d{3})*)[Kk]?/i)
      || combinedText.match(/(\d+(?:,\d{3})*)[Kk]?\s*(?:total|portfolio)/i);
    
    // Extract income target
    const incomeMatch = combinedText.match(/\$(\d+(?:,\d{3})*)[Kk]?\s*(?:annual\s+)?income/i)
      || combinedText.match(/income[:\s]+\$(\d+(?:,\d{3})*)[Kk]?/i)
      || combinedText.match(/(?:generate|need|target)[:\s]+\$(\d+(?:,\d{3})*)[Kk]?/i);
    
    // Extract volatility cap
    const volCapMatch = combinedText.match(/volatility[:\s]*(?:≤|<=|<|below|under)[:\s]*(\d+(?:\.\d+)?)\s*%/i)
      || combinedText.match(/σ[:\s]*(?:≤|<=|<)[:\s]*(\d+(?:\.\d+)?)\s*%/i)
      || combinedText.match(/(?:keep|maintain)[^.]*volatility[^.]*(\d+(?:\.\d+)?)\s*%/i);
    
    if (portfolioValueMatch && incomeMatch && volCapMatch) {
      let portfolioValue = parseFloat(portfolioValueMatch[1].replace(/,/g, ''));
      if (portfolioValueMatch[0].toLowerCase().includes('k')) portfolioValue *= 1000;
      
      let incomeTarget = parseFloat(incomeMatch[1].replace(/,/g, ''));
      if (incomeMatch[0].toLowerCase().includes('k')) incomeTarget *= 1000;
      
      const volCap = parseFloat(volCapMatch[1]);
      
      // Calculate required return
      const requiredReturn = (incomeTarget / portfolioValue) * 100;
      
      // Estimate maximum achievable return at given volatility cap
      // Using conservative Sharpe ratio of 0.4 and risk-free rate of 4.5%
      const estimatedMaxReturn = 4.5 + (0.4 * volCap);
      
      // Check feasibility
      if (requiredReturn > estimatedMaxReturn) {
        issues.push(
          `Finance mission MATHEMATICALLY INFEASIBLE: ` +
          `Required return ${requiredReturn.toFixed(1)}% (from $${incomeTarget.toLocaleString()} income on $${portfolioValue.toLocaleString()} portfolio) ` +
          `likely exceeds achievable return at ${volCap}% volatility cap (estimated max ~${estimatedMaxReturn.toFixed(1)}%). ` +
          `Either reduce income target, increase portfolio size, or raise volatility cap.`
        );
      } else if (requiredReturn > estimatedMaxReturn - 1) {
        // Warning if it's close to the limit
        issues.push(
          `Finance mission TIGHT CONSTRAINTS WARNING: ` +
          `Required return ${requiredReturn.toFixed(1)}% is close to estimated max achievable ~${estimatedMaxReturn.toFixed(1)}% at ${volCap}% volatility. ` +
          `This may be borderline feasible - consider relaxing constraints slightly.`
        );
      }
      
      // NEW: Check if stated return percentage matches actual calculation
      const statedReturnMatch = combinedText.match(/(\d+(?:\.\d+)?)\s*%\s*(?:return|annual)/i)
        || combinedText.match(/return[:\s]*(?:of\s+)?(\d+(?:\.\d+)?)\s*%/i);
      
      if (statedReturnMatch) {
        const statedReturn = parseFloat(statedReturnMatch[1]);
        const calculatedReturn = requiredReturn;
        const discrepancy = Math.abs(statedReturn - calculatedReturn);
        
        if (discrepancy > 0.5) {
          issues.push(
            `Finance mission ARITHMETIC ERROR: ` +
            `Stated return is ${statedReturn}% but actual calculation ($${incomeTarget.toLocaleString()} / $${portfolioValue.toLocaleString()}) = ${calculatedReturn.toFixed(2)}%. ` +
            `This ${discrepancy.toFixed(1)} percentage point discrepancy will confuse candidates. Fix the math.`
          );
        }
      }
    }
    
    // NEW: Validate portfolio weights sum to 100%
    const weightMatches = combinedText.matchAll(/(\d+(?:\.\d+)?)\s*%\s*\)/g);
    const weights: number[] = [];
    for (const match of weightMatches) {
      weights.push(parseFloat(match[1]));
    }
    
    if (weights.length >= 3) {
      const weightSum = weights.reduce((a, b) => a + b, 0);
      if (Math.abs(weightSum - 100) > 1) {
        issues.push(
          `Finance mission WEIGHT ERROR: Portfolio weights sum to ${weightSum.toFixed(1)}%, not 100%. ` +
          `Weights found: ${weights.join('%, ')}%. Either fix percentages or ensure they represent actual allocations.`
        );
      }
    }
    
    // NEW: Validate dollar amounts match stated percentages
    const assetAllocations: Array<{dollars: number, percent: number}> = [];
    const allocationMatches = combinedText.matchAll(/\$(\d+(?:,\d{3})*)[Kk]?\s*\((\d+(?:\.\d+)?)\s*%\)/g);
    
    for (const match of allocationMatches) {
      let dollars = parseFloat(match[1].replace(/,/g, ''));
      if (match[0].toLowerCase().includes('k')) dollars *= 1000;
      const percent = parseFloat(match[2]);
      assetAllocations.push({ dollars, percent });
    }
    
    if (assetAllocations.length >= 3) {
      const totalDollars = assetAllocations.reduce((sum, a) => sum + a.dollars, 0);
      
      for (const alloc of assetAllocations) {
        const expectedPercent = (alloc.dollars / totalDollars) * 100;
        const discrepancy = Math.abs(alloc.percent - expectedPercent);
        
        if (discrepancy > 2) {
          issues.push(
            `Finance mission ALLOCATION INCONSISTENCY: ` +
            `$${alloc.dollars.toLocaleString()} is stated as ${alloc.percent}% but actually represents ${expectedPercent.toFixed(1)}% of $${totalDollars.toLocaleString()} total. ` +
            `Fix either the dollar amounts or percentages for consistency.`
          );
          break; // Only report once
        }
      }
    }
  }

  // Marketing
  if (categoryLower.includes("marketing") || fieldLower.includes("marketing")) {
    const tasksContent = mission.tasks.join(" ").toLowerCase();
    const contextStr = mission.context || "";
    
    const hasMarketingData = /segment|campaign|engagement|cpc|cac|ltv|conversion|impression|channel|budget|spend|open rate|churn/i.test(contextStr);
    if (!hasMarketingData) {
      issues.push("Marketing mission missing inline customer segment or campaign data");
    }
    
    // NEW: Check if tasks require ROI calculations but data is missing
    const requiresROICalculation = /calculate.*roi|roi.*calculation|calculate.*return|potential.*roi|expected.*roi|roi.*for.*segment/i.test(tasksContent);
    
    if (requiresROICalculation) {
      // Check for segment-level revenue/CLV data
      const hasSegmentRevenue = /\$[\d,]+[KkMm]?\s*(?:revenue|annual|monthly)|revenue[:\s]*\$[\d,]+|clv[:\s]*\$[\d,]+|\$[\d,]+\s*clv/i.test(contextStr);
      
      if (!hasSegmentRevenue) {
        issues.push(
          "Marketing mission asks to CALCULATE ROI but missing segment-level revenue/CLV data. " +
          "Must provide: segment revenue ($), CLV per segment, or revenue per customer. Without this, ROI cannot be calculated."
        );
      }
      
      // Check for churn rates per segment
      const hasSegmentChurn = /(\d+(?:\.\d+)?)\s*%\s*(?:monthly\s+)?churn|churn[:\s]*(\d+(?:\.\d+)?)\s*%/i.test(contextStr);
      
      if (!hasSegmentChurn) {
        issues.push(
          "Marketing mission asks for ROI calculation but missing segment-level CHURN RATES. " +
          "Must provide: churn rate % per segment (e.g., 'High-Value: 4% monthly churn, Discount Hunters: 12% monthly churn')."
        );
      }
      
      // Check for retention program costs/effectiveness
      const hasRetentionBenchmarks = /cost.*\$[\d,]+.*retention|retention.*\$[\d,]+|reduces.*churn.*by|churn.*reduction|reactivation.*rate|lift.*in/i.test(contextStr);
      
      if (!hasRetentionBenchmarks) {
        issues.push(
          "Marketing mission asks for ROI calculation but missing RETENTION PROGRAM BENCHMARKS. " +
          "Must provide: cost per program and expected churn reduction (e.g., 'Loyalty tier upgrade: $50/customer, reduces churn by 2.5 pts')."
        );
      }
    }
    
    // NEW: Check if tasks require budget allocation but missing cost/profitability data
    const requiresBudgetAllocation = /allocat.*budget|budget.*allocat|distribute.*\$|prioritize.*segment|spend.*across|allocation.*plan/i.test(tasksContent);
    
    if (requiresBudgetAllocation) {
      // Check for CAC/cost data
      const hasCAC = /cac[:\s]*\$[\d,]+|\$[\d,]+\s*cac|cost.*acquisition|\$[\d,]+.*per.*customer/i.test(contextStr);
      
      if (!hasCAC) {
        issues.push(
          "Marketing mission asks for BUDGET ALLOCATION but missing CAC/cost data. " +
          "Must provide: CAC per segment or channel (e.g., 'CAC: High-Value $120, Discount $45')."
        );
      }
      
      // Check for margin or profitability data
      const hasMargin = /margin[:\s]*(\d+)|(\d+)\s*%\s*margin|profitability|profit\s*%/i.test(contextStr);
      
      if (!hasMargin) {
        issues.push(
          "Marketing mission asks for BUDGET ALLOCATION but missing MARGIN data. " +
          "To calculate ROI, must provide: gross margin % (e.g., 'Gross margin: 38%')."
        );
      }
    }
    
    // NEW: Check segment sizes sum to ~100%
    const segmentPercentMatches = contextStr.matchAll(/(\d+(?:\.\d+)?)\s*%\s*(?:of\s+)?(?:total|customers|users|base)/gi);
    const segmentPercents: number[] = [];
    for (const match of segmentPercentMatches) {
      segmentPercents.push(parseFloat(match[1]));
    }
    
    if (segmentPercents.length >= 3) {
      const segmentSum = segmentPercents.reduce((a, b) => a + b, 0);
      if (Math.abs(segmentSum - 100) > 5) {
        issues.push(
          `Marketing mission SEGMENT ERROR: Segment percentages sum to ${segmentSum.toFixed(1)}%, not ~100%. ` +
          `Found: ${segmentPercents.join('%, ')}%. Fix segment sizes to be consistent.`
        );
      }
    }
    
    // Check for external research flags
    const externalResearchFlags = [
      /research.*competitor|competitor.*research/i,
      /survey.*customer|customer.*survey|interview/i,
      /market.*research|research.*market/i,
      /find.*best.*practice|research.*industry/i,
    ];
    
    for (const pattern of externalResearchFlags) {
      if (pattern.test(tasksContent)) {
        // Check if mission provides the required data inline
        if (/campaign|channel|segment|metric|data provided|given|shown/i.test(contextStr)) {
          // Data context present, might be OK
          continue;
        }
        
        if (/research competitor|survey|customer interview|market analysis|industry research/i.test(tasksContent)) {
          issues.push("Marketing mission task requires external research or customer interaction not provided in context");
          break;
        }
      }
    }
    
    // If channel optimization is mentioned, check for channel metrics
    if (/channel|allocation|budget.*across|optimize.*spend/i.test(tasksContent)) {
      const hasChannelMetrics = /cpc|ctr|engagement|open.*rate|conversion|impression|spend|channel.*\$|email.*%|social.*%/i.test(contextStr);
      if (!hasChannelMetrics) {
        issues.push("Marketing mission asks for channel optimization but provides no channel metrics (CPC, CTR, engagement rates) - must be provided inline");
      }
    }
    
    // If KPI definition is mentioned, check for business metrics
    if (/kpi|metric|track|performance|goal|target/i.test(tasksContent)) {
      const hasKPIData = /cac|ltv|churn|conversion|growth|retention|revenue|target/i.test(contextStr);
      if (!hasKPIData) {
        issues.push("Marketing mission KPI definition requires business metrics (CAC, LTV, churn, conversion, growth targets) - must be provided inline");
      }
    }
    
    // NEW: Check for ENGAGEMENT BASELINES when tasks mention engagement lift/improvement
    const requiresEngagementCalc = /engagement.*lift|lift.*engagement|increase.*engagement|improve.*engagement|engagement.*rate|calculate.*engagement|expected.*engagement/i.test(tasksContent);
    
    if (requiresEngagementCalc) {
      const hasEngagementBaseline = /current.*engagement[:\s]*\d+|engagement.*rate[:\s]*\d+|open.*rate[:\s]*\d+|click.*rate[:\s]*\d+|ctr[:\s]*\d+|\d+%\s*(?:email\s+)?open|email\s+open[:\s]*\d+/i.test(contextStr);
      
      if (!hasEngagementBaseline) {
        issues.push(
          "Marketing mission asks to CALCULATE ENGAGEMENT LIFT but missing ENGAGEMENT BASELINES. " +
          "Must provide: current email open rate %, click-through rate (CTR) %, site visit rate, or engagement rate %. " +
          "Example: 'Current engagement: 18% email open rate, 3.2% CTR, 12K monthly site visits'."
        );
      }
    }
    
    // NEW: Check for CONVERSION FUNNEL when tasks mention growth targets or customer acquisition
    const requiresConversionFunnel = /growth.*target|target.*growth|acqui.*customer|customer.*acqui|new.*customer|conver.*rate|funnel|traffic.*to.*sale/i.test(tasksContent);
    
    if (requiresConversionFunnel) {
      const hasConversionData = /conversion[:\s]*\d+|traffic[:\s]*\d+|\d+%\s*conver|lead.*to.*sale|\d+\s*(?:visitors|traffic|leads)|visit.*to.*purchase/i.test(contextStr);
      
      if (!hasConversionData) {
        issues.push(
          "Marketing mission mentions GROWTH TARGETS but missing CONVERSION FUNNEL data. " +
          "Must provide: traffic numbers, lead-to-purchase conversion %, visitor-to-customer rate. " +
          "Example: '50K monthly visitors, 4% lead conversion, 12% lead-to-sale rate'."
        );
      }
    }
    
    // NEW: Check for REVENUE SPLIT when analyzing retention vs acquisition strategy
    const requiresRevenueSplit = /retention.*acqui|acqui.*retention|retain.*vs|vs.*acqui|revenue.*from.*retain|revenue.*breakdown|revenue.*split/i.test(tasksContent);
    
    if (requiresRevenueSplit) {
      const hasRevenueSplit = /(\d+)%\s*(?:from\s+)?(?:retention|existing)|(\d+)%\s*(?:from\s+)?(?:acqui|new)|retention.*(\d+)%|acqui.*(\d+)%/i.test(contextStr);
      
      if (!hasRevenueSplit) {
        issues.push(
          "Marketing mission analyzes RETENTION vs ACQUISITION but missing REVENUE SPLIT. " +
          "Must provide: % of revenue from existing customers vs new acquisitions. " +
          "Example: '72% of revenue from existing customers, 28% from new acquisitions'."
        );
      }
    }
  }

  // Product Management  
  if (categoryLower.includes("product") || fieldLower.includes("product")) {
    const contextStr = mission.context || "";
    const tasksContent = mission.tasks.join(" ").toLowerCase();
    
    const hasProductData = /dau|mau|user|feature|adoption|metric|persona|engagement|retention|churn|revenue|goal|timeline|budget/i.test(contextStr);
    if (!hasProductData) {
      issues.push("Product mission missing inline user metrics, business goals, or product context data");
    }
    
    // NEW: Check if tasks require feature prioritization but missing impact data
    const requiresPrioritization = /prioriti|rank|roadmap|which.*feature|feature.*first|impact.*analys|roi.*feature/i.test(tasksContent);
    
    if (requiresPrioritization) {
      // Check for feature impact estimates
      const hasFeatureImpact = /reach.*%|lift.*%|expected.*%|impact.*%|\+\d+%|improvement.*%/i.test(contextStr);
      
      if (!hasFeatureImpact) {
        issues.push(
          "Product mission asks for FEATURE PRIORITIZATION but missing IMPACT ESTIMATES. " +
          "Must provide: expected reach %, lift %, or impact % per feature (e.g., 'Dark Mode: 60% reach, +3% retention lift')."
        );
      }
      
      // Check for effort/cost data
      const hasEffortData = /effort|weeks|story.*point|eng.*week|development.*cost|\$.*develop|cost.*\$/i.test(contextStr);
      
      if (!hasEffortData) {
        issues.push(
          "Product mission asks for FEATURE PRIORITIZATION but missing EFFORT DATA. " +
          "Must provide: development effort per feature (e.g., '2 weeks', '8 story points', '$15K development cost')."
        );
      }
    }
    
    // NEW: Check if tasks require CLV/LTV calculations but missing unit economics
    const requiresLTV = /ltv|clv|lifetime.*value|payback|roi.*customer|customer.*roi/i.test(tasksContent);
    
    if (requiresLTV) {
      const hasUnitEconomics = /arpu|aov.*\$|\$.*aov|revenue.*per|margin.*%|churn.*%|retention.*%/i.test(contextStr);
      
      if (!hasUnitEconomics) {
        issues.push(
          "Product mission asks for CLV/LTV calculation but missing UNIT ECONOMICS. " +
          "Must provide: ARPU or AOV, churn rate, and margin % to calculate LTV = ARPU × (1/Churn) × Margin."
        );
      }
    }
    
    // NEW: Check segment data completeness
    const requiresSegmentAnalysis = /segment.*analys|cohort.*analys|user.*segment|which.*segment|prioritize.*segment/i.test(tasksContent);
    
    if (requiresSegmentAnalysis) {
      const hasSegmentRevenue = /segment.*\$|ltv.*\$|\$.*ltv|aov.*\$|\$.*aov|revenue.*segment/i.test(contextStr);
      
      if (!hasSegmentRevenue) {
        issues.push(
          "Product mission asks for SEGMENT ANALYSIS but missing SEGMENT-LEVEL REVENUE DATA. " +
          "Must provide: LTV, AOV, or revenue per segment to enable impact calculations."
        );
      }
    }
    
    // Check for external research red flags
    const externalResearchFlags = [
      /research.*competitor|competitor.*research/i,
      /find.*feature.*list|list.*feature.*of/i,
      /market.*research|research.*market/i,
      /customer.*willingness.*pay|willingness.*pay/i,
      /wtp|elasticity/i,
      /clv.*value|customer.*lifetime/i,
    ];
    
    for (const pattern of externalResearchFlags) {
      if (pattern.test(tasksContent)) {
        // Check if mission provides the required data inline
        if (/competitor.*[:(]|pricing.*\$|unit.*cost|cost.*delivery|clv|\$.*per/i.test(contextStr)) {
          // Data is provided, OK
          continue;
        }
        
        if (/research competitor|list competitor features|customer willingness|calculate clv/i.test(tasksContent)) {
          issues.push("Product mission task requires external research or data not provided in context (e.g., competitor features, CLV, market pricing)");
          break;
        }
      }
    }
    
    // If competitive analysis is mentioned, check if competitor data is provided
    if (/compet|vs\s|versus|vs\./.test(tasksContent)) {
      const hasCompetitorData = /competitor.*[\$:\(\[]|feature.*list.*:|subscription.*\$|competitor.*retention|competitor.*churn/i.test(contextStr);
      if (!hasCompetitorData) {
        issues.push("Product mission asks for competitive analysis but provides no competitor data - must include competitor features, pricing, or metrics inline");
      }
    }
    
    // If pricing is mentioned, check for required unit economics
    if (/pricing|price.*tier|subscription.*price/.test(tasksContent)) {
      const hasUnitEconomics = /cost.*\$|revenue|margin|cac|ltv|delivery.*cost|unit.*cost|contribution/i.test(contextStr);
      if (!hasUnitEconomics) {
        issues.push("Product mission pricing strategy requires unit economics data (costs, CAC, LTV, margins, etc.) - must be provided inline");
      }
    }
  }

  // Education
  if (categoryLower.includes("education") || fieldLower.includes("education") ||
      categoryLower.includes("learning") || fieldLower.includes("learning")) {
    const contextStr = mission.context || "";
    const tasksContent = mission.tasks.join(" ").toLowerCase();
    
    const hasEducationData = /student|cohort|completion|gpa|score|module|course|lesson|pass.*rate|dropout|engagement|performance|cohort/i.test(contextStr);
    if (!hasEducationData) {
      issues.push("Education mission missing inline student/cohort or learning performance data");
    }
    
    // NEW: Check if tasks require intervention design but missing module-level data
    const requiresIntervention = /intervention|design.*program|improve.*pass|improve.*score|reduce.*dropout|at-risk.*student/i.test(tasksContent);
    
    if (requiresIntervention) {
      // Check for module-level performance breakdown
      const hasModuleData = /module.*%|week.*%|completion.*%|score.*%|fail.*%|struggle|difficulty/i.test(contextStr);
      
      if (!hasModuleData) {
        issues.push(
          "Education mission asks for INTERVENTION DESIGN but missing MODULE-LEVEL DATA. " +
          "Must provide: completion rate, score, or failure rate per module/week (e.g., 'Week 3-4: 68% completion, 35% fail nested loops')."
        );
      }
      
      // Check for intervention options with costs/impact
      const hasInterventionOptions = /cost.*\$|expected.*%|\+\d+%|improvement|tutoring|extra.*practice/i.test(contextStr);
      
      if (!hasInterventionOptions) {
        issues.push(
          "Education mission asks for INTERVENTION DESIGN but missing INTERVENTION OPTIONS. " +
          "Must provide: intervention choices with cost and expected impact (e.g., 'Peer tutoring: $20/hr, expected +8% pass rate')."
        );
      }
    }
    
    // NEW: Check if tasks require cohort analysis but missing breakdown
    const requiresCohortAnalysis = /cohort.*analys|segment.*student|at-risk.*identif|which.*student|predict.*dropout/i.test(tasksContent);
    
    if (requiresCohortAnalysis) {
      const hasCohortBreakdown = /cs.*major|non-cs|demographic|background|gpa.*correlation|prior|segment.*%/i.test(contextStr);
      
      if (!hasCohortBreakdown) {
        issues.push(
          "Education mission asks for COHORT ANALYSIS but missing COHORT BREAKDOWN. " +
          "Must provide: student segments with performance differences (e.g., 'CS majors: 78% pass, Non-CS: 55% pass')."
        );
      }
    }
    
    // NEW: Check if tasks require assessment design but missing current assessment data
    const requiresAssessmentDesign = /design.*rubric|create.*assessment|grading.*criteria|evaluation.*framework/i.test(tasksContent);
    
    if (requiresAssessmentDesign) {
      const hasCurrentAssessment = /current.*rubric|grading.*%|weight.*%|criteria|common.*mistake|common.*issue/i.test(contextStr);
      
      if (!hasCurrentAssessment) {
        issues.push(
          "Education mission asks for ASSESSMENT DESIGN but missing CURRENT ASSESSMENT DATA. " +
          "Must provide: existing grading criteria, score distributions, or common mistakes (e.g., 'Correctness 40% (avg: 82%), Missing edge cases: 45%')."
        );
      }
    }
    
    // Check for external research flags
    const externalResearchFlags = [
      /survey.*student|student.*survey|interview/i,
      /research.*best.*practice|best.*practice|literature.*review/i,
      /external.*expert|invite.*guest/i,
    ];
    
    for (const pattern of externalResearchFlags) {
      if (pattern.test(tasksContent)) {
        // Check if mission provides alternative internal approach
        if (/analyze.*cohort|data.*provided|given|use.*metrics/i.test(contextStr)) {
          continue;
        }
        
        if (/survey|interview|external expert/i.test(tasksContent)) {
          issues.push("Education mission task requires external interaction or research not provided in context");
          break;
        }
      }
    }
    
    // If assessment/rubric design is mentioned, check for assessment data
    if (/rubric|assessment|grading|evaluate|score/i.test(tasksContent)) {
      const hasAssessmentData = /pass.*rate|score|threshold|grading|criteria|exemplar|project|exercise/i.test(contextStr);
      if (!hasAssessmentData) {
        issues.push("Education mission assessment design should reference provided performance data or existing grading structure - must be provided inline");
      }
    }
    
    // If learning progression/intervention is mentioned, check for cohort performance data
    if (/intervention|improve|progression|at-risk|weakness|struggle|challenge/i.test(tasksContent)) {
      const hasPerformanceData = /score|completion|pass|fail|dropout|engagement|performance|module|attempt/i.test(contextStr);
      if (!hasPerformanceData) {
        issues.push("Education mission improvement recommendations require cohort performance data (scores, completion rates, engagement) - must be provided inline");
      }
    }
  }

  // Healthcare
  if (categoryLower.includes("healthcare") || fieldLower.includes("healthcare") ||
      categoryLower.includes("health") || fieldLower.includes("health") ||
      categoryLower.includes("medical") || fieldLower.includes("medical")) {
    const contextStr = mission.context || "";
    const tasksContent = mission.tasks.join(" ").toLowerCase();
    
    // Check for clinical data (patient numbers, rates, costs)
    const hasClinicalData = /\d+\s*patient|\d+%|cost.*\$|\$[\d,]+|complication.*rate|readmission.*rate|adherence.*%|blood pressure|hospital stay|medication/i.test(contextStr);
    if (!hasClinicalData) {
      issues.push("Healthcare mission missing clinical data - must include specific patient numbers, rates (%), costs ($), or medical metrics");
    }
    
    // Check for calculation tasks (required for data-driven missions)
    const hasCalculationTask = mission.tasks.some(task => 
      /calculate|compute|determine.*cost|estimate.*saving|cost per|roi|compare.*option/i.test(task.toLowerCase())
    );
    if (!hasCalculationTask) {
      issues.push("Healthcare mission must include at least one calculation task (e.g., 'Calculate the annual cost...', 'Estimate the expected savings...')");
    }
    
    // Check for decision task with word limit
    const hasDecisionWithLimit = mission.tasks.some(task => 
      /\d+\s*words|explain.*reasoning|justify|decide.*whether|recommend.*and|choose.*best/i.test(task.toLowerCase())
    );
    if (!hasDecisionWithLimit) {
      issues.push("Healthcare mission must include a decision task with word limit (e.g., 'Explain your reasoning in 75 words or less')");
    }
    
    // Check if intervention/comparison missions have options with costs
    const requiresComparison = /choose.*best|compare.*option|select.*intervention|which.*program|recommend.*partner/i.test(tasksContent);
    if (requiresComparison) {
      const hasOptionsWithCosts = /option.*\$|cost.*\$[\d,]+.*expected|\$[\d,]+.*improvement|partner.*cost/i.test(contextStr);
      if (!hasOptionsWithCosts) {
        issues.push("Healthcare mission requires comparison but missing intervention options with costs (e.g., 'Option A: $40,000, +12% improvement')");
      }
    }
    
    // Check for triage scenarios - need patient vitals
    const isTriageScenario = /triage|priorit.*patient|order.*treat|urgent|immediate.*attention/i.test(tasksContent);
    if (isTriageScenario) {
      const hasPatientVitals = /age.*\d+|bp|blood pressure|heart rate|hr.*\d+|fever|temperature|pain.*\d+/i.test(contextStr);
      if (!hasPatientVitals) {
        issues.push("Healthcare triage mission must include patient vitals (age, BP, heart rate, temperature, pain level)");
      }
    }
    
    // Check for medication safety - need current meds and new prescription
    const isMedSafety = /medication.*safety|drug.*interaction|prescri.*new|safety.*concern|before.*administer/i.test(tasksContent);
    if (isMedSafety) {
      const hasMedData = /current.*medication|new.*medication|prescribed|mg|dose|metformin|lisinopril|ibuprofen/i.test(contextStr);
      if (!hasMedData) {
        issues.push("Healthcare medication safety mission must include current medications list and new prescription details");
      }
    }
    
    // Check for external research flags
    const externalResearchFlags = [
      /interview.*patient|patient.*interview|focus.*group/i,
      /clinical.*trial|enroll.*patient|recruit.*subject/i,
      /external.*consultant|hire.*expert/i,
      /literature.*review|research.*best.*practice/i,
    ];
    
    for (const pattern of externalResearchFlags) {
      if (pattern.test(tasksContent)) {
        issues.push("Healthcare mission task requires external research or patient interaction - missions must be solvable with provided data only");
        break;
      }
    }
  }

  // Check 4: Tasks should reference the data provided
  const allContext = (mission.context || "") + (mission.description || "");
  const tasksReferencingData = mission.tasks.filter(task => 
    /data|analyze|metric|report|review|evaluate|assess/i.test(task)
  ).length;
  
  if (mission.tasks.length > 0 && tasksReferencingData === 0) {
    issues.push("Tasks don't seem to reference the provided context/data - user may need external information");
  }

  // Check 5: Description should be specific enough (min length)
  if (!mission.description || mission.description.length < 100) {
    issues.push("Description is too brief - should provide more context about what user will work on");
  }

  return {
    isValid: issues.length === 0,
    issues,
  };
}

/**
 * Validate task feasibility - ensures tasks are actually solvable
 * Checks: all required inputs are provided, math is correct, time estimates are realistic
 * Special focus on mathematical formula-based questions
 */
function validateTaskFeasibility(mission: StaticMission): { isValid: boolean; issues: string[] } {
  const issues: string[] = [];
  
  const contextStr = mission.context || "";
  const descriptionStr = mission.description || "";
  const combinedData = contextStr + " " + descriptionStr;
  
  mission.tasks.forEach((task, taskIndex) => {
    const taskNum = taskIndex + 1;
    const taskLower = task.toLowerCase();

    // ═══════════════════════════════════════════════════════════════
    // MATHEMATICAL FORMULA VALIDATION
    // ═══════════════════════════════════════════════════════════════
    
    // Detect if task requires mathematical calculations
    const requiresCalculations = /calculate|compute|formula|variance|volatility|correlation|return|roi|clv|ltv|cac|arpu|average|percentage|proportion|probability|allocat|portfolio|optimization|payback/i.test(taskLower);
    
    if (requiresCalculations) {
      // Finance: Portfolio calculations need volatilities, correlations, or betas
      if (/portfolio|volatility|variance|σ|correlation|covariance|beta|efficient frontier|sharpe|optimization/i.test(taskLower)) {
        const hasVolatilities = /σ|volatility|standard deviation|stddev|std\b/i.test(combinedData);
        const hasBetas = /β|beta/i.test(combinedData);
        const hasCorrelations = /correlation|covariance|ρ|cov\(/i.test(combinedData);
        const hasExpectedReturns = /expected return|return:|expected|estimate return/i.test(combinedData);
        const hasAssets = /asset|stock|fund|security|allocation|weight|%\)/i.test(combinedData);
        
        if (!hasAssets) {
          issues.push(`Task ${taskNum} requires portfolio calculations but NO ASSETS are defined in context - cannot calculate variance or allocate portfolio`);
        }
        
        if (!hasExpectedReturns) {
          issues.push(`Task ${taskNum} requires portfolio optimization but NO EXPECTED RETURNS are provided - cannot calculate optimal allocation`);
        }
        
        // Check volatility data availability (either σᵢ OR betas+σₘ)
        const hasIndividualVolatilities = /σ|volatility|standard deviation|stddev/i.test(combinedData);
        const hasMarketVolatility = /market volatility|σₘ|σm|market.*(?:std|volatility)/i.test(combinedData);
        
        if (!hasIndividualVolatilities && !hasBetas) {
          issues.push(`Task ${taskNum} needs variance calculation but NO VOLATILITY DATA - must provide either asset standard deviations (σᵢ) or betas (β)`);
        }
        
        if (hasBetas && !hasMarketVolatility) {
          issues.push(`Task ${taskNum} provides betas but MISSING market volatility (σₘ) - cannot calculate individual asset volatilities without it`);
        }
        
        if (!hasCorrelations && hasIndividualVolatilities && /portfolio.*variance|calculate.*risk|portfolio.*risk/i.test(taskLower)) {
          issues.push(`Task ${taskNum} asks for PORTFOLIO VARIANCE but NO CORRELATIONS provided - portfolio variance formula requires correlation matrix between assets`);
        }
      }
      
      // Marketing: ROI/budget calculations need segment revenue and costs
      if (/roi|roi calculation|budget.*allocat|allocat.*budget|margin|profitability|customer lifetime|clv|ltv|payback/i.test(taskLower)) {
        const hasRevenue = /revenue|clv|ltv|aov|arpu|income|earn/i.test(combinedData);
        const hasCosts = /cost|cac|cpc|expense|spend|price|margin|profit/i.test(combinedData);
        const hasTimeframe = /month|year|quarter|annual|period|weeks?/i.test(combinedData);
        
        if (!hasRevenue) {
          issues.push(`Task ${taskNum} requires ROI or financial calculation but NO REVENUE DATA - must provide customer revenue, CLV, AOV, or ARPU`);
        }
        
        if (!hasCosts) {
          issues.push(`Task ${taskNum} requires ROI or profit calculation but NO COST DATA - must provide CAC, CPC, margin %, or product costs`);
        }
        
        if (!hasTimeframe && /annual|monthly|quarterly/i.test(taskLower)) {
          issues.push(`Task ${taskNum} requires time-based calculation but time period is not clear in context`);
        }
        
        // Specific check: if allocating budget, need total budget amount
        if (/budget.*allocat|allocat.*budget|distribute.*budget|spend|reserve/i.test(taskLower)) {
          const hasBudgetAmount = /budget.*\$|budget.*[0-9]+[km]?|allocated.*\$|\$.*budgeted/i.test(combinedData);
          if (!hasBudgetAmount) {
            issues.push(`Task ${taskNum} asks to ALLOCATE BUDGET but budget amount is not specified - must provide total budget to allocate`);
          }
        }
      }
      
      // Product: Feature prioritization needs impact estimates and effort data
      if (/priorit|rank.*feature|impact.*analys|roi.*feature|roadmap|which.*feature/i.test(taskLower)) {
        const hasFeatureImpact = /impact.*%|reach.*%|lift.*%|expected|improvement.*%|\+\d+%|\d+%.*impact/i.test(combinedData);
        const hasEffort = /effort|weeks?|days?|hours?|story.*points?|engineer|dev.*weeks?|cost.*\$/i.test(combinedData);
        const hasFeatures = /feature|option|initiative|capability|idea|task/i.test(combinedData);
        
        if (!hasFeatures) {
          issues.push(`Task ${taskNum} asks to prioritize features but NO FEATURES are defined with details`);
        }
        
        if (!hasFeatureImpact) {
          issues.push(`Task ${taskNum} requires feature prioritization but NO IMPACT ESTIMATES provided - must specify expected reach % or lift % per feature`);
        }
        
        if (!hasEffort) {
          issues.push(`Task ${taskNum} requires ROI-based prioritization but NO EFFORT/COST DATA - must provide weeks, story points, or cost per feature`);
        }
      }
      
      // Education: Intervention calculations need cohort data and outcome measures
      if (/intervention|improve.*(?:pass|score)|reduce.*(?:dropout|churn)|at-risk|identify.*student|remediat/i.test(taskLower)) {
        const hasBaselineMetrics = /pass.*rate|score|completion|engage|churn|dropout|performance/i.test(combinedData);
        const hasCohortSize = /student|cohort|participant|learner|\d+.*student|\d+.*pupil/i.test(combinedData);
        const hasInterventionOptions = /tutoring|extra|workshop|practice|support|intensive|help|intervention|cost|option/i.test(combinedData);
        
        if (!hasBaselineMetrics) {
          issues.push(`Task ${taskNum} requires intervention design but NO BASELINE PERFORMANCE METRICS - must provide pass rate, avg score, completion rate, etc.`);
        }
        
        if (!hasCohortSize) {
          issues.push(`Task ${taskNum} requires impact calculation but NO COHORT SIZE DATA - need student count to calculate total impact`);
        }
        
        if (!hasInterventionOptions) {
          issues.push(`Task ${taskNum} asks to design intervention but NO INTERVENTION OPTIONS provided - must list available interventions with costs/impact`);
        }
      }
    }

    // ═══════════════════════════════════════════════════════════════
    // INTERDEPENDENCY VALIDATION
    // ═══════════════════════════════════════════════════════════════
    
    // Check if task depends on output from previous tasks
    const outputDependencyKeywords = [
      /use.*(?:from|above|previous|task)/i,
      /based on.*task/i,
      /from.*task/i,
      /then\s+use/i,
      /output.*from/i,
      /result.*from/i,
      /using.*(?:above|previous|task)/i,
    ];
    
    const hasOutputDependency = outputDependencyKeywords.some(pattern => pattern.test(taskLower));
    
    if (hasOutputDependency && taskIndex > 0) {
      // For tasks that depend on previous outputs, verify they reference the previous task clearly
      const prevTaskRef = taskIndex === 1 ? "Task 1" : `Task ${taskIndex}`;
      if (!new RegExp(prevTaskRef, "i").test(task)) {
        // It's OK if not explicitly referenced, but log a note
        console.log(`[Task Feasibility] Task ${taskNum} may depend on earlier task output but doesn't explicitly reference Task ${taskIndex}`);
      }
    }

    // ═══════════════════════════════════════════════════════════════
    // TIME ESTIMATE FEASIBILITY
    // ═══════════════════════════════════════════════════════════════
    
    // Validate that task complexity matches time estimate
    // This is relative - more complex tasks need more time
    const isHighComplexity = /design|architect|analyze|optimize|create framework|develop|build|implement/i.test(taskLower);
    const isSimple = /list|identify|describe|explain|summarize|draft/i.test(taskLower);
    
    // Extract word count requirements if mentioned
    const wordCountMatch = task.match(/(\d+)-?(\d+)?\s*words?/i);
    if (wordCountMatch) {
      const minWords = parseInt(wordCountMatch[1]);
      const maxWords = wordCountMatch[2] ? parseInt(wordCountMatch[2]) : minWords;
      
      // Very high word counts (500+) in short time windows are unrealistic
      if (maxWords > 500 && taskIndex === 3) { // Task 4 typically has 10 min
        issues.push(`Task ${taskNum} requires ${maxWords} words but estimated time is only ~10 minutes - likely unrealistic (need ~2-3 min per 100 words)`);
      }
      
      if (maxWords > 300 && taskIndex === 2) { // Task 3 typically has 15 min
        issues.push(`Task ${taskNum} requires ${maxWords} words but estimated time is ~15 minutes - tight (need 2-3 min per 100 words)`);
      }
    }
    
    // ═══════════════════════════════════════════════════════════════
    // DATA REFERENCE VALIDATION
    // ═══════════════════════════════════════════════════════════════
    
    // For quantitative tasks, ensure they reference specific data points
    if (requiresCalculations && !isSimple) {
      // Check if task references specific numbers or data from context
      const specificsFromContext = /\$|%|\d+|segment|customer|revenue|cost|metric|data/i;
      
      if (!specificsFromContext.test(task) && taskIndex < 2) {
        // Only warn for first 2 tasks (setup tasks), not for reasoning tasks
        console.log(`[Task Feasibility] Task ${taskNum} is mathematical but doesn't reference specific data points - user will need to extract from context`);
      }
    }

    // ═══════════════════════════════════════════════════════════════
    // FORMULA COMPLETENESS FOR COMMON CALCULATIONS
    // ═══════════════════════════════════════════════════════════════
    
    // Portfolio Standard Deviation: σₚ = √(Σwᵢ²σᵢ² + ΣΣwᵢwⱼσᵢσⱼρᵢⱼ)
    if (/portfolio.*variance|portfolio.*standard|portfolio.*risk|portfolio.*volatility|σₚ/i.test(taskLower)) {
      const hasWeights = /weight|allocation|w_|w\(|%\)/i.test(combinedData);
      const hasVolatilities = /volatility|σ|standard/i.test(combinedData);
      const hasCorrelations = /correlation|ρ|covariance/i.test(combinedData);
      
      if (!hasWeights || !hasVolatilities || !hasCorrelations) {
        const missing = [];
        if (!hasWeights) missing.push("asset weights");
        if (!hasVolatilities) missing.push("asset volatilities (σᵢ)");
        if (!hasCorrelations) missing.push("correlations between assets (ρᵢⱼ)");
        
        issues.push(`Task ${taskNum} asks for PORTFOLIO VARIANCE but missing: ${missing.join(", ")}. Formula: σₚ² = Σwᵢ²σᵢ² + ΣΣwᵢwⱼσᵢσⱼρᵢⱼ`);
      }
    }
    
    // CLV/LTV: CLV = ARPU × (1/Churn) × Margin
    if (/customer lifetime|clv|ltv|lifetime value/i.test(taskLower)) {
      const hasARPU = /arpu|aov|revenue.*per|per.*customer|monthly.*revenue/i.test(combinedData);
      const hasChurn = /churn|retention|loss|dropout|decline/i.test(combinedData);
      const hasMargin = /margin|profit.*%|contribution/i.test(combinedData);
      
      if (!hasARPU || !hasChurn || !hasMargin) {
        const missing = [];
        if (!hasARPU) missing.push("ARPU (average revenue per user)");
        if (!hasChurn) missing.push("churn rate");
        if (!hasMargin) missing.push("margin %");
        
        issues.push(`Task ${taskNum} requires CLV calculation but missing: ${missing.join(", ")}. Formula: CLV = ARPU × (1/Churn) × Margin`);
      }
    }
    
    // ROI: ROI = (Gain - Cost) / Cost × 100
    if (/calculate.*roi|roi.*calculation/i.test(taskLower)) {
      const hasGain = /revenue|return|profit|income|cash.*in|gain|benefit|uplift/i.test(combinedData);
      const hasCost = /cost|investment|spend|expense|cash.*out|price|rate|cpc|cac/i.test(combinedData);
      
      if (!hasGain || !hasCost) {
        const missing = [];
        if (!hasGain) missing.push("gain/revenue data");
        if (!hasCost) missing.push("cost/investment data");
        
        issues.push(`Task ${taskNum} asks to CALCULATE ROI but missing: ${missing.join(", ")}. Formula: ROI = (Gain - Cost) / Cost × 100%`);
      }
    }
    
    // Payback Period: Payback = Cost / (Annual Return / 12) [if monthly return provided]
    if (/payback|break.*even|recovery.*period/i.test(taskLower)) {
      const hasCost = /cost|investment|spend|initial/i.test(combinedData);
      const hasReturn = /monthly.*return|annual.*return|return.*month|return.*year|monthly.*profit|cash.*flow/i.test(combinedData);
      
      if (!hasCost || !hasReturn) {
        const missing = [];
        if (!hasCost) missing.push("initial cost");
        if (!hasReturn) missing.push("periodic return/profit");
        
        issues.push(`Task ${taskNum} asks for PAYBACK PERIOD but missing: ${missing.join(", ")}. Formula: Payback = Cost / (Periodic Return)`);
      }
    }
  });

  return {
    isValid: issues.length === 0,
    issues,
  };
}

/**
 * Validate task structure for non-technical missions
 * Ensures tasks are individually completable, bounded, quantitative, and scorable
 */
function validateMissionTaskStructure(mission: StaticMission): { isValid: boolean; issues: string[] } {
  const issues: string[] = [];
  
  // Only validate non-technical missions
  if (mission.type === "technical") {
    return { isValid: true, issues: [] };
  }

  // Forbidden phrases that indicate collaborative/non-scorable tasks
  const forbiddenPhrases = [
    /collaborate\s+with/i,
    /work\s+with\s+(?:the\s+)?team/i,
    /lead\s+(?:a\s+)?(?:brainstorm|session|meeting|discussion)/i,
    /present\s+to/i,
    /coordinate\s+with/i,
    /conduct\s+(?:interviews|user\s+interviews|research)/i,
    /host\s+(?:a\s+)?(?:meeting|brainstorm|session)/i,
    /gather\s+feedback/i,
    /work\s+with\s+(?:stakeholders|customers|users)/i,
    /align\s+with/i,
    /discuss\s+with/i,
    /interview/i,
    /present/i,
    /facilitate/i,
    /organize\s+(?:a\s+)?meeting/i,
  ];

  // Vague phrase indicators
  const vagueIndicators = [
    /^analyze\s+(?:[a-z]+\s+)?(?:performance|trends|data|metrics)$/i, // "analyze X" without specific data reference
    /^explore\s+(?:opportunities|possibilities)/i,
    /^research\s+(?:competitors|market)/i,
    /^investigate\s+(?:potential|options)/i,
    /^review\s+(?:results|feedback)/i,
    /^identify\s+potential\s+(?!constraints|risks|issues)/i,
  ];

  mission.tasks.forEach((task, taskIndex) => {
    const taskLower = task.toLowerCase();
    
    // Check for forbidden collaborative phrases
    for (const phrase of forbiddenPhrases) {
      if (phrase.test(task)) {
        issues.push(`Task ${taskIndex + 1} uses collaborative language ("${task.substring(0, 40)}...") - must be individually completable`);
        break;
      }
    }
    
    // Check for vague open-ended phrasing
    for (const indicator of vagueIndicators) {
      if (indicator.test(taskLower)) {
        issues.push(`Task ${taskIndex + 1} is too vague ("${task.substring(0, 40)}...") - must have bounded scope with specific constraints/numbers`);
        break;
      }
    }
    
    // Check if task has clear deliverable/scope (should contain specific numbers, constraints, or action verbs)
    const hasConcreteScope = /\$|#|%|calculate|allocate|define|list|identify\s+\d+|rank|estimate|propose|create\s+\d+|write.*(?:with|using)|show|justify/i.test(task);
    const isTooGeneral = task.length < 50 || /^[a-z]+\s+(?:the\s+)?[a-z]+(?:\s+[a-z]+)?$/i.test(task);
    
    if (isTooGeneral && !hasConcreteScope) {
      issues.push(`Task ${taskIndex + 1} lacks specific scope ("${task}") - should include concrete numbers, constraints, or deliverables`);
    }
    
    // Check if task can produce scorable proof of work (should contain action verbs like calculate, define, allocate, list, create, etc.)
    const hasScorableAction = /calculate|compute|allocate|define|list|create|develop|build|write|estimate|propose|identify|rank|score|justify|show|explain\s+how/i.test(task);
    
    if (!hasScorableAction) {
      issues.push(`Task ${taskIndex + 1} doesn't indicate clear proof of work ("${task.substring(0, 40)}...") - should use verbs like: calculate, allocate, define, list, create (for submittable text)`);
    }
  });

  // NEW: Check for task coherence (all tasks should relate to same goal)
  const allTasksText = mission.tasks.join(" ").toLowerCase();
  
  // Check for disconnected topic indicators (multiple unrelated domains in tasks)
  const topicDomains = {
    pricing: /pricing|price|tier|subscription/i,
    marketing: /campaign|channel|cpc|ctr|acquisition|marketing/i,
    retention: /churn|retention|loyalty|winback/i,
    product: /feature|roadmap|backlog|priorit/i,
    finance: /portfolio|allocation|risk|volatility|return/i,
    hiring: /hiring|headcount|recruit|team/i,
    onboarding: /onboarding|activation|signup/i,
  };
  
  const detectedDomains = Object.entries(topicDomains)
    .filter(([_, pattern]) => pattern.test(allTasksText))
    .map(([domain]) => domain);
  
  // If tasks span 3+ unrelated domains, they're likely disconnected
  if (detectedDomains.length >= 3) {
    issues.push(`Tasks appear disconnected (spans ${detectedDomains.join(", ")}) - all tasks should relate to ONE core business problem, not multiple separate projects`);
  }

  // NEW: Check for twist task (should have at least one task that references changed assumptions)
  const hasTwistTask = mission.tasks.some(task => 
    /what if|if.*(?:drops?|increases?|cuts?|changes?|rises?)|(?:budget|assumption).*(?:cut|reduced|changed)|revised|reconsider|adjust.*(?:if|based on)|scenario|stress test|sensitivity|recalculate/i.test(task)
  );
  
  if (!hasTwistTask && mission.tasks.length >= 3) {
    issues.push("Mission lacks a TWIST task - include one task that changes assumptions or adds new constraints to test adaptability (e.g., 'Budget cut by 20%, how does your plan change?')");
  }

  // NEW: Check context for business stakes
  const contextLower = (mission.context || "").toLowerCase();
  const hasBusinessStakes = /revenue.*risk|at risk|churn.*increas|competitive.*threat|competitor.*launch|investor|board|runway|deadline|must.*ship|contract.*renewal|losing.*customer|market share.*drop|margin.*pressure/i.test(mission.context || "");
  
  if (!hasBusinessStakes) {
    issues.push("Mission context lacks BUSINESS STAKES - add explicit consequences (revenue at risk, competitive threat, investor pressure, churn crisis, deadline pressure)");
  }

  // NEW: Check context for hard constraints
  const hasHardConstraints = /without.*(?:adding|increasing|hiring)|budget.*(?:capped|limited|max)|cannot.*(?:exceed|increase|add)|must.*(?:stay|remain|keep).*(?:under|below|within)|cap.*at|no.*(?:additional|new).*(?:headcount|budget|resources)|constraint|limit/i.test(mission.context || "");
  
  if (!hasHardConstraints) {
    issues.push("Mission context lacks HARD CONSTRAINTS - add resource limits, metric bounds, or exclusions (e.g., 'without adding headcount', 'CAC must stay under $X', 'budget capped at $Y')");
  }

  // NEW: Check for mixed quant/qual tasks in finance missions
  const categoryLowerTask = (mission.category || "").toLowerCase();
  const fieldLowerTask = (mission.field || "").toLowerCase();
  const isFinanceMission = categoryLowerTask.includes("finance") || fieldLowerTask.includes("finance") ||
                           categoryLowerTask.includes("banking") || fieldLowerTask.includes("banking") ||
                           categoryLowerTask.includes("investment") || fieldLowerTask.includes("investment");
  
  if (isFinanceMission && mission.tasks.length >= 3) {
    // Check for qualitative/reasoning tasks (word limits, explain, justify, summary, etc.)
    const hasQualitativeTask = mission.tasks.some(task => 
      /\d+-\d+\s*words|in\s+\d+\s*words|explain.*(?:why|trade-?off|reasoning)|justify|summary.*client|client.*summary|plain.*language|no.*jargon|what.*trade-?off|why.*(?:this|chose|decision)/i.test(task)
    );
    
    // Check for pure calculation tasks
    const hasQuantitativeTask = mission.tasks.some(task => 
      /calculate|show.*calculation|show.*step|compute|formula|σ|volatility|variance|portfolio.*risk/i.test(task)
    );
    
    if (hasQuantitativeTask && !hasQualitativeTask) {
      issues.push(
        "Finance mission is PURE MATH without reasoning - add at least one task requiring qualitative analysis: " +
        "(1) Explain trade-offs in 75-100 words, (2) Justify decision in 100-150 words, (3) Write client summary in 75-100 words. " +
        "Real finance work requires explaining decisions, not just computing."
      );
    }
  }

  // NEW: Check for mixed quant/qual tasks in marketing missions
  const isMarketingMission = categoryLowerTask.includes("marketing") || fieldLowerTask.includes("marketing");
  
  if (isMarketingMission && mission.tasks.length >= 3) {
    // Check if tasks require ROI/budget calculations
    const hasROITask = mission.tasks.some(task => 
      /calculate.*roi|roi.*calculation|allocat.*budget|budget.*allocat|potential.*roi|prioritize.*segment/i.test(task)
    );
    
    // Check for qualitative/reasoning tasks
    const hasQualitativeTask = mission.tasks.some(task => 
      /\d+-\d+\s*words|in\s+\d+\s*words|explain.*why|justify|trade-?off|what.*change|why.*(?:this|chose|decision)|reasoning|strategic.*recommend/i.test(task)
    );
    
    if (hasROITask && !hasQualitativeTask) {
      issues.push(
        "Marketing mission has ROI/budget tasks but lacks QUALITATIVE reasoning tasks. " +
        "Add at least one task requiring: (1) Explain trade-offs in 100-150 words, (2) Justify budget decisions in 75-100 words, " +
        "(3) Strategic recommendation for stakeholders. Real marketing work requires justifying decisions, not just allocating numbers."
      );
    }
  }

  // NEW: Check for mixed quant/qual tasks in product management missions
  const isProductMission = categoryLowerTask.includes("product") || fieldLowerTask.includes("product");
  
  if (isProductMission && mission.tasks.length >= 3) {
    // Check if tasks require prioritization/analysis calculations
    const hasPrioritizationTask = mission.tasks.some(task => 
      /prioriti|rank.*feature|roadmap|impact.*analys|roi.*feature|calculate.*impact|which.*feature/i.test(task)
    );
    
    // Check for qualitative/reasoning tasks
    const hasQualitativeTask = mission.tasks.some(task => 
      /\d+-\d+\s*words|in\s+\d+\s*words|explain.*why|justify|trade-?off|scenario|stakeholder|what.*change|why.*(?:this|chose|decision)|reasoning|recommend/i.test(task)
    );
    
    if (hasPrioritizationTask && !hasQualitativeTask) {
      issues.push(
        "Product mission has prioritization/analysis tasks but lacks QUALITATIVE reasoning tasks. " +
        "Add at least one task requiring: (1) Explain trade-offs in 100-150 words, (2) Justify prioritization in 75-100 words, " +
        "(3) Stakeholder communication. Real product work requires justifying decisions, not just ranking features."
      );
    }
  }

  // NEW: Check for mixed quant/qual tasks in education missions
  const isEducationMission = categoryLowerTask.includes("education") || fieldLowerTask.includes("education") ||
                             categoryLowerTask.includes("learning") || fieldLowerTask.includes("learning");
  
  if (isEducationMission && mission.tasks.length >= 3) {
    // Check if tasks require cohort analysis/intervention design
    const hasAnalysisTask = mission.tasks.some(task => 
      /analyz|identif.*at-risk|intervention|improve.*pass|calculate.*impact|cohort.*analys/i.test(task)
    );
    
    // Check for qualitative/reasoning tasks
    const hasQualitativeTask = mission.tasks.some(task => 
      /\d+-\d+\s*words|in\s+\d+\s*words|explain.*why|justify|pedagogic|learning.*theory|what.*change|why.*(?:this|chose|decision)|reasoning|recommend|communicate/i.test(task)
    );
    
    if (hasAnalysisTask && !hasQualitativeTask) {
      issues.push(
        "Education mission has analysis/intervention tasks but lacks QUALITATIVE reasoning tasks. " +
        "Add at least one task requiring: (1) Explain pedagogical reasoning in 100-150 words, (2) Justify intervention choice in 75-100 words, " +
        "(3) Communicate findings to stakeholders. Real education work requires justifying decisions, not just analyzing data."
      );
    }
  }

  // NEW: Check for mixed quant/qual tasks in healthcare missions
  const isHealthcareMission = categoryLowerTask.includes("healthcare") || fieldLowerTask.includes("healthcare") ||
                              categoryLowerTask.includes("health") || fieldLowerTask.includes("health") ||
                              categoryLowerTask.includes("medical") || fieldLowerTask.includes("medical");
  
  if (isHealthcareMission && mission.tasks.length >= 3) {
    // Check for calculation tasks (REQUIRED for data-driven healthcare missions)
    const hasCalculationTask = mission.tasks.some(task => 
      /calculate|compute|estimate.*saving|determine.*cost|cost per|roi|compare.*cost/i.test(task)
    );
    
    // Check for decision task with word limit
    const hasDecisionTask = mission.tasks.some(task => 
      /\d+\s*words|explain.*reasoning|decide.*whether|recommend|justify|choose.*best/i.test(task)
    );
    
    if (!hasCalculationTask) {
      issues.push(
        "Healthcare mission MISSING CALCULATION TASKS. " +
        "Must include at least 2 tasks like: 'Calculate the current annual cost...', 'Estimate the expected savings...', 'Determine cost per patient...'. " +
        "Healthcare missions need data-driven calculations, not just strategy writing."
      );
    }
    
    if (!hasDecisionTask) {
      issues.push(
        "Healthcare mission MISSING DECISION TASK with word limit. " +
        "Must include: 'Decide whether...', 'Explain your reasoning in 75-100 words', 'Recommend and justify in 80 words or less'. " +
        "Short, constrained explanations enable consistent grading."
      );
    }
  }

  return {
    isValid: issues.length === 0,
    issues,
  };
}

/**
 * Refine task structure using GPT-4 when task validation fails
 * Specifically fixes: collaborative language, vague scope, unbounded tasks, external dependencies
 */
async function refineTaskStructure(
  mission: StaticMission,
  taskIssues: string[]
): Promise<StaticMission> {
  const openai = getOpenAIClient();
  if (!openai) {
    console.warn("[Task Refinement] OpenAI not available, returning mission as-is");
    return mission;
  }

  try {
    const refinementPrompt = `You are an expert at creating COHESIVE, individually completable, scorable tasks.

MISSION CURRENTLY HAS THESE TASK STRUCTURE ISSUES:
${taskIssues.join("\n")}

ORIGINAL MISSION:
${JSON.stringify(mission, null, 2)}

REWRITE THE TASKS to fix these issues:

⚠️ CRITICAL: COHESIVE TASK STRUCTURE (ONE GOAL, NOT SEPARATE PROJECTS)

STRUCTURE (4 tasks, 60 minutes total):
  • Task 1 (CORE - 20 min): Main strategic decision/analysis that defines mission success
  • Task 2 (BUILD - 15 min): Extends or operationalizes Task 1 output
  • Task 3 (TWIST - 15 min): Introduces changed assumption or new constraint - tests adaptability
  • Task 4 (VALIDATE - 10 min): Measurement, risk check, or verification of earlier tasks

COHERENCE RULES:
  ✓ ALL tasks relate to solving ONE business problem
  ✓ Later tasks BUILD ON or CHALLENGE earlier task outputs
  ✓ Task 3 MUST be a TWIST: changes an assumption like 'Budget cut by 20%', 'Data shows 35% lower LTV', 'Competitor dropped prices'
  ✓ All tasks reference SAME data, SAME context, SAME constraints

TASK QUALITY RULES:
1. INDIVIDUALLY COMPLETABLE: Each task doable by ONE person in stated time. NO collaboration
2. BOUNDED SCOPE: Clear endpoints with specific numbers/constraints
3. QUANTITATIVE: Calculations, analysis, frameworks using mission data
4. SCORABLE: Produces verifiable text output (calculations, allocations, justifications)
5. SELF-CONTAINED: Uses only mission context data

EXAMPLES OF COHESIVE TASK SETS:

🎯 FINANCE TASKS: MIX QUANTITATIVE + QUALITATIVE (not pure math):
- Task 1: Primarily QUANTITATIVE (calculations, show work)
- Task 2: MIXED (calculations + reasoning in 50-100 words)
- Task 3: REASONING-FOCUSED (scenario analysis, 100-150 words justification)
- Task 4: QUALITATIVE (client communication or strategic summary, 75-100 words)

FINANCE (Goal: Reduce portfolio risk to σ≤18% while maintaining $12K income):
1. "Risk analysis (QUANT): Calculate current portfolio σ using provided volatilities and correlations. Show step-by-step calculation."
2. "Rebalance (MIXED): Reallocate to achieve σ≤18% while maintaining $12K+ income. Show calculations. THEN in 75-100 words: What trade-offs did you make? Why this allocation over alternatives?"
3. "TWIST - Interest rate shift (REASONING): Fed signals +0.5% rates, Treasury values drop 3%, yields rise. In 100-150 words: (a) Does allocation still work? (b) What changes would you make? (c) Is this tactical or strategic? Justify."
4. "Client summary (QUALITATIVE): In 75-100 words, write plain-language summary for client: (a) key changes, (b) why they protect income while managing risk, (c) one risk to monitor. No jargon."

MARKETING (Goal: Hit 3K paid users in 90 days with $25K budget):
1. "Channel analysis: Using provided CPC, CTR, conversion rates - which channels hit 3K users? Show funnel math."
2. "Weekly plan: Create 12-week spend schedule accounting for ramp-up at 40% lower conversion."
3. "TWIST - Budget cut: Week 6, budget reduced by 20%. Reallocate remaining funds to still hit goal."
4. "Leading indicators: Define 3 weekly metrics that show if you're on track. What threshold triggers alarm?"

PRODUCT (Goal: Reduce churn from 12% to 8% without adding headcount):
1. "Segment analysis: Calculate revenue at risk per segment. Which segment offers best retention ROI? Justify."
2. "Intervention design: Allocate $150K across intervention options to reduce churn 4 points. Show expected impact."
3. "TWIST - Root cause shift: Research shows churn driver is missing feature, not service. Does plan change?"
4. "Early signals: Define weekly metrics before quarterly churn data. What signals success vs. escalation?"

RETURN REWRITTEN MISSION AS VALID JSON:
- Keep title, description, context UNCHANGED (but add stakes/constraints to context if missing)
- REWRITE "tasks" array with 4 COHESIVE tasks following the structure above
- MUST include a TWIST task as Task 3
- If context lacks stakes (revenue risk, competitive threat) or constraints (budget cap, headcount limit), ADD them
- Return complete mission JSON`;

    const response = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        {
          role: "user",
          content: refinementPrompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 2000,
    });

    const refinedContent =
      response.choices[0]?.message?.content || JSON.stringify(mission);

    // Extract JSON from response
    const jsonMatch = refinedContent.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.warn("[Task Refinement] Could not extract JSON from response, returning original");
      return mission;
    }

    const refinedMission = JSON.parse(jsonMatch[0]) as StaticMission;
    
    // Validate that we got valid tasks
    if (refinedMission.tasks && Array.isArray(refinedMission.tasks) && refinedMission.tasks.length > 0) {
      console.log("[Task Refinement] ✅ Successfully refined tasks");
      // Preserve topics from original mission if not present in refined version
      // or ensure topics array length matches tasks array
      if (!refinedMission.topics || refinedMission.topics.length !== refinedMission.tasks.length) {
        refinedMission.topics = mission.topics || [];
      }
      return refinedMission;
    } else {
      console.warn("[Task Refinement] Refined mission has invalid tasks structure");
      return mission;
    }
  } catch (error) {
    console.error("[Task Refinement] Error refining tasks:", error);
    return mission;
  }
}

/**
 * Refine task feasibility using GPT-4 when mathematical inputs are missing
 * Ensures all required data for calculations is present in context
 * Regenerates tasks to work with provided context data
 */
async function refineTaskFeasibility(
  mission: StaticMission,
  feasibilityIssues: string[]
): Promise<StaticMission> {
  const openai = getOpenAIClient();
  if (!openai) {
    console.warn("[Task Feasibility Refinement] OpenAI not available, returning mission as-is");
    return mission;
  }

  try {
    const refinementPrompt = `You are an expert at creating MATHEMATICALLY FEASIBLE tasks that users can actually complete with provided data.

MISSION CURRENTLY HAS THESE FEASIBILITY ISSUES (missing mathematical inputs):
${feasibilityIssues.join("\n")}

ORIGINAL MISSION:
Title: ${mission.title}
Description: ${mission.description}
Context: ${mission.context}
Category: ${mission.category}
Field: ${mission.field}
Current Tasks: ${mission.tasks.join("; ")}

YOUR TASK:
1. Analyze what mathematical inputs each task requires
2. Either ADD the missing inputs to the CONTEXT, OR REWRITE the TASKS to only use available data
3. Ensure every calculation-based task has ALL required inputs (no impossible math)

CRITICAL RULES:
✓ If a task requires portfolio variance, PROVIDE correlation matrix in context
✓ If a task requires CLV, PROVIDE ARPU, churn rate, and margin in context
✓ If a task requires ROI, PROVIDE gain/revenue and cost data in context
✓ If a task requires feature prioritization, PROVIDE impact estimates and effort for each feature
✓ If a task requires financial payback, PROVIDE initial cost and periodic return amounts
✓ All data MUST be inline in context (no external lookups)
✓ Tasks MUST reference this data explicitly

MATHEMATICAL FORMULAS THAT MUST HAVE ALL INPUTS:
- Portfolio Variance: σₚ² = Σwᵢ²σᵢ² + ΣΛΣwᵢwⱼσᵢσⱼρᵢⱼ
  Requires: weights, individual volatilities, correlation matrix
  
- Customer Lifetime Value: CLV = ARPU × (1/Churn) × Margin
  Requires: ARPU, churn rate, margin %
  
- ROI: ROI = (Gain - Cost) / Cost × 100
  Requires: gain/revenue amount, cost amount
  
- Payback Period: Payback = Initial Cost / Periodic Return
  Requires: initial investment, repeated return amount per period

STRATEGY - Choose the path that makes MOST sense:
A) ADD MISSING DATA TO CONTEXT: If tasks are good but data is missing
   Example: Task asks to "calculate portfolio variance" but context lacks correlations
   → Add correlation matrix to context narrative
   
B) REWRITE TASKS: If adding all data would make context too long/complex
   Example: If all finance data is missing, rewrite tasks to be qualitative instead
   → Make tasks about analysis/reasoning instead of pure calculation

RETURN REFINED MISSION AS JSON:
{
  "context": "enhanced context WITH ALL REQUIRED MATHEMATICAL DATA inline (narrative format)",
  "tasks": ["4 refined tasks that are NOW solvable with provided context data"]
}

CONSTRAINTS:
- Keep title, description, field, category UNCHANGED
- Return EXACTLY 4 tasks (no more, no less)
- If you add data to context, ensure it's formatted as NARRATIVE (no markdown tables)
- Every math formula in tasks MUST have all required inputs in context
- Tasks should explicitly reference context data (e.g., "Using the $500K portfolio...")`;

    console.log("[Task Feasibility Refinement] 🔧 Refining tasks to ensure all mathematical inputs are available...");

    const refinement = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        {
          role: "system",
          content:
            "You are a mission design expert. Fix tasks and context so all mathematical requirements are met. Return valid JSON only.",
        },
        {
          role: "user",
          content: refinementPrompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 2000,
    });

    const response = refinement.choices[0].message.content;
    if (!response) {
      console.warn("[Task Feasibility Refinement] No response from refinement");
      return mission;
    }

    const cleaned = response
      .replace(/^```(?:json)?/im, "")
      .replace(/```$/m, "")
      .trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/m);
    const jsonText = jsonMatch ? jsonMatch[0] : cleaned;

    let refinedData: any;
    try {
      refinedData = JSON.parse(jsonText);
    } catch (e) {
      console.warn("[Task Feasibility Refinement] Failed to parse refinement response");
      return mission;
    }

    const refinedMission: StaticMission = {
      ...mission,
      context: refinedData.context || mission.context,
      tasks: refinedData.tasks && Array.isArray(refinedData.tasks) ? refinedData.tasks : mission.tasks,
    };

    console.log("[Task Feasibility Refinement] ✅ Mission refined - all mathematical inputs should now be available");

    return refinedMission;
  } catch (error) {
    console.error("[Task Feasibility Refinement] ❌ Error refining task feasibility:", error);
    return mission;
  }
}

/**
 * Refine mission context using GPT-4 when validation fails
 * Ensures inline datasets are added to missions
 */
async function refineMissionContext(
  mission: StaticMission,
  validationIssues: string[]
): Promise<StaticMission> {
  const openai = getOpenAIClient();
  if (!openai) {
    console.warn("[Mission Refinement] OpenAI not available, returning mission as-is");
    return mission;
  }

  try {
    // Field-specific refinement instructions
    const fieldLower = (mission.field || "").toLowerCase();
    const categoryLower = (mission.category || "").toLowerCase();
    const isFinance = fieldLower.includes("finance") || fieldLower.includes("banking") || 
                      categoryLower.includes("finance") || categoryLower.includes("banking");
    
    let fieldSpecificInstructions = "";
    if (isFinance) {
      fieldSpecificInstructions = `
FOR FINANCE/BANKING MISSIONS - MATHEMATICALLY COMPLETE AND FEASIBLE DATA REQUIRED:

CRITICAL: Portfolio variance calculation requires σᵢ² values for all assets, plus correlations.

You MUST provide ONE of these complete packages:

OPTION A (PREFERRED - Direct Volatilities):
✓ Individual asset standard deviations: σᵢ (%) for each asset
✓ Correlation matrix showing all pairwise correlations ρᵢⱼ
✓ Expected returns for each asset
✓ Risk-free rate
Then users can apply: σₚ² = Σwᵢ²σᵢ² + ΣΣwᵢwⱼσᵢσⱼρᵢⱼ

OPTION B (Using Betas - Must include market volatility):
✓ Beta coefficient for each asset (βᵢ)
✓ MARKET VOLATILITY σₘ explicitly stated
✓ Cross-correlations between non-market factors if applicable
✓ Expected returns for each asset
✓ Risk-free rate
Then users calculate: σᵢ = βᵢ × σₘ, then apply portfolio variance formula

DO NOT provide betas without market volatility - it makes calculations impossible.

🔴 MATHEMATICAL FEASIBILITY CHECK (CRITICAL):

Before setting income target and volatility cap, VERIFY CONSTRAINTS ARE ACHIEVABLE:

1. Calculate Required Return = Income Target / Portfolio Value
2. Estimate Max Achievable Return = Risk-Free Rate + (Sharpe × Volatility Cap)
   - Use conservative Sharpe ratio of 0.4
   - Example: rf=4.5%, σ cap=14% → Max return ≈ 4.5% + (0.4 × 14%) = 10.1%
3. If Required Return > Max Achievable Return → CONSTRAINTS ARE INFEASIBLE

SAFE CONSTRAINT COMBINATIONS:
✅ $500K portfolio, $28K income (5.6% return), σ ≤ 15% - FEASIBLE
✅ $400K portfolio, $24K income (6% return), σ ≤ 14% - FEASIBLE  
✅ $600K portfolio, $30K income (5% return), σ ≤ 12% - FEASIBLE

❌ INFEASIBLE (DO NOT GENERATE):
❌ $400K portfolio, $30K income (7.5% return), σ ≤ 14% - Requires overweighting high-vol assets
❌ $400K portfolio, $32K income (8% return), σ ≤ 12% - Mathematically impossible

WHEN FIXING INFEASIBLE MISSIONS:
- Option 1: Reduce income target (e.g., $24K instead of $30K)
- Option 2: Increase portfolio size (e.g., $500K instead of $400K)
- Option 3: Raise volatility cap (e.g., 16% instead of 14%)

ARITHMETIC CONSISTENCY (VERIFY ALL MATH):
- Portfolio weights MUST sum to exactly 100%
- Dollar amounts MUST match their stated percentages (e.g., $175K of $500K = 35%)
- Income target % MUST equal income ÷ portfolio (e.g., $30K ÷ $500K = 6%)
- Double-check: Add all dollar amounts → this is total portfolio
- Double-check: Divide income by total → this is actual required return %

ASSET DIVERSITY: Vary companies across missions:
- Tech (not just Apple): Microsoft, Nvidia, Adobe, Intel, Salesforce
- Finance (not just JPM): Goldman Sachs, Bank of America, Citigroup, Morgan Stanley
- Healthcare: Johnson & Johnson, Pfizer, UnitedHealth, Merck, AbbVie
- Energy: ExxonMobil, BP, ConocoPhillips, Chevron, Occidental
- Consumer: Walmart, Costco, McDonald's, Visa, Procter & Gamble
- ETFs/Funds: Vanguard 500, iShares Bonds, SPY, QQQ, IWM

EXAMPLE DATA FORMAT (OPTION A - CORRECT & FEASIBLE):
Portfolio: $500K total
Assets: Large Cap $175K (35%), Bonds $150K (30%), Small Cap $100K (20%), Energy $75K (15%)
Volatilities: LC σ=15%, Bonds σ=5%, SC σ=22%, Energy σ=20%
Correlations: LC-Bonds ρ=0.15, LC-SC ρ=0.70, LC-Energy ρ=0.45, Bonds-SC ρ=0.05, Bonds-Energy ρ=-0.10, SC-Energy ρ=0.55
Expected Returns: LC 7.5%, Bonds 4.2%, SC 9.5%, Energy 6.0%
Risk-Free Rate: 4.5%
Goal: $28K annual income (5.6% return) with σ ≤ 15%
✅ FEASIBLE: 5.6% return achievable with moderate equity allocation keeping σ ≈ 13-15%

EXAMPLE (INCORRECT - DO NOT GENERATE):
❌ "Portfolio: $400K. Client needs $30K income (7.5% return) with σ ≤ 14%"
❌ INFEASIBLE: 7.5% return requires heavy equity allocation → σ > 14%`;
    }
    
    const isProduct = fieldLower.includes("product") || categoryLower.includes("product");
    if (isProduct) {
      fieldSpecificInstructions = `
FOR PRODUCT MANAGEMENT MISSIONS - COMPLETE DATA FOR CALCULATIONS REQUIRED:

CRITICAL: If tasks ask to "Prioritize features", "Calculate impact", "Define roadmap", or "Analyze ROI", you MUST provide segment data, impact estimates, and effort costs.

🔴 REQUIRED DATA FOR PRODUCT CALCULATIONS:

1. COHORT/SEGMENT DATA (required for prioritization and impact analysis):
   For EACH user segment, provide:
   - Segment size (# of users AND % of total)
   - Engagement metrics (session time, frequency, feature usage)
   - Revenue metrics (AOV, LTV, conversion rate)
   - Retention/churn rate per segment

   EXAMPLE (NARRATIVE FORMAT):
   "The Power segment (18K users, 15% of total) has 12 sessions/week, 45min avg time, $75 AOV, $890 LTV, and 3% monthly churn. The Regular segment (48K users, 40%) has 4 sessions/week, 15min avg time, $48 AOV, $420 LTV, and 6% churn. The Casual segment (54K users, 45%) has 1.5 sessions/week, 5min avg time, $30 AOV, $180 LTV, and 12% churn."

2. UNIT ECONOMICS (required for pricing and ROI tasks):
   - Cost per acquisition (CAC) by channel
   - Cost per transaction/delivery/service
   - Revenue per user (ARPU) or per transaction
   - Gross margin %
   - Current LTV or inputs to calculate it

   EXAMPLE:
   CAC: Paid ads $45, Organic $12, Referral $8
   Cost per delivery: $1.20
   ARPU: $6.50/month
   Gross margin: 42%
   LTV calculation: ARPU × (1/Churn) × Margin = $6.50 × 16.7 × 0.42 = $45.60

3. FEATURE/INITIATIVE DATA (required for roadmap prioritization):
   - Feature options with estimated impact (reach %, expected lift)
   - Development cost/effort (story points, eng weeks, or $ cost)
   - Current adoption rates for existing features

   EXAMPLE (NARRATIVE FORMAT):
   "Dark Mode has 60% reach, +3% retention lift, requires 2 weeks effort (new feature). API v2 has 15% reach, +8% usage lift, requires 6 weeks effort (45% currently on v1). Mobile App has 80% reach, +12% DAU lift, requires 12 weeks effort (new feature). Auth SSO has 40% reach, +5% conversion lift, requires 3 weeks effort (72% currently use password)."

4. COMPETITIVE DATA (required for positioning/competitive analysis):
   - Provide specific competitor metrics inline (not "research competitors")

   EXAMPLE (NARRATIVE FORMAT):
   "SwiftShop charges $4.99/mo with 10 free deliveries/month, 72% retention, 4% churn, and offers priority shipping, deals, and tier rewards. QuickCart charges $2.99/mo with 5 free deliveries/month, 65% retention, 6% churn, and offers discounts only."

🎯 TASK MIX REQUIREMENT (NOT PURE FRAMEWORKS):
Product missions must include BOTH quantitative AND qualitative/reasoning tasks:
- Task 1: QUANTITATIVE - segment analysis or impact calculation with actual numbers
- Task 2: MIXED - prioritization/roadmap with numerical justification (show impact per feature)
- Task 3: REASONING - scenario response with trade-off explanation (100-150 words)
- Task 4: QUALITATIVE - stakeholder communication or strategic recommendation (75-100 words)

❌ INCOMPLETE DATA (DO NOT GENERATE):
❌ "E-commerce platform with 100K users. Prioritize features for roadmap."
❌ WRONG: No segment breakdown, no feature impact estimates, no effort data - cannot prioritize

✅ COMPLETE DATA FORMAT (NARRATIVE - NO TABLES):
Product: E-commerce platform, 120K DAU, 75K MAU, 80% retention, 5% monthly churn, $50 AOV

COHORT DATA (written format):
The Power segment (18K users, 15% of total) has 12 sessions/week, 45min avg time, $75 AOV, $890 LTV, and 3% monthly churn. The Regular segment (48K users, 40%) has 4 sessions/week, 15min avg time, $48 AOV, $420 LTV, and 6% churn. The Casual segment (54K users, 45%) has 1.5 sessions/week, 5min avg time, $30 AOV, $180 LTV, and 12% churn.

UNIT ECONOMICS:
CAC: $45 (paid), $12 (organic). Cost per delivery: $1.20. ARPU: $6.50/month. Gross margin: 42%.

FEATURE OPTIONS FOR ROADMAP (written format):
Dark Mode has 60% reach, +3% retention lift, 2 weeks effort (high demand). API v2 has 15% reach, +8% usage lift, 6 weeks effort (power users). Mobile App has 80% reach, +12% DAU lift, 12 weeks effort (major investment). Auth SSO has 40% reach, +5% conversion lift, 3 weeks effort (enterprise).

COMPETITOR DATA (written format):
SwiftShop charges $4.99/mo with 10 free deliveries, 72% retention, 4% churn. QuickCart charges $2.99/mo with 5 free deliveries, 65% retention, 6% churn.

CONSTRAINTS: Q1 budget fits 3 features. Must improve retention by 5%+. No new hires.

Tasks can now calculate ACTUAL impact because we know:
- How many users each feature affects (reach × segment size)
- What improvement to expect (lift %)
- Cost to build (effort weeks)
- Revenue impact (LTV change × users affected)`;
    }
    
    const isMarketing = fieldLower.includes("marketing") || categoryLower.includes("marketing");
    if (isMarketing) {
      fieldSpecificInstructions = `
FOR MARKETING MISSIONS - COMPLETE DATA FOR ROI CALCULATIONS REQUIRED:

CRITICAL: If tasks ask to "Calculate ROI", "Allocate budget", or "Prioritize segments", you MUST provide segment-level revenue, CLV, churn rates, and cost data.

🔴 REQUIRED DATA FOR ROI CALCULATIONS:

1. SEGMENT-LEVEL DATA (required for segment prioritization):
   For EACH customer segment, provide:
   - Segment size (# of customers AND % of total)
   - Segment revenue (monthly/annual $ contribution)
   - Segment churn rate (monthly %)
   - Average Order Value (AOV) per segment
   - Purchase frequency per segment
   - Customer Lifetime Value (CLV) per segment

   EXAMPLE (COMPLETE - NARRATIVE FORMAT):
   "The High-Value segment (15K customers, 12% of total) generates $850K monthly revenue with $680 AOV, 8 purchases/year, 4% monthly churn, and $4,200 CLV. The Discount segment (45K customers, 35%) generates $540K monthly with $120 AOV, 12 purchases/year, 12% churn, and $680 CLV. The Gen Z segment (40K customers, 31%) generates $190K monthly with $95 AOV, 6 purchases/year, 8% churn, and $540 CLV. The Occasional segment (28K customers, 22%) generates $85K monthly with $180 AOV, 2 purchases/year, 25% churn, and $290 CLV."

2. COST DATA (required for ROI and budget allocation):
   - Cost per Acquisition (CAC) by segment or channel
   - Cost per retention program
   - Current marketing spend breakdown
   - Gross margin % (to calculate profit impact)

   EXAMPLE:
   CAC: High-Value $120, Discount $45, Gen Z $65, Occasional $35
   Overall margin: 42%
   Current spend: 65% acquisition, 35% retention

3. RETENTION PROGRAM BENCHMARKS (required for ROI projections):
   - Expected churn reduction per program
   - Cost per customer for each program
   - Expected lift metrics

   EXAMPLE:
   - VIP loyalty tier: $50/customer/yr, reduces churn by 2.5 pts
   - Win-back series: $8/customer, 6% reactivation rate
   - Personalized retargeting: $15/customer/month, +12% frequency lift

4. ENGAGEMENT BASELINES (required when tasks mention "engagement lift" or "improve engagement"):
   - Current email open rate %
   - Click-through rate (CTR) %
   - Site visits or traffic numbers
   - Social engagement rate
   - Current conversion rates

   EXAMPLE:
   "Current engagement: 22% email open rate, 3.8% CTR, 85K monthly site visits, 2.4% social engagement. Conversion funnel: 4.2% visitor-to-lead, 18% lead-to-purchase."

5. CONVERSION FUNNEL (required when tasks mention "growth target" or customer acquisition):
   - Monthly traffic/visitors
   - Lead conversion rate (visitor → lead)
   - Sales conversion rate (lead → customer)
   - Overall funnel conversion %

   EXAMPLE:
   "Monthly funnel: 120K visitors → 5.5K leads (4.6% conversion) → 825 customers (15% close rate). Organic traffic: 65%, paid: 35%."

6. REVENUE SPLIT (required when analyzing retention vs acquisition strategy):
   - % revenue from existing customers
   - % revenue from new acquisitions
   - Repeat purchase rate

   EXAMPLE:
   "Revenue breakdown: 68% from existing customers, 32% from new acquisitions. Repeat purchase rate: 3.2 orders/customer/year."

🎯 TASK MIX REQUIREMENT (NOT PURE STRATEGY):
Marketing missions must include BOTH quantitative AND qualitative tasks:
- Task 1: QUANTITATIVE - segment analysis with actual numbers (calculate ROI, rank by CLV)
- Task 2: MIXED - budget allocation with numerical justification (show $ impact per segment)
- Task 3: REASONING - scenario response with trade-off explanation (100-150 words)
- Task 4: QUALITATIVE - strategic recommendation or stakeholder communication (75-100 words)

🔴 ARITHMETIC CONSISTENCY:
- Segment percentages MUST sum to ~100%
- Revenue MUST match calculation: Revenue = Customers × AOV × Frequency
- CLV MUST be derivable from provided inputs

❌ INCOMPLETE DATA (DO NOT GENERATE):
❌ "FashionForward Inc. has multiple brands. Churn is increasing by 3%. Budget is $200K."
❌ Tasks: "Calculate ROI for each segment if retention strategies are implemented."
❌ WRONG: No segment revenue, no churn rates per segment, no CLV, no cost data - ROI CANNOT be calculated

✅ COMPLETE DATA FORMAT (NARRATIVE - NO TABLES):
FashionForward Inc. operates 4 clothing brands with 128K active customers.

SEGMENT DATA (written format):
The High-Value segment (15K customers, 12% of total) generates $850K monthly revenue with $680 AOV, 8 purchases/year, 4% monthly churn, and $4,200 CLV. The Discount segment (45K customers, 35%) generates $540K monthly with $120 AOV, 12 purchases/year, 12% churn, and $680 CLV. The Trend Gen Z segment (40K customers, 31%) generates $190K monthly with $95 AOV, 6 purchases/year, 8% churn, and $540 CLV. The Occasional segment (28K customers, 22%) generates $85K monthly with $180 AOV, 2 purchases/year, 25% churn, and $290 CLV.

Total monthly revenue: $1.67M. Gross margin: 42%.

CURRENT COSTS:
- Total marketing budget: $200K/quarter (being cut to $180K)
- CAC: High-Value $120, Discount $45, Gen Z $65, Occasional $35
- Retention spend: 65% acquisition, 35% retention currently

ENGAGEMENT BASELINES (critical for engagement lift calculations):
- Email open rate: 24%, CTR: 3.5%
- Site visits: 95K monthly (62% organic, 38% paid)
- Social engagement rate: 2.8%
- Conversion funnel: 4.8% visitor-to-lead, 16% lead-to-purchase

REVENUE SPLIT:
- 71% of revenue from existing customers
- 29% from new acquisitions
- Repeat purchase rate: 2.8 orders/customer/year

RETENTION PROGRAM OPTIONS:
- VIP loyalty tier: $50/customer/yr, reduces churn by 2.5 pts
- Win-back series: $8/customer, 6% reactivation rate
- Personalized retargeting: $15/customer/month, +12% frequency lift
- Early access program: $25/customer/yr, reduces churn by 1.8 pts

TARGET: Reduce overall churn from 9.2% to 7.5% monthly, increase retention revenue by 10%.

Tasks can now calculate ACTUAL ROI because we know:
- How much revenue is at risk per segment
- What each retention program costs
- What churn reduction each program achieves
- What CLV improvement means in dollar terms
- ENGAGEMENT BASELINES to calculate lift needed
- CONVERSION FUNNEL to estimate customer acquisition impact
- REVENUE SPLIT to prioritize retention vs acquisition`;
    }
    
    const isEducation = fieldLower.includes("education") || fieldLower.includes("learning") || 
                        categoryLower.includes("education") || categoryLower.includes("learning");
    if (isEducation) {
      fieldSpecificInstructions = `
FOR EDUCATION/LEARNING MISSIONS - COMPLETE DATA FOR INTERVENTION DESIGN REQUIRED:

CRITICAL: If tasks ask to "Design intervention", "Improve outcomes", "Analyze cohort", or "Create assessment", you MUST provide module-level performance data, cohort breakdowns, and intervention options.

🔴 REQUIRED DATA FOR EDUCATION CALCULATIONS:

1. COHORT DEMOGRAPHICS AND OUTCOMES (required for all education missions):
   - Cohort size and composition
   - Performance distribution (pass rate, score ranges, GPA)
   - Dropout/completion rates
   - Demographic breakdowns if relevant

   EXAMPLE (NARRATIVE FORMAT):
   "The cohort has 144 students (82 CS majors, 62 non-CS). The pass rate (≥70%) is 68% overall (CS: 78%, Non-CS: 55%). Average score is 72.4 with range 45-98 and StdDev 12.3. Dropout rate is 12% (5% in Week 1-2, 4% in Week 3-4, 3% in Week 5-6). GPA correlation with scores is r=0.72."

2. CONTENT PERFORMANCE DATA (required for curriculum optimization):
   For EACH module/unit, provide:
   - Completion rate
   - Avg score/engagement
   - Time spent
   - Common failure points

   EXAMPLE (NARRATIVE FORMAT):
   "Theory module has 84% completion, 68% avg score, 2.1 hrs time, with Concept 3.2 as struggle point (45% fail). Practice module has 72% completion, 75% avg score, 4.5 hrs time, with Exercises 12-14 as struggle points (38% skip). Projects module has 65% completion, 81% avg score, 8.2 hrs time, with Project 3 as struggle point (52% late)."

3. RESOURCE INVENTORY (required for intervention design):
   - Content types and quantities
   - Assessment structure
   - Available intervention options with costs and expected impact

   EXAMPLE (NARRATIVE FORMAT):
   "Resources: 24 video lectures (8 hrs total, 76% completion), 12 quizzes (3 per module, 62% attempt rate), 28 coding exercises (58% completion), 4 projects (65% on-time submission), 6 live sessions (34% attendance), 12 hrs/week office hours (8% utilization)."

   INTERVENTION OPTIONS (written format):
   "Peer tutoring costs $20/hr with expected +8% pass rate. Extra practice modules cost $0 with expected +5% completion. Mandatory office hours cost $0 with expected +12% improvement for attendees. Recorded walkthroughs cost $500 one-time with expected +6% scores."

4. ASSESSMENT DATA (required for rubric/grading tasks):
   - Current grading criteria with weights
   - Score distributions
   - Common mistakes/misconceptions

   EXAMPLE (NARRATIVE FORMAT):
   "Current Rubric for Projects: Correctness 40% (avg 82%), Code Quality 25% (avg 68%), Documentation 20% (avg 71%), Testing 15% (avg 55%). Common Issues: Missing edge cases (45%), Poor variable naming (38%), No unit tests (52%)."

🎯 TASK MIX REQUIREMENT (NOT PURE ANALYSIS):
Education missions must include BOTH quantitative AND qualitative/reasoning tasks:
- Task 1: QUANTITATIVE - cohort analysis with actual numbers (identify at-risk segments, calculate impact)
- Task 2: MIXED - intervention design with numerical justification (expected improvement %)
- Task 3: REASONING - scenario response with pedagogical justification (100-150 words)
- Task 4: QUALITATIVE - communication to stakeholders or assessment criteria (75-100 words)

❌ INCOMPLETE DATA (DO NOT GENERATE):
❌ "144 students in a coding course. Design intervention to improve pass rate."
❌ WRONG: No module breakdown, no failure points, no score distribution - cannot design targeted intervention

✅ COMPLETE DATA FORMAT (NARRATIVE - NO TABLES):
Course: Introduction to Python Programming, 8-week bootcamp

COHORT DATA (written format):
The cohort has 144 students (82 CS majors at 57%, 62 non-CS at 43%). Pass rate is 68% overall (CS: 78%, Non-CS: 55%). Average score is 72.4 with range 45-98 and StdDev 12.3. Dropout rate is 12%, highest in Week 3-4 at 4%.

MODULE PERFORMANCE (written format):
Week 1-2 Basics has 92% completion, 78% avg score, with Variables as struggle point (12% fail). Week 3-4 Control Flow has 76% completion, 68% avg score, with Nested loops as struggle point (35% fail). Week 5-6 Functions has 71% completion, 70% avg score, with Recursion as struggle point (42% fail). Week 7-8 OOP has 65% completion, 65% avg score, with Inheritance as struggle point (48% fail).

RESOURCE USAGE:
Videos: 76% completion (24 videos, 8 hrs). Quizzes: 62% attempt rate (12 total). Exercises: 58% completion (28 total). Projects: 65% on-time (4 total). Office Hours: 8% utilization (12 hrs/week available).

INTERVENTION OPTIONS:
Peer tutoring: $20/hr, expected +8% pass rate. Extra practice modules: $0, expected +5% completion. Mandatory office hours: $0, expected +12% for attendees. Recorded walkthroughs: $500 one-time, expected +6% scores.

CONSTRAINT: Budget $2,000. Target: Improve overall pass rate from 68% to 78%.

Tasks can now design ACTUAL interventions because we know:
- Which modules have highest failure points
- Which segments are most at-risk
- What each intervention costs and expected impact
- Current resource utilization gaps`;
    }

    const isHealthcare = fieldLower.includes("healthcare") || fieldLower.includes("health") || fieldLower.includes("medical") ||
                         categoryLower.includes("healthcare") || categoryLower.includes("health") || categoryLower.includes("medical");
    if (isHealthcare) {
      fieldSpecificInstructions = `
FOR HEALTHCARE MISSIONS - CLINICAL DATA AND MEDICAL DECISION-MAKING REQUIRED:

CRITICAL: Healthcare missions must be CLINICALLY RELEVANT with CONCRETE MEDICAL DATA. Focus on:
- Patient outcomes and clinical metrics (complication rates, readmission rates, mortality)
- Treatment costs and intervention ROI calculations
- Clinical decision-making with patient data
- Medical safety and drug interactions
- Research partnerships and study design

🔴 MISSION TYPES FOR HEALTHCARE (USE THESE PATTERNS):

═══════════════════════════════════════════════════════════════════════════════
TYPE 1: CLINICAL INTERVENTION ROI
═══════════════════════════════════════════════════════════════════════════════
Context: A hospital treats [X] patients with [CONDITION] per year.

Data (MUST INCLUDE):
- Complication rate: [X]%
- Average hospital stay: [X] days
- Cost per day: $[X]
- Readmission rate: [X]%
- Cost per readmission: $[X]

Intervention option:
- [Program name] costs $[X] and reduces [metric] by [X]%

Tasks:
1. Calculate the current annual cost caused by complications
2. Calculate the expected savings from the intervention
3. Decide whether to implement the program. Explain reasoning in 75 words or less.

EXAMPLE:
Context: A hospital treats 250 diabetic patients per year.
Data: Complication rate: 28%. Average hospital stay: 4 days. Cost per day: $9,000. Readmission rate: 18%. Cost per readmission: $6,000.
Intervention: Remote monitoring program costs $120,000 and reduces complications by 8%.
Tasks: (1) Calculate current annual complication cost. (2) Calculate expected savings. (3) Decide + explain in 75 words.

═══════════════════════════════════════════════════════════════════════════════
TYPE 2: TREATMENT INTERVENTION SELECTION
═══════════════════════════════════════════════════════════════════════════════
Context: A clinic manages [X] patients with [CONDITION].

Data (MUST INCLUDE):
- Patients with controlled [metric]: [X]%
- [Key behavior] rate: [X]%
- Average visits per year: [X]

Intervention options (2-3 options with costs and expected improvements):
- Option A: Cost $[X], Expected improvement: +[X]%
- Option B: Cost $[X], Expected improvement: +[X]%

Budget: $[X]

Tasks:
1. Choose the best intervention within the budget
2. Estimate the expected improvement in [metric]
3. Explain decision in 80 words or less

EXAMPLE:
Context: A clinic manages 180 hypertension patients.
Data: Patients with controlled blood pressure: 55%. Medication adherence: 60%. Average visits: 2.2/year.
Options: Mobile health reminders ($40,000, +12% adherence). Nurse follow-up program ($90,000, +20% adherence).
Budget: $90,000.
Tasks: (1) Choose best intervention. (2) Estimate improvement in BP control. (3) Explain in 80 words.

═══════════════════════════════════════════════════════════════════════════════
TYPE 3: RESEARCH PARTNERSHIP ANALYSIS
═══════════════════════════════════════════════════════════════════════════════
Context: A hospital research department wants to partner with [type] companies.

Partners (provide 2-3 with structured data):
- Partner A: Cost $[X], Market reach: [X] patients, Focus: [specialty]
- Partner B: Cost $[X], Market reach: [X] patients, Focus: [specialty]

Hospital research areas: [list 2-3 specialties]

Tasks:
1. Calculate cost per patient reach for each partner
2. Evaluate alignment with hospital research priorities
3. Recommend one partner and justify in 100 words or less

EXAMPLE:
Context: A hospital wants to partner with a biotech company.
Partners: CardioPharm ($450,000, 1.2M patients, cardiology). OncoInnovate ($220,000, 500K patients, oncology).
Hospital research areas: cardiology, oncology, neurology.
Tasks: (1) Calculate cost per patient reach. (2) Evaluate alignment. (3) Recommend + justify in 100 words.

═══════════════════════════════════════════════════════════════════════════════
TYPE 4: CLINICAL TRIAGE/PRIORITIZATION
═══════════════════════════════════════════════════════════════════════════════
Context: You are a [role] in [setting]. Multiple patients present simultaneously.

Patient data (provide 2-4 patients with clinical indicators):
Patient A: Age [X], [Chief complaint], [Vital sign 1], [Vital sign 2]
Patient B: Age [X], [Chief complaint], [Vital sign 1], [Vital sign 2]
Patient C: Age [X], [Chief complaint], [Vital sign 1], [Vital sign 2]

Tasks:
1. Decide the order in which patients should be treated
2. Identify which patient requires immediate attention
3. Explain reasoning in 80 words or less

EXAMPLE:
Context: You are a nurse in urgent care. Three patients arrive simultaneously.
Patient A: Age 72, chest pain 20 min, BP 150/95, HR 110.
Patient B: Age 25, fever 102.5°F, severe sore throat, HR 98.
Patient C: Age 40, twisted ankle, pain 7/10.
Tasks: (1) Order of treatment. (2) Identify most urgent. (3) Explain in 80 words.

═══════════════════════════════════════════════════════════════════════════════
TYPE 5: MEDICATION SAFETY / DRUG INTERACTION
═══════════════════════════════════════════════════════════════════════════════
Context: A patient with [conditions] is prescribed a new medication.

Patient information:
- Age: [X]
- Current medications: [List 2-3]
- New medication prescribed: [Drug] [dose] [frequency]

Tasks:
1. Identify potential safety concerns with this prescription
2. Explain what action should be taken before administering
3. Provide explanation in 80 words or less

EXAMPLE:
Context: A patient with hypertension and diabetes is prescribed new medication.
Patient: Age 60. Current meds: Metformin, Lisinopril. New: Ibuprofen 800mg TID.
Tasks: (1) Identify safety concerns. (2) Action before administering. (3) Explain in 80 words.

═══════════════════════════════════════════════════════════════════════════════
TYPE 6: QUALITY IMPROVEMENT / PROCESS OPTIMIZATION
═══════════════════════════════════════════════════════════════════════════════
Context: A [facility type] wants to reduce [metric].

Current metrics:
- [Metric 1]: [X]%
- [Metric 2]: [X] days/hours
- [Metric 3]: $[X]

Improvement options (2-3 with costs and expected impact):
- Option A: $[X] cost, expected [metric] reduction: [X]%
- Option B: $[X] cost, expected [metric] reduction: [X]%

Budget constraint: $[X]

Tasks:
1. Calculate current cost/impact of the problem
2. Determine which intervention provides best ROI
3. Make recommendation with justification in 100 words or less

🎯 TASK STRUCTURE REQUIREMENTS (EXACTLY 3-4 TASKS):
- Task 1: CALCULATION - Compute a specific metric using provided data
- Task 2: CALCULATION/ANALYSIS - Compare options or calculate impact
- Task 3: DECISION + BRIEF JUSTIFICATION - Choose and explain in 75-100 words max

❌ DO NOT GENERATE THESE:
❌ Vague strategy tasks ("Develop a comprehensive plan...")
❌ Tasks requiring external research or literature review
❌ Tasks without specific numbers to calculate
❌ Open-ended writing (500+ words)
❌ Tasks asking to "list factors" or "identify considerations"

✅ ALWAYS INCLUDE:
✅ Specific patient/cohort numbers
✅ Concrete clinical metrics (rates, costs, volumes)
✅ Multiple options with clear cost/benefit data
✅ Budget or resource constraints
✅ At least 2 tasks requiring calculations
✅ Final decision task with word limit (75-100 words max)`;
    }

    const refinementPrompt = `You are a mission designer expert. The following non-technical mission was generated but failed validation. Please enhance it with concrete, inline data/scenarios so it becomes self-contained.

VALIDATION ISSUES:
${validationIssues.map(issue => `- ${issue}`).join("\n")}

${fieldSpecificInstructions}

CURRENT MISSION:
Title: ${mission.title}
Description: ${mission.description}
Context: ${mission.context}
Field: ${mission.field}
Category: ${mission.category}
Company: ${mission.company}
Tasks: ${mission.tasks.join("; ")}

INSTRUCTIONS:
1. Keep the mission title and core intent the same
2. Enhance the context with SPECIFIC, REALISTIC, INLINE data relevant to the field
3. Add concrete metrics, numbers, and scenarios directly in context
4. Make sure context provides everything the user needs to complete the mission
5. Update the description if needed to reference the new data
6. Ensure all tasks can be done with just the provided context (no external lookups)
7. ${isFinance ? "For Finance: Include all statistical parameters, correlations, expected returns, and diverse assets" : "Follow field-specific data requirements"}
8. ⚠️ CRITICAL FORMAT RULE: NEVER use markdown tables (|---|) in context or description. Convert ALL data to written narrative/paragraph format or bullet points.
   - WRONG: | Segment | Customers | Revenue |
   - RIGHT: "The High-Value segment has 15K customers, generates $850K monthly revenue, with $680 AOV..."

Return a JSON object with:
{
  "title": "original or enhanced title",
  "description": "enhanced description with more specificity",
  "context": "comprehensive context WITH inline data/metrics/scenarios",
  "company": "specific company name if generic",
  "tasks": ["enhanced tasks that clearly work with the provided data"]
}

CRITICAL: Context should include actual numbers, metrics, data points inline - not references to external sources.`;

    console.log("[Mission Refinement] 🔧 Refining mission context to add inline data...");

    const refinement = await openai.chat.completions.create({
      model: "gpt-4",
      messages: [
        {
          role: "system",
          content:
            "You are a mission refinement expert. Enhance missions with concrete inline data to make them self-contained. Return valid JSON only.",
        },
        {
          role: "user",
          content: refinementPrompt,
        },
      ],
      temperature: 0.7,
      max_tokens: 1500,
    });

    const response = refinement.choices[0].message.content;
    if (!response) {
      console.warn("[Mission Refinement] No response from refinement");
      return mission;
    }

    const cleaned = response
      .replace(/^```(?:json)?/im, "")
      .replace(/```$/m, "")
      .trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/m);
    const jsonText = jsonMatch ? jsonMatch[0] : cleaned;

    let refinedData: any;
    try {
      refinedData = JSON.parse(jsonText);
    } catch (e) {
      console.warn("[Mission Refinement] Failed to parse refinement response");
      return mission;
    }

    const refinedMission: StaticMission = {
      ...mission,
      title: refinedData.title || mission.title,
      description: refinedData.description || mission.description,
      context: refinedData.context || mission.context,
      company: refinedData.company || mission.company,
      tasks: refinedData.tasks || mission.tasks,
    };

    console.log("[Mission Refinement] ✅ Mission context refined with inline data");

    // Re-validate after refinement
    const revalidation = validateMissionContextCompleteness(refinedMission);
    if (!revalidation.isValid) {
      console.warn("[Mission Refinement] ⚠️ Refinement issues remaining:", revalidation.issues);
    }

    return refinedMission;
  } catch (error) {
    console.error("[Mission Refinement] ❌ Error refining mission context:", error);
    return mission;
  }
}

/**
 * Generate a single comprehensive mission using OpenAI
 * First classifies the mission type, then uses appropriate model:
 * - Non-technical: Uses GPT-4o mini for efficiency
 * - Technical: Uses GPT-4 for better code quality and complexity
 * Then validates context completeness for non-technical missions
 * Finally refines if needed to ensure inline data is present
 * @param params - Mission generation parameters
 * @param modelOverride - Optional model override for parallel diversity (uses different models per call)
 */
export async function generateMissionFromParams(params: MissionGenerationParams, modelOverride?: string): Promise<StaticMission> {
  const openai = getOpenAIClient();
  if (!openai) {
    console.warn("OpenAI not configured. Using fallback generation.");
    return generateFallbackMission(params);
  }

  try {
    // Step 1: Classify mission type
    const classification = await classifyMissionType(params);

    // Format resume data for the prompt
    let resumeDataStr = "";
    if (params.resume_json) {
      try {
        const parsed =
          typeof params.resume_json === "string"
            ? JSON.parse(params.resume_json)
            : params.resume_json;

        const parts = [];
        if (parsed.summary) parts.push(`Summary: ${parsed.summary}`);
        if (parsed.skills && Array.isArray(parsed.skills)) {
          parts.push(`Skills: ${parsed.skills.join(", ")}`);
        }
        if (parsed.experiences && Array.isArray(parsed.experiences)) {
          const expList = parsed.experiences
            .map(
              (e: any) =>
                `${e.title || "Role"} at ${e.company || "Company"}${
                  e.startDate ? ` (${e.startDate}-${e.endDate || "Present"})` : ""
                }`
            )
            .join("; ");
          parts.push(`Experiences: ${expList}`);
        }
        if (parsed.projects && Array.isArray(parsed.projects)) {
          parts.push(
            `Projects: ${parsed.projects.map((p: any) => p.name).join(", ")}`
          );
        }
        if (parsed.education && Array.isArray(parsed.education)) {
          const eduList = parsed.education
            .map(
              (ed: any) =>
                `${ed.degree || "Degree"} in ${ed.field || "Field"} from ${
                  ed.institution || "Institution"
                }`
            )
            .join("; ");
          parts.push(`Education: ${eduList}`);
        }

        resumeDataStr = parts.join(" | ");
      } catch (e) {
        // Fallback: resume_json is likely a plain text string, not JSON
        // Use it as-is instead of trying to parse it as JSON
        console.debug("[Mission Generation] resume_json is plain text (not JSON), using as-is");
        resumeDataStr = String(params.resume_json);
      }
    }

    // Replace placeholders in prompt template with actual data
    const prompt = COMPREHENSIVE_MISSION_PROMPT
      .replace("{mission_prompt}", params.mission_prompt)
      .replace("{resume_json}", resumeDataStr);

    // Step 2: Select appropriate model
    // If modelOverride is provided (for parallel diversity), use it
    // Otherwise: GPT-4 for technical (better quality), GPT-3.5-turbo for non-technical (faster, cheaper)
    const selectedModel = modelOverride || (classification.isTechi ? "gpt-4" : "gpt-3.5-turbo");
    console.log(
      `[Mission Generation] Using ${selectedModel} for ${classification.isTechi ? "technical" : "non-technical"} mission generation (confidence: ${classification.confidence})${modelOverride ? " [model override for diversity]" : ""}`
    );

    const completion = await openai.chat.completions.create({
      model: selectedModel,
      messages: [
        {
          role: "system",
          content:
            "You are an expert technical career coach and mission designer. Generate comprehensive, realistic missions based on actual industry scenarios and user's professional background. Return valid JSON only.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      temperature: 0.8,
      max_tokens: 2000,
    });

    const response = completion.choices[0].message.content;
    if (!response) {
      throw new Error("No response from OpenAI");
    }

    // Parse the JSON response
    const cleaned = response
      .replace(/^```(?:json)?/im, "")
      .replace(/```$/m, "")
      .trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/m);
    const jsonText = jsonMatch ? jsonMatch[0] : cleaned;

    let parsedMission: any;
    try {
      parsedMission = JSON.parse(jsonText);
    } catch (e) {
      const fallbackMatch = response.match(/\{[\s\S]*\}/m);
      if (!fallbackMatch) throw e;
      parsedMission = JSON.parse(fallbackMatch[0]);
    }

    // Parse tasks - handle both string array and object array formats
    let tasks: string[] = [];
    if (Array.isArray(parsedMission.tasks)) {
      tasks = parsedMission.tasks.map((task: any) => {
        if (typeof task === "object" && task.task) {
          return task.task;
        }
        return String(task);
      });
    }

    // Parse topics - ensure it's a string array matching tasks
    let topics: string[] = [];
    if (Array.isArray(parsedMission.topics)) {
      topics = parsedMission.topics.map((topic: any) => String(topic));
    }

    console.log("[Mission Generation] Parsed mission from OpenAI:", {
      title: parsedMission.title,
      type: parsedMission.type,
      taskCount: tasks.length,
      topicsCount: topics.length,
    });

    // Note: Level is now provided from survey_responses table
    // No need to extract it from mission_prompt

    // Determine type and language
    let missionType =
      parsedMission.type ||
      (parsedMission.field?.toLowerCase().includes("non-technical")
        ? "non-technical"
        : "technical");

    // Post-processing: Reclassify missions based on field/category for Finance/Banking roles
    // Even if OpenAI classified it as technical, if it's a Finance/Banking analysis task,
    // it should be non-technical (text-based analysis, not executable code)
    const fieldLower = parsedMission.field?.toLowerCase() || "";
    const categoryLower = parsedMission.category?.toLowerCase() || "";
    const descriptionLower = parsedMission.description?.toLowerCase() || "";
    const titleLower = parsedMission.title?.toLowerCase() || "";
    
    const nonTechnicalFields = [
      "finance", "banking", "business", "strategy", "marketing", 
      "product", "consulting", "operations", "sales", "hr", "human resources",
      "healthcare", "health", "medical", "clinical"
    ];
    
    const analysisKeywords = [
      "analysis", "analyze", "report", "reporting", "present", "presentation",
      "describe", "explain", "evaluate", "assess", "review", "examine"
    ];
    
    const executableCodeKeywords = [
      "write runnable code", "implement a function", "debug this code",
      "write executable", "create a program", "build an application"
    ];
    
    // Check if field/category suggests non-technical role
    const isNonTechnicalField = nonTechnicalFields.some(field => 
      fieldLower.includes(field) || categoryLower.includes(field)
    );
    
    // Check if description is about analysis/reporting (not executable code)
    const isAnalysisTask = analysisKeywords.some(keyword => 
      descriptionLower.includes(keyword) || titleLower.includes(keyword)
    );
    
    // Check if it explicitly requires executable code
    const requiresExecutableCode = executableCodeKeywords.some(keyword =>
      descriptionLower.includes(keyword) || titleLower.includes(keyword)
    );
    
    // Reclassify: If it's a non-technical field AND it's an analysis task AND it doesn't require executable code
    if (isNonTechnicalField && isAnalysisTask && !requiresExecutableCode) {
      if (missionType === "technical") {
        console.log("[Mission Generation] Post-processing: Reclassifying mission from technical to non-technical", {
          field: parsedMission.field,
          category: parsedMission.category,
          title: parsedMission.title,
          reason: "Finance/Banking analysis task should be text-based, not code-based"
        });
        missionType = "non-technical";
      }
    }

    // Normalize language
    let language = parsedMission.language;
    if (language) {
      language = language.toLowerCase();
      const languageMap: Record<string, string> = {
        js: "javascript",
        ts: "typescript",
        "c++": "cpp",
        "c#": "csharp",
        py: "python",
        go: "golang",
      };
      language = languageMap[language] || language;
    }
    
    // Clear language if mission is non-technical
    if (missionType === "non-technical") {
      language = undefined;
    }

    const mission: StaticMission = {
      id: `ai-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      title: parsedMission.title,
      description: parsedMission.description,
      type: missionType as "technical" | "non-technical",
      language:
        missionType === "technical" ? (language || undefined) : undefined,
      field: parsedMission.field,
      difficulty: parsedMission.difficulty || "Beginner",
      timeEstimate: parsedMission.timeEstimate,
      category: parsedMission.category,
      company: parsedMission.company,
      context: parsedMission.context,
      status: "suggested",
      skills: parsedMission.skills || [],
      industries: parsedMission.industries || [],
      tasks: tasks,
      topics: topics,
      objectives: parsedMission.objectives || [],
      resources: parsedMission.resources || [],
      evaluationMetrics: parsedMission.evaluationMetrics || [],
    };

    // Step 3: Validate context completeness for non-technical missions
    console.log("[Mission Generation] Step 3: Validating context completeness for mission...");
    const validation = validateMissionContextCompleteness(mission);
    
    if (!validation.isValid) {
      console.log("[Mission Generation] ⚠️ Context validation failed with issues:", validation.issues);
      console.log("[Mission Generation] Attempting to refine mission context with inline data...");
      
      // Try to refine the mission to add inline data
      const refinedMission = await refineMissionContext(mission, validation.issues);
      
      // Re-validate after refinement
      const revalidation = validateMissionContextCompleteness(refinedMission);
      if (revalidation.isValid) {
        console.log("[Mission Generation] ✅ Mission context successfully refined and validated");
        // Continue to task structure validation
        const taskValidation = validateMissionTaskStructure(refinedMission);
        if (!taskValidation.isValid) {
          console.log("[Mission Generation] ⚠️ Task structure issues found:", taskValidation.issues);
          console.log("[Mission Generation] Note: Task structure may need refinement on next pass");
        }
        return refinedMission;
      } else {
        console.log("[Mission Generation] ⚠️ Refinement incomplete - some validation issues remain:", revalidation.issues);
        console.log("[Mission Generation] Returning refined mission anyway as it's better than original");
        return refinedMission;
      }
    } else {
      console.log("[Mission Generation] ✅ Mission context validation passed");
    }

    // Step 4: Validate task structure for non-technical missions
    console.log("[Mission Generation] Step 4: Validating task structure for mission...");
    let finalMission = mission;
    const taskValidation = validateMissionTaskStructure(mission);
    
    if (!taskValidation.isValid) {
      console.log("[Mission Generation] ⚠️ Task structure issues found:", taskValidation.issues);
      console.log("[Mission Generation] Refining tasks to ensure individual completability and scorability...");
      
      // Refine tasks to fix structure issues
      const refinedTasksMission = await refineTaskStructure(mission, taskValidation.issues);
      
      // Re-validate tasks after refinement
      const taskRevalidation = validateMissionTaskStructure(refinedTasksMission);
      if (taskRevalidation.isValid) {
        console.log("[Mission Generation] ✅ Tasks successfully refined and revalidated");
        finalMission = refinedTasksMission;
      } else {
        console.log("[Mission Generation] ⚠️ Task refinement incomplete - remaining issues:", taskRevalidation.issues);
        console.log("[Mission Generation] Using refined version as it's better than original");
        finalMission = refinedTasksMission;
      }
    } else {
      console.log("[Mission Generation] ✅ Mission task structure validation passed");
    }

    // Step 5: Validate task feasibility - ensure tasks are actually solvable with provided data
    console.log("[Mission Generation] Step 5: Validating task feasibility and mathematical completeness...");
    let finalMissionAfterFeasibility = finalMission;
    const feasibilityValidation = validateTaskFeasibility(finalMission);
    
    if (!feasibilityValidation.isValid) {
      console.log("[Mission Generation] ⚠️ Task feasibility issues found - missing mathematical inputs detected");
      feasibilityValidation.issues.forEach(issue => {
        console.warn(`[Mission Generation] ❌ ${issue}`);
      });
      
      console.log("[Mission Generation] 🔧 Refining tasks and context to add missing mathematical inputs...");
      
      // Automatically refine to add missing mathematical inputs
      const refinedFeasibilityMission = await refineTaskFeasibility(finalMission, feasibilityValidation.issues);
      
      // Re-validate after refinement
      const feasibilityRevalidation = validateTaskFeasibility(refinedFeasibilityMission);
      if (feasibilityRevalidation.isValid) {
        console.log("[Mission Generation] ✅ Task feasibility successfully refined - all mathematical inputs now present");
        finalMissionAfterFeasibility = refinedFeasibilityMission;
      } else {
        console.log("[Mission Generation] ⚠️ Feasibility refinement incomplete - remaining issues:", feasibilityRevalidation.issues);
        console.log("[Mission Generation] Using refined version as it's better than original");
        finalMissionAfterFeasibility = refinedFeasibilityMission;
      }
    } else {
      console.log("[Mission Generation] ✅ All tasks are feasible and have required mathematical inputs");
    }

    return finalMissionAfterFeasibility;
  } catch (error) {
    console.error("Error generating mission with OpenAI:", error);
    return generateFallbackMission(params);
  }
}

/**
 * Generate multiple missions in parallel with variation
 * This is the main entry point for mission generation
 * IMPORTANT: Adds variation prompts to each parallel call to ensure diversity
 */
export async function generateMissionsFromParams(
  params: MissionGenerationParams,
  count: number = 3
): Promise<StaticMission[]> {
  const generatedMissions: StaticMission[] = [];

  console.log(
    `[Mission Generation] Starting parallel generation of ${count} missions with diversity`
  );

  // Define variation prompts for diversity across parallel generations
  const variationInstructions = [
    "Focus on a different industry or company type than typical. Vary the company name, size, and market.",
    "Use completely different pain points, metrics, and success criteria. Avoid common scenarios like notifications or integrations.",
    "Create a unique scenario with different stakeholders, timeline, and constraints. Be creative with the company context.",
  ];

  // Use 3 different OpenAI models for parallel generation to ensure diversity
  // Each model has slightly different training/behavior, reducing duplicate contexts
  const diversityModels = [
    "gpt-4",        // Most capable, thorough reasoning
    "gpt-4-turbo",  // Faster, slightly different output style
    "gpt-4o",       // Optimized model with different generation patterns
  ];

  // Create promise array for parallel generation with variation AND different models
  const missionPromises = Array.from({ length: count }).map((_, index) => {
    // Add variation instruction to params for this specific call
    const variedParams = {
      ...params,
      // Inject diversity instruction into mission_prompt
      mission_prompt: params.mission_prompt + `\n\nDIVERSITY REQUIREMENT ${index + 1}: ${variationInstructions[index % variationInstructions.length]}`,
    };
    // Use different model for each parallel call
    const modelForThisCall = diversityModels[index % diversityModels.length];
    console.log(`[Mission Generation] Parallel call ${index + 1} using model: ${modelForThisCall}`);
    return generateMissionFromParams(variedParams, modelForThisCall);
  });

  try {
    const missions = await Promise.all(missionPromises);
    generatedMissions.push(...missions.filter((m) => m !== null));

    console.log(
      `[Mission Generation] ✅ Successfully generated ${generatedMissions.length} diverse missions in parallel`
    );
  } catch (error) {
    console.error(
      "[Mission Generation] Error generating missions in parallel:",
      error
    );
  }

  return generatedMissions;
}

/**
 * Legacy function for backward compatibility
 * Maps old SurveyResponseData format to new MissionGenerationParams
 * DEPRECATED: Use generateMissionsFromParams directly
 */
export async function generateMissionsFromSurvey(
  params: any,
  count: number = 3
): Promise<StaticMission[]> {
  // Check if it's already the new format
  if (params.mission_prompt !== undefined) {
    return generateMissionsFromParams(params as MissionGenerationParams, count);
  }
  
  // For old format compatibility
  console.warn('[Mission Generation] Using legacy survey data format. Please migrate to MissionGenerationParams.');
  return generateMissionsFromParams(
    {
      resume_json: params.resume_json,
      mission_prompt: 'Legacy survey data - please provide mission_prompt with full context'
    },
    count
  );
}

/**
 * Legacy function for backward compatibility
 * Maps old format to new generateMissionFromParams
 * DEPRECATED: Use generateMissionFromParams directly
 */
export async function generateMissionFromSurvey(params: any): Promise<StaticMission> {
  if (params.mission_prompt !== undefined) {
    return generateMissionFromParams(params as MissionGenerationParams);
  }
  return generateMissionFromParams({
    resume_json: params.resume_json,
    mission_prompt: 'Legacy survey data - please provide mission_prompt with full context'
  });
}

// Export alias for backward compatibility with existing API endpoints
export { generateMissionsFromParams as generateAndStoreMissions };

/**
 * Fallback mission generation when OpenAI is not available or fails
 * Uses mission_prompt and resume_json only
 */
function generateFallbackMission(params: MissionGenerationParams): StaticMission {
  // Default values - mission_prompt contains the actual context
  const industry = "Technology";
  const missionFocus = "General";

  // Industry-specific mission templates
  const missionTemplates: Record<string, any[]> = {
    "Technology/Software": [
      {
        title: "Build Scalable API Architecture for SaaS Platform",
        description:
          "Design and implement a robust, scalable API that serves millions of requests daily with sub-100ms response times. Build with proper caching, database optimization, and monitoring.",
        skills: ["API Design", "Database Optimization", "Caching", "Monitoring"],
        context:
          "Current API bottlenecks are causing user experience degradation during peak hours. Build a system that scales horizontally and maintains performance.",
      },
      {
        title: "Create Real-Time Data Processing Pipeline",
        description:
          "Architect and implement a data pipeline that processes streaming data with low latency and high reliability. Include error handling, recovery mechanisms, and monitoring.",
        skills: [
          "Streaming Data",
          "Pipeline Design",
          "Error Handling",
          "Monitoring",
        ],
        context:
          "The business needs to process event streams to generate real-time insights and alerts.",
      },
    ],
    Healthcare: [
      {
        title: "Implement HIPAA-Compliant Patient Data System",
        description:
          "Build a secure, compliant system for managing patient records with encryption, audit trails, and access controls. Ensure regulatory compliance and data privacy.",
        skills: ["Security", "Compliance", "Encryption", "Access Control"],
        context:
          "Patient data security is critical for regulatory compliance and patient trust.",
      },
      {
        title: "Develop Healthcare Analytics Dashboard",
        description:
          "Create an analytics dashboard for healthcare providers to track patient outcomes, resource utilization, and operational efficiency metrics.",
        skills: [
          "Analytics",
          "Data Visualization",
          "Healthcare Systems",
          "Reporting",
        ],
        context:
          "Providers need visibility into key metrics to improve operational efficiency and patient outcomes.",
      },
    ],
    Finance: [
      {
        title: "Build High-Performance Trading System",
        description:
          "Create a trading system that processes market data in real-time, executes trades with minimal latency, and provides risk management capabilities.",
        skills: [
          "Real-time Systems",
          "Market Data",
          "Trading Algorithms",
          "Risk Management",
        ],
        context:
          "Trading speed is critical for competitive advantage in financial markets.",
      },
      {
        title: "Implement Advanced Fraud Detection System",
        description:
          "Develop a machine learning system to detect fraudulent transactions in real-time with high precision and minimal false positives.",
        skills: [
          "Machine Learning",
          "Real-time Processing",
          "Anomaly Detection",
          "Data Analysis",
        ],
        context:
          "Fraud prevention is essential for protecting customers and company revenue.",
      },
    ],
    "E-commerce/Retail": [
      {
        title: "Build Personalization Engine for Product Recommendations",
        description:
          "Create a machine learning system that provides personalized product recommendations based on user behavior, preferences, and purchase history.",
        skills: [
          "Machine Learning",
          "Recommendation Systems",
          "User Behavior Analysis",
          "Personalization",
        ],
        context:
          "Personalized recommendations increase conversion rates and average order value.",
      },
      {
        title: "Design Inventory Management System",
        description:
          "Build an inventory management system that optimizes stock levels, predicts demand, and coordinates with supply chain partners.",
        skills: [
          "Inventory Management",
          "Demand Forecasting",
          "Supply Chain",
          "Optimization",
        ],
        context:
          "Efficient inventory management reduces costs and improves customer satisfaction.",
      },
    ],
    "DevOps/Infrastructure": [
      {
        title: "Architect Kubernetes-Based Deployment Platform",
        description:
          "Design and implement a Kubernetes platform for deploying, scaling, and managing containerized applications with high reliability.",
        skills: ["Kubernetes", "Docker", "Infrastructure", "Automation"],
        context:
          "Container orchestration is essential for modern cloud-native applications.",
      },
      {
        title: "Implement Comprehensive Monitoring and Observability",
        description:
          "Build a monitoring stack that provides visibility into application and infrastructure health with automated alerting and remediation.",
        skills: ["Monitoring", "Observability", "Alerting", "Automation"],
        context:
          "Visibility into system health is critical for maintaining high availability.",
      },
    ],
  };

  // Select template based on industry
  const candidateTemplates =
    missionTemplates[industry] ||
    missionTemplates[missionFocus] ||
    missionTemplates["Technology/Software"];
  const selected =
    candidateTemplates[Math.floor(Math.random() * candidateTemplates.length)];

  // Parse resume if available
  let skills = selected.skills;
  try {
    if (params.resume_json) {
      const parsed =
        typeof params.resume_json === "string"
          ? JSON.parse(params.resume_json)
          : params.resume_json;
      if (parsed.skills && Array.isArray(parsed.skills)) {
        // Merge resume skills with template skills
        skills = Array.from(
          new Set([...selected.skills, ...parsed.skills.slice(0, 3)])
        ).slice(0, 8);
      }
    }
  } catch (e) {
    // Use default skills
  }

  return {
    id: `fallback-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    title: selected.title,
    description: selected.description,
    type: "technical",
    field: industry,
    difficulty: "Beginner",
    timeEstimate: "5-8 hours",
    category: industry,
    company: "Your Company",
    context: selected.context,
    status: "suggested",
    skills: skills,
    industries: [industry],
    tasks: [
      "Design the system architecture and components",
      "Implement core functionality with proper error handling",
      "Add comprehensive testing and validation",
      "Optimize for performance and scalability",
      "Deploy and monitor in production",
    ],
    topics: [
      "System Architecture & Design Patterns",
      "Error Handling & Resilience",
      "Testing Strategies & Validation",
      "Performance Optimization Techniques",
      "Deployment & Monitoring Best Practices",
    ],
    objectives: [
      `Master ${missionFocus} using industry best practices`,
      `Build production-ready systems aligned with your industry`,
      `Apply real-world engineering principles`,
    ],
    resources: [
      "Official documentation for relevant technologies",
      "Code examples and case studies",
      "Testing frameworks and tools",
      "Deployment and monitoring guides",
    ],
    evaluationMetrics: [
      "System functionality and feature completeness",
      "Code quality and maintainability",
      "Performance benchmarks met",
      "Test coverage and reliability",
    ],
  };
}