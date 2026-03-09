"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateVelricScore = calculateVelricScore;
const pooledSupabaseClient_1 = require("@/lib/pooledSupabaseClient");
async function calculateVelricScore(userId) {
    const supabaseClient = (0, pooledSupabaseClient_1.getPooledSupabaseClient)();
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
    let v2Submissions = [];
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
    const v2ScoresMap = new Map();
    if (v2Submissions.length > 0) {
        const missionGroups = new Map();
        v2Submissions.forEach((sub) => {
            if (!missionGroups.has(sub.mutated_mission_id)) {
                missionGroups.set(sub.mutated_mission_id, []);
            }
            missionGroups.get(sub.mutated_mission_id).push(sub);
        });
        missionGroups.forEach((submissions, missionId) => {
            const latest = submissions.sort((a, b) => b.attempt_number - a.attempt_number)[0];
            v2ScoresMap.set(missionId, latest.final_score);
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
    const averageScore = count > 0 ? total / count : 0;
    return {
        averageVelricScore: parseFloat(averageScore.toFixed(1)),
        missionsCompleted: count,
        v1Count: v1Missions?.length || 0,
        v2Count: v2ScoresMap.size
    };
}
