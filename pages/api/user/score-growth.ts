import type { NextApiRequest, NextApiResponse } from "next";
import { calculateScoreGrowth } from "@/lib/stats/scoreGrowth";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

type ScoreGrowthResponse =
  | {
      success: true;
      currentAverage: number;
      previousAverage: number;
      growthPercentage: number;
      hasBaseline: boolean;
      samples: {
        current: number;
        previous: number;
      };
    }
  | {
      success: false;
      error: string;
    };

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<ScoreGrowthResponse>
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

    const scoreGrowth = await calculateScoreGrowth(supabase, user.id);

    return res.status(200).json({
      success: true,
      ...scoreGrowth,
    });
  } catch (err: any) {
    console.error("[Score Growth API] Unexpected error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}


