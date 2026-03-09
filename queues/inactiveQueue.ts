import { Queue } from "bullmq";
import { getRedisClient } from "../lib/redisClient";

const redis = getRedisClient();
if (!redis) throw new Error("Redis is required for the inactive queue. Set REDIS_URL (or REDIS_HOST/REDIS_PORT).");

export const inactiveQueue = new Queue("inactive-warning", {
  connection: redis,
});
