import dotenv from "dotenv";
dotenv.config();
import cron from "node-cron";
import { createClient } from "@supabase/supabase-js";
import { inactiveQueue } from "../queues/inactiveQueue";

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error(
    "NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY are required"
  );
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

/** Only queue users with valid email format so we never send to invalid addresses. */
function isValidEmailFormat(email: string | null): boolean {
  if (!email || typeof email !== "string") return false;
  const trimmed = email.trim();
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(trimmed);
}

cron.schedule("0 2 * * *", async () => {
  console.log("Running inactive user scan...");

  const batchSize = 500;
  let from = 0;

  while (true) {
    const fourteenDaysAgo = new Date(
      Date.now() - 14 * 24 * 60 * 60 * 1000
    ).toISOString();

    const { data: users, error } = await supabase
      .from("users")
      .select("id, email, name")
      .not("email", "is", null)
      .or("is_recruiter.is.null,is_recruiter.eq.false")
      .eq("inactive_warning_sent", false)
      .or(`last_active_at.is.null,last_active_at.lte."${fourteenDaysAgo}"`)
      .range(from, from + batchSize - 1);

    if (error) {
      console.error("[inactiveCron] Supabase error:", error);
      break;
    }

    if (!users || users.length === 0) break;

    for (const user of users) {
      if (!isValidEmailFormat(user.email)) continue;
      await inactiveQueue.add(
        "send-warning",
        { id: user.id, email: user.email, name: user.name },
        {
          attempts: 3,
          backoff: { type: "exponential", delay: 5000 },
        }
      );
    }

    from += batchSize;
  }

  console.log("Inactive scan completed.");
});
