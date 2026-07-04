/**
 * Data assembly for the candidate overview — one service feeding both the
 * server-side PDF (lib/pdf/candidateOverviewPdf.ts) and API consumers, so the
 * document and the profile panel can never drift apart.
 */

import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import {
  getRecruiterSummary,
  RecruiterSummary,
} from "@/lib/ai/recruiterSummary";
import {
  CandidateStatus,
  STATUS_LABELS,
  isCandidateStatus,
} from "@/lib/status/stateMachine";
import { extractTopSkills, toDisplayScore } from "@/utils/candidateRowUtils";

export interface MissionHistoryEntry {
  title: string;
  score: number | null; // 0–10
  letterGrade: string | null;
  status: string;
  completedAt: string | null;
}

export interface CandidateOverview {
  candidate: {
    id: string;
    name: string;
    email: string | null;
    profileImage: string | null;
  };
  role: {
    jobPostingId: string | null;
    jobTitle: string | null;
    department: string | null;
  };
  status: {
    value: CandidateStatus | null;
    label: string | null;
    updatedAt: string | null;
  };
  scores: {
    velricScoreRaw: number; // 0–10
    velricScore: number; // 0–100 display
    missionsCompleted: number;
  };
  topSkills: string[];
  resumeJson: unknown;
  experienceSummary: string | null;
  aiSummary: RecruiterSummary | null;
  aiSummaryPending: boolean;
  missionHistory: MissionHistoryEntry[];
  generatedAt: string;
}

export async function getCandidateOverview(
  candidateId: string,
  jobPostingId: string | null
): Promise<CandidateOverview | null> {
  const supabase = getPooledSupabaseClient();

  const [userRes, surveyRes, scoresRes, jobRes, statusRes, summaryRes] =
    await Promise.all([
      supabase
        .from("users")
        .select("id, name, email, profile_image")
        .eq("id", candidateId)
        .maybeSingle(),
      supabase
        .from("survey_responses")
        .select("resume_json, strength_areas, experience_summary")
        .eq("user_id", candidateId)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase.rpc("get_velric_scores_for_users", { p_user_ids: [candidateId] }),
      jobPostingId
        ? supabase
            .from("job_postings")
            .select("id, job_title, department")
            .eq("id", jobPostingId)
            .maybeSingle()
        : Promise.resolve({ data: null } as any),
      jobPostingId
        ? supabase
            .from("candidate_job_progress")
            .select("overall_status, status_updated_at")
            .eq("candidate_id", candidateId)
            .eq("job_posting_id", jobPostingId)
            .maybeSingle()
        : Promise.resolve({ data: null } as any),
      getRecruiterSummary(candidateId, jobPostingId),
    ]);

  if (!userRes.data) return null;

  // Mission history: V1 graded/completed missions + V3 graded submissions.
  const [v1Res, v3Res] = await Promise.all([
    supabase
      .from("user_mission")
      .select("mission_id, status, velric_score, completed_at, submitted_at")
      .eq("user_id", candidateId)
      .in("status", ["graded", "completed", "passed", "failed"])
      .order("completed_at", { ascending: false })
      .limit(20),
    supabase
      .from("v3_submissions")
      .select("mission_id, final_score, letter_grade, status, graded_at")
      .eq("user_id", candidateId)
      .eq("status", "graded")
      .order("graded_at", { ascending: false })
      .limit(20),
  ]);

  const v1Rows = v1Res.data ?? [];
  const missionIds = Array.from(
    new Set(v1Rows.map((m) => m.mission_id).filter(Boolean))
  );
  let missionTitles: Record<string, string> = {};
  if (missionIds.length > 0) {
    const { data: missions } = await supabase
      .from("missions")
      .select("id, title")
      .in("id", missionIds);
    for (const m of missions ?? []) missionTitles[m.id] = m.title;
  }

  const v3Rows = v3Res.data ?? [];
  const v3MissionIds = Array.from(
    new Set(v3Rows.map((m) => m.mission_id).filter(Boolean))
  );
  let v3Titles: Record<string, string> = {};
  if (v3MissionIds.length > 0) {
    // Titles live inside the challenge JSONB ({ title, difficulty, ... }).
    const { data: problems } = await supabase
      .from("v3_generated_problems")
      .select("id, challenge")
      .in("id", v3MissionIds);
    for (const p of problems ?? []) {
      const title = (p.challenge as any)?.title;
      if (typeof title === "string" && title) v3Titles[p.id] = title;
    }
  }

  const missionHistory: MissionHistoryEntry[] = [
    ...v1Rows.map((m) => ({
      title: missionTitles[m.mission_id] ?? "Mission",
      score: m.velric_score != null ? Number(m.velric_score) : null,
      letterGrade: null,
      status: m.status,
      completedAt: m.completed_at ?? m.submitted_at ?? null,
    })),
    ...v3Rows.map((m) => ({
      title: v3Titles[m.mission_id] ?? "Generated Problem",
      score: m.final_score != null ? Number(m.final_score) : null,
      letterGrade: m.letter_grade ?? null,
      status: m.status,
      completedAt: m.graded_at ?? null,
    })),
  ].sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));

  const scoreRow = (scoresRes.data ?? [])[0];
  const scoreRaw = Number(scoreRow?.velric_score ?? 0);
  const statusValue =
    statusRes.data && isCandidateStatus(statusRes.data.overall_status)
      ? (statusRes.data.overall_status as CandidateStatus)
      : null;

  return {
    candidate: {
      id: userRes.data.id,
      name: userRes.data.name ?? "Unknown",
      email: userRes.data.email ?? null,
      profileImage: userRes.data.profile_image ?? null,
    },
    role: {
      jobPostingId: jobPostingId,
      jobTitle: jobRes.data?.job_title ?? null,
      department: jobRes.data?.department ?? null,
    },
    status: {
      value: statusValue,
      label: statusValue ? STATUS_LABELS[statusValue] : null,
      updatedAt: statusRes.data?.status_updated_at ?? null,
    },
    scores: {
      velricScoreRaw: scoreRaw,
      velricScore: toDisplayScore(scoreRaw),
      missionsCompleted: Number(scoreRow?.missions_completed ?? 0),
    },
    topSkills: extractTopSkills(
      surveyRes.data?.resume_json,
      surveyRes.data?.strength_areas,
      5
    ),
    resumeJson: surveyRes.data?.resume_json ?? null,
    experienceSummary: surveyRes.data?.experience_summary ?? null,
    aiSummary: summaryRes.summary,
    aiSummaryPending: summaryRes.source === "pending",
    missionHistory,
    generatedAt: new Date().toISOString(),
  };
}
