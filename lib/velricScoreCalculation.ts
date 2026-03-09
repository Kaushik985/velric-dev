import { getPooledSupabaseClient } from '@/lib/pooledSupabaseClient';

export async function calculateVelricScore(userId: string) {
  const supabaseClient = getPooledSupabaseClient();

  // Fetch V1 scores from user_mission
  const { data: v1Missions } = await supabaseClient
    .from("user_mission")
    .select("velric_score, status")
    .eq("user_id", userId)
    .not("velric_score", "is", null);

  // Fetch V2 scores from mission_submissions with proper JOIN
  // First, get user's V2 missions from mutated_missions table
  const { data: userV2Missions } = await supabaseClient
    .from("mutated_missions")
    .select("id")
    .eq("user_id", userId);

  const v2MissionIds = userV2Missions?.map(m => m.id) || [];

  let v2Submissions: any[] = [];
  if (v2MissionIds.length > 0) {
    const { data } = await supabaseClient
      .from("mission_submissions")
      .select("mutated_mission_id, final_score, attempt_number")
      .in("mutated_mission_id", v2MissionIds)
      .not("final_score", "is", null)
      .order("attempt_number", { ascending: false });

    v2Submissions = data || [];
  }

  // Group V2 submissions by mission (keep latest attempt)
  const v2ScoresMap = new Map<string, number>();
  if (v2Submissions.length > 0) {
    const missionGroups = new Map<string, any[]>();
    v2Submissions.forEach((sub) => {
      if (!missionGroups.has(sub.mutated_mission_id)) {
        missionGroups.set(sub.mutated_mission_id, []);
      }
      missionGroups.get(sub.mutated_mission_id)!.push(sub);
    });

    missionGroups.forEach((submissions, missionId) => {
      const latest = submissions.sort((a, b) => b.attempt_number - a.attempt_number)[0];
      v2ScoresMap.set(missionId, latest.final_score);
    });
  }

  // Fetch V3 completed problems (status = 'completed')
  const { data: v3Problems } = await supabaseClient
    .from("v3_generated_problems")
    .select("id")
    .eq("user_id", userId)
    .eq("status", "completed");

  const v3ProblemIds = v3Problems?.map(p => p.id) || [];

  // Also fetch V3 submissions directly by user_id to catch any submitted work
  // This handles cases where problem status isn't updated to 'completed' yet
  const { data: v3SubmissionsByUser } = await supabaseClient
    .from("v3_submissions")
    .select("mission_id, final_score, attempt_number")
    .eq("user_id", userId);

  // Combine problem IDs from both sources
  const v3SubmittedMissionIds = v3SubmissionsByUser?.map(s => s.mission_id) || [];
  const allV3ProblemIds = [...new Set([...v3ProblemIds, ...v3SubmittedMissionIds])];

  let v3Submissions: any[] = v3SubmissionsByUser || [];

  // Group V3 submissions by problem (keep latest attempt with score)
  const v3ScoresMap = new Map<string, number>();
  if (v3Submissions.length > 0) {
    const problemGroups = new Map<string, any[]>();
    v3Submissions.forEach((sub) => {
      if (!problemGroups.has(sub.mission_id)) {
        problemGroups.set(sub.mission_id, []);
      }
      problemGroups.get(sub.mission_id)!.push(sub);
    });

    problemGroups.forEach((submissions, problemId) => {
      // Get submissions with scores first
      const withScores = submissions.filter((s: any) => s.final_score != null);
      if (withScores.length > 0) {
        const latest = withScores.sort((a: any, b: any) => b.attempt_number - a.attempt_number)[0];
        v3ScoresMap.set(problemId, latest.final_score);
      }
    });
  }

  // Calculate combined average
  let total = 0;
  let count = 0;

  // Add V1 scores
  (v1Missions || []).forEach((mission) => {
    const score = parseFloat(mission.velric_score);
    if (!isNaN(score)) {
      total += score;
      count += 1;
    }
  });

  // Add V2 scores
  v2ScoresMap.forEach((score) => {
    total += score;
    count += 1;
  });

  // Add V3 scores
  v3ScoresMap.forEach((score) => {
    total += score;
    count += 1;
  });

  // Count all unique V3 problems (completed or with submissions)
  const v3CompletedCount = allV3ProblemIds.length;

  const averageScore = count > 0 ? total / count : 0;

  // Total missions completed includes all completed problems (with or without scores)
  const totalMissionsCompleted = (v1Missions?.length || 0) + v2ScoresMap.size + v3CompletedCount;

  return {
    averageVelricScore: Math.floor(averageScore * 10) / 10,
    missionsCompleted: totalMissionsCompleted,
    v1Count: v1Missions?.length || 0,
    v2Count: v2ScoresMap.size,
    v3Count: v3CompletedCount
  };
}
