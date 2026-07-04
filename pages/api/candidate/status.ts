import { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import {
  CandidateStatus,
  STATUS_LABELS,
  isCandidateStatus,
} from "@/lib/status/stateMachine";
import { CANDIDATE_STATUS_MESSAGES } from "@/lib/status/statusMessages";

/**
 * GET /api/candidate/status — the authed candidate's pipeline position per
 * role, with the human-readable message rendered on the candidate status tab.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const user = await withAuth(req, res);
  if (!user) return;

  const supabase = getPooledSupabaseClient();

  const { data: progressRows, error } = await supabase
    .from("candidate_job_progress")
    .select(
      "id, job_posting_id, overall_status, status_updated_at, current_stage, rejection_reason"
    )
    .eq("candidate_id", user.id)
    .order("status_updated_at", { ascending: false });

  if (error) {
    return res.status(500).json({ success: false, error: error.message });
  }

  const jobIds = Array.from(
    new Set((progressRows ?? []).map((r) => r.job_posting_id).filter(Boolean))
  );
  let jobsById: Record<string, { job_title: string; department: string | null }> = {};
  if (jobIds.length > 0) {
    const { data: jobs } = await supabase
      .from("job_postings")
      .select("id, job_title, department")
      .in("id", jobIds);
    for (const j of jobs ?? []) {
      jobsById[j.id] = { job_title: j.job_title, department: j.department };
    }
  }

  const statuses = (progressRows ?? []).map((row) => {
    const status = (
      isCandidateStatus(row.overall_status) ? row.overall_status : "under_review"
    ) as CandidateStatus;
    return {
      progressId: row.id,
      jobPostingId: row.job_posting_id,
      jobTitle: jobsById[row.job_posting_id]?.job_title ?? null,
      department: jobsById[row.job_posting_id]?.department ?? null,
      status,
      statusLabel: STATUS_LABELS[status],
      message: CANDIDATE_STATUS_MESSAGES[status],
      currentStage: row.current_stage,
      updatedAt: row.status_updated_at,
    };
  });

  return res.status(200).json({ success: true, statuses });
}
