import type { NextApiRequest, NextApiResponse } from "next";
import { generateMissionNumber } from "@/utils/missionNumber";
import { withAuth } from "@/lib/apiAuth";
import { getMutatedMissionsByUser } from "@/lib/mutatedMissionClient";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { cacheAside, CACHE_TTL, cacheValidators } from "@/lib/cache";

type Data = {
  success: boolean;
  missions?: any[];
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
};

/**
 * GET /api/analytics
 * Returns the authenticated user's mission analytics based on the token
 * No userId parameter needed - user is identified from the token
 * 
 * Headers:
 *   Authorization: Bearer <token>
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<Data>
) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  try {
    // Authenticate using token
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const supabaseClient = getPooledSupabaseClient();

    // Parse pagination from query params
    const page = parseInt((req.query.page as string) || '1', 10);
    const limit = parseInt((req.query.limit as string) || '10', 10);
    const offset = (page - 1) * limit;

    // Use cache-aside pattern for analytics (2 min TTL - analytics change frequently)
    const cacheKey = `${user.id}:${page}:${limit}`;
    const analyticsData = await cacheAside(
      'analytics',
      cacheKey,
      async () => {
        // Fetch V1 missions (user_mission table)
    const { data: userMissions, error: v1Error } = await supabaseClient
      .from("user_mission")
      .select(`
        *,
        missions(title)
      `)
      .eq("user_id", user.id);

    if (v1Error) {
      console.error("[Analytics API] Error fetching V1 missions:", v1Error);
    }

    // Fetch V2 missions (mutated_missions table)
    const v2Missions = await getMutatedMissionsByUser(user.id);

    // Fetch V3 missions (v3_generated_problems)
    const { data: v3Rows, error: v3Error } = await supabaseClient
      .from('v3_generated_problems')
      .select('id, user_id, status, challenge_title, challenge_difficulty, starter_code_language, created_at, completed_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (v3Error) {
      console.error('[Analytics API] Error fetching V3 missions:', v3Error);
    }
    const v3MissionsList = v3Rows || [];

    // Format V1 missions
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
        submission_text: mission.submission_text || null,
        task_two: mission.task_two || null,
        task_three: mission.task_three || null,
        task_four: mission.task_four || null,
        grade: mission.grade || null,
        feedback: mission.feedback || null,
        feedback_text: mission.feedback_text || null,
        summary: mission.summary || null,
        letter_grade: mission.letter_grade || null,
        velric_score: mission.velric_score !== null && mission.velric_score !== undefined ? mission.velric_score : null,
        grades: mission.grades || null,
        rubric: mission.rubric || null,
        positive_templates: mission.positive_templates || null,
        improvement_templates: mission.improvement_templates || null,
        tab_switch_count: mission.tab_switch_count || 0,
        started_at: mission.started_at || null,
        completed_at: mission.completed_at || null,
        created_at: mission.created_at,
        created_date: createdDate.toLocaleDateString(),
        created_time: createdDate.toLocaleTimeString(),
        completed_date: completedDate ? completedDate.toLocaleDateString() : null,
        completed_time: completedDate ? completedDate.toLocaleTimeString() : null,
        started_date: startedDate ? startedDate.toLocaleDateString() : null,
        started_time: startedDate ? startedDate.toLocaleTimeString() : null,
      };
    });

    // Format V2 missions - fetch latest submission for scores
    const formattedV2Missions = await Promise.all(v2Missions.map(async (mission) => {
      const createdDate = new Date(mission.createdAt);
      const completedDate = mission.completedAt ? new Date(mission.completedAt) : null;
      const startedDate = mission.startedAt ? new Date(mission.startedAt) : null;

      // Get latest submission for V2 missions to get scores and feedback
      let latestSubmission = null;
      try {
        const { getLatestSubmission } = await import('@/lib/mutatedMissionClient');
        latestSubmission = await getLatestSubmission(mission.id);
      } catch (error) {
        console.error(`[Analytics API] Error fetching submission for mission ${mission.id}:`, error);
      }

      return {
        id: mission.id,
        user_id: mission.userId,
        mission_id: mission.id,
        title: mission.title,
        status: mission.status === 'passed' ? 'passed' : mission.status === 'failed' ? 'failed' : mission.status === 'started' ? 'started' : 'pending',
        missionType: 'v2',
        submission_text: latestSubmission?.submitted_code || null,
        grade: latestSubmission?.final_score ? Math.round(latestSubmission.final_score) : null,
        feedback: latestSubmission?.ai_feedback || null,
        feedback_text: latestSubmission?.ai_feedback || null,
        summary: null,
        letter_grade: latestSubmission?.letter_grade || null,
        // final_score is already on 0-10 scale, no division needed
        velric_score: latestSubmission && latestSubmission.final_score != null ? latestSubmission.final_score : null,
        final_score: latestSubmission?.final_score || null,
        grades: latestSubmission?.ai_analysis || null,
        rubric: null,
        positive_templates: null,
        improvement_templates: null,
        tab_switch_count: latestSubmission?.tab_switch_count || 0,
        attempt_count: mission.attemptCount || 0,
        started_at: mission.startedAt || null,
        completed_at: mission.completedAt || null,
        created_at: mission.createdAt,
        created_date: createdDate.toLocaleDateString(),
        created_time: createdDate.toLocaleTimeString(),
        completed_date: completedDate ? completedDate.toLocaleDateString() : null,
        completed_time: completedDate ? completedDate.toLocaleTimeString() : null,
        started_date: startedDate ? startedDate.toLocaleDateString() : null,
        started_time: startedDate ? startedDate.toLocaleTimeString() : null,
        language: mission.language || null,
        category: mission.category || null,
      };
    }));

    // Format V3 missions - fetch latest submission per mission for grade
    const formattedV3Missions = await Promise.all(v3MissionsList.map(async (mission: any) => {
      const createdDate = new Date(mission.created_at);
      const completedDate = mission.completed_at ? new Date(mission.completed_at) : null;
      let latestSubmission = null;
      const { data: sub } = await supabaseClient
        .from('v3_submissions')
        .select('*')
        .eq('mission_id', mission.id)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      latestSubmission = sub ?? null;
      const status = mission.status === 'active' ? 'started' : mission.status;
      return {
        id: mission.id,
        user_id: mission.user_id,
        mission_id: mission.id,
        title: mission.challenge_title,
        status: status === 'passed' ? 'passed' : status === 'failed' ? 'failed' : status === 'completed' ? 'completed' : status,
        missionType: 'v3',
        submission_text: latestSubmission?.submitted_code || null,
        grade: latestSubmission?.final_score != null ? Math.round(latestSubmission.final_score) : null,
        feedback: latestSubmission?.feedback || null,
        feedback_text: latestSubmission?.feedback || null,
        summary: latestSubmission?.summary || null,
        letter_grade: latestSubmission?.letter_grade || null,
        velric_score: latestSubmission?.final_score != null ? (latestSubmission.final_score / 10).toFixed(1) : null,
        final_score: latestSubmission?.final_score ?? null,
        grades: latestSubmission?.grades != null
          ? { ...latestSubmission.grades, strengths: latestSubmission.strengths, improvements: latestSubmission.improvements }
          : null,
        rubric: null,
        positive_templates: null,
        improvement_templates: null,
        tab_switch_count: latestSubmission?.tab_switch_count ?? 0,
        attempt_count: latestSubmission?.attempt_number ?? 0,
        started_at: null,
        completed_at: mission.completed_at || null,
        created_at: mission.created_at,
        created_date: createdDate.toLocaleDateString(),
        created_time: createdDate.toLocaleTimeString(),
        completed_date: completedDate ? completedDate.toLocaleDateString() : null,
        completed_time: completedDate ? completedDate.toLocaleTimeString() : null,
        started_date: null,
        started_time: null,
        language: mission.starter_code_language || null,
        category: 'Coding',
      };
    }));

    // Combine and sort all missions by created_at (newest first)
    const allMissions = [...formattedV1Missions, ...formattedV2Missions, ...formattedV3Missions].sort((a, b) => {
      const dateA = new Date(a.created_at).getTime();
      const dateB = new Date(b.created_at).getTime();
      return dateB - dateA;
    });

    // Get total count
    const total = allMissions.length;

    // Apply pagination
    const paginatedMissions = allMissions.slice(offset, offset + limit);

        // Calculate pagination info
        const totalPages = Math.ceil(total / limit);
        const hasNext = page < totalPages;
        const hasPrev = page > 1;

        return {
          missions: paginatedMissions,
          pagination: {
            page,
            limit,
            total,
            totalPages,
            hasNext,
            hasPrev,
          },
        };
      },
      CACHE_TTL.DASHBOARD_ANALYTICS, // 2 minutes TTL
      {
        // Validate cached data has missions array - if not, refetch from DB
        validator: cacheValidators.isValidAnalytics,
      }
    );

    return res.status(200).json({
      success: true,
      missions: analyticsData.missions,
      pagination: analyticsData.pagination,
    });
  } catch (err: any) {
    console.error("[Analytics API] Unexpected error:", err);
    return res
      .status(500)
      .json({ success: false, error: err.message || "Server error" });
  }
}

