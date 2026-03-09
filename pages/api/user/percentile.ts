import type { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

type PercentileResponse =
  | {
      success: true;
      percentile: number;
      topGroup: string;
      userScore: number | null;
      totalUsers: number;
      rank: number;
    }
  | {
      success: false;
      error: string;
    };

/**
 * Calculate percentile and determine top group
 * Percentile formula: (number of users with lower score / total users) * 100
 */
function calculatePercentile(
  userScore: number | null,
  allScores: (number | null)[]
): {
  percentile: number;
  rank: number;
  totalUsers: number;
} {
  // Filter out null scores and sort in descending order
  const validScores = allScores
    .filter((score): score is number => score !== null && score !== undefined)
    .sort((a, b) => b - a); // Sort descending (highest first)

  const totalUsers = validScores.length;

  if (totalUsers === 0) {
    return {
      percentile: 0,
      rank: 0,
      totalUsers: 0,
    };
  }

  // If user has no score, they're at the bottom
  if (userScore === null || userScore === undefined) {
    return {
      percentile: 0,
      rank: totalUsers + 1,
      totalUsers,
    };
  }

  // Count how many users have a higher score (better rank)
  const usersWithHigherScore = validScores.filter(
    (score) => score > userScore
  ).length;

  // Rank is 1-indexed (1 = best)
  const rank = usersWithHigherScore + 1;

  // Calculate percentile: percentage of users with lower or equal score
  // Higher percentile = better performance
  const percentile = Math.round(
    ((totalUsers - usersWithHigherScore) / totalUsers) * 100
  );

  return {
    percentile,
    rank,
    totalUsers,
  };
}

/**
 * Determine top group based on rank
 */
function getTopGroup(rank: number, totalUsers: number): string {
  if (rank === 0 || totalUsers === 0) {
    return "Not ranked";
  }

  if (rank <= 10) {
    return "Top 10";
  } else if (rank <= 25) {
    return "Top 25";
  } else if (rank <= 50) {
    return "Top 50";
  } else if (rank <= 100) {
    return "Top 100";
  } else if (rank <= 250) {
    return "Top 250";
  } else if (rank <= 500) {
    return "Top 500";
  } else {
    return "Top 1000+";
  }
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<PercentileResponse>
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

    // Fetch user's overall_velric_score from user_stats table
    const { data: userStats, error: userStatsError } = await supabase
      .from("user_stats")
      .select("overall_velric_score")
      .eq("user_id", user.id)
      .single();

    if (userStatsError && userStatsError.code !== "PGRST116") {
      // PGRST116 is "not found" - that's okay, just means no record yet
      throw userStatsError;
    }

    const userScore =
      userStats?.overall_velric_score !== null &&
      userStats?.overall_velric_score !== undefined
        ? parseFloat(userStats.overall_velric_score.toString())
        : null;

    // If user has no score, try to calculate from mission scores as fallback
    let finalUserScore = userScore;
    if (finalUserScore === null) {
      const { data: userMissions, error: missionsError } = await supabase
        .from("user_mission")
        .select("velric_score")
        .eq("user_id", user.id)
        .not("velric_score", "is", null);

      if (!missionsError && userMissions && userMissions.length > 0) {
        const scores = userMissions
          .map((m: any) => {
            const score =
              typeof m.velric_score === "number"
                ? m.velric_score
                : parseFloat(m.velric_score);
            return isNaN(score) ? null : score;
          })
          .filter((score: number | null): score is number => score !== null);

        if (scores.length > 0) {
          const average =
            scores.reduce((sum: number, score: number) => sum + score, 0) /
            scores.length;
          finalUserScore = Math.round(average * 10) / 10; // Round to 1 decimal
        }
      }
    }

    // Fetch all users' overall_velric_score for percentile calculation
    const { data: allUserStats, error: allStatsError } = await supabase
      .from("user_stats")
      .select("overall_velric_score")
      .not("overall_velric_score", "is", null);

    if (allStatsError) {
      console.error(
        "[Percentile API] Error fetching all user stats:",
        allStatsError
      );
      // Continue with mission scores as fallback
    }

    // Get all scores from user_stats
    let allScores: (number | null)[] = [];
    if (allUserStats && allUserStats.length > 0) {
      allScores = allUserStats.map((stat: any) => {
        const score =
          stat.overall_velric_score !== null &&
          stat.overall_velric_score !== undefined
            ? parseFloat(stat.overall_velric_score.toString())
            : null;
        return isNaN(score as number) ? null : score;
      });
    }

    // If we don't have enough data from user_stats, try to get from user_mission
    if (allScores.length < 10) {
      const { data: allMissions, error: allMissionsError } = await supabase
        .from("user_mission")
        .select("user_id, velric_score")
        .not("velric_score", "is", null);

      if (!allMissionsError && allMissions && allMissions.length > 0) {
        // Calculate average score per user
        const userScoreMap = new Map<string, number[]>();

        allMissions.forEach((mission: any) => {
          const score =
            typeof mission.velric_score === "number"
              ? mission.velric_score
              : parseFloat(mission.velric_score);
          if (!isNaN(score)) {
            const existing = userScoreMap.get(mission.user_id) || [];
            existing.push(score);
            userScoreMap.set(mission.user_id, existing);
          }
        });

        // Calculate average for each user
        const missionBasedScores: number[] = [];
        userScoreMap.forEach((scores) => {
          const average =
            scores.reduce((sum, score) => sum + score, 0) / scores.length;
          missionBasedScores.push(Math.round(average * 10) / 10);
        });

        // Merge with user_stats scores, preferring user_stats
        const statsScores = allScores.filter(
          (score): score is number => score !== null
        );
        allScores = [...statsScores, ...missionBasedScores];
      }
    }

    // Calculate percentile and rank
    const { percentile, rank, totalUsers } = calculatePercentile(
      finalUserScore,
      allScores
    );

    // Determine top group
    const topGroup = getTopGroup(rank, totalUsers);

    return res.status(200).json({
      success: true,
      percentile,
      topGroup,
      userScore: finalUserScore,
      totalUsers,
      rank,
    });
  } catch (err: any) {
    console.error("[Percentile API] Unexpected error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}



