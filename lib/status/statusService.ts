/**
 * statusService — the ONLY writer of candidate pipeline status.
 *
 * transitionCandidateStatus():
 *   1. validates the transition against the state machine,
 *   2. executes the atomic transition_candidate_status RPC (status upsert +
 *      audit event + rejection fan-out + inbox message, one transaction),
 *   3. emits best-effort Socket.IO events to the candidate's user room and the
 *      recruiter company room (realtime is an enhancement; callers must treat
 *      optimistic UI + refetch as the reliable path — sockets are unavailable
 *      on serverless deployments).
 */

import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { emitToUser, getOrCreateIO } from "@/lib/socketServer";
import {
  CandidateStatus,
  canTransition,
  isCandidateStatus,
  transitionError,
} from "./stateMachine";
import { inboxMessageForStatus } from "./statusMessages";

export interface TransitionInput {
  candidateId: string;
  jobPostingId: string;
  toStatus: CandidateStatus;
  /** User id performing the change (recruiter id, or null for system). */
  actorId?: string | null;
  actorType?: "recruiter" | "system" | "candidate";
  /** Free-text reason; stored on the audit event and, for rejections, on the progress row. */
  reason?: string | null;
  recruiterId?: string | null;
  recruiterName?: string | null;
  candidateName?: string | null;
  /** Pass res.socket.server from an API route to enable realtime emits. */
  httpServer?: any;
  /** Suppress the candidate inbox message (e.g. when the caller writes its own richer one). */
  skipInbox?: boolean;
}

export interface TransitionResult {
  ok: boolean;
  changed?: boolean;
  status?: number;
  error?: string;
  fromStatus?: CandidateStatus | null;
  toStatus?: CandidateStatus;
  cancelledMissions?: number;
  cancelledInterviews?: number;
  progressId?: string;
}

export const CANDIDATE_STATUS_CHANGED_EVENT = "candidate-status-changed";

export async function transitionCandidateStatus(
  input: TransitionInput
): Promise<TransitionResult> {
  const supabase = getPooledSupabaseClient();
  const {
    candidateId,
    jobPostingId,
    toStatus,
    actorId = null,
    actorType = "recruiter",
    reason = null,
    recruiterId = null,
    httpServer,
    skipInbox = false,
  } = input;

  if (!isCandidateStatus(toStatus)) {
    return { ok: false, status: 400, error: `Unknown status '${toStatus}'.` };
  }

  // Advisory legality check against the current row. The RPC itself serializes
  // concurrent writers with FOR UPDATE; a lost race here just returns changed=false.
  const { data: current } = await supabase
    .from("candidate_job_progress")
    .select("overall_status")
    .eq("candidate_id", candidateId)
    .eq("job_posting_id", jobPostingId)
    .maybeSingle();

  const fromStatus = (current?.overall_status ?? null) as CandidateStatus | null;
  if (!canTransition(fromStatus, toStatus)) {
    return {
      ok: false,
      status: 400,
      error: transitionError(fromStatus, toStatus) ?? "Illegal transition.",
      fromStatus,
      toStatus,
    };
  }

  // Context for the candidate-facing inbox copy.
  let candidateName = input.candidateName ?? null;
  let recruiterName = input.recruiterName ?? null;
  let jobTitle: string | null = null;
  let companyCode: string | null = null;

  const [candidateRow, jobRow, recruiterRow] = await Promise.all([
    candidateName
      ? Promise.resolve(null)
      : supabase.from("users").select("name").eq("id", candidateId).maybeSingle(),
    supabase
      .from("job_postings")
      .select("job_title")
      .eq("id", jobPostingId)
      .maybeSingle(),
    recruiterId
      ? supabase
          .from("users")
          .select("name, company_code")
          .eq("id", recruiterId)
          .maybeSingle()
      : Promise.resolve(null),
  ]);
  if (!candidateName) candidateName = (candidateRow as any)?.data?.name ?? null;
  jobTitle = (jobRow as any)?.data?.job_title ?? null;
  if (recruiterRow) {
    recruiterName = recruiterName ?? (recruiterRow as any)?.data?.name ?? null;
    companyCode = (recruiterRow as any)?.data?.company_code ?? null;
  }

  const inbox = skipInbox
    ? null
    : inboxMessageForStatus(toStatus, {
        candidateName,
        recruiterName,
        jobTitle,
        reason,
      });

  const { data, error } = await supabase.rpc("transition_candidate_status", {
    p_candidate_id: candidateId,
    p_job_posting_id: jobPostingId,
    p_to_status: toStatus,
    p_actor_id: actorId,
    p_actor_type: actorType,
    p_reason: reason,
    p_recruiter_id: recruiterId,
    p_recruiter_name: recruiterName,
    p_inbox_title: inbox?.title ?? null,
    p_inbox_message: inbox?.message ?? null,
  });

  if (error) {
    console.error("[statusService] transition RPC failed:", error);
    return { ok: false, status: 500, error: error.message };
  }

  const result = (data ?? {}) as Record<string, any>;
  const changed = Boolean(result.changed);

  if (changed && httpServer) {
    const payload = {
      candidateId,
      jobPostingId,
      status: toStatus,
      fromStatus: result.from_status ?? fromStatus,
      updatedAt: result.status_updated_at ?? new Date().toISOString(),
      changedBy: actorId,
    };
    emitToUser(httpServer, candidateId, CANDIDATE_STATUS_CHANGED_EVENT, payload);
    if (companyCode) {
      try {
        getOrCreateIO(httpServer)
          .to(`company:${companyCode}`)
          .emit(CANDIDATE_STATUS_CHANGED_EVENT, payload);
      } catch (err) {
        console.error("[statusService] company emit failed:", err);
      }
    }
  }

  return {
    ok: true,
    changed,
    fromStatus: (result.from_status ?? fromStatus) as CandidateStatus | null,
    toStatus,
    cancelledMissions: result.cancelled_missions ?? 0,
    cancelledInterviews: result.cancelled_interviews ?? 0,
    progressId: result.progress_id,
  };
}
