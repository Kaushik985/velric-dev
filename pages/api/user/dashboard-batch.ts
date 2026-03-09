/**
 * Batch Dashboard API
 * GET /api/user/dashboard-batch
 * 
 * Returns all dashboard data in a single request to reduce sequential API calls
 * This significantly improves dashboard load performance
 */

import type { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { calculateVelricScore } from "@/lib/velricScoreCalculation";
import { calculateScoreGrowth } from "@/lib/stats/scoreGrowth";
import { cacheAside, CACHE_TTL, cacheValidators } from "@/lib/cache";

type DashboardBatchResponse =
  | {
      success: true;
      data: {
        user: any;
        velricStats: any;
        overallVelricScore: number | null;
        quickStats: {
          scoreGrowth: any;
          profileCompleteness: any;
          profileViews: any;
        };
        analytics: {
          missions: any[];
          averageVelricScore?: number;
          lastActivityAt?: string;
        };
        percentile: {
          percentile: number;
          topGroup: string;
          userScore: number | null;
          totalUsers: number;
          rank: number;
        } | null;
        interviewRequests: any[];
      };
    }
  | {
      success: false;
      error: string;
    };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<DashboardBatchResponse>
) {
  if (req.method !== "GET") {
    return res
      .status(405)
      .json({ success: false, error: "Method not allowed" });
  }

  try {
    // Authenticate using token
    const user = await withAuth(req, res);
    if (!user) {
      return;
    }

    const supabase = getPooledSupabaseClient();

    // Fetch fresh data directly without caching to ensure velric scores
    // are always accurate and match analytics page
    // (caching was causing stale scores on initial load)
    const dashboardData = await (async () => {
        // Fetch all dashboard data in parallel
        const [
          userData,
          docverifyHasVerified,
          velricStats,
          overallVelricScore,
          scoreGrowth,
          profileCompleteness,
          profileViews,
          analyticsData,
          percentileData,
          interviewRequests,
        ] = await Promise.all([
          // User data
          supabase
            .from("users")
            .select("*")
            .eq("id", user.id)
            .single()
            .then(({ data, error }) => {
              if (error) throw error;
              return data;
            }),

          // DocVerify: at least one document verified (for verified badge)
          supabase
            .from("docverify_documents")
            .select("id")
            .eq("user_id", user.id)
            .eq("verification_status", "verified")
            .limit(1)
            .then(({ data }) => (data?.length ?? 0) > 0),

          // Velric stats
          calculateVelricScore(user.id),

          // Overall Velric score from user_stats
          supabase
            .from("user_stats")
            .select("overall_velric_score")
            .eq("user_id", user.id)
            .single()
            .then(({ data, error }) => {
              if (error && error.code !== "PGRST116") {
                console.error("[Dashboard Batch] Error fetching overall score:", error);
              }
              const score = data?.overall_velric_score || null;
              return score != null ? Math.floor(score * 10) / 10 : null;
            }),

          // Score growth
          calculateScoreGrowth(supabase, user.id),

          // Profile completeness
          calculateProfileCompleteness(supabase, user.id),

          // Profile views
          calculateProfileViews(supabase, user.id),

          // Analytics (missions) - limit 5
          fetchAnalyticsMissions(supabase, user.id, 5),

          // Percentile data
          calculatePercentile(supabase, user.id),

          // Interview requests
          supabase
            .from("interview_requests")
            .select("*")
            .or(`candidate_id.eq.${user.id},recruiter_id.eq.${user.id}`)
            .order("created_at", { ascending: false })
            .then(({ data, error }) => {
              if (error) {
                console.error("[Dashboard Batch] Error fetching interview requests:", error);
                return [];
              }
              return data || [];
            }),
        ]);

        return {
          user: {
            ...userData,
            isUserVerified: docverifyHasVerified || userData?.docverify_status === "completed",
          },
          velricStats,
          overallVelricScore,
          quickStats: {
            scoreGrowth,
            profileCompleteness,
            profileViews,
          },
          analytics: analyticsData,
          percentile: percentileData,
          interviewRequests,
        };
      })();

    console.log(`[Dashboard Batch API] Final response being sent:`, {
      success: true,
      analyticsAverageVelricScore: dashboardData.analytics.averageVelricScore,
      analyticsData: dashboardData.analytics,
    });

    return res.status(200).json({
      success: true,
      data: dashboardData,
    });
  } catch (err: any) {
    console.error("[Dashboard Batch API] Unexpected error:", err);
    return res
      .status(500)
      .json({
        success: false,
        error: err.message || "Unknown error occurred",
      });
  }
}

