import { useEffect, useState } from "react";
import { api } from "@/utils/apiClient";
import type { CandidateOverview } from "@/lib/pdf/candidateOverviewData";

/**
 * Loads the full candidate overview (resume, AI summary, scores, status,
 * mission history) for the slide-in panel — the JSON twin of the PDF, so
 * panel and document always agree.
 */
export function useCandidatePanelData(
  candidateId: string | null,
  jobPostingId: string | null
) {
  const [overview, setOverview] = useState<CandidateOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!candidateId) {
      setOverview(null);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    const params = jobPostingId ? `?jobPostingId=${encodeURIComponent(jobPostingId)}` : "";
    api
      .get(`/api/recruiter/candidate-overview/${candidateId}${params}`)
      .then((response) => {
        if (cancelled) return;
        if (response.success && response.overview) {
          setOverview(response.overview as CandidateOverview);
        } else {
          setError(response.error || "Failed to load candidate.");
        }
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || "Failed to load candidate.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Record the profile view (best-effort parity with the legacy modal).
    let recruiterId: string | null = null;
    try {
      recruiterId = JSON.parse(localStorage.getItem("velric_user") || "null")?.id ?? null;
    } catch {
      recruiterId = null;
    }
    api
      .post("/api/user/view-profile", { candidateId, recruiterId })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [candidateId, jobPostingId]);

  return { overview, loading, error };
}
