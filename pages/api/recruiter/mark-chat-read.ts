import { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";
import { withAuth } from "@/lib/apiAuth";

/**
 * POST /api/recruiter/mark-chat-read
 * Body: { timestamp: string (ISO) }
 *
 * Persists the "last read" timestamp for the company group chat.
 * Uses an upsert into `company_chat_read_status` keyed by user_id.
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ success: false, error: "Method not allowed" });
  }

  const user = await withAuth(req, res);
  if (!user) return;

  const { timestamp } = req.body;
  if (!timestamp || typeof timestamp !== "string") {
    return res.status(400).json({ success: false, error: "timestamp (ISO string) is required" });
  }

  try {
    const supabase = getPooledSupabaseClient();

    const { error } = await supabase
      .from("company_chat_read_status")
      .upsert(
        {
          user_id: user.id,
          last_read_at: timestamp,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (error) {
      // If the table doesn't exist yet, log but return success so the
      // frontend doesn't show errors — localStorage still covers reads.
      console.error("[mark-chat-read] DB error (non-fatal):", error.message);
      return res.status(200).json({ success: true, persisted: false });
    }

    return res.status(200).json({ success: true, persisted: true });
  } catch (err: any) {
    console.error("[mark-chat-read] Unexpected error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
}
