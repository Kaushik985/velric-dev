import { Blueprint } from '@/types/blueprint';

export const asyncQueueProcessor: Blueprint = {
  id: 'bp_async_queue_001',
  name: 'Async Job Queue Processor',
  slug: 'async-queue-processor',
  description: 'A job queue processor with retry logic, concurrency control, and dead letter queue handling. Tests async/await patterns, race conditions, and memory management.',

  category: 'backend',
  subcategory: 'async',
  language: 'javascript',
  framework: undefined,
  difficulty: 'advanced',

  code: `/**
 * Async Job Queue Processor
 * Processes jobs with retry logic, concurrency control, and error handling
 */

class JobQueue {
  constructor(options = {}) {
    this.queue = [];
    this.processing = new Set();
    this.deadLetterQueue = [];
    this.results = new Map();

    this.concurrency = options.concurrency || 3;
    this.maxRetries = options.maxRetries || 3;
    this.retryDelay = options.retryDelay || 1000;
    this.isRunning = false;
    this.processedCount = 0;
    this.failedCount = 0;
  }

  /**
   * Add a job to the queue
   * @param {Object} job - Job with id, handler, and data
   */
  async enqueue(job) {
    if (!job.id || !job.handler) {
      throw new Error('Job must have id and handler');
    }

    const jobEntry = {
      ...job,
      attempts: 0,
      status: 'pending',
      createdAt: Date.now(),
    };

    this.queue.push(jobEntry);

    if (this.isRunning) {
      this._processNext();
    }

    return job.id;
  }

  /**
   * Start processing the queue
   */
  async start() {
    if (this.isRunning) return;

    this.isRunning = true;

    // Process up to concurrency limit
    const workers = [];
    for (let i = 0; i < this.concurrency; i++) {
      workers.push(this._processNext());
    }

    await Promise.all(workers);
  }

  /**
   * Stop processing (gracefully)
   */
  async stop() {
    this.isRunning = false;

    // Wait for current jobs to finish
    while (this.processing.size > 0) {
      await this._delay(100);
    }
  }

  /**
   * Process the next job in queue
   */
  async _processNext() {
    if (!this.isRunning) return;

    const job = this.queue.find(j => j.status === 'pending');
    if (!job) return;

    // Mark as processing
    job.status = 'processing';
    this.processing.add(job.id);

    try {
      job.attempts++;
      const result = await job.handler(job.data);

      // Success
      job.status = 'completed';
      job.completedAt = Date.now();
      this.results.set(job.id, { success: true, result });
      this.processedCount++;

    } catch (error) {
      // Handle failure
      if (job.attempts < this.maxRetries) {
        // Retry after delay
        job.status = 'pending';
        await this._delay(this.retryDelay * job.attempts);
      } else {
        // Move to dead letter queue
        job.status = 'failed';
        job.error = error.message;
        this.deadLetterQueue.push(job);
        this.results.set(job.id, { success: false, error: error.message });
        this.failedCount++;
      }
    } finally {
      this.processing.delete(job.id);
    }

    // Continue processing
    if (this.isRunning && this.queue.some(j => j.status === 'pending')) {
      await this._processNext();
    }
  }

  /**
   * Get job status
   */
  getJobStatus(jobId) {
    const job = this.queue.find(j => j.id === jobId);
    if (!job) return null;

    return {
      id: job.id,
      status: job.status,
      attempts: job.attempts,
      createdAt: job.createdAt,
      completedAt: job.completedAt,
    };
  }

  /**
   * Get queue statistics
   */
  getStats() {
    return {
      queueLength: this.queue.filter(j => j.status === 'pending').length,
      processing: this.processing.size,
      completed: this.processedCount,
      failed: this.failedCount,
      deadLetterCount: this.deadLetterQueue.length,
    };
  }

  /**
   * Retry failed jobs from dead letter queue
   */
  async retryDeadLetterJobs() {
    const jobs = [...this.deadLetterQueue];
    this.deadLetterQueue = [];

    for (const job of jobs) {
      job.attempts = 0;
      job.status = 'pending';
      this.queue.push(job);
    }

    return jobs.length;
  }

  /**
   * Clear completed jobs from queue
   */
  clearCompleted() {
    const before = this.queue.length;
    this.queue = this.queue.filter(j => j.status !== 'completed');
    return before - this.queue.length;
  }

  /**
   * Helper delay function
   */
  _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = { JobQueue };`,

  codeFilename: 'jobQueue.js',

  testCode: `const { JobQueue } = require('./jobQueue');

describe('JobQueue', () => {
  let queue;

  beforeEach(() => {
    queue = new JobQueue({ concurrency: 2, maxRetries: 3, retryDelay: 10 });
  });

  afterEach(async () => {
    await queue.stop();
  });

  test('should enqueue and process a simple job', async () => {
    const handler = jest.fn().mockResolvedValue('done');

    await queue.enqueue({ id: 'job1', handler, data: { value: 1 } });
    await queue.start();

    // Wait for processing
    await new Promise(r => setTimeout(r, 50));

    expect(handler).toHaveBeenCalledWith({ value: 1 });
    expect(queue.getJobStatus('job1').status).toBe('completed');
  });

  test('should retry failed jobs up to maxRetries', async () => {
    let attempts = 0;
    const handler = jest.fn().mockImplementation(() => {
      attempts++;
      if (attempts < 3) throw new Error('Fail');
      return 'success';
    });

    await queue.enqueue({ id: 'job2', handler, data: {} });
    await queue.start();

    await new Promise(r => setTimeout(r, 200));

    expect(handler).toHaveBeenCalledTimes(3);
    expect(queue.getJobStatus('job2').status).toBe('completed');
  });

  test('should move to dead letter queue after max retries', async () => {
    const handler = jest.fn().mockRejectedValue(new Error('Always fails'));

    await queue.enqueue({ id: 'job3', handler, data: {} });
    await queue.start();

    await new Promise(r => setTimeout(r, 200));

    expect(queue.getJobStatus('job3').status).toBe('failed');
    expect(queue.deadLetterQueue.length).toBe(1);
    expect(queue.getStats().deadLetterCount).toBe(1);
  });

  test('should respect concurrency limit', async () => {
    let concurrent = 0;
    let maxConcurrent = 0;

    const handler = jest.fn().mockImplementation(async () => {
      concurrent++;
      maxConcurrent = Math.max(maxConcurrent, concurrent);
      await new Promise(r => setTimeout(r, 30));
      concurrent--;
      return 'done';
    });

    // Enqueue 5 jobs
    for (let i = 0; i < 5; i++) {
      await queue.enqueue({ id: \`job\${i}\`, handler, data: {} });
    }

    await queue.start();
    await new Promise(r => setTimeout(r, 300));

    expect(maxConcurrent).toBeLessThanOrEqual(2);
    expect(queue.getStats().completed).toBe(5);
  });

  test('should track job statistics correctly', async () => {
    const successHandler = jest.fn().mockResolvedValue('ok');
    const failHandler = jest.fn().mockRejectedValue(new Error('fail'));

    await queue.enqueue({ id: 'success1', handler: successHandler, data: {} });
    await queue.enqueue({ id: 'fail1', handler: failHandler, data: {} });

    await queue.start();
    await new Promise(r => setTimeout(r, 200));

    const stats = queue.getStats();
    expect(stats.completed).toBe(1);
    expect(stats.failed).toBe(1);
  });

  test('should be able to retry dead letter jobs', async () => {
    let shouldFail = true;
    const handler = jest.fn().mockImplementation(() => {
      if (shouldFail) throw new Error('Fail');
      return 'success';
    });

    await queue.enqueue({ id: 'retry1', handler, data: {} });
    await queue.start();
    await new Promise(r => setTimeout(r, 200));

    expect(queue.deadLetterQueue.length).toBe(1);

    // Now make it succeed
    shouldFail = false;
    const retried = await queue.retryDeadLetterJobs();

    expect(retried).toBe(1);
    expect(queue.deadLetterQueue.length).toBe(0);

    await new Promise(r => setTimeout(r, 100));
    expect(queue.getJobStatus('retry1').status).toBe('completed');
  });

  test('should reject jobs without id or handler', async () => {
    await expect(queue.enqueue({ data: {} })).rejects.toThrow('Job must have id and handler');
    await expect(queue.enqueue({ id: 'test' })).rejects.toThrow('Job must have id and handler');
  });

  test('should clear completed jobs', async () => {
    const handler = jest.fn().mockResolvedValue('done');

    await queue.enqueue({ id: 'clear1', handler, data: {} });
    await queue.enqueue({ id: 'clear2', handler, data: {} });
    await queue.start();
    await new Promise(r => setTimeout(r, 100));

    const cleared = queue.clearCompleted();
    expect(cleared).toBe(2);
    expect(queue.queue.length).toBe(0);
  });

  test('should stop gracefully', async () => {
    const handler = jest.fn().mockImplementation(async () => {
      await new Promise(r => setTimeout(r, 50));
      return 'done';
    });

    await queue.enqueue({ id: 'stop1', handler, data: {} });
    queue.start();

    await new Promise(r => setTimeout(r, 10));
    await queue.stop();

    expect(queue.isRunning).toBe(false);
    expect(queue.processing.size).toBe(0);
  });

  test('should return null for unknown job status', () => {
    expect(queue.getJobStatus('nonexistent')).toBeNull();
  });
});`,

  testFilename: 'jobQueue.test.js',
  testFramework: 'jest',
  expectedTestCount: 10,
  testDependencies: {},

  targetFunctions: [
    {
      name: '_processNext',
      startLine: 75,
      endLine: 115,
      sabotageIdeas: [
        'Remove the await before job.handler() - causes race condition',
        'Forget to delete from processing Set on finally',
        'Use wrong retry delay calculation (no exponential backoff)',
        'Check attempts >= maxRetries instead of < (off by one)',
        'Forget to increment attempts counter',
        'Not awaiting the retry delay properly',
      ]
    },
    {
      name: 'start',
      startLine: 52,
      endLine: 64,
      sabotageIdeas: [
        'Not checking if already running - duplicate workers',
        'Not awaiting Promise.all - premature return',
        'Using wrong loop variable for concurrency',
      ]
    },
    {
      name: 'retryDeadLetterJobs',
      startLine: 143,
      endLine: 153,
      sabotageIdeas: [
        'Not resetting attempts to 0',
        'Not clearing the dead letter queue',
        'Mutating while iterating',
      ]
    }
  ],

  storyTemplate: {
    titleTemplate: "Debug the job queue at {{companyName}}'s {{systemType}}",
    descriptionTemplate: "{{companyName}}'s background job processor is experiencing issues. Jobs are being lost, retries aren't working correctly, or there's a memory leak. Find and fix the concurrency bug.",
    contextTemplate: `You're a backend engineer at {{companyName}}, a {{industry}} startup.

Your team's {{systemType}} relies on a custom job queue for processing background tasks like {{taskExample}}.

Recently, the queue has been exhibiting strange behavior:
- Some jobs are being processed multiple times
- Retries aren't respecting the delay
- Jobs are getting stuck in processing state

The tests will help you identify what's broken. Your task is to find and fix the bug.`,
    variables: [
      {
        name: 'companyName',
        type: 'company',
        industryBased: true,
        options: ['TaskFlow', 'QueueMaster', 'JobRunner', 'AsyncOps', 'BatchPro']
      },
      {
        name: 'systemType',
        type: 'domain',
        options: ['email notification service', 'image processing pipeline', 'data sync engine', 'report generator', 'webhook dispatcher']
      },
      {
        name: 'industry',
        type: 'industry',
        options: ['SaaS', 'e-commerce', 'fintech', 'media', 'enterprise']
      },
      {
        name: 'taskExample',
        type: 'custom',
        options: ['sending emails', 'resizing images', 'syncing databases', 'generating PDFs', 'posting webhooks']
      }
    ]
  },

  skills: ['Node.js', 'Async/Await', 'Promises', 'Concurrency', 'Error Handling', 'Queue Systems'],
  industries: ['Technology', 'SaaS', 'E-commerce', 'Fintech'],

  author: 'Velric Team',
  version: 1,
  isActive: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};
