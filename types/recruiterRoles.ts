/**
 * Data contract for the recruiter dashboard v2 hierarchy
 * (GET /api/recruiter/roles) and the candidate status API.
 */

import type { CandidateStatus } from "@/lib/status/stateMachine";

export interface CandidateRowData {
  id: string;
  name: string;
  profileImage: string | null;
  /** Up to 3 skills extracted from the parsed resume (survey fallback). */
  topSkills: string[];
  /** Display score, 0–100 (canonical 0–10 × 10). */
  score: number;
  /** Canonical Velric score, 0–10. */
  scoreRaw: number;
  missionsCompleted: number;
  status: CandidateStatus;
  /** candidate_job_progress.id for this candidate+role. */
  progressId: string;
}

export interface RoleGroup {
  /** job_postings.id */
  id: string;
  title: string;
  departmentId: string;
  totalApplicants: number;
  candidates: CandidateRowData[];
}

export interface DepartmentGroup {
  /** Slug of the (case-folded) department name. */
  id: string;
  name: string;
  totalApplicants: number;
  roles: RoleGroup[];
}

export interface RolesResponse {
  departments: DepartmentGroup[];
  totalApplicants: number;
}

export interface CandidateStatusChangedPayload {
  candidateId: string;
  jobPostingId: string;
  status: CandidateStatus;
  fromStatus: CandidateStatus | null;
  updatedAt: string;
  changedBy: string | null;
}
