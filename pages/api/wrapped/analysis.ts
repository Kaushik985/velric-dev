import type { NextApiRequest, NextApiResponse } from 'next';
import { createClient } from '@supabase/supabase-js';
import { withAuth } from '@/lib/apiAuth';
import { WrappedAnalysis, WrappedResponse } from '@/types/wrapped';
import { calculateAndGetArchetype } from '@/lib/wrapped/archetype';
import { calculateScoreGrowth } from '@/lib/stats/scoreGrowth';
import {
  formatDate,
  daysSince,
  monthsSince,
  getDayName,
  formatHourRange,
  calculatePercentage,
  roundToDecimal,
  getLetterGrade,
  getTopPercentageGroup,
  minutesToHours,
  safeDivide,
  calculateAverage,
  groupAndCount,
  sortByValueDesc,
} from '@/lib/wrapped/utils';

function createServerSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Missing Supabase environment variables');
  }

  return createClient(supabaseUrl, supabaseKey);
}

const MINIMUM_MISSIONS_REQUIRED = 1;

async function calculatePercentile(
  supabase: ReturnType<typeof createServerSupabaseClient>,
  userId: string
): Promise<number> {
  // Fetch user's score from user_stats
  const { data: userStats } = await supabase
    .from('user_stats')
    .select('overall_velric_score')
    .eq('user_id', userId)
    .maybeSingle();

  let userScore = userStats?.overall_velric_score || null;

  // If no user_stats, calculate from missions
  if (userScore === null) {
    const { data: userMissions } = await supabase
      .from('user_mission')
      .select('velric_score')
      .eq('user_id', userId)
      .not('velric_score', 'is', null);

    if (userMissions && userMissions.length > 0) {
      const scores = userMissions
        .map((m: any) => (typeof m.velric_score === 'number' ? m.velric_score : parseFloat(m.velric_score)))
        .filter((s: number) => !isNaN(s));

      if (scores.length > 0) {
        userScore = scores.reduce((sum: number, s: number) => sum + s, 0) / scores.length;
      }
    }
  }

  if (userScore === null) {
    return 50; // Default to median if no score
  }

  // Fetch all user scores
  const { data: allUserStats } = await supabase
    .from('user_stats')
    .select('overall_velric_score')
    .not('overall_velric_score', 'is', null);

  let allScores: number[] = [];

  if (allUserStats && allUserStats.length > 0) {
    allScores = allUserStats
      .map((stat: any) => {
        const score = parseFloat(stat.overall_velric_score?.toString() || '0');
        return isNaN(score) ? null : score;
      })
      .filter((s: number | null): s is number => s !== null);
  }

  // Fallback to mission scores if not enough data
  if (allScores.length < 10) {
    const { data: allMissions } = await supabase
      .from('user_mission')
      .select('user_id, velric_score')
      .not('velric_score', 'is', null);

    if (allMissions && allMissions.length > 0) {
      const userScoreMap = new Map<string, number[]>();

      allMissions.forEach((mission: any) => {
        const score = typeof mission.velric_score === 'number'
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
        const average = scores.reduce((sum, s) => sum + s, 0) / scores.length;
        missionBasedScores.push(average);
      });

      allScores = [...allScores, ...missionBasedScores];
    }
  }

  // Calculate percentile
  const validScores = allScores.filter((s) => s !== null).sort((a, b) => b - a);
  const usersWithHigherScore = validScores.filter((s) => s > userScore).length;
  const totalUsers = validScores.length;

  if (totalUsers === 0) return 50;

  const percentile = Math.round(((totalUsers - usersWithHigherScore) / totalUsers) * 100);
  return percentile;
}

