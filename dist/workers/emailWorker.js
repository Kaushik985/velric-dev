"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const bullmq_1 = require("bullmq");
const redisClient_1 = require("../lib/redisClient");
const supabase_js_1 = require("@supabase/supabase-js");
const redis = (0, redisClient_1.getRedisClient)();
if (!redis)
    throw new Error("Redis is required for the email worker. Set REDIS_URL (or REDIS_HOST/REDIS_PORT).");
const emailService_1 = require("../lib/emailService");
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !supabaseServiceKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL (or SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY are required");
}
const supabase = (0, supabase_js_1.createClient)(supabaseUrl, supabaseServiceKey);
const worker = new bullmq_1.Worker("inactive-warning", async (job) => {
    const { id, email, name } = job.data;
    const { data } = await supabase
        .from("users")
        .select("inactive_warning_sent")
        .eq("id", id)
        .single();
    if (data?.inactive_warning_sent)
        return;
    const result = await (0, emailService_1.sendInactivityWarningEmail)({ recipientEmail: email, recipientName: name });
    if (!result.success)
        throw new Error(result.error ?? "Failed to send email");
    await supabase
        .from("users")
        .update({
        inactive_warning_sent: true,
        inactive_warning_sent_at: new Date().toISOString(),
    })
        .eq("id", id);
    console.log(`Inactive email sent to ${email}`);
}, { connection: redis });
worker.on("failed", (job, err) => {
    console.error(`[emailWorker] Job ${job?.id} failed:`, err?.message);
});
