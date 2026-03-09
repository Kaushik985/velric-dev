"use strict";
/**
 * Background Job Queue System
 * Uses Redis for job queuing and processing
 * Supports async mission generation and other background tasks
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.enqueueJob = enqueueJob;
exports.dequeueJob = dequeueJob;
exports.completeJob = completeJob;
exports.failJob = failJob;
exports.getJobStatus = getJobStatus;
exports.processJobQueue = processJobQueue;
exports.getQueueStats = getQueueStats;
const redisClient_1 = require("./redisClient");
const QUEUE_PREFIX = 'velric:queue:';
const JOB_PREFIX = 'velric:job:';
const PROCESSING_SET = 'velric:processing';
/**
 * Generate unique job ID
 */
function generateJobId() {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}
/**
 * Add a job to the queue
 */
async function enqueueJob(type, payload, options = {}) {
    const redis = (0, redisClient_1.getRedisClient)();
    if (!redis) {
        throw new Error('Redis not available. Cannot queue job.');
    }
    const jobId = generateJobId();
    const job = {
        id: jobId,
        type,
        payload,
        status: 'pending',
        createdAt: Date.now(),
        retries: 0,
        maxRetries: options.maxRetries || 3,
    };
    const delay = options.delay || 0;
    const priority = options.priority || 0;
    // Store job data
    await redis.setex(`${JOB_PREFIX}${jobId}`, 86400, // 24 hours TTL
    JSON.stringify(job));
    // Add to queue with priority
    // Using sorted set for priority queue
    const score = Date.now() + (delay * 1000) - (priority * 1000000);
    await redis.zadd(`${QUEUE_PREFIX}${type}`, score, jobId);
    console.log(`[Job Queue] ✅ Enqueued job ${jobId} of type ${type}`);
    return jobId;
}
/**
 * Get next job from queue (non-blocking)
 */
async function dequeueJob(type) {
    const redis = (0, redisClient_1.getRedisClient)();
    if (!redis) {
        return null;
    }
    try {
        // Get job with lowest score (highest priority, oldest)
        const result = await redis.zrange(`${QUEUE_PREFIX}${type}`, 0, 0);
        if (!result || result.length === 0) {
            return null;
        }
        const jobId = result[0];
        const now = Date.now();
        // Check if job is ready (delay has passed)
        const score = await redis.zscore(`${QUEUE_PREFIX}${type}`, jobId);
        if (score && parseInt(score.toString()) > now) {
            return null; // Job not ready yet
        }
        // Move to processing set
        await redis.zrem(`${QUEUE_PREFIX}${type}`, jobId);
        await redis.sadd(PROCESSING_SET, jobId);
        // Get job data
        const jobData = await redis.get(`${JOB_PREFIX}${jobId}`);
        if (!jobData) {
            await redis.srem(PROCESSING_SET, jobId);
            return null;
        }
        const job = JSON.parse(jobData);
        job.status = 'processing';
        job.startedAt = Date.now();
        // Update job status
        await redis.setex(`${JOB_PREFIX}${jobId}`, 86400, JSON.stringify(job));
        return job;
    }
    catch (error) {
        console.error('[Job Queue] Error dequeuing job:', error);
        return null;
    }
}
/**
 * Mark job as completed
 */
async function completeJob(jobId, result) {
    const redis = (0, redisClient_1.getRedisClient)();
    if (!redis) {
        return;
    }
    try {
        const jobData = await redis.get(`${JOB_PREFIX}${jobId}`);
        if (!jobData) {
            return;
        }
        const job = JSON.parse(jobData);
        job.status = 'completed';
        job.completedAt = Date.now();
        if (result) {
            job.payload = { ...job.payload, result };
        }
        await redis.setex(`${JOB_PREFIX}${jobId}`, 86400, JSON.stringify(job));
        await redis.srem(PROCESSING_SET, jobId);
        console.log(`[Job Queue] ✅ Completed job ${jobId}`);
    }
    catch (error) {
        console.error('[Job Queue] Error completing job:', error);
    }
}
/**
 * Mark job as failed
 */
async function failJob(jobId, error, retry = true) {
    const redis = (0, redisClient_1.getRedisClient)();
    if (!redis) {
        return;
    }
    try {
        const jobData = await redis.get(`${JOB_PREFIX}${jobId}`);
        if (!jobData) {
            return;
        }
        const job = JSON.parse(jobData);
        job.retries += 1;
        job.error = error;
        if (retry && job.retries < job.maxRetries) {
            // Retry job
            job.status = 'pending';
            const delay = Math.pow(2, job.retries) * 1000; // Exponential backoff
            const score = Date.now() + delay;
            await redis.zadd(`${QUEUE_PREFIX}${job.type}`, score, jobId);
            await redis.setex(`${JOB_PREFIX}${jobId}`, 86400, JSON.stringify(job));
            await redis.srem(PROCESSING_SET, jobId);
            console.log(`[Job Queue] 🔄 Retrying job ${jobId} (attempt ${job.retries}/${job.maxRetries})`);
        }
        else {
            // Mark as failed permanently
            job.status = 'failed';
            job.completedAt = Date.now();
            await redis.setex(`${JOB_PREFIX}${jobId}`, 86400, JSON.stringify(job));
            await redis.srem(PROCESSING_SET, jobId);
            console.log(`[Job Queue] ❌ Failed job ${jobId} after ${job.retries} retries`);
        }
    }
    catch (err) {
        console.error('[Job Queue] Error failing job:', err);
    }
}
/**
 * Get job status
 */
async function getJobStatus(jobId) {
    const redis = (0, redisClient_1.getRedisClient)();
    if (!redis) {
        return null;
    }
    try {
        const jobData = await redis.get(`${JOB_PREFIX}${jobId}`);
        if (!jobData) {
            return null;
        }
        return JSON.parse(jobData);
    }
    catch (error) {
        console.error('[Job Queue] Error getting job status:', error);
        return null;
    }
}
/**
 * Process jobs in the background
 * This should be called periodically or in a worker process
 */
async function processJobQueue(type, processor) {
    const job = await dequeueJob(type);
    if (!job) {
        return;
    }
    try {
        console.log(`[Job Queue] Processing job ${job.id} of type ${type}`);
        const result = await processor(job);
        await completeJob(job.id, result);
    }
    catch (error) {
        console.error(`[Job Queue] Error processing job ${job.id}:`, error);
        await failJob(job.id, error.message || 'Unknown error', true);
    }
}
/**
 * Get queue stats
 */
async function getQueueStats(type) {
    const redis = (0, redisClient_1.getRedisClient)();
    if (!redis) {
        return { pending: 0, processing: 0, completed: 0, failed: 0 };
    }
    try {
        const pending = await redis.zcard(`${QUEUE_PREFIX}${type}`);
        const processing = await redis.scard(PROCESSING_SET);
        // Count completed/failed jobs (this is approximate, would need better tracking for exact counts)
        return {
            pending,
            processing,
            completed: 0, // Would need separate tracking
            failed: 0, // Would need separate tracking
        };
    }
    catch (error) {
        console.error('[Job Queue] Error getting queue stats:', error);
        return { pending: 0, processing: 0, completed: 0, failed: 0 };
    }
}