// Helper function to get the best letter grade from an array of letter grades
function getBestLetterGrade(grades: string[]): string {
  const gradeOrder = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'F'];

  let bestGrade = 'F';
  let bestIndex = gradeOrder.indexOf('F');

  for (const grade of grades) {
    const index = gradeOrder.indexOf(grade);
    if (index !== -1 && index < bestIndex) {
      bestIndex = index;
      bestGrade = grade;
    }
  }

  return bestGrade;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<WrappedResponse>
) {
  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      data: null,
      error: 'Method not allowed',
      hasMinimumActivity: false,
    });
  }

  try {
    // Authenticate using token
    const user = await withAuth(req, res);
    if (!user) {
      // Error response already sent by withAuth
      return;
    }

    const supabase = createServerSupabaseClient();

    // Fetch user profile
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('name, email, created_at')
      .eq('id', user.id)
      .single();

    if (userError || !userData) {
      return res.status(500).json({
        success: false,
        data: null,
        error: 'Failed to fetch user data',
        hasMinimumActivity: false,
      });
    }

    // Fetch all V1 missions
    const { data: v1Missions, error: v1Error } = await supabase
      .from('user_mission')
      .select(
        `
        *,
        missions (
          title,
          difficulty,
          category,
          field,
          type,
          language
        )
      `
      )
      .eq('user_id', user.id)
      .in('status', ['completed', 'graded'])
      .order('completed_at', { ascending: true });

    if (v1Error) {
      console.error('[Wrapped API] V1 missions error:', v1Error);
    }

    // Fetch all V2 missions
    const { data: v2Missions, error: v2Error } = await supabase
      .from('mutated_missions')
      .select('*')
      .eq('user_id', user.id)
      .in('status', ['passed', 'failed', 'submitted'])
      .order('completed_at', { ascending: true });

    if (v2Error) {
      console.error('[Wrapped API] V2 missions error:', v2Error);
    }

    // Fetch V2 submissions for pass rate calculation
    const { data: v2Submissions, error: v2SubmissionsError } = await supabase
      .from('mission_submissions')
      .select('tests_passed, attempt_number, submitted_at')
      .eq('user_id', user.id);

    if (v2SubmissionsError) {
      console.error('[Wrapped API] V2 submissions error:', v2SubmissionsError);
    }

    // Fetch V2 mission scores from submissions (for Velric score calculation)
    let v2ScoreSubmissions: any[] = [];
    const v2MissionIds = (v2Missions || []).map((m: any) => m.id);

    if (v2MissionIds.length > 0) {
      const { data: v2Scores, error: v2ScoresError } = await supabase
        .from('mission_submissions')
        .select('mutated_mission_id, final_score, letter_grade, attempt_number')
        .in('mutated_mission_id', v2MissionIds)
        .not('final_score', 'is', null)
        .order('attempt_number', { ascending: false });

      if (v2ScoresError) {
        console.error('[Wrapped API] V2 score submissions error:', v2ScoresError);
      } else {
        v2ScoreSubmissions = v2Scores || [];
      }
    }

    // Fetch mission skills (for V1 missions)
    const { data: missionSkills, error: skillsError } = await supabase
      .from('mission_skills')
      .select(
        `
        mission_id,
        skills (name)
      `
      )
      .in(
        'mission_id',
        (v1Missions || []).map((m: any) => m.mission_id)
      );

    if (skillsError) {
      console.error('[Wrapped API] Skills error:', skillsError);
    }

    // Fetch V2 mission skills from blueprints
    let v2MissionSkills: any[] = [];

    if (v2MissionIds.length > 0) {
      const { data: v2Skills, error: v2SkillsError } = await supabase
        .from('mutated_missions')
        .select(
          `
          id,
          blueprints!inner (
            skills,
            language,
            category
          )
        `
        )
        .in('id', v2MissionIds)
        .eq('user_id', user.id);

      if (v2SkillsError) {
        console.error('[Wrapped API] V2 skills error:', v2SkillsError);
      } else {
        v2MissionSkills = v2Skills || [];
      }
    }

    // Check minimum activity requirement
    const totalCompleted =
      (v1Missions || []).length +
      (v2Missions || []).filter((m: any) => m.status === 'passed' || m.status === 'failed').length;

    if (totalCompleted < MINIMUM_MISSIONS_REQUIRED) {
      return res.status(200).json({
        success: true,
        data: null,
        hasMinimumActivity: false,
      });
    }

    // Calculate percentile
    const percentile = await calculatePercentile(supabase, user.id);

    // Fetch profile views (current month)
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const { count: profileViewsCount, error: viewsError } = await supabase
      .from('profile_views')
      .select('*', { count: 'exact', head: true })
      .eq('viewed_user_id', user.id)
      .gte('viewed_at', startOfMonth.toISOString());

    // Fetch interview data
    const { data: interviewRequests, error: interviewError } = await supabase
      .from('interview_requests')
      .select('id')
      .eq('candidate_id', user.id);

    const { data: interviewFeedback, error: feedbackError } = await supabase
      .from('interview_feedback')
      .select('technical_rating, communication_rating, overall_rating')
      .in(
        'interview_request_id',
        (interviewRequests || []).map((ir: any) => ir.id)
      )
      .eq('submitted_by_type', 'recruiter');

    // Debug: Log interview feedback from database
    console.log('[Wrapped API] Interview feedback from DB:', {
      requestCount: interviewRequests?.length || 0,
      feedbackCount: interviewFeedback?.length || 0,
      feedbackData: interviewFeedback,
    });

    // Calculate profile completeness
    const { data: surveyData } = await supabase
      .from('survey_responses')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const profileCompleteness = calculateProfileCompleteness(surveyData);

    // Calculate score growth
    const scoreGrowthData = await calculateScoreGrowth(supabase, user.id);

    // Process and aggregate data
    const analysis = await aggregateWrappedData({
      userData,
      v1Missions: v1Missions || [],
      v2Missions: v2Missions || [],
      v2Submissions: v2Submissions || [],
      v2ScoreSubmissions: v2ScoreSubmissions,
      missionSkills: missionSkills || [],
      v2MissionSkills: v2MissionSkills || [],
      percentile,
      profileViews: profileViewsCount || 0,
      interviewRequests: interviewRequests || [],
      interviewFeedback: interviewFeedback || [],
      profileCompleteness,
      scoreGrowth: scoreGrowthData || {},
    });

    return res.status(200).json({
      success: true,
      data: analysis,
      hasMinimumActivity: true,
    });
  } catch (err: any) {
    console.error('[Wrapped API] Unexpected error:', err);
    return res.status(500).json({
      success: false,
      data: null,
      error: err.message || 'Server error',
      hasMinimumActivity: false,
    });
  }
}

