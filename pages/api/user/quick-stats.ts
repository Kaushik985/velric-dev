import type { NextApiRequest, NextApiResponse } from "next";
import { calculateScoreGrowth } from "@/lib/stats/scoreGrowth";
import { withAuth } from "@/lib/apiAuth";
import { cacheAside, CACHE_TTL, cacheValidators } from "@/lib/cache";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

type QuickStatsResponse =
  | {
      success: true;
      stats: {
        scoreGrowth: {
          currentAverage: number;
          previousAverage: number;
          growthPercentage: number;
          hasBaseline: boolean;
          samples: {
            current: number;
            previous: number;
          };
        };
        profileCompleteness: {
          percentage: number;
          completedSteps: number;
          totalSteps: number;
          pendingSteps: string[];
        };
        profileViews: {
          count: number;
        };
      };
    }
  | {
      success: false;
      error: string;
    };

const TOTAL_SURVEY_STEPS = 7;
const SURVEY_TABLE = "survey_responses";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<QuickStatsResponse>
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
      // Error response already sent by withAuth
      return;
    }

    const supabase = getPooledSupabaseClient();

    // Use cache-aside pattern for quick stats (short TTL since these change frequently)
    const stats = await cacheAside(
      'quick-stats',
      user.id,
      async () => {
        const [scoreGrowth, profileCompleteness, profileViews] = await Promise.all([
          calculateScoreGrowth(supabase, user.id),
          calculateProfileCompleteness(supabase, user.id),
          calculateProfileViews(supabase, user.id),
        ]);

        return {
          scoreGrowth,
          profileCompleteness,
          profileViews,
        };
      },
      CACHE_TTL.QUICK_STATS, // 5 minutes TTL (increased from 1 min for better cache hit rate)
      {
        // Validate cached data has required structure - if not, refetch from DB
        validator: cacheValidators.isValidQuickStats,
      }
    );

    return res.status(200).json({
      success: true,
      stats,
    });
  } catch (err: any) {
    console.error("[Quick Stats API] Unexpected error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}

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

async function calculateProfileViews(
  supabase: ReturnType<typeof getPooledSupabaseClient>,
  userId: string
) {
  // Get the start of the current month
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const { count, error } = await supabase
    .from("profile_views")
    .select("*", { count: "exact", head: true })
    .eq("viewed_user_id", userId)
    .gte("viewed_at", startOfMonth.toISOString());

  if (error) {
    console.error("[Quick Stats API] Error counting profile views:", error);
    return { count: 0 };
  }

  return { count: count || 0 };
}


