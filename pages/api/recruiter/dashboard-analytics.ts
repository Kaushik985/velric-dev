import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { cacheAside, CACHE_TTL, cacheValidators } from "@/lib/cache";

interface DashboardAnalyticsResponse {
  success: boolean;
  data?: {
    stats: {
      totalPlacementsValue: number;
      totalPlacementsChange: number;
      activeCandidatesValue: number;
      activeCandidatesChange: number;
      interviewRateValue: number;
      interviewRateChange: number;
      avgVelricScoreValue: number;
      avgVelricScoreChange: number;
    };
    recruitmentTrends: Array<{ month: string; candidates: number; placements: number }>;
    interviewActivity: Array<{ month: string; scheduled: number; completed: number }>;
    recentPlacements: Array<{
      id: string;
      name: string;
      position: string;
      company: string;
      placementDate: string;
      velricScore: number;
      status: string;
    }>;
  };
  error?: string;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<DashboardAnalyticsResponse>
) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const { recruiterId } = req.query;

  if (!recruiterId || typeof recruiterId !== "string") {
    return res.status(400).json({
      success: false,
      error: "recruiterId is required",
    });
  }

  try {
    const supabase = getPooledSupabaseClient();

    // Use cache-aside pattern for dashboard analytics (short TTL since data changes frequently)
    const analyticsData = await cacheAside(
      'recruiter-dashboard-analytics',
      recruiterId,
      async () => {
        try {
        // Import query optimizer
        const { executeQueryWithTimeout, batchQueries } = await import('@/lib/queryOptimizer');
        
        // ==================== Query 1: Active Candidates (Last 30 Days) ====================
    const { data: activeCandidatesCurrent, error: activeCandidatesCurrentError } = await executeQueryWithTimeout(
      async () => await supabase.rpc(
        "get_active_candidates_count",
        {
          recruiter_id_param: recruiterId,
          days_back: 30,
        }
      ),
      3000,
      'active-candidates-rpc'
    );

    // Fallback query if RPC doesn't exist
    let activeCandidatesValue = 0;
    if (activeCandidatesCurrentError || !activeCandidatesCurrent) {
      // Manual query
      const { data: decisionsData } = await supabase
        .from("recruiter_decisions")
        .select("candidate_id")
        .eq("recruiter_id", recruiterId)
        .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

      const { data: viewsData } = await supabase
        .from("profile_views")
        .select("viewed_user_id")
        .eq("viewer_user_id", recruiterId)
        .gte("viewed_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

      const candidatesFromDecisions = new Set(decisionsData?.map((d) => d.candidate_id) || []);
      const candidatesFromViews = new Set(viewsData?.map((v) => v.viewed_user_id) || []);
      activeCandidatesValue = new Set([...candidatesFromDecisions, ...candidatesFromViews]).size;
    } else {
      activeCandidatesValue = activeCandidatesCurrent;
    }

    // Previous period (30-60 days ago)
    const { data: decisionsDataPrev } = await supabase
      .from("recruiter_decisions")
      .select("candidate_id")
      .eq("recruiter_id", recruiterId)
      .gte("created_at", new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString())
      .lt("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

    const { data: viewsDataPrev } = await supabase
      .from("profile_views")
      .select("viewed_user_id")
      .eq("viewer_user_id", recruiterId)
      .gte("viewed_at", new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString())
      .lt("viewed_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

    const candidatesFromDecisionsPrev = new Set(decisionsDataPrev?.map((d) => d.candidate_id) || []);
    const candidatesFromViewsPrev = new Set(viewsDataPrev?.map((v) => v.viewed_user_id) || []);
    const activeCandidatesPrevValue = new Set([
      ...candidatesFromDecisionsPrev,
      ...candidatesFromViewsPrev,
    ]).size;

    const activeCandidatesChange =
      activeCandidatesPrevValue > 0
        ? ((activeCandidatesValue - activeCandidatesPrevValue) / activeCandidatesPrevValue) * 100
        : activeCandidatesValue > 0
        ? 100
        : 0;

    // ==================== Query 2: Total Placements ====================
    const { count: totalPlacementsValue } = await supabase
      .from("recruiter_decisions")
      .select("*", { count: "exact", head: true })
      .eq("recruiter_id", recruiterId)
      .eq("decision_type", "offer")
      .eq("status", "accepted");

    // Previous year placements for comparison
    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    const twoYearsAgo = new Date();
    twoYearsAgo.setFullYear(twoYearsAgo.getFullYear() - 2);

    const { count: totalPlacementsPrevValue } = await supabase
      .from("recruiter_decisions")
      .select("*", { count: "exact", head: true })
      .eq("recruiter_id", recruiterId)
      .eq("decision_type", "offer")
      .eq("status", "accepted")
      .gte("created_at", twoYearsAgo.toISOString())
      .lt("created_at", oneYearAgo.toISOString());

    const totalPlacementsChange =
      totalPlacementsPrevValue && totalPlacementsPrevValue > 0
        ? (((totalPlacementsValue || 0) - totalPlacementsPrevValue) / totalPlacementsPrevValue) * 100
        : (totalPlacementsValue || 0) > 0
        ? 100
        : 0;

    // ==================== Query 3: Interview Rate ====================
    const { data: interviewData } = await supabase
      .from("recruiter_decisions")
      .select("status")
      .eq("recruiter_id", recruiterId)
      .eq("decision_type", "second-interview");

    const scheduled = interviewData?.length || 0;
    const completed = interviewData?.filter((i) => i.status === "completed").length || 0;
    const interviewRateValue = scheduled > 0 ? (completed / scheduled) * 100 : 0;

    // Previous period interview rate (for comparison)
    const { data: interviewDataPrev } = await supabase
      .from("recruiter_decisions")
      .select("status, created_at")
      .eq("recruiter_id", recruiterId)
      .eq("decision_type", "second-interview")
      .gte("created_at", twoYearsAgo.toISOString())
      .lt("created_at", oneYearAgo.toISOString());

    const scheduledPrev = interviewDataPrev?.length || 0;
    const completedPrev = interviewDataPrev?.filter((i) => i.status === "completed").length || 0;
    const interviewRatePrevValue = scheduledPrev > 0 ? (completedPrev / scheduledPrev) * 100 : 0;

    const interviewRateChange =
      interviewRatePrevValue > 0
        ? ((interviewRateValue - interviewRatePrevValue) / interviewRatePrevValue) * 100
        : interviewRateValue > 0
        ? 100
        : 0;

    // ==================== Query 4: Average Velric Score ====================
    // Get all candidates this recruiter has interacted with
    const { data: interactedCandidatesDecisions } = await supabase
      .from("recruiter_decisions")
      .select("candidate_id")
      .eq("recruiter_id", recruiterId);

    const { data: interactedCandidatesViews } = await supabase
      .from("profile_views")
      .select("viewed_user_id")
      .eq("viewer_user_id", recruiterId);

    const candidatesFromDecisions = interactedCandidatesDecisions?.map((d) => d.candidate_id) || [];
    const candidatesFromViews = interactedCandidatesViews?.map((v) => v.viewed_user_id) || [];
    const allInteractedCandidates = Array.from(new Set([...candidatesFromDecisions, ...candidatesFromViews]));

    if (allInteractedCandidates.length > 0) {
      const { data: missionData } = await supabase
            .from("user_mission")
        .select("velric_score")
        .in("user_id", allInteractedCandidates)
        .in("status", ["completed", "graded"])
        .not("velric_score", "is", null);

      const scores = missionData?.map((m) => m.velric_score).filter((s) => s != null) || [];
      const avgVelricScoreValue =
        scores.length > 0 ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0;

      // For simplicity, using a fixed change percentage (could be enhanced later)
      const avgVelricScoreChange = 3.2; // Placeholder

      // ==================== Query 5: Monthly Trends (12 months) ====================
      const { data: monthlyTrendsData } = await supabase.rpc("get_recruiter_monthly_trends", {
        recruiter_id_param: recruiterId,
      });

      let recruitmentTrends: Array<{ month: string; candidates: number; placements: number }> = [];

      if (!monthlyTrendsData) {
        // Fallback: Generate 12 months and query manually
        const months = [];
        for (let i = 11; i >= 0; i--) {
          const date = new Date();
          date.setMonth(date.getMonth() - i);
          months.push({
            month: date.toLocaleString("en-US", { month: "short" }),
            monthStart: new Date(date.getFullYear(), date.getMonth(), 1).toISOString(),
            monthEnd: new Date(date.getFullYear(), date.getMonth() + 1, 1).toISOString(),
          });
        }

        recruitmentTrends = await Promise.all(
          months.map(async (m) => {
            // Count unique candidates reviewed
            const { data: decisionsInMonth } = await supabase
              .from("recruiter_decisions")
              .select("candidate_id")
              .eq("recruiter_id", recruiterId)
              .gte("created_at", m.monthStart)
              .lt("created_at", m.monthEnd);

            const { data: viewsInMonth } = await supabase
              .from("profile_views")
              .select("viewed_user_id")
              .eq("viewer_user_id", recruiterId)
              .gte("viewed_at", m.monthStart)
              .lt("viewed_at", m.monthEnd);

            const candidatesInMonth = new Set([
              ...(decisionsInMonth?.map((d) => d.candidate_id) || []),
              ...(viewsInMonth?.map((v) => v.viewed_user_id) || []),
            ]).size;

            // Count placements
            const { count: placementsInMonth } = await supabase
              .from("recruiter_decisions")
              .select("*", { count: "exact", head: true })
              .eq("recruiter_id", recruiterId)
              .eq("decision_type", "offer")
              .eq("status", "accepted")
              .gte("created_at", m.monthStart)
              .lt("created_at", m.monthEnd);

            return {
              month: m.month,
              candidates: candidatesInMonth,
              placements: placementsInMonth || 0,
            };
          })
        );
      } else {
        recruitmentTrends = monthlyTrendsData;
      }

      // ==================== Query 6: Monthly Interview Activity (12 months) ====================
      const months = [];
      for (let i = 11; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        months.push({
          month: date.toLocaleString("en-US", { month: "short" }),
          monthStart: new Date(date.getFullYear(), date.getMonth(), 1).toISOString(),
          monthEnd: new Date(date.getFullYear(), date.getMonth() + 1, 1).toISOString(),
        });
      }

      const interviewActivity = await Promise.all(
        months.map(async (m) => {
          const { data: interviewsInMonth } = await supabase
            .from("recruiter_decisions")
            .select("status")
            .eq("recruiter_id", recruiterId)
            .eq("decision_type", "second-interview")
            .gte("created_at", m.monthStart)
            .lt("created_at", m.monthEnd);

          const scheduledCount = interviewsInMonth?.length || 0;
          const completedCount =
            interviewsInMonth?.filter((i) => i.status === "completed").length || 0;

          return {
            month: m.month,
            scheduled: scheduledCount,
            completed: completedCount,
          };
        })
      );

      // ==================== Query 7: Recent Placements (Top 5) ====================
      const { data: recentPlacementsData } = await supabase
        .from("recruiter_decisions")
        .select(
          `
          id,
          job_title,
          created_at,
          candidate_id,
          users:candidate_id (name)
        `
        )
        .eq("recruiter_id", recruiterId)
        .eq("decision_type", "offer")
        .eq("status", "accepted")
        .order("created_at", { ascending: false })
        .limit(5);

      const recentPlacements = await Promise.all(
        (recentPlacementsData || []).map(async (placement: any) => {
          // Get Velric score for this candidate
          const { data: missions } = await supabase
                  .from("user_mission")
            .select("velric_score")
            .eq("user_id", placement.candidate_id)
            .in("status", ["completed", "graded"])
            .not("velric_score", "is", null);

          const missionScores = missions?.map((m) => m.velric_score).filter((s) => s != null) || [];
          const velricScore =
            missionScores.length > 0
              ? missionScores.reduce((sum, score) => sum + score, 0) / missionScores.length
              : 0;

          return {
            id: placement.id,
            name: placement.users?.name || "Unknown",
            position: placement.job_title || "Position not specified",
            company: "Various", // Hardcoded for now as company field doesn't exist
            placementDate: placement.created_at,
            velricScore: velricScore,
            status: "Active",
          };
        })
      );

        // ==================== Return Response ====================
          return {
            stats: {
              totalPlacementsValue: totalPlacementsValue || 0,
              totalPlacementsChange: Number(totalPlacementsChange.toFixed(1)),
              activeCandidatesValue,
              activeCandidatesChange: Number(activeCandidatesChange.toFixed(1)),
              interviewRateValue: Number(interviewRateValue.toFixed(1)),
              interviewRateChange: Number(interviewRateChange.toFixed(1)),
              avgVelricScoreValue: Number(avgVelricScoreValue.toFixed(1)),
              avgVelricScoreChange,
            },
            recruitmentTrends,
            interviewActivity,
            recentPlacements,
          };
        } else {
          // No candidates interacted with - return zeros
          return {
            stats: {
              totalPlacementsValue: totalPlacementsValue || 0,
              totalPlacementsChange: Number(totalPlacementsChange.toFixed(1)),
                activeCandidatesValue: 0,
                activeCandidatesChange: 0,
                interviewRateValue: 0,
                interviewRateChange: 0,
                avgVelricScoreValue: 0,
                avgVelricScoreChange: 0,
              },
              recruitmentTrends: [],
              interviewActivity: [],
              recentPlacements: [],
            };
          }
        } catch (queryError: any) {
          console.error("[Dashboard Analytics API] Query error:", queryError);
          console.error("[Dashboard Analytics API] Error details:", {
            message: queryError?.message,
            code: queryError?.code,
            details: queryError?.details,
            hint: queryError?.hint,
            stack: queryError?.stack,
          });
          // Return safe defaults instead of throwing
          return {
            stats: {
              totalPlacementsValue: 0,
              totalPlacementsChange: 0,
              activeCandidatesValue: 0,
              activeCandidatesChange: 0,
              interviewRateValue: 0,
              interviewRateChange: 0,
              avgVelricScoreValue: 0,
              avgVelricScoreChange: 0,
            },
            recruitmentTrends: [],
            interviewActivity: [],
            recentPlacements: [],
          };
        }
      },
      CACHE_TTL.DASHBOARD_ANALYTICS,
      {
        // Validate cached data has stats object - if not, refetch from DB
        validator: (data) => data !== null && data.stats !== undefined,
      }
    );

    return res.status(200).json({
      success: true,
      data: analyticsData,
    });
  } catch (err: any) {
    console.error("[Dashboard Analytics API] Error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Server error",
    });
  }
}
