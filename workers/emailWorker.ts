import dotenv from "dotenv";
dotenv.config();
import { Worker } from "bullmq";
import { getRedisClient } from "../lib/redisClient";
import { createClient } from "@supabase/supabase-js";

const redis = getRedisClient();
if (!redis) throw new Error("Redis is required for the email worker. Set REDIS_URL (or REDIS_HOST/REDIS_PORT).");
import { sendInactivityWarningEmail } from "../lib/emailService";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error(
    "NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY are required"
  );
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

function isValidEmailFormat(email: string | null): boolean {
  if (!email || typeof email !== "string") return false;
  const trimmed = email.trim();
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(trimmed);
}

const worker = new Worker(
  "inactive-warning",
  async (job) => {
    const { id, email, name } = job.data as { id: string; email: string; name?: string };

    if (!isValidEmailFormat(email)) {
      console.warn(`[emailWorker] Skipping invalid email for user ${id}`);
      return;
    }

    const { data } = await supabase
      .from("users")
      .select("inactive_warning_sent")
      .eq("id", id)
      .single();

    if (data?.inactive_warning_sent) return;

    const result = await sendInactivityWarningEmail({ recipientEmail: email, recipientName: name });
    if (!result.success) throw new Error(result.error ?? "Failed to send email");

    await supabase
      .from("users")
      .update({
        inactive_warning_sent: true,
        inactive_warning_sent_at: new Date().toISOString(),
      })
      .eq("id", id);

    console.log(`Inactive email sent to ${email}`);
  },
  { connection: redis }
);

worker.on("failed", (job, err) => {
  console.error(`[emailWorker] Job ${job?.id} failed:`, err?.message);
});
