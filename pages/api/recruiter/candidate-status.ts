import { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { isCandidateStatus } from "@/lib/status/stateMachine";
import { transitionCandidateStatus } from "@/lib/status/statusService";
import { canSendOffer, canSendRejection } from "@/utils/interviewValidation";

/**
 * Candidate pipeline status — the single workflow trigger (P0 §4).
 *
 * POST: transition a candidate's status on a job posting. One write fans out
 *       (atomically, via the transition_candidate_status RPC) to the progress
 *       row, the audit log, mission/interview cancellation on rejection, and
 *       the candidate's inbox; best-effort Socket.IO events update both
 *       dashboards in realtime.
 * GET:  ?jobPostingId= — list statuses for a job posting (recruiter dashboard),
 *       or ?candidateId= — list a candidate's statuses across the recruiter's
 *       postings.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = await withAuth(req, res);
  if (!user) return;

  if (!user.is_recruiter) {
    return res.status(403).json({
      success: false,
      error: "Only recruiters can manage candidate status.",
    });
  }

  if (req.method === "POST") {
    const { candidateId, jobPostingId, status, reason } = req.body ?? {};

    if (!candidateId || !jobPostingId || !status) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: candidateId, jobPostingId, status",
      });
    }
    if (!isCandidateStatus(status)) {
      return res.status(400).json({
        success: false,
        error: `Invalid status '${status}'.`,
      });
    }

    // Terminal-state guards reuse the interview-completion rules that already
    // govern the decision buttons.
    if (status === "offer") {
      const check = await canSendOffer(user.id, candidateId);
      if (!check.canSend) {
        return res.status(403).json({
          success: false,
          error: check.reason || "Cannot send an offer at this time.",
        });
      }
    } else if (status === "rejected") {
      const check = await canSendRejection(user.id, candidateId);
      if (!check.canSend) {
        return res.status(403).json({
          success: false,
          error: check.reason || "Cannot reject at this time.",
        });
      }
    }

    const result = await transitionCandidateStatus({
      candidateId,
      jobPostingId,
      toStatus: status,
      actorId: user.id,
      actorType: "recruiter",
      reason: reason ?? null,
      recruiterId: user.id,
      recruiterName: user.name,
      httpServer: (res as any).socket?.server,
    });

    if (!result.ok) {
      return res.status(result.status ?? 500).json({
        success: false,
        error: result.error,
        fromStatus: result.fromStatus,
      });
    }

    return res.status(200).json({
      success: true,
      changed: result.changed,
      fromStatus: result.fromStatus,
      toStatus: result.toStatus,
      cancelledMissions: result.cancelledMissions,
      cancelledInterviews: result.cancelledInterviews,
    });
  }

  if (req.method === "GET") {
    const supabase = getPooledSupabaseClient();
    const { jobPostingId, candidateId } = req.query;

    let query = supabase
      .from("candidate_job_progress")
      .select(
        "id, candidate_id, job_posting_id, overall_status, status_updated_at, status_updated_by, rejection_reason, current_stage"
      );

    if (typeof jobPostingId === "string" && jobPostingId) {
      query = query.eq("job_posting_id", jobPostingId);
    } else if (typeof candidateId === "string" && candidateId) {
      query = query.eq("candidate_id", candidateId);
    } else {
      return res.status(400).json({
        success: false,
        error: "Provide jobPostingId or candidateId.",
      });
    }

    const { data, error } = await query;
    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }
    return res.status(200).json({ success: true, statuses: data ?? [] });
  }

  return res.status(405).json({ success: false, error: "Method not allowed" });
}
