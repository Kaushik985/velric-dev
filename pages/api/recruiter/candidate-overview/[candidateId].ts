import { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getCandidateOverview } from "@/lib/pdf/candidateOverviewData";

/**
 * GET /api/recruiter/candidate-overview/[candidateId]?jobPostingId=...
 * JSON twin of the candidate PDF — same assembly service feeds the recruiter
 * profile panel (P0 §2): resume, AI summary, scores, status, mission history.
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

  const candidateId = req.query.candidateId;
  const jobPostingId =
    typeof req.query.jobPostingId === "string" && req.query.jobPostingId
      ? req.query.jobPostingId
      : null;

  if (typeof candidateId !== "string" || !candidateId) {
    return res.status(400).json({ success: false, error: "Missing candidateId." });
  }

  try {
    const overview = await getCandidateOverview(candidateId, jobPostingId);
    if (!overview) {
      return res.status(404).json({ success: false, error: "Candidate not found." });
    }
    return res.status(200).json({ success: true, overview });
  } catch (err: any) {
    console.error("[candidate-overview] failed:", err);
    return res
      .status(500)
      .json({ success: false, error: err.message || "Internal server error" });
  }
}
