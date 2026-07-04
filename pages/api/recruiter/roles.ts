import { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { CandidateStatus, isCandidateStatus } from "@/lib/status/stateMachine";
import { extractTopSkills, toDisplayScore } from "@/utils/candidateRowUtils";
import type {
  CandidateRowData,
  DepartmentGroup,
  RoleGroup,
  RolesResponse,
} from "@/types/recruiterRoles";

const CANDIDATES_PER_ROLE = 50;

/**
 * GET /api/recruiter/roles — the recruiter dashboard v2 hierarchy in one
 * round-trip: departments → roles (job postings) → candidate rows (name,
 * top-3 resume skills, Velric display score, pipeline status), score-desc.
 *
 * Scope: the recruiter's own postings plus company-visible postings for their
 * company code (same scoping as /api/recruiter/job-postings). Candidates
 * appear once they have a candidate_job_progress row for a posting.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const user = await withAuth(req, res);
  if (!user) return;
  if (!user.is_recruiter) {
    return res
      .status(403)
      .json({ success: false, error: "Recruiter access required." });
  }

  const supabase = getPooledSupabaseClient();

  try {
    // Recruiter's company code for company-visible postings.
    const { data: recruiterRow } = await supabase
      .from("users")
      .select("company_code")
      .eq("id", user.id)
      .maybeSingle();
    const companyCode = recruiterRow?.company_code ?? null;

    // 1. Postings in scope (own + company-visible), active first.
    const { data: ownPostings, error: ownError } = await supabase
      .from("job_postings")
      .select("id, job_title, department, status, created_at")
      .eq("recruiter_id", user.id)
      .neq("status", "draft");
    if (ownError) throw ownError;

    let companyPostings: any[] = [];
    if (companyCode) {
      const { data, error } = await supabase
        .from("job_postings")
        .select("id, job_title, department, status, created_at")
        .eq("visibility", "company")
        .eq("company_code", companyCode)
        .neq("status", "draft");
      if (error) throw error;
      companyPostings = data ?? [];
    }

    const postingsById = new Map<string, any>();
    for (const p of [...(ownPostings ?? []), ...companyPostings]) {
      postingsById.set(p.id, p);
    }
    const postings = Array.from(postingsById.values());

    if (postings.length === 0) {
      const empty: RolesResponse = { departments: [], totalApplicants: 0 };
      return res.status(200).json({ success: true, ...empty });
    }

    // 2. Progress rows (the applicants) for those postings.
    const postingIds = postings.map((p) => p.id);
    const { data: progressRows, error: progressError } = await supabase
      .from("candidate_job_progress")
      .select("id, candidate_id, job_posting_id, overall_status")
      .in("job_posting_id", postingIds);
    if (progressError) throw progressError;

    const candidateIds = Array.from(
      new Set((progressRows ?? []).map((r) => r.candidate_id))
    );

    // 3. Hydrate candidates: profile, parsed resume skills, scores.
    let usersById: Record<string, any> = {};
    let surveyByUser: Record<string, any> = {};
    let scoreByUser: Record<string, { velric_score: number; missions_completed: number }> = {};

    if (candidateIds.length > 0) {
      const [usersRes, surveysRes, scoresRes] = await Promise.all([
        supabase
          .from("users")
          .select("id, name, profile_image")
          .in("id", candidateIds),
        supabase
          .from("survey_responses")
          .select("user_id, resume_json, strength_areas")
          .in("user_id", candidateIds),
        supabase.rpc("get_velric_scores_for_users", { p_user_ids: candidateIds }),
      ]);

      for (const u of usersRes.data ?? []) usersById[u.id] = u;
      for (const s of surveysRes.data ?? []) {
        // Keep the latest survey per user (rows are returned in table order).
        surveyByUser[s.user_id] = s;
      }
      if (scoresRes.error) {
        console.error("[roles] score RPC failed:", scoresRes.error);
      }
      for (const s of scoresRes.data ?? []) {
        scoreByUser[s.user_id] = {
          velric_score: Number(s.velric_score ?? 0),
          missions_completed: Number(s.missions_completed ?? 0),
        };
      }
    }

    // 4. Assemble rows per posting, score-desc, capped.
    const rowsByPosting = new Map<string, CandidateRowData[]>();
    for (const row of progressRows ?? []) {
      const profile = usersById[row.candidate_id];
      if (!profile) continue;
      const survey = surveyByUser[row.candidate_id];
      const score = scoreByUser[row.candidate_id];
      const scoreRaw = score?.velric_score ?? 0;
      const status: CandidateStatus = isCandidateStatus(row.overall_status)
        ? row.overall_status
        : "under_review";

      const item: CandidateRowData = {
        id: row.candidate_id,
        name: profile.name ?? "Unknown",
        profileImage: profile.profile_image ?? null,
        topSkills: extractTopSkills(survey?.resume_json, survey?.strength_areas),
        score: toDisplayScore(scoreRaw),
        scoreRaw,
        missionsCompleted: score?.missions_completed ?? 0,
        status,
        progressId: row.id,
      };
      const list = rowsByPosting.get(row.job_posting_id) ?? [];
      list.push(item);
      rowsByPosting.set(row.job_posting_id, list);
    }

    // 5. Group postings into departments (case-insensitive; null → General).
    const departmentsByKey = new Map<string, DepartmentGroup>();
    let totalApplicants = 0;

    for (const posting of postings) {
      const candidates = (rowsByPosting.get(posting.id) ?? [])
        .sort((a, b) => b.score - a.score)
        .slice(0, CANDIDATES_PER_ROLE);

      const deptName = (posting.department ?? "").trim() || "General";
      const deptKey = deptName.toLowerCase();
      const deptId = deptKey.replace(/[^a-z0-9]+/g, "-");

      const role: RoleGroup = {
        id: posting.id,
        title: posting.job_title,
        departmentId: deptId,
        totalApplicants: candidates.length,
        candidates,
      };

      const dept =
        departmentsByKey.get(deptKey) ??
        ({ id: deptId, name: deptName, totalApplicants: 0, roles: [] } as DepartmentGroup);
      dept.roles.push(role);
      dept.totalApplicants += role.totalApplicants;
      departmentsByKey.set(deptKey, dept);
      totalApplicants += role.totalApplicants;
    }

    const departments = Array.from(departmentsByKey.values()).sort(
      (a, b) => b.totalApplicants - a.totalApplicants || a.name.localeCompare(b.name)
    );
    for (const dept of departments) {
      dept.roles.sort(
        (a, b) => b.totalApplicants - a.totalApplicants || a.title.localeCompare(b.title)
      );
    }

    const payload: RolesResponse = { departments, totalApplicants };
    return res.status(200).json({ success: true, ...payload });
  } catch (err: any) {
    console.error("[roles] Unexpected error:", err);
    return res
      .status(500)
      .json({ success: false, error: err.message || "Internal server error" });
  }
}
