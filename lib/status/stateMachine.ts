/**
 * Candidate pipeline state machine — the single definition of the status enum,
 * its ordering, display labels, and legal transitions.
 *
 * The canonical value lives in candidate_job_progress.overall_status (see
 * migrations/candidate_status_workflow.sql). All writes go through
 * lib/status/statusService.ts, which validates against this module before
 * calling the atomic transition_candidate_status RPC.
 */

export const CANDIDATE_STATUSES = [
  "new_applicant",
  "under_review",
  "mission_assigned",
  "mission_completed",
  "moved_to_interview",
  "offer",
  "rejected",
] as const;

export type CandidateStatus = (typeof CANDIDATE_STATUSES)[number];

/** Pipeline position; rejected sits outside the forward ordering. */
const STATUS_ORDER: Record<CandidateStatus, number> = {
  new_applicant: 0,
  under_review: 1,
  mission_assigned: 2,
  mission_completed: 3,
  moved_to_interview: 4,
  offer: 5,
  rejected: -1,
};

export const TERMINAL_STATUSES: CandidateStatus[] = ["rejected", "offer"];

export const STATUS_LABELS: Record<CandidateStatus, string> = {
  new_applicant: "New Applicant",
  under_review: "Under Review",
  mission_assigned: "Mission Assigned",
  mission_completed: "Mission Completed",
  moved_to_interview: "Interview",
  offer: "Offer",
  rejected: "Rejected",
};

export function isCandidateStatus(value: unknown): value is CandidateStatus {
  return (
    typeof value === "string" &&
    (CANDIDATE_STATUSES as readonly string[]).includes(value)
  );
}

export function isTerminal(status: CandidateStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

/**
 * A transition is legal when:
 *  - the target differs from the source,
 *  - the source is not terminal,
 *  - and the target is 'rejected' (reachable from any non-terminal state) or a
 *    FORWARD move in the pipeline (recruiters may skip stages, e.g.
 *    new_applicant → moved_to_interview, but never move a candidate backwards).
 * A missing source (no progress row yet) accepts any status.
 */
export function canTransition(
  from: CandidateStatus | null | undefined,
  to: CandidateStatus
): boolean {
  if (!from) return true;
  if (from === to) return false;
  if (isTerminal(from)) return false;
  if (to === "rejected") return true;
  return STATUS_ORDER[to] > STATUS_ORDER[from];
}

/** The single next forward stage, or null at the end of the pipeline. */
export function nextStatus(from: CandidateStatus): CandidateStatus | null {
  if (isTerminal(from)) return null;
  const forward = CANDIDATE_STATUSES.filter(
    (s) => STATUS_ORDER[s] === STATUS_ORDER[from] + 1
  );
  return forward[0] ?? null;
}

/** Explains an illegal transition for API error messages. */
export function transitionError(
  from: CandidateStatus | null | undefined,
  to: CandidateStatus
): string | null {
  if (canTransition(from, to)) return null;
  if (from === to) return `Candidate is already '${STATUS_LABELS[to]}'.`;
  if (from && isTerminal(from))
    return `Candidate is in the terminal state '${STATUS_LABELS[from]}' and cannot be moved.`;
  return `Cannot move a candidate backwards from '${STATUS_LABELS[from as CandidateStatus]}' to '${STATUS_LABELS[to]}'.`;
}
