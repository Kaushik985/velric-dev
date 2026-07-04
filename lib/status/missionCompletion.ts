/**
 * System-actor pipeline transition fired by the grading pipeline: when every
 * recruiter-assigned (job-linked) mission for a candidate+job is graded, the
 * candidate's pipeline status advances mission_assigned → mission_completed.
 */

import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { transitionCandidateStatus } from "./statusService";

const NON_TERMINAL_MISSION_STATUSES = [
  "suggested",
  "starred",
  "active",
  "in_progress",
  "submitted",
  "grading_in_progress",
];

/**
 * Call after a mission is graded. No-ops for practice missions (no
 * job_posting_id) and while other job-linked missions remain unfinished.
 * Never throws — grading must not fail because of a status side effect.
 */
export async function maybeMarkMissionCompleted(
  userId: string,
  missionId: string
): Promise<void> {
  try {
    const supabase = getPooledSupabaseClient();

    const { data: gradedMission } = await supabase
      .from("user_mission")
      .select("job_posting_id")
      .eq("user_id", userId)
      .eq("mission_id", missionId)
      .maybeSingle();

    const jobPostingId = gradedMission?.job_posting_id;
    if (!jobPostingId) return;

    const { data: openMissions, error } = await supabase
      .from("user_mission")
      .select("id")
      .eq("user_id", userId)
      .eq("job_posting_id", jobPostingId)
      .in("status", NON_TERMINAL_MISSION_STATUSES)
      .limit(1);
    if (error) {
      console.warn("[missionCompletion] open-mission check failed:", error);
      return;
    }
    if ((openMissions ?? []).length > 0) return;

    const result = await transitionCandidateStatus({
      candidateId: userId,
      jobPostingId,
      toStatus: "mission_completed",
      actorType: "system",
      reason: "All assigned missions graded",
    });
    if (!result.ok) {
      // Expected when the candidate is already past mission_assigned
      // (e.g. interview scheduled before grading finished) — log and move on.
      console.log(
        "[missionCompletion] transition skipped:",
        result.error ?? "not applicable"
      );
    }
  } catch (err) {
    console.warn("[missionCompletion] non-blocking failure:", err);
  }
}
