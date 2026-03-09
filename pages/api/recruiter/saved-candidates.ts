import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { withAuth } from "@/lib/apiAuth";

/**
 * GET: Return saved candidate IDs for the authenticated recruiter.
 * POST: Add a candidate to saved (body: { candidateId }).
 * DELETE: Remove a candidate from saved (body: { candidateId } or query: candidateId).
 */
export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET" && req.method !== "POST" && req.method !== "DELETE") {
    res.setHeader("Allow", ["GET", "POST", "DELETE"]);
    res.status(405).json({ success: false, error: "Method not allowed" });
    return;
  }

  const user = await withAuth(req, res);
  if (!user) return;
  if (!user.is_recruiter) {
    res.status(403).json({ success: false, error: "Recruiter access required." });
    return;
  }

  const recruiterId = user.id;
  const supabase = getPooledSupabaseClient();

  if (req.method === "GET") {
    const { data, error } = await supabase
      .from("recruiter_saved_candidates")
      .select("candidate_id")
      .eq("recruiter_id", recruiterId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("[saved-candidates] GET error:", error);
      res.status(500).json({ success: false, error: "Failed to load saved candidates." });
      return;
    }

    const savedIds = (data || []).map((r: { candidate_id: string }) => r.candidate_id);
    res.status(200).json({ success: true, savedIds });
    return;
  }

  const candidateId =
    (req.body?.candidateId as string)?.trim() ||
    (req.query.candidateId as string)?.trim();
  if (!candidateId) {
    res.status(400).json({ success: false, error: "candidateId is required." });
    return;
  }

  if (req.method === "POST") {
    const { error } = await supabase
      .from("recruiter_saved_candidates")
      .upsert(
        { recruiter_id: recruiterId, candidate_id: candidateId },
        { onConflict: "recruiter_id,candidate_id" }
      );

    if (error) {
      console.error("[saved-candidates] POST error:", error);
      res.status(500).json({ success: false, error: "Failed to save candidate." });
      return;
    }
    res.status(200).json({ success: true, saved: true });
    return;
  }

  if (req.method === "DELETE") {
    const { error } = await supabase
      .from("recruiter_saved_candidates")
      .delete()
      .eq("recruiter_id", recruiterId)
      .eq("candidate_id", candidateId);

    if (error) {
      console.error("[saved-candidates] DELETE error:", error);
      res.status(500).json({ success: false, error: "Failed to remove saved candidate." });
      return;
    }
    res.status(200).json({ success: true, removed: true });
    return;
  }
}
