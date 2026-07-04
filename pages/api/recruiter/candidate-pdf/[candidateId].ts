import { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getCandidateOverview } from "@/lib/pdf/candidateOverviewData";
import { buildCandidateOverviewPdf } from "@/lib/pdf/candidateOverviewPdf";

/**
 * GET /api/recruiter/candidate-pdf/[candidateId]?jobPostingId=...
 * Server-generated candidate overview PDF (P0 §3): parsed resume, AI recruiter
 * summary, mission scores, role fit, pipeline status. Recruiter-only.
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

    const pdfBytes = buildCandidateOverviewPdf(overview);
    const safeName = overview.candidate.name.replace(/[^a-zA-Z0-9_-]+/g, "_");

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Velric_Candidate_${safeName}.pdf"`
    );
    res.setHeader("Content-Length", pdfBytes.length);
    return res.status(200).send(Buffer.from(pdfBytes));
  } catch (err: any) {
    console.error("[candidate-pdf] generation failed:", err);
    return res
      .status(500)
      .json({ success: false, error: err.message || "PDF generation failed" });
  }
}
