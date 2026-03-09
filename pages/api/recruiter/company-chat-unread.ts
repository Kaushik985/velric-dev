import { NextApiRequest, NextApiResponse } from "next";
import { getPooledSupabaseClient } from "@/lib/pooledSupabaseClient";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { userId, since } = req.query;

  if (!userId || typeof userId !== "string") {
    return res.status(400).json({ success: false, error: "userId is required" });
  }

  try {
    const supabase = getPooledSupabaseClient();

    // Fetch company_code first (required)
    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("company_code")
      .eq("id", userId)
      .single();

    if (userError || !userData?.company_code) {
      return res.status(200).json({ success: true, count: 0 });
    }

    const companyCode = userData.company_code;

    // Try to read DB-persisted last_read_at (graceful if table doesn't exist)
    let dbLastReadAt: string | null = null;
    try {
      const { data: readStatus } = await supabase
        .from("company_chat_read_status")
        .select("last_read_at")
        .eq("user_id", userId)
        .maybeSingle();
      dbLastReadAt = readStatus?.last_read_at || null;
    } catch {
      // Table may not exist yet — ignore and fall back to `since` param only
    }

    // Priority: explicit `since` query param > DB-persisted last_read_at
    const lastReadAt =
      (since && typeof since === "string" ? since : null) ||
      dbLastReadAt;

    let query = supabase
      .from("company_group_messages")
      .select("id", { count: "exact", head: true })
      .eq("company_code", companyCode)
      .neq("sender_id", userId);

    if (lastReadAt) {
      query = query.gt("created_at", lastReadAt);
    }

    const { count, error } = await query;

    if (error) {
      console.error("[COMPANY_CHAT_UNREAD] Error:", error);
      return res.status(500).json({ success: false, error: "Failed to count messages" });
    }

    return res.status(200).json({
      success: true,
      count: count || 0,
      companyCode,
      lastReadAt,
    });
  } catch (err: any) {
    console.error("[COMPANY_CHAT_UNREAD] Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Internal server error" });
  }
}