// Helper functions (same as quick-stats.ts)
const TOTAL_SURVEY_STEPS = 7;
const SURVEY_TABLE = "survey_responses";

async function calculateProfileCompleteness(
  supabase: ReturnType<typeof getPooledSupabaseClient>,
  userId: string
) {
  // Check if user has verified documents - if so, profile is 100% complete
  const { data: verifiedDoc } = await supabase
    .from("docverify_documents")
    .select("verification_status")
    .eq("user_id", userId)
    .eq("verification_status", "verified")
    .limit(1)
    .maybeSingle();

  // Also check user's docverify_status field
  const { data: userData } = await supabase
    .from("users")
    .select("docverify_status")
    .eq("id", userId)
    .single();

  const isUserVerified = verifiedDoc !== null || userData?.docverify_status === "completed";

  // If user has verified documents, return 100% profile completeness
  if (isUserVerified) {
    return {
      percentage: 100,
      completedSteps: TOTAL_SURVEY_STEPS,
      totalSteps: TOTAL_SURVEY_STEPS,
      pendingSteps: [],
    };
  }

  const { data: surveyData, error } = await supabase
    .from(SURVEY_TABLE)
    .select(
      "full_name, education_level, industry, mission_focus, strength_areas, learning_preference, portfolio, experience_summary, platform_connections"
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || "Failed to load survey data");
  }

  const steps = [
    {
      id: "basic_info",
      completed: Boolean(
        surveyData?.full_name && surveyData?.industry && surveyData?.education_level
      ),
    },
    {
      id: "mission_focus",
      completed:
        Array.isArray(surveyData?.mission_focus) &&
        surveyData.mission_focus.length > 0,
    },
    {
      id: "strength_areas",
      completed:
        Array.isArray(surveyData?.strength_areas) &&
        surveyData.strength_areas.length > 0,
    },
    {
      id: "learning_preference",
      completed: Boolean(surveyData?.learning_preference),
    },
    {
      id: "portfolio",
      completed: Boolean(
        surveyData?.portfolio &&
          (surveyData.portfolio.url || surveyData.portfolio.file)
      ),
    },
    {
      id: "platform_connections",
      completed: hasConnectedPlatforms(surveyData?.platform_connections),
    },
    {
      id: "experience_summary",
      completed: Boolean(surveyData?.experience_summary),
    },
  ];

  const completedSteps = steps.filter((step) => step.completed).length;
  const pendingSteps = steps
    .filter((step) => !step.completed)
    .map((step) => step.id);

  const percentage = Math.round(
    (completedSteps / TOTAL_SURVEY_STEPS) * 100
  );

  return {
    percentage,
    completedSteps,
    totalSteps: TOTAL_SURVEY_STEPS,
    pendingSteps,
  };
}

function hasConnectedPlatforms(platformConnections: any): boolean {
  if (!platformConnections || typeof platformConnections !== "object") {
    return false;
  }

  const platforms = Object.values(platformConnections);
  return platforms.some((platform: any) => platform?.connected);
}

/**
 * Get latest submission for a V2 mission using admin client
 * Must use pooled admin client for server-side API endpoints
 */