function calculateProfileCompleteness(surveyData: any): number {
  if (!surveyData) return 0;

  const steps = [
    Boolean(surveyData.full_name && surveyData.industry && surveyData.education_level),
    Array.isArray(surveyData.mission_focus) && surveyData.mission_focus.length > 0,
    Array.isArray(surveyData.strength_areas) && surveyData.strength_areas.length > 0,
    Boolean(surveyData.learning_preference),
    Boolean(surveyData.portfolio && (surveyData.portfolio.url || surveyData.portfolio.file)),
    Boolean(
      surveyData.platform_connections &&
        Object.values(surveyData.platform_connections).some((p: any) => p?.connected)
    ),
    Boolean(surveyData.experience_summary),
  ];

  const completedSteps = steps.filter(Boolean).length;
  return Math.round((completedSteps / 7) * 100);
}

async function aggregateWrappedData(data: {
  userData: any;
  v1Missions: any[];
  v2Missions: any[];
  v2Submissions: any[];
  v2ScoreSubmissions: any[];
  missionSkills: any[];
  v2MissionSkills: any[];
  percentile: number;
  profileViews: number;
  interviewRequests: any[];
  interviewFeedback: any[];
  profileCompleteness: number;
  scoreGrowth: any;
}): Promise<WrappedAnalysis> {
  const {
    userData,
    v1Missions,
    v2Missions,
    v2Submissions,
    v2ScoreSubmissions,
    missionSkills,
    v2MissionSkills,
    percentile,
    profileViews,
    interviewRequests,
    interviewFeedback,
    profileCompleteness,
    scoreGrowth,
  } = data;

  // User data
  const memberSince = formatDate(userData.created_at);
  const daysActive = daysSince(userData.created_at);
  const monthsActive = monthsSince(userData.created_at);

  // Overview calculations
  console.log('[Wrapped Debug] v1Missions count:', v1Missions.length);
  console.log('[Wrapped Debug] v2Missions count:', v2Missions.length);
  console.log('[Wrapped Debug] v2Missions statuses:', v2Missions.map((m: any) => ({ id: m.id, status: m.status })));

  const v1Completed = v1Missions.length;
  const v2Passed = v2Missions.filter((m) => m.status === 'passed').length;
  const v2Completed = v2Missions.filter((m) => m.status === 'passed' || m.status === 'failed').length;
  const totalMissions = v1Completed + v2Completed;

  console.log('[Wrapped Debug] v2Passed:', v2Passed);
  console.log('[Wrapped Debug] v2Completed:', v2Completed);
  console.log('[Wrapped Debug] totalMissions:', totalMissions);

  // Calculate Velric score (average from both V1 and V2)
  const v1Scores = v1Missions
    .filter((m) => m.velric_score != null)
    .map((m) => m.velric_score);

  // Group V2 submissions by mission and take latest attempt
  const v2ScoresMap = new Map<string, { score: number; grade: string }>();
  if (v2ScoreSubmissions.length > 0) {
    const missionGroups = new Map<string, any[]>();

    // Group submissions by mission
    v2ScoreSubmissions.forEach((sub) => {
      if (!missionGroups.has(sub.mutated_mission_id)) {
        missionGroups.set(sub.mutated_mission_id, []);
      }
      missionGroups.get(sub.mutated_mission_id)!.push(sub);
    });

    // Take latest attempt per mission (already sorted by attempt_number desc)
    missionGroups.forEach((submissions, missionId) => {
      const latest = submissions[0]; // First one is latest due to sort order
      v2ScoresMap.set(missionId, {
        score: latest.final_score,
        grade: latest.letter_grade || 'N/A'
      });
    });
  }

  // Convert map to array of scores (0-10 scale, same as V1)
  const v2Scores = Array.from(v2ScoresMap.values()).map((v) => v.score);

  const allScores = [...v1Scores, ...v2Scores];
  const velricScore = allScores.length > 0 ? calculateAverage(allScores) : 0;

  const scoreGrowthValue = scoreGrowth?.growthPercentage || 0;

  // Mission details
  // Get V1 grades (numeric 0-100)
  const v1Grades = v1Missions.filter((m) => m.grade != null).map((m) => m.grade);

  // Get V2 numeric scores (0-10 scale) for avgGrade calculation
  const v2NumericScores = Array.from(v2ScoresMap.values()).map((v) => v.score * 10);

  // Get V2 letter grades (already stored in DB)
  const v2LetterGrades = Array.from(v2ScoresMap.values()).map((v) => v.grade);

  // Combine numeric grades for average calculation
  const allGrades = [...v1Grades, ...v2NumericScores];
  const avgGrade = allGrades.length > 0 ? calculateAverage(allGrades) : 0;

  // Get best grade from V1 letter grades and V2 letter grades
  const v1LetterGrades = v1Grades.map((g) => getLetterGrade(g));
  const allLetterGrades = [...v1LetterGrades, ...v2LetterGrades];
  const bestGrade = allLetterGrades.length > 0 ? getBestLetterGrade(allLetterGrades) : 'N/A';

  // Difficulty breakdown
  const difficultyCount = groupAndCount(
    v1Missions,
    (m) => m.missions?.difficulty?.toLowerCase() || 'beginner'
  );

  // Skills - COMBINE V1 AND V2
  const skillsMap = new Map<string, number>();

  // Process V1 skills from mission_skills table
  missionSkills.forEach((ms: any) => {
    if (ms.skills?.name) {
      skillsMap.set(ms.skills.name, (skillsMap.get(ms.skills.name) || 0) + 1);
    }
  });

  // Process V2 skills from blueprints
  v2MissionSkills.forEach((mission: any) => {
    const blueprintSkills = mission.blueprints?.skills || [];
    blueprintSkills.forEach((skill: string) => {
      if (skill && skill.trim()) {
        skillsMap.set(skill, (skillsMap.get(skill) || 0) + 1);
      }
    });
  });

  const topSkills = Array.from(skillsMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  // Languages - COMBINE V1 AND V2
  const v1Languages = v1Missions.filter((m) => m.code_language).map((m) => m.code_language);

  const v2Languages = v2MissionSkills
    .filter((m: any) => m.blueprints?.language)
    .map((m: any) => m.blueprints.language);

  const allLanguages = [...v1Languages, ...v2Languages];
  const languagesMap = new Map<string, number>();
  allLanguages.forEach((lang) => {
    languagesMap.set(lang, (languagesMap.get(lang) || 0) + 1);
  });

  const languages = sortByValueDesc(languagesMap)
    .slice(0, 5)
    .map(([name, count]) => ({ name, count }));

  // Categories - COMBINE V1 AND V2
  const v1Categories = v1Missions.filter((m) => m.missions?.category).map((m) => m.missions.category);

  const v2Categories = v2MissionSkills
    .filter((m: any) => m.blueprints?.category)
    .map((m: any) => m.blueprints.category);

  const allCategories = [...v1Categories, ...v2Categories];
  const categoriesMap = new Map<string, number>();
  allCategories.forEach((cat) => {
    categoriesMap.set(cat, (categoriesMap.get(cat) || 0) + 1);
  });

  // Keep categoriesSet for backward compatibility
  const categoriesSet = new Set<string>(allCategories);

  // Frameworks (from mission context/type)
  const frameworksSet = new Set<string>();
  v1Missions.forEach((m) => {
    if (m.missions?.field) frameworksSet.add(m.missions.field);
  });

  // Challenges
  const passedSubmissions = v2Submissions.filter((s) => s.tests_passed);
  const passRate =
    v2Submissions.length > 0
      ? calculatePercentage(passedSubmissions.length, v2Submissions.length)
      : 0;

  // Only count completed V2 missions (passed or failed with submissions)
  const completedV2Missions = v2Missions.filter(
    (m: any) => m.status === 'passed' || m.status === 'failed' || m.status === 'graded'
  );

  const attemptsPerMission = safeDivide(
    v2Submissions.length,
    completedV2Missions.length,
    0
  );

  // Calculate completion times (in minutes)
  const completionTimes: number[] = [];
  v1Missions.forEach((m) => {
    if (m.started_at && m.completed_at) {
      const start = new Date(m.started_at);
      const end = new Date(m.completed_at);
      const minutes = (end.getTime() - start.getTime()) / (1000 * 60);
      if (minutes > 0 && minutes < 1440) {
        // Ignore > 24 hours
        completionTimes.push(minutes);
      }
    }
  });

  // Calculate completion times for V2 MISSIONS
  v2Missions.forEach((m: any) => {
    if (m.started_at && m.completed_at) {
      const start = new Date(m.started_at);
      const end = new Date(m.completed_at);
      const minutes = (end.getTime() - start.getTime()) / (1000 * 60);
      if (minutes > 0 && minutes < 1440) {
        // Ignore > 24 hours
        completionTimes.push(minutes);
      }
    }
  });

  const fastestCompletion = completionTimes.length > 0 ? Math.min(...completionTimes) : 0;
  const longestCompletion = completionTimes.length > 0 ? Math.max(...completionTimes) : 0;
  const totalHours = completionTimes.length > 0 ? minutesToHours(completionTimes.reduce((a, b) => a + b, 0)) : 0;
  const avgCompletionTime = completionTimes.length > 0 ? calculateAverage(completionTimes) : 0;

  // Debug logging for challenge metrics
  console.log('[Wrapped API] Challenge metrics:', {
    v1Missions: v1Missions.length,
    v2Missions: v2Missions.length,
    completedV2: completedV2Missions.length,
    totalSubmissions: v2Submissions.length,
    passedSubmissions: passedSubmissions.length,
    completionTimes: completionTimes.length,
    passRate,
    avgAttempts: attemptsPerMission,
    fastestCompletion,
    longestCompletion,
    totalHours
  });

  // Interview ratings
  const avgTechnical =
    interviewFeedback.length > 0
      ? calculateAverage(interviewFeedback.map((f) => f.technical_rating || 0))
      : 0;
  const avgCommunication =
    interviewFeedback.length > 0
      ? calculateAverage(interviewFeedback.map((f) => f.communication_rating || 0))
      : 0;
  const avgOverall =
    interviewFeedback.length > 0
      ? calculateAverage(interviewFeedback.map((f) => f.overall_rating || 0))
      : 0;

  // Debug: Log calculated ratings
  console.log('[Wrapped API] Interview ratings calculated:', {
    feedbackCount: interviewFeedback.length,
    technicalRatings: interviewFeedback.map((f) => f.technical_rating),
    communicationRatings: interviewFeedback.map((f) => f.communication_rating),
    avgTechnical,
    avgCommunication,
    avgOverall,
  });

  // Temporal patterns
  const completedMissions = [
    ...v1Missions,
    ...v2Missions.filter((m) => m.status === 'passed' || m.status === 'failed')
  ];

  // Day of week analysis
  const dayOfWeekCounts: Record<number, number> = {};
  completedMissions.forEach((m) => {
    if (m.completed_at) {
      const day = new Date(m.completed_at).getDay();
      dayOfWeekCounts[day] = (dayOfWeekCounts[day] || 0) + 1;
    }
  });
  const busiestDayNum = Object.entries(dayOfWeekCounts).sort(
    ([, a], [, b]) => (b as number) - (a as number)
  )[0]?.[0];
  const busiestDay = busiestDayNum ? getDayName(parseInt(busiestDayNum)) : 'N/A';

  // Hour analysis
  const hourCounts: Record<number, number> = {};
  completedMissions.forEach((m) => {
    if (m.completed_at) {
      const hour = new Date(m.completed_at).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    }
  });

  const peakHour = Object.entries(hourCounts).sort(
    ([, a], [, b]) => (b as number) - (a as number)
  )[0]?.[0];
  const peakHourStr = peakHour
    ? formatHourRange(parseInt(peakHour), (parseInt(peakHour) + 2) % 24)
    : 'N/A';

  // Time distribution
  let morning = 0,
    afternoon = 0,
    evening = 0,
    night = 0;
  Object.entries(hourCounts).forEach(([hour, count]) => {
    const h = parseInt(hour);
    if (h >= 6 && h < 12) morning += count as number;
    else if (h >= 12 && h < 18) afternoon += count as number;
    else if (h >= 18 && h < 22) evening += count as number;
    else night += count as number;
  });

  const totalTimeActivities = morning + afternoon + evening + night;
  const timeDistribution = {
    morning: calculatePercentage(morning, totalTimeActivities),
    afternoon: calculatePercentage(afternoon, totalTimeActivities),
    evening: calculatePercentage(evening, totalTimeActivities),
    night: calculatePercentage(night, totalTimeActivities),
  };

  // Weekday vs weekend
  let weekdayCount = 0,
    weekendCount = 0;
  Object.entries(dayOfWeekCounts).forEach(([day, count]) => {
    const d = parseInt(day);
    if (d === 0 || d === 6) weekendCount += count as number;
    else weekdayCount += count as number;
  });
  const totalDayActivities = weekdayCount + weekendCount;

  // Month analysis
  const monthCounts: Record<string, number> = {};
  completedMissions.forEach((m) => {
    if (m.completed_at) {
      const monthKey = new Date(m.completed_at).toISOString().substring(0, 7); // YYYY-MM
      monthCounts[monthKey] = (monthCounts[monthKey] || 0) + 1;
    }
  });
  const mostActiveMonthEntry = sortByValueDesc(monthCounts)[0];
  const mostActiveMonth = mostActiveMonthEntry
    ? {
        month: new Date(mostActiveMonthEntry[0] + '-01').toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
        }),
        count: mostActiveMonthEntry[1],
      }
    : { month: 'N/A', count: 0 };

  // Journey - monthly scores
  const monthlyScoreMap: Record<string, number[]> = {};

  // Process V1 missions (have velric_score)
  v1Missions.forEach((m) => {
    if (m.completed_at && m.velric_score != null) {
      const monthKey = new Date(m.completed_at).toISOString().substring(0, 7);
      if (!monthlyScoreMap[monthKey]) monthlyScoreMap[monthKey] = [];
      monthlyScoreMap[monthKey].push(m.velric_score);
    }
  });

  // Process V2 missions (need to look up scores from v2ScoresMap)
  v2Missions.forEach((m) => {
    if (m.completed_at && v2ScoresMap.has(m.id)) {
      const monthKey = new Date(m.completed_at).toISOString().substring(0, 7);
      if (!monthlyScoreMap[monthKey]) monthlyScoreMap[monthKey] = [];
      const score = v2ScoresMap.get(m.id)!.score; // Keep on 0-10 scale to match velricScore
      monthlyScoreMap[monthKey].push(score);
    }
  });

  const monthlyScores = Object.entries(monthlyScoreMap)
    .map(([monthKey, scores]) => ({
      month: new Date(monthKey + '-01').toLocaleDateString('en-US', {
        month: 'short',
        year: 'numeric',
      }),
      score: calculateAverage(scores),
      date: new Date(monthKey + '-01'),
    }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  const startingScore = monthlyScores.length > 0 ? monthlyScores[0].score : 0;
  const currentScore = velricScore;
  const growthPercentage =
    startingScore > 0
      ? roundToDecimal(((currentScore - startingScore) / startingScore) * 100, 1)
      : 0;

  // Find biggest jump
  let biggestJump = null;
  for (let i = 1; i < monthlyScores.length; i++) {
    const increase = monthlyScores[i].score - monthlyScores[i - 1].score;
    if (!biggestJump || increase > biggestJump.increase) {
      biggestJump = {
        month: monthlyScores[i].month,
        increase: roundToDecimal(increase, 1),
      };
    }
  }

  // Calculate archetype
  const nightTimePercent = timeDistribution.night;
  const archetype = calculateAndGetArchetype({
    avgCompletionTimeMinutes: avgCompletionTime,
    avgGrade,
    totalMissions,
    uniqueLanguages: languages.length,
    testPassRate: passRate,
    nightTimeActivityPercent: nightTimePercent,
    scoreGrowthPercent: scoreGrowthValue,
    percentile,
    uniqueSkills: topSkills.length,
    profileViews,
  });

  return {
    user: {
      name: userData.name || 'User',
      memberSince,
      daysActive,
      monthsActive,
    },
    overview: {
      totalMissions,
      velricScore: roundToDecimal(velricScore, 1),
      percentile,
      scoreGrowth: scoreGrowthValue,
      topPercentageGroup: getTopPercentageGroup(percentile),
    },
    missions: {
      v1Completed,
      v2Passed,
      v2Total: v2Completed,
      avgGrade: roundToDecimal(avgGrade, 1),
      bestGrade,
      difficulties: {
        beginner: difficultyCount.beginner || 0,
        intermediate: difficultyCount.intermediate || 0,
        advanced: difficultyCount.advanced || 0,
      },
      missionsPerDay: roundToDecimal(safeDivide(totalMissions, daysActive, 0), 2),
    },
    skills: {
      languages,
      topSkills,
      categories: Array.from(categoriesSet),
      frameworks: Array.from(frameworksSet),
      totalUniqueSkills: skillsMap.size,
    },
    challenges: {
      passRate,
      avgAttempts: roundToDecimal(attemptsPerMission, 1),
      fastestCompletion: roundToDecimal(fastestCompletion, 0),
      longestCompletion: roundToDecimal(longestCompletion, 0),
      totalHours,
    },
    influence: {
      profileViews,
      interviewRequests: interviewRequests.length,
      profileCompleteness,
      avgRating: roundToDecimal(avgOverall, 1),
      ratings: {
        technical: roundToDecimal(avgTechnical, 1),
        communication: roundToDecimal(avgCommunication, 1),
        overall: roundToDecimal(avgOverall, 1),
      },
    },
    rhythm: {
      mostActiveMonth,
      busiestDay,
      peakHour: peakHourStr,
      timeDistribution,
      weekdayVsWeekend: {
        weekday: calculatePercentage(weekdayCount, totalDayActivities),
        weekend: calculatePercentage(weekendCount, totalDayActivities),
      },
    },
    journey: {
      startingScore: roundToDecimal(startingScore, 1),
      currentScore: roundToDecimal(currentScore, 1),
      growthPercentage,
      monthlyScores,
      biggestJump,
    },
    archetype,
    generatedAt: new Date().toISOString(),
  };
}
