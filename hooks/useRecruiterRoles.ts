import { useCallback, useEffect, useRef, useState } from "react";
import { io as ioClient, type Socket } from "socket.io-client";
import { api } from "@/utils/apiClient";
import type { CandidateStatus } from "@/lib/status/stateMachine";
import type {
  CandidateStatusChangedPayload,
  DepartmentGroup,
} from "@/types/recruiterRoles";

/**
 * Data hook for the recruiter dashboard v2 (P0 §1):
 *  - loads the department → role → candidate hierarchy from /api/recruiter/roles
 *  - optimistic status changes with rollback (POST /api/recruiter/candidate-status)
 *  - best-effort realtime: joins the recruiter's company room and patches rows
 *    on 'candidate-status-changed', with a debounced safety refetch.
 * The reliable update path is optimistic UI + refetch; sockets are enhancement
 * only (unavailable on serverless deployments).
 */
export function useRecruiterRoles() {
  const [departments, setDepartments] = useState<DepartmentGroup[]>([]);
  const [totalApplicants, setTotalApplicants] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const refetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      const response = await api.get("/api/recruiter/roles");
      if (response.success) {
        setDepartments(response.departments ?? []);
        setTotalApplicants(response.totalApplicants ?? 0);
        setError(null);
      } else {
        setError(response.error || "Failed to load the pipeline.");
      }
    } catch (err: any) {
      setError(err?.message || "Failed to load the pipeline.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** Patch one candidate row's status in the tree (pure, no refetch). */
  const patchStatus = useCallback(
    (candidateId: string, jobPostingId: string, status: CandidateStatus) => {
      setDepartments((prev) =>
        prev.map((dept) => ({
          ...dept,
          roles: dept.roles.map((role) =>
            role.id !== jobPostingId
              ? role
              : {
                  ...role,
                  candidates: role.candidates.map((c) =>
                    c.id === candidateId ? { ...c, status } : c
                  ),
                }
          ),
        }))
      );
    },
    []
  );

  /**
   * Optimistically set the new status, then confirm with the API; roll back
   * and surface the error on failure.
   */
  const changeStatus = useCallback(
    async (
      candidateId: string,
      jobPostingId: string,
      status: CandidateStatus,
      previous: CandidateStatus,
      reason?: string
    ): Promise<{ ok: boolean; error?: string }> => {
      patchStatus(candidateId, jobPostingId, status);
      const response = await api.post("/api/recruiter/candidate-status", {
        candidateId,
        jobPostingId,
        status,
        reason,
      });
      if (!response.success) {
        patchStatus(candidateId, jobPostingId, previous);
        return { ok: false, error: response.error || "Status change failed." };
      }
      return { ok: true };
    },
    [patchStatus]
  );

  // Best-effort realtime updates via the company room.
  useEffect(() => {
    let mounted = true;
    let user: any = null;
    try {
      user = JSON.parse(localStorage.getItem("velric_user") || "null");
    } catch {
      user = null;
    }
    const companyCode = user?.company_code;
    if (!user?.id || !companyCode) return;

    const init = async () => {
      try {
        await fetch("/api/socket");
        const socket = ioClient({ transports: ["websocket", "polling"] });
        socketRef.current = socket;
        socket.on("connect", () => {
          socket.emit("join-company", {
            userId: user.id,
            userName: user.name ?? "",
            companyCode,
          });
        });
        socket.on(
          "candidate-status-changed",
          (data: CandidateStatusChangedPayload) => {
            if (!mounted || !data?.candidateId || !data?.jobPostingId) return;
            patchStatus(data.candidateId, data.jobPostingId, data.status);
            // Debounced safety refetch to reconcile fan-out effects
            // (cancelled missions, new applicants, ordering).
            if (refetchTimerRef.current) clearTimeout(refetchTimerRef.current);
            refetchTimerRef.current = setTimeout(() => {
              if (mounted) load();
            }, 4000);
          }
        );
      } catch {
        // Socket unavailable — refetch-on-action covers updates.
      }
    };
    init();

    return () => {
      mounted = false;
      if (refetchTimerRef.current) clearTimeout(refetchTimerRef.current);
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [patchStatus, load]);

  return {
    departments,
    totalApplicants,
    loading,
    error,
    refetch: load,
    changeStatus,
  };
}