async function getLatestSubmissionForMission(
  supabase: ReturnType<typeof getPooledSupabaseClient>,
  missionId: string
) {
  try {
    const { data, error } = await supabase
      .from('mission_submissions')
      .select('id, final_score, mutated_mission_id, attempt_number')
      .eq('mutated_mission_id', missionId)
      .order('attempt_number', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error(`[Dashboard Batch] Error fetching submission for mission ${missionId}:`, error);
      return null;
    }
    
    return data;
  } catch (error) {
    console.error(`[Dashboard Batch] Exception fetching submission for mission ${missionId}:`, error);
    return null;
  }
}

async function calculateProfileViews(
  supabase: ReturnType<typeof getPooledSupabaseClient>,
  userId: string
) {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const { count, error } = await supabase
    .from("profile_views")
    .select("*", { count: "exact", head: true })
    .eq("viewed_user_id", userId)
    .gte("viewed_at", startOfMonth.toISOString());

  if (error) {
    console.error("[Dashboard Batch API] Error counting profile views:", error);
    return { count: 0 };
  }

  return { count: count || 0 };
}

/**
 * Fetch analytics missions (similar to /api/analytics)
 */
async function fetchAnalyticsMissions(
  supabase: ReturnType<typeof getPooledSupabaseClient>,
  userId: string,
  limit: number = 5
) {
  try {
    // Fetch V1 missions from user_mission table (assigned/tracked missions)
    // Fetch ALL missions for accurate average calculation
    const { data: userMissions, error: userMissionsError } = await supabase
      .from("user_mission")
      .select(`
        id,
        user_id,
        mission_id,
        status,
        velric_score,
        completed_at,
        started_at,
        created_at,
        missions(title)
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })

    console.log(`[Dashboard Batch] Fetched ${userMissions?.length || 0} missions from user_mission table for user ${userId}`);
    if (userMissions && userMissions.length > 0) {
      console.log(`[Dashboard Batch] V1 missions with scores:`, userMissions.map((m: any) => ({
        id: m.id,
        title: m.missions?.title,
        status: m.status,
        velric_score: m.velric_score,
      })));
    }

    // Fetch V2 missions - fetch ALL missions for accurate average calculation
    // Only get what we need: id, title, status, timestamps
    const { data: v2MissionsData, error: v2Error } = await supabase
      .from('mutated_missions')
      .select('id, title, status, created_at, started_at, completed_at, user_id')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    
    if (v2Error) {
      console.error(`[Dashboard Batch] Error fetching V2 missions:`, v2Error);
    }

    console.log(`[Dashboard Batch] Fetched ${v2MissionsData?.length || 0} V2 missions from mutated_missions for user ${userId}`);
    
    // Batch fetch ALL v2 mission scores from mission_submissions (most efficient approach)
    const v2MissionIds = v2MissionsData?.map((m: any) => m.id) || [];
    let v2SubmissionScores: { [missionId: string]: number } = {};
    
    if (v2MissionIds.length > 0) {
      console.log(`[Dashboard Batch] Fetching scores for ${v2MissionIds.length} V2 missions from mission_submissions...`);
      const { data: allSubmissions, error: submissionsError } = await supabase
        .from('mission_submissions')
        .select('mutated_mission_id, final_score, attempt_number')
        .in('mutated_mission_id', v2MissionIds);
      
      if (submissionsError) {
        console.error(`[Dashboard Batch] Error fetching mission_submissions:`, submissionsError);
      } else {
        console.log(`[Dashboard Batch] Found ${allSubmissions?.length || 0} total submissions for V2 missions`);
        
        // Get latest submission per mission (highest attempt number)
        const latestPerMission = new Map<string, any>();
        (allSubmissions || []).forEach((sub: any) => {
          const existing = latestPerMission.get(sub.mutated_mission_id);
          if (!existing || sub.attempt_number > existing.attempt_number) {
            latestPerMission.set(sub.mutated_mission_id, sub);
          }
        });
        
        // Extract scores
        latestPerMission.forEach((sub, missionId) => {
          if (sub.final_score != null) {
            v2SubmissionScores[missionId] = sub.final_score;
          }
        });
        
        console.log(`[Dashboard Batch] V2 submission scores:`, v2SubmissionScores);
      }
    }
    
    // Transform to MutatedMission format (simplified)
    const v2Missions = (v2MissionsData || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      status: row.status,
      userId: row.user_id,
      createdAt: row.created_at,
      startedAt: row.started_at,
      completedAt: row.completed_at,
    }));
    
    console.log(`[Dashboard Batch] Fetched ${v2Missions?.length || 0} V2 missions for user ${userId}`);

    // Fetch V3 missions (v3_generated_problems) - technical missions under /missions
    const { data: v3MissionsData, error: v3Error } = await supabase
      .from('v3_generated_problems')
      .select('id, user_id, status, challenge_title, challenge_difficulty, starter_code_language, created_at, completed_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(20);

    if (v3Error) {
      console.error(`[Dashboard Batch] Error fetching V3 missions:`, v3Error);
    }
    const v3Missions = (v3MissionsData || []).map((row: any) => ({
      id: row.id,
      title: row.challenge_title,
      status: row.status === 'active' ? 'started' : row.status, // so "Continue" shows for active
      userId: row.user_id,
      createdAt: row.created_at,
      startedAt: null,
      completedAt: row.completed_at,
      language: row.starter_code_language,
      category: 'Coding',
    }));
    console.log(`[Dashboard Batch] Fetched ${v3Missions?.length || 0} V3 missions for user ${userId}`);

    // Format V1 missions from user_mission table
    const formattedV1Missions = (userMissions || []).map((mission: any) => {
      const createdDate = new Date(mission.created_at);
      const completedDate = mission.completed_at ? new Date(mission.completed_at) : null;
      const startedDate = mission.started_at ? new Date(mission.started_at) : null;

      return {
        id: mission.id,
        user_id: mission.user_id,
        mission_id: mission.mission_id,
        title: mission.missions?.title || `Mission ${mission.mission_id}`,
        status: mission.status,
        missionType: 'v1',
        velric_score: mission.velric_score != null ? Math.floor(mission.velric_score * 10) / 10 : null,
        completed_at: mission.completed_at || null,
        started_at: mission.started_at || null,
        created_at: mission.created_at,
      };
    });
    
    console.log(`[Dashboard Batch] Formatted V1 missions:`, {
      count: formattedV1Missions.length,
      missionsWithScores: formattedV1Missions.filter((m: any) => m.velric_score != null).length,
      scores: formattedV1Missions.map((m: any) => ({ title: m.title, velric_score: m.velric_score })),
    });

    // Also fetch newly generated V1 missions directly from missions table (not in user_mission yet)
    // These are missions created in missions table with user_id set
    const { data: generatedV1Missions, error: generatedError } = await supabase
      .from("missions")
      .select("id, title, status, created_at, user_id")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    console.log(`[Dashboard Batch] Fetched ${generatedV1Missions?.length || 0} newly generated V1 missions from missions table for user ${userId}`);
    if (generatedV1Missions && generatedV1Missions.length > 0) {
      console.log(`[Dashboard Batch] Mission statuses: ${generatedV1Missions.map(m => `${m.title}:${m.status}`).join(', ')}`);
    }

    // Get all mission IDs already in user_mission to avoid duplicates
    const userMissionIds = new Set(
      (userMissions || []).map((um: any) => um.mission_id)
    );

    // Filter out missions already in user_mission table
    const newlyGeneratedV1Missions = (generatedV1Missions || [])
      .filter((m: any) => !userMissionIds.has(m.id))
      .map((mission: any) => ({
        id: mission.id,
        user_id: mission.user_id,
        mission_id: mission.id,
        title: mission.title,
        status: mission.status || 'pending',
        missionType: 'v1',
        velric_score: null,
        completed_at: null,
        started_at: null,
        created_at: mission.created_at,
      }));

    console.log(`[Dashboard Batch] Found ${newlyGeneratedV1Missions.length} new V1 missions (not in user_mission)`);

    // Helper function to transform V2 mission status - preserve all valid statuses
    const getV2Status = (status: string) => {
      switch (status) {
        case 'passed':
        case 'failed':
        case 'started':
        case 'graded':
        case 'completed':
        case 'submitted':
        case 'grading_in_progress':
        case 'pending':
          return status; // Keep original status
        default:
          console.warn(`[Dashboard Batch] Unknown V2 status: ${status}, defaulting to 'pending'`);
          return 'pending'; // Only unknown statuses default to pending
      }
    };

    // Format V2 missions - use pre-fetched scores from mission_submissions batch query
    const formattedV2Missions = v2Missions.map((mission) => {
      // Use the score from the batch query instead of fetching individually
      // Round to 1 decimal place
      const velricScore = v2SubmissionScores[mission.id] != null
        ? Math.floor(v2SubmissionScores[mission.id] * 10) / 10
        : null;
      
      console.log(`[Dashboard Batch] V2 mission formatting:`, {
        missionId: mission.id,
        title: mission.title,
        hasScore: velricScore != null,
        velricScore,
      });

      return {
        id: mission.id,
        user_id: mission.userId,
        mission_id: mission.id,
        title: mission.title,
        status: getV2Status(mission.status),
        missionType: 'v2',
        velric_score: velricScore,
        completed_at: mission.completedAt || null,
        started_at: mission.startedAt || null,
        created_at: mission.createdAt,
      };
    });

    // Format V3 missions (technical missions under /missions)
    const formattedV3Missions = v3Missions.map((mission: any) => ({
      id: mission.id,
      user_id: mission.userId,
      mission_id: mission.id,
      title: mission.title,
      status: mission.status === 'active' ? 'started' : mission.status,
      missionType: 'v3',
      velric_score: null,
      completed_at: mission.completedAt || null,
      started_at: mission.status === 'active' ? mission.created_at : null,
      created_at: mission.createdAt,
      language: mission.language || null,
      category: mission.category || null,
    }));

    // Combine all missions with comprehensive deduplication:
    // 1. Deduplicate by mission_id (prevent same mission appearing twice)
    // 2. Deduplicate by title (prevent duplicate-titled missions appearing)
    const seenMissionIds = new Set<string>();
    const seenTitles = new Map<string, any>(); // Track titles and keep most recent
    const allMissions: any[] = [];

    // Process all missions, checking for both ID and title duplicates
    [...formattedV1Missions, ...newlyGeneratedV1Missions, ...formattedV2Missions, ...formattedV3Missions].forEach(mission => {
      const missionId = mission.mission_id || mission.id;
      const title = mission.title?.trim();

      // Skip if exact ID duplicate
      if (seenMissionIds.has(missionId)) {
        console.log(`[Dashboard Batch] Skipping duplicate mission ID: ${missionId}`);
        return;
      }

      // Check for title duplicate - keep most recent only
      if (title && seenTitles.has(title)) {
        const existingMission = seenTitles.get(title);
        const existingDate = new Date(existingMission.created_at).getTime();
        const currentDate = new Date(mission.created_at).getTime();
        
        // Priority: missions with scores > missions without scores, then by date
        const existingHasScore = existingMission.velric_score != null && existingMission.velric_score > 0;
        const currentHasScore = mission.velric_score != null && mission.velric_score > 0;

        // If one has a score and the other doesn't, keep the one with the score
        if (currentHasScore && !existingHasScore) {
          // New mission has score, existing doesn't - replace
          const index = allMissions.findIndex(m => (m.mission_id || m.id) === (existingMission.mission_id || existingMission.id));
          if (index !== -1) {
            console.log(`[Dashboard Batch] Replacing mission without score "${title}" (ID ${existingMission.mission_id}) with mission WITH SCORE (ID ${missionId}, score: ${mission.velric_score})`);
            allMissions.splice(index, 1);
            seenMissionIds.delete(existingMission.mission_id || existingMission.id);
          }
          seenMissionIds.add(missionId);
          seenTitles.set(title, mission);
          allMissions.push(mission);
          return;
        } else if (!currentHasScore && existingHasScore) {
          // Existing mission has score, new one doesn't - skip new one
          console.log(`[Dashboard Batch] Skipping mission without score "${title}" (ID ${missionId}), keeping existing mission WITH SCORE (ID ${existingMission.mission_id}, score: ${existingMission.velric_score})`);
          return;
        }

        // Both have scores or both don't have scores - keep most recent by date
        if (currentDate > existingDate) {
          // Remove old mission from allMissions array
          const index = allMissions.findIndex(m => (m.mission_id || m.id) === (existingMission.mission_id || existingMission.id));
          if (index !== -1) {
            console.log(`[Dashboard Batch] Replacing older duplicate title "${title}" (ID ${existingMission.mission_id}) with newer (ID ${missionId})`);
            allMissions.splice(index, 1);
            seenMissionIds.delete(existingMission.mission_id || existingMission.id);
          }
          // Add new mission
          seenMissionIds.add(missionId);
          seenTitles.set(title, mission);
          allMissions.push(mission);
        } else {
          // Current is older, skip it (keep existing newer one)
          console.log(`[Dashboard Batch] Skipping older duplicate title "${title}" (ID ${missionId})`);
        }
        return;
      }

      // New unique mission (by both ID and title)
      seenMissionIds.add(missionId);
      if (title) {
        seenTitles.set(title, mission);
      }
      allMissions.push(mission);
    });

    // Sort by created_at descending (most recent first)
    allMissions.sort((a, b) => {
      const dateA = new Date(a.created_at).getTime();
      const dateB = new Date(b.created_at).getTime();
      return dateB - dateA;
    });

    console.log(`[Dashboard Batch] Total missions combined: ${allMissions.length}`);
    console.log(`[Dashboard Batch] Mission statuses: ${allMissions.map(m => m.status).join(', ')}`);
    
    // Log all missions with their scores for debugging
    console.log(`[Dashboard Batch] All missions breakdown:`, {
      totalMissions: allMissions.length,
      v1Missions: allMissions.filter(m => m.missionType === 'v1').length,
      v2Missions: allMissions.filter(m => m.missionType === 'v2').length,
      missionsWithScores: allMissions.filter((m: any) => m.velric_score != null).length,
      missionsWithNonZeroScores: allMissions.filter((m: any) => m.velric_score != null && m.velric_score > 0).length,
      missionDetails: allMissions.map((m: any) => ({
        id: m.id,
        title: m.title,
        type: m.missionType,
        status: m.status,
        velric_score: m.velric_score,
      })),
    });

    // Calculate average Velric score from missions with scores only
    // Only average missions that actually have velric_score values
    const allScores = allMissions
      .filter((m: any) => m.velric_score != null)
      .map((m: any) => m.velric_score);
    
    const averageVelricScore = allScores.length > 0
      ? Math.floor((allScores.reduce((sum: number, score: number) => sum + score, 0) / allScores.length) * 10) / 10
      : undefined;
    
    console.log(`[Dashboard Batch] Analytics missions score calculation:`, {
      totalMissions: allMissions.length,
      missionsWithScores: allScores.length,
      allScores: allScores,
      averageVelricScore: averageVelricScore,
    });
    
    if (averageVelricScore !== undefined) {
      console.log(`[Dashboard Batch] Calculated average velric score from ${allScores.length} missions: ${averageVelricScore}`);
    } else {
      console.warn(`[Dashboard Batch] No valid scores found across all ${allMissions.length} missions`);
    }

    // Limit results for display (only for UI list, not for average calculation)
    const missions = allMissions.slice(0, limit);

    // Get last activity
    const lastActivityAt = allMissions.length > 0
      ? allMissions[0].created_at
      : undefined;

    console.log(`[Dashboard Batch] Returning analytics: ${missions.length} missions (limited from ${allMissions.length} total), statuses: ${missions.map(m => m.status).join(', ')}`);

    return {
      missions,
      averageVelricScore,
      lastActivityAt,
    };
  } catch (error) {
    console.error("[Dashboard Batch] Error fetching analytics:", error);
    return {
      missions: [],
      averageVelricScore: undefined,
      lastActivityAt: undefined,
    };
  }
}

/**
 * Calculate percentile (similar to /api/user/percentile)
 */
async function calculatePercentile(
  supabase: ReturnType<typeof getPooledSupabaseClient>,
  userId: string
): Promise<{
  percentile: number;
  topGroup: string;
  userScore: number | null;
  totalUsers: number;
  rank: number;
} | null> {
  try {
    // Fetch user's overall_velric_score
    const { data: userStats } = await supabase
      .from("user_stats")
      .select("overall_velric_score")
      .eq("user_id", userId)
      .single();

    const userScore = userStats?.overall_velric_score !== null &&
      userStats?.overall_velric_score !== undefined
      ? parseFloat(userStats.overall_velric_score.toString())
      : null;

    // Fetch all user scores
    const { data: allStats } = await supabase
      .from("user_stats")
      .select("overall_velric_score");

    let allScores: (number | null)[] = (allStats || []).map((stat: any) => {
      const score = stat.overall_velric_score !== null && stat.overall_velric_score !== undefined
        ? parseFloat(stat.overall_velric_score.toString())
        : null;
      return isNaN(score as number) ? null : score;
    });

    // If not enough data, try user_mission table
    if (allScores.length < 10) {
      const { data: allMissions } = await supabase
        .from("user_mission")
        .select("user_id, velric_score")
        .not("velric_score", "is", null);

      if (allMissions && allMissions.length > 0) {
        const userScoreMap = new Map<string, number[]>();
        allMissions.forEach((mission: any) => {
          const score = typeof mission.velric_score === "number"
            ? mission.velric_score
            : parseFloat(mission.velric_score);
          if (!isNaN(score)) {
            const existing = userScoreMap.get(mission.user_id) || [];
            existing.push(score);
            userScoreMap.set(mission.user_id, existing);
          }
        });

        const missionBasedScores: number[] = [];
        userScoreMap.forEach((scores) => {
          const average = scores.reduce((sum, score) => sum + score, 0) / scores.length;
          missionBasedScores.push(Math.round(average * 10) / 10);
        });

        const statsScores = allScores.filter((score): score is number => score !== null);
        allScores = [...statsScores, ...missionBasedScores];
      }
    }

    // Calculate percentile
    const validScores = allScores
      .filter((score): score is number => score !== null && score !== undefined)
      .sort((a, b) => b - a);

    const totalUsers = validScores.length;
    if (totalUsers === 0) {
      return null;
    }

    if (userScore === null || userScore === undefined) {
      return {
        percentile: 0,
        topGroup: "Not ranked",
        userScore: null,
        totalUsers,
        rank: totalUsers + 1,
      };
    }

    const usersWithHigherScore = validScores.filter((score) => score > userScore).length;
    const rank = usersWithHigherScore + 1;
    const percentile = Math.round(((totalUsers - usersWithHigherScore) / totalUsers) * 100);

    // Determine top group
    let topGroup = "Not ranked";
    if (rank === 1) topGroup = "Top 1";
    else if (rank <= 5) topGroup = "Top 5";
    else if (rank <= 10) topGroup = "Top 10";
    else if (rank <= 25) topGroup = "Top 25";
    else if (rank <= 50) topGroup = "Top 50";
    else if (rank <= 100) topGroup = "Top 100";
    else if (rank <= 500) topGroup = "Top 500";
    else if (rank <= 1000) topGroup = "Top 1000";
    else topGroup = "Top 1000+";

    return {
      percentile,
      topGroup,
      userScore,
      totalUsers,
      rank,
    };
  } catch (error) {
    console.error("[Dashboard Batch] Error calculating percentile:", error);
    return null;
  }
}

