import type { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { withAuth } from "@/lib/apiAuth";

const MAX_SUGGESTIONS = 80;

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse<{ success: boolean; skills?: string[]; error?: string }>
) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const user = await withAuth(req, res);
  if (!user) return;
  if (!user.is_recruiter) {
    return res.status(403).json({ success: false, error: "Forbidden. Recruiter access required." });
  }

  try {
    const supabase = getPooledSupabaseClient();
    const { data: rows, error } = await supabase
      .from("survey_responses")
      .select("mission_subareas, strength_areas");

    if (error) {
      console.error("[suggested-skills] Supabase error:", error);
      return res.status(500).json({ success: false, error: error.message });
    }

    const set = new Set<string>();
    (rows || []).forEach((row: { mission_subareas?: string[]; strength_areas?: string[] }) => {
      const sub = Array.isArray(row.mission_subareas) ? row.mission_subareas : [];
      const str = Array.isArray(row.strength_areas) ? row.strength_areas : [];
      [...sub, ...str].forEach((s) => {
        const t = typeof s === "string" ? s.trim() : "";
        if (t) set.add(t);
      });
    });

    const skills = Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" })).slice(0, MAX_SUGGESTIONS);
    return res.status(200).json({ success: true, skills });
  } catch (err: any) {
    console.error("[suggested-skills] Error:", err);
    return res.status(500).json({ success: false, error: err?.message || "Failed to load suggestions" });
  }
}
