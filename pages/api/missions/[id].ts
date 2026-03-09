// pages/api/missions/[id].ts
import { NextApiRequest, NextApiResponse } from "next";
import { getMissionById, StaticMission } from "@/data/staticMissions";
import { getMissionByIdFromDB, USE_DUMMY } from "@/lib/supabaseClient";
import { dummyMissionStore } from "./generate";
import { cacheAside, CACHE_TTL, cacheValidators } from "@/lib/cache";

interface ApiResponse {
  mission?: StaticMission | any;
  error?: string;
  success: boolean;
  source?: "database" | "static" | "dummy" | "v2";
  isV2?: boolean;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ApiResponse>
) {
  if (req.method !== "GET") {
    return res.status(405).json({
      success: false,
      error: "Method not allowed",
    });
  }

  try {
    const { id } = req.query;

    if (typeof id !== "string") {
      return res.status(400).json({
        success: false,
        error: "Invalid mission ID",
      });
    }

    // First, try to fetch as V2 mission (UUID)
    // V2 missions use UUIDs, so if it looks like a UUID, try V2 first
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    
    if (isUUID) {
      try {
        const { getMutatedMissionById } = await import('@/lib/mutatedMissionClient');
        const v2Mission = await getMutatedMissionById(id);
        if (v2Mission) {
          console.log(`[Mission Retrieval] Found V2 mission: ${id}`);
          // Return V2 mission with a type flag so frontend knows to use V2 endpoint
          return res.status(200).json({
            success: true,
            mission: {
              id: v2Mission.id,
              title: v2Mission.title,
              description: v2Mission.description,
              context: v2Mission.context,
              sabotagedCode: v2Mission.sabotagedCode,
              sabotagedFilename: v2Mission.sabotagedFilename,
              solutionCode: v2Mission.solutionCode,
              sabotageDescription: v2Mission.sabotageDescription,
              sabotageType: v2Mission.sabotageType,
              sabotageDifficulty: v2Mission.sabotageDifficulty,
              hints: v2Mission.hints || [],
              testCode: v2Mission.testCode,
              testFilename: v2Mission.testFilename,
              status: v2Mission.status,
              timeLimitMinutes: v2Mission.timeLimitMinutes,
              attemptCount: v2Mission.attemptCount,
              type: 'technical', // Mark as technical/V2
              language: v2Mission.language,
              difficulty: v2Mission.sabotageDifficulty,
              field: v2Mission.category || 'Technology',
              timeEstimate: `${v2Mission.timeLimitMinutes} minutes`,
              category: v2Mission.category || 'Technical',
              skills: [],
              industries: [],
              tasks: [],
              evaluationMetrics: [],
            },
            source: "v2",
            isV2: true,
          });
        }
      } catch (err) {
        console.warn(`[Mission Retrieval] V2 lookup failed for ${id}:`, err);
        // Continue to V1 lookup
      }
    }

    // Use cache-aside pattern for mission data
    // Check if ID is numeric (DB id) or string-based (generated/fallback)
    const isNumericId = /^\d+$/.test(id);

    console.log(
      `[Mission Retrieval] ID: ${id}, isNumeric: ${isNumericId}, dummyStoreSize: ${
        dummyMissionStore.size
      }, hasId: ${dummyMissionStore.has(id)}`
    );

    let mission: StaticMission | null = null;
    let source: "database" | "static" | "dummy" = "database";

    // Try cache first (only for database missions with numeric IDs)
    if (!USE_DUMMY && isNumericId) {
      const cached = await cacheAside(
        'mission',
        id,
        async () => {
          try {
            const dbMission = await getMissionByIdFromDB(id);
            return { mission: dbMission, source: "database" as const };
          } catch (dbError) {
            console.warn("Database fetch failed:", dbError);
            throw dbError;
          }
        },
        CACHE_TTL.MISSION,
        {
          // Validate cached data has mission object - if not, refetch from DB
          validator: (data) => data !== null && data.mission !== undefined,
        }
      ).catch(() => null);

      if (cached) {
        mission = cached.mission;
        source = cached.source;
      }
    }

    // If still not found, check the in-memory store (even when not in dummy mode)
    if (!mission && dummyMissionStore.has(id)) {
      mission = dummyMissionStore.get(id) || null;
      source = "dummy";
      console.log(`[Mission Retrieval] Found in dummyStore`);
    }

    // If still not found, try static missions
    if (!mission) {
      mission = getMissionById(id) || null;
      source = "static";
    }

    if (!mission) {
      return res.status(404).json({
        success: false,
        error: "Mission not found",
      });
    }

    console.log(`[Mission ${id}] Returning mission:`, {
      title: mission.title,
      hasDescription: !!mission.description,
      descriptionLength: mission.description?.length || 0,
      hasContext: !!mission.context,
      contextLength: mission.context?.length || 0,
      hasTasks: !!mission.tasks?.length,
      taskCount: mission.tasks?.length || 0,
      tasks: mission.tasks,
      hasSkills: !!mission.skills?.length,
      skillCount: mission.skills?.length || 0,
      skills: mission.skills,
      hasObjectives: !!mission.objectives?.length,
      objectiveCount: mission.objectives?.length || 0,
      hasEvaluationMetrics: !!mission.evaluationMetrics?.length,
      evaluationMetricsCount: mission.evaluationMetrics?.length || 0,
      difficulty: mission.difficulty,
      timeEstimate: mission.timeEstimate,
      company: mission.company,
      source,
    });

    res.status(200).json({
      success: true,
      mission,
      source,
      isV2: false,
    });
  } catch (error) {
    console.error("Error fetching mission:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch mission",
    });
  }
}
