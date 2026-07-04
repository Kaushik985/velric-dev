import { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { getCandidateOverview } from "@/lib/pdf/candidateOverviewData";
import { buildCandidateOverviewPdf } from "@/lib/pdf/candidateOverviewPdf";
import { rateLimitMiddleware, RATE_LIMITS } from "@/lib/rateLimiter";

/**
 * GET /api/share/candidate-pdf/[token] — public (no auth) candidate overview
 * PDF via an opaque share token. Tokens expire, are revocable, and access is
 * counted; the endpoint is rate-limited per IP to slow enumeration.
 */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const token = req.query.token;
  if (typeof token !== "string" || token.length < 20) {
    return res.status(404).json({ success: false, error: "Not found." });
  }

  const supabase = getPooledSupabaseClient();
  const { data: share } = await supabase
    .from("candidate_pdf_shares")
    .select("id, candidate_id, job_posting_id, expires_at, revoked_at, access_count")
    .eq("token", token)
    .maybeSingle();

  // Uniform 404 for unknown, revoked, and expired tokens — no oracle.
  if (
    !share ||
    share.revoked_at ||
    (share.expires_at && new Date(share.expires_at).getTime() < Date.now())
  ) {
    return res.status(404).json({ success: false, error: "Not found." });
  }

  try {
    const overview = await getCandidateOverview(
      share.candidate_id,
      share.job_posting_id ?? null
    );
    if (!overview) {
      return res.status(404).json({ success: false, error: "Not found." });
    }

    // Best-effort access accounting.
    supabase
      .from("candidate_pdf_shares")
      .update({
        access_count: (share.access_count ?? 0) + 1,
        last_accessed_at: new Date().toISOString(),
      })
      .eq("id", share.id)
      .then(({ error }) => {
        if (error) console.warn("[share/candidate-pdf] access count update failed:", error);
      });

    const pdfBytes = buildCandidateOverviewPdf(overview);
    const safeName = overview.candidate.name.replace(/[^a-zA-Z0-9_-]+/g, "_");

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="Velric_Candidate_${safeName}.pdf"`
    );
    res.setHeader("Content-Length", pdfBytes.length);
    res.setHeader("Cache-Control", "private, no-store");
    return res.status(200).send(Buffer.from(pdfBytes));
  } catch (err: any) {
    console.error("[share/candidate-pdf] generation failed:", err);
    return res.status(500).json({ success: false, error: "PDF generation failed" });
  }
}

export default rateLimitMiddleware(handler, {
  ...RATE_LIMITS.STRICT,
  keyPrefix: "ratelimit:pdf-share",
});
