import type { NextApiRequest, NextApiResponse } from "next";
import { createClient } from "@supabase/supabase-js";
import { withAuth } from "@/lib/apiAuth";

type MonthActivity = {
  month: string;
  year: number;
  completedCount: number;
  averageScore: number;
  active: boolean;
  activityLevel: 'none' | 'light' | 'moderate' | 'high';
  percentageOfTarget: number; // Percentage of 500 mission target
  targetMissions: number; // Target missions per month (500)
};

type YearlyActivityResponse =
  | {
      success: true;
      yearlyActivity: MonthActivity[];
      streakCount: number;
      totalCompleted: number;
      currentMonthActive: boolean;
      targetMissionsPerMonth: number; // Target missions per month (500)
    }
  | {
      success: false;
      error: string;
    };

function createServerSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing Supabase environment variables");
  }

  return createClient(supabaseUrl, supabaseKey);
}

// Target missions per month for activity calculation
const TARGET_MISSIONS_PER_MONTH = 500;

function getMonthName(monthIndex: number): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months[monthIndex];
}

function calculateActivityLevel(completedCount: number): 'none' | 'light' | 'moderate' | 'high' {
  if (completedCount === 0) return 'none';
  
  // Calculate percentage of target (500 missions per month)
  const percentage = (completedCount / TARGET_MISSIONS_PER_MONTH) * 100;
  
  // Activity levels based on percentage of monthly target
  if (percentage >= 50) return 'high';      // 50%+ of target (250+ missions)
  if (percentage >= 20) return 'moderate';  // 20-50% of target (100-250 missions)
  if (percentage >= 1) return 'light';      // 1-20% of target (5-100 missions)
  
  return 'light'; // Any activity is at least light
}

function calculatePercentageOfTarget(completedCount: number): number {
  return Math.min(100, Math.round((completedCount / TARGET_MISSIONS_PER_MONTH) * 100));
}

function calculateStreak(monthlyData: MonthActivity[], currentMonthIndex: number): number {
  let streak = 0;

  // Start from the current month and count backwards
  // A streak is consecutive months with at least 1 mission completed
  for (let i = currentMonthIndex; i >= 0; i--) {
    if (monthlyData[i].active) {
      streak++;
    } else {
      break; // Stop counting when we hit an inactive month
    }
  }

  return streak;
}

