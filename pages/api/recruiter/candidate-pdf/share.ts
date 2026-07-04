import crypto from "crypto";
import { NextApiRequest, NextApiResponse } from "next";
import { withAuth } from "@/lib/apiAuth";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

/**
 * POST /api/recruiter/candidate-pdf/share — mint an opaque, expiring, revocable
 * share token so the candidate overview PDF can be opened without a Velric
 * account (GET /api/share/candidate-pdf/[token]).
 * DELETE — revoke a token ({ token }).
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = await withAuth(req, res);
  if (!user) return;
  if (!user.is_recruiter) {
    return res
      .status(403)
      .json({ success: false, error: "Recruiter access required." });
  }

  const supabase = getPooledSupabaseClient();

  if (req.method === "POST") {
    const { candidateId, jobPostingId, expiresInDays } = req.body ?? {};
    if (!candidateId) {
      return res.status(400).json({ success: false, error: "Missing candidateId." });
    }

    const token = crypto.randomBytes(32).toString("base64url");
    const days = Math.min(Math.max(Number(expiresInDays) || 30, 1), 90);
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();

    const { error } = await supabase.from("candidate_pdf_shares").insert({
      token,
      candidate_id: candidateId,
      job_posting_id: jobPostingId ?? null,
      created_by: user.id,
      expires_at: expiresAt,
    });
    if (error) {
      console.error("[candidate-pdf/share] insert failed:", error);
      return res.status(500).json({ success: false, error: error.message });
    }

    return res.status(200).json({
      success: true,
      token,
      url: `/api/share/candidate-pdf/${token}`,
      expiresAt,
    });
  }

  if (req.method === "DELETE") {
    const { token } = req.body ?? {};
    if (!token) {
      return res.status(400).json({ success: false, error: "Missing token." });
    }
    const { error } = await supabase
      .from("candidate_pdf_shares")
      .update({ revoked_at: new Date().toISOString() })
      .eq("token", token)
      .eq("created_by", user.id);
    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }
    return res.status(200).json({ success: true });
  }

  return res.status(405).json({ success: false, error: "Method not allowed" });
}
