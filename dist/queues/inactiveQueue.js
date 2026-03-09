"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inactiveQueue = void 0;
const bullmq_1 = require("bullmq");
const redisClient_1 = require("../lib/redisClient");
const redis = (0, redisClient_1.getRedisClient)();
if (!redis)
    throw new Error("Redis is required for the inactive queue. Set REDIS_URL (or REDIS_HOST/REDIS_PORT).");
exports.inactiveQueue = new bullmq_1.Queue("inactive-warning", {
    connection: redis,
});