async function fetchYearlyActivity(supabase: any, userId: string) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-11

  // Get months in calendar order (Jan-Dec) for the current year
  const months: MonthActivity[] = [];

  // Create months in calendar order: Jan, Feb, Mar, ..., Dec
  for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
    const monthName = getMonthName(monthIndex);

    months.push({
      month: monthName,
      year: currentYear,
      completedCount: 0,
      averageScore: 0,
      active: false,
      activityLevel: 'none',
      percentageOfTarget: 0,
      targetMissions: TARGET_MISSIONS_PER_MONTH
    });
  }

  // Fetch all completed missions for the user (all time, we'll filter by year later)
  // This ensures we capture all historical data for the current year's display
  
  console.log('[Yearly Activity] Fetching missions for user:', userId);
  console.log('[Yearly Activity] Current year:', currentYear, 'Current month:', currentMonth);

  // Fetch V1 missions (tech missions from user_mission table) - all completed missions
  const { data: v1Missions, error: v1Error } = await supabase
    .from('user_mission')
    .select('completed_at, velric_score, status')
    .eq('user_id', userId)
    .in('status', ['completed', 'graded'])
    .not('completed_at', 'is', null);

  if (v1Error) {
    console.error('[Yearly Activity] Error fetching V1 missions:', v1Error);
  }
  console.log('[Yearly Activity] V1 missions found:', v1Missions?.length || 0);

  // Fetch V2 missions (tech and non-tech from mutated_missions table) - all passed/failed
  const { data: v2Missions, error: v2Error } = await supabase
    .from('mutated_missions')
    .select('id, user_id, status, updated_at, created_at')
    .eq('user_id', userId)
    .in('status', ['passed', 'failed']);

  if (v2Error) {
    console.error('[Yearly Activity] Error fetching V2 missions:', v2Error);
  }
  console.log('[Yearly Activity] V2 missions found:', v2Missions?.length || 0);

  // Fetch V3 missions (AI-generated missions from v3_submissions table) - all graded
  const { data: v3Submissions, error: v3Error } = await supabase
    .from('v3_submissions')
    .select('id, user_id, final_score, status, graded_at, submitted_at')
    .eq('user_id', userId)
    .eq('status', 'graded')
    .not('final_score', 'is', null);

  if (v3Error) {
    console.error('[Yearly Activity] Error fetching V3 submissions:', v3Error);
  }
  console.log('[Yearly Activity] V3 submissions found:', v3Submissions?.length || 0);

  // Fetch V2 mission scores from mission_submissions
  const v2MissionIds = (v2Missions || []).map((m: any) => m.id);
  const v2ScoresMap = new Map<string, { score: number; completedAt: string }>();

  if (v2MissionIds.length > 0) {
    const { data: v2Submissions, error: v2SubmissionsError } = await supabase
      .from('mission_submissions')
      .select('mutated_mission_id, final_score, attempt_number, created_at')
      .in('mutated_mission_id', v2MissionIds)
      .not('final_score', 'is', null)
      .order('attempt_number', { ascending: false });

    if (v2SubmissionsError) {
      console.error('[Yearly Activity] Error fetching V2 submissions:', v2SubmissionsError);
    } else if (v2Submissions) {
      // Group by mission_id and keep only the latest submission
      const missionSubmissionsMap = new Map<string, any>();
      v2Submissions.forEach((sub: any) => {
        const missionId = sub.mutated_mission_id;
        const existing = missionSubmissionsMap.get(missionId);
        if (!existing || sub.attempt_number > existing.attempt_number) {
          missionSubmissionsMap.set(missionId, sub);
        }
      });

      // Create map of mission_id to score and completion date
      missionSubmissionsMap.forEach((submission, missionId) => {
        const score = typeof submission.final_score === 'number'
          ? submission.final_score
          : Number(submission.final_score);

        if (!Number.isNaN(score)) {
          v2ScoresMap.set(missionId, {
            score,
            completedAt: submission.created_at
          });
        }
      });
    }
  }

  // Combined missions list for processing
  const allMissions: { completedAt: string; score: number }[] = [];

  // Add V1 missions
  if (v1Missions && v1Missions.length > 0) {
    v1Missions.forEach((mission: any) => {
      allMissions.push({
        completedAt: mission.completed_at,
        score: mission.velric_score || 0
      });
    });
  }

  // Add V2 missions
  if (v2Missions && v2Missions.length > 0) {
    v2Missions.forEach((mission: any) => {
      const submissionData = v2ScoresMap.get(mission.id);
      if (submissionData) {
        allMissions.push({
          completedAt: submissionData.completedAt || mission.updated_at,
          score: submissionData.score
        });
      } else {
        // Mission passed/failed but no submission score found, use updated_at as completion date
        allMissions.push({
          completedAt: mission.updated_at,
          score: 0
        });
      }
    });
  }

  // Add V3 submissions (AI-generated missions)
  if (v3Submissions && v3Submissions.length > 0) {
    v3Submissions.forEach((submission: any) => {
      const score = typeof submission.final_score === 'number'
        ? submission.final_score
        : Number(submission.final_score);
      
      allMissions.push({
        completedAt: submission.graded_at || submission.submitted_at,
        score: Number.isNaN(score) ? 0 : score
      });
    });
  }

  // Group missions by month - count missions for the CURRENT YEAR only
  console.log('[Yearly Activity] Total missions to process:', allMissions.length);
  
  if (allMissions.length > 0) {
    let matchedCount = 0;
    allMissions.forEach((mission) => {
      const completedDate = new Date(mission.completedAt);
      const missionMonth = completedDate.getMonth(); // 0-11
      const missionYear = completedDate.getFullYear();

      // Only count missions from current year
      if (missionYear === currentYear && missionMonth >= 0 && missionMonth < 12) {
        matchedCount++;
        months[missionMonth].completedCount++;
        months[missionMonth].active = true;

        // Add to average score calculation
        const score = mission.score || 0;
        const currentTotal = months[missionMonth].averageScore * (months[missionMonth].completedCount - 1);
        months[missionMonth].averageScore = (currentTotal + score) / months[missionMonth].completedCount;
      }
    });
    console.log('[Yearly Activity] Missions matched for current year:', matchedCount);
    
    // Log sample of missions to see their dates
    if (allMissions.length > 0 && matchedCount === 0) {
      console.log('[Yearly Activity] Sample mission dates (first 5):');
      allMissions.slice(0, 5).forEach((m, i) => {
        const d = new Date(m.completedAt);
        console.log(`  ${i + 1}. ${m.completedAt} -> Year: ${d.getFullYear()}, Month: ${d.getMonth()}`);
      });
    }
  }

  // Calculate activity levels and percentage for all months
  months.forEach(month => {
    month.activityLevel = calculateActivityLevel(month.completedCount);
    month.percentageOfTarget = calculatePercentageOfTarget(month.completedCount);
  });

  const streakCount = calculateStreak(months, currentMonth);
  const totalCompleted = allMissions.length;
  const currentMonthActive = months[currentMonth]?.active || false;

  // Debug logging
  console.log('[Yearly Activity] Total missions in allMissions:', allMissions.length);
  console.log('[Yearly Activity] January (index 0) completedCount:', months[0]?.completedCount);
  console.log('[Yearly Activity] January active:', months[0]?.active);
  console.log('[Yearly Activity] Current month index:', currentMonth);
  console.log('[Yearly Activity] Current month active:', currentMonthActive);
  console.log('[Yearly Activity] Streak count:', streakCount);

  return {
    yearlyActivity: months,
    targetMissionsPerMonth: TARGET_MISSIONS_PER_MONTH,
    streakCount,
    totalCompleted,
    currentMonthActive
  };
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<YearlyActivityResponse>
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

    const supabase = createServerSupabaseClient();

    const yearlyActivityData = await fetchYearlyActivity(supabase, user.id);

    return res.status(200).json({
      success: true,
      ...yearlyActivityData,
    });
  } catch (err: any) {
    console.error("[Yearly Activity API] Unexpected error:", err);
    return res.status(500).json({
      success: false,
      error: err.message || "Unknown error occurred",
    });
  }
}
