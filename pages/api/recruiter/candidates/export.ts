import type { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { getCandidatesList } from "@/pages/api/recruiter/candidates";

const EXPORT_LIMIT = 1000;

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (s.includes(",") || s.includes('"') || s.includes("\n") || s.includes("\r")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * GET: Export current candidate list (same filters/scope/search as list) as CSV.
 * Query params: same as GET /api/recruiter/candidates (scope, search, domain, etc.).
 * Returns CSV with: Name, Email, Velric score, Role/industry, Missions taken, Candidate status, Source.
 */
const LOG_PREFIX = "[candidates/export]";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  console.log(LOG_PREFIX, "Request received", {
    method: req.method,
    queryKeys: Object.keys(req.query || {}),
    hasAuthHeader: Boolean(req.headers.authorization),
    hasCookie: Boolean(req.headers.cookie),
  });

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const user = await withAuth(req, res);
  if (!user) {
    console.log(LOG_PREFIX, "Auth failed: no user (401 sent by withAuth)");
    return;
  }
  if (!user.is_recruiter) {
    console.log(LOG_PREFIX, "Forbidden: not recruiter", { userId: user.id });
    return res.status(403).json({ success: false, error: "Recruiter access required." });
  }

  const recruiterId = user.id;
  const scope = (req.query.scope as string) || "all";
  console.log(LOG_PREFIX, "Auth OK", { recruiterId, scope });

  try {
    const exportQuery = {
      ...req.query,
      export: "1",
      limit: String(EXPORT_LIMIT),
      page: "1",
    };
    const exportReq = { ...req, query: exportQuery } as unknown as NextApiRequest;
    const supabase = getPooledSupabaseClient();

    console.log(LOG_PREFIX, "Fetching candidates via getCandidatesList (no internal HTTP)");

    const { candidates } = await getCandidatesList(exportReq, user, supabase);

    console.log(LOG_PREFIX, "Candidates loaded", { count: candidates.length });

    const bom = "\uFEFF";
    if (candidates.length === 0) {
      const header = "Name,Email,Velric score,Role / industry,Missions taken,Candidate status,Source\n";
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", 'attachment; filename="candidates-export.csv"');
      return res.status(200).send(bom + header);
    }

    const candidateIds = candidates.map((c) => c.id);

    const [decisionsRes, completedRes, requestsRes] = await Promise.all([
      supabase
        .from("recruiter_decisions")
        .select("candidate_id, decision_type")
        .eq("recruiter_id", recruiterId)
        .in("candidate_id", candidateIds)
        .eq("decision_type", "reject"),
      supabase
        .from("interview_completion_tracking")
        .select("candidate_id")
        .eq("recruiter_id", recruiterId)
        .in("candidate_id", candidateIds)
        .eq("completion_status", "completed"),
      supabase
        .from("interview_requests")
        .select("candidate_id")
        .eq("recruiter_id", recruiterId)
        .in("candidate_id", candidateIds)
        .in("status", ["pending", "accepted", "scheduled", "in-progress", "awaiting-feedback"]),
    ]);

    const rejectedIds = new Set(
      (decisionsRes.data || []).map((r: { candidate_id: string }) => r.candidate_id)
    );
    const completedIds = new Set(
      (completedRes.data || []).map((r: { candidate_id: string }) => r.candidate_id)
    );
    const hasRequestIds = new Set(
      (requestsRes.data || []).map((r: { candidate_id: string }) => r.candidate_id)
    );
    console.log(LOG_PREFIX, "Status lookups done", {
      rejected: rejectedIds.size,
      completed: completedIds.size,
      hasRequest: hasRequestIds.size,
    });

    function getStatus(candidateId: string): string {
      if (rejectedIds.has(candidateId)) return "Rejected";
      if (completedIds.has(candidateId)) return "Interviewed";
      if (hasRequestIds.has(candidateId)) return "Shortlisted";
      return "New";
    }

    const sourceLabel = scope === "company" ? "Company-specific" : "General pool";

    const rows = candidates.map((c) => {
      const roleIndustry = [c.domain, c.industry].filter(Boolean).join(" / ") || "";
      return [
        escapeCsvCell(c.name),
        escapeCsvCell(c.email),
        escapeCsvCell(c.velricScore != null ? c.velricScore.toFixed(1) : ""),
        escapeCsvCell(roleIndustry),
        escapeCsvCell(c.missionsCompleted ?? 0),
        escapeCsvCell(getStatus(c.id)),
        escapeCsvCell(sourceLabel),
      ].join(",");
    });

    const header =
      "Name,Email,Velric score,Role / industry,Missions taken,Candidate status,Source\n";
    const csv = bom + header + rows.join("\n");

    const filename = `candidates-export-${new Date().toISOString().slice(0, 10)}.csv`;
    console.log(LOG_PREFIX, "Sending CSV", { rows: rows.length, filename });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.status(200).send(csv);
  } catch (err: any) {
    console.error(LOG_PREFIX, "Error:", err?.message || err, err?.stack);
    return res.status(500).json({
      success: false,
      error: err.message || "Export failed",
    });
  }
}
