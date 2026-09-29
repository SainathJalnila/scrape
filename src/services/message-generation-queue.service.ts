/**
 * P4.3 — Message Generation Queue & Worker Service
 *
 * Implements asynchronous background message generation (Step 21) using BullMQ/Redis:
 *   QUEUED → GENERATING_MESSAGE → READY_TO_SEND
 *
 * Includes graceful local fallback if Redis is unreachable in development.
 */

import { Queue, Worker, Job } from 'bullmq';
import IORedis, { RedisOptions } from 'ioredis';
import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  generatePersonalizedWhatsAppMessage,
  GeneratedWhatsAppMessage,
  LeadMessageInput,
} from './whatsapp-message-generator.service';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const QUEUE_NAME = 'message-generation';

let msgQueue: Queue | null = null;
let msgWorker: Worker | null = null;

function createRedisConnection(): IORedis {
  const isCloud = REDIS_URL.startsWith('rediss://');

  const options: RedisOptions = {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    connectTimeout: 5000,
    retryStrategy(times) {
      if (times > 3) return null; // Don't infinite loop if local Redis isn't running
      return Math.min(times * 100, 1000);
    },
    ...(isCloud && {
      tls: {
        rejectUnauthorized: false,
      },
    }),
  };

  const conn = new IORedis(REDIS_URL, options);
  conn.on('error', (err) => {
    // Suppress spammy offline logs in dev environments without Redis
    if (!err.message.includes('ECONNREFUSED')) {
      logger.warn('REDIS_MSG_QUEUE_ERROR', `Redis connection issue: ${err.message}`);
    }
  });

  return conn;
}

export interface MessageGenerationJobData {
  businessId: number;
  userId?: number;
  campaignId?: string;
  contactName?: string | null;
  language?: string;
  forceRegenerate?: boolean;
  useAI?: boolean;
}

/**
 * Initializes and returns the BullMQ message generation queue.
 */
export function getMessageGenerationQueue(): Queue | null {
  if (msgQueue) return msgQueue;

  try {
    const connection = createRedisConnection();
    msgQueue = new Queue(QUEUE_NAME, {
      connection,
      defaultJobOptions: {
        attempts: 2,
        backoff: {
          type: 'exponential',
          delay: 3000,
        },
        removeOnComplete: 100,
        removeOnFail: 50,
      },
    });
    return msgQueue;
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.warn('QUEUE_INIT_FAILED', `Could not initialize BullMQ message queue: ${errMsg}. Synchronous fallback active.`);
    return null;
  }
}

/**
 * Processes a single message generation job synchronously.
 */
export async function processMessageGenerationJobLocally(
  jobData: MessageGenerationJobData
): Promise<GeneratedWhatsAppMessage> {
  const { businessId, campaignId, contactName, language, forceRegenerate, useAI } = jobData;

  const business = await prisma.business.findUnique({
    where: { id: businessId },
  });

  if (!business) {
    throw new Error(`Business #${businessId} not found in database.`);
  }

  const input: LeadMessageInput = {
    businessId: business.id,
    businessName: business.name,
    contactName: contactName || null,
    phone: business.phone,
    website: business.website,
    category: business.category,
    businessType: business.businessType,
    city: business.city,
    state: business.state,
    country: business.country,
    techStack: business.techStack,
    seoScore: business.seoScore,
    loadTime: business.loadTime,
    websiteStatus: business.websiteStatus,
    hasSSL: business.hasSSL,
    hasTitle: business.hasTitle,
    hasMeta: business.hasMeta,
    rating: business.rating,
    reviewCount: business.reviewCount,
    opportunity: business.opportunity,
    leadReason: business.leadReason,
    businessScore: business.businessScore,
    pipelineStage: business.pipelineStage,
    leadStatus: business.leadStatus,
    campaignId: campaignId || business.jobId || 'extractly_default_campaign',
    language: language || business.language || 'en',
    existingMessage: business.message,
    forceRegenerate: Boolean(forceRegenerate),
  };

  return await generatePersonalizedWhatsAppMessage(input, {
    useAI: useAI !== false,
  });
}

/**
 * Starts the BullMQ worker for the message-generation queue.
 */
export function startMessageGenerationWorker(): Worker | null {
  if (msgWorker) return msgWorker;

  try {
    const connection = createRedisConnection();
    msgWorker = new Worker(
      QUEUE_NAME,
      async (job: Job<MessageGenerationJobData>) => {
        logger.info('WORKER_JOB_STARTED', `Worker processing message generation for business #${job.data.businessId}`, {
          jobId: job.id,
          businessId: job.data.businessId,
        });

        const result = await processMessageGenerationJobLocally(job.data);
        return result;
      },
      { connection, concurrency: 5 }
    );

    msgWorker.on('completed', (job) => {
      logger.info('WORKER_JOB_COMPLETED', `Job #${job.id} completed -> status: READY_TO_SEND`, {
        jobId: job.id,
        businessId: job.data.businessId,
      });
    });

    msgWorker.on('failed', (job, err) => {
      logger.error('WORKER_JOB_FAILED', `Job #${job?.id} failed: ${err.message}`, {
        jobId: job?.id,
        error: err.message,
      });
    });

    return msgWorker;
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    logger.warn('WORKER_INIT_FAILED', `Could not start message worker: ${errMsg}`);
    return null;
  }
}

/**
 * Enqueues a message generation job.
 * If Redis is active, queues via BullMQ; otherwise executes immediately via local fallback.
 */
export async function enqueueMessageGeneration(
  jobData: MessageGenerationJobData
): Promise<{ jobId: string; synchronousResult?: GeneratedWhatsAppMessage }> {
  const queue = getMessageGenerationQueue();

  if (queue) {
    try {
      const job = await queue.add(`gen_msg_${jobData.businessId}`, jobData, {
        jobId: `msg_job_${jobData.businessId}_${Date.now()}`,
      });
      return { jobId: job.id || `job_${jobData.businessId}` };
    } catch {
      logger.warn('QUEUE_DISPATCH_FALLBACK', `Queue dispatch failed, running synchronous fallback for #${jobData.businessId}`);
    }
  }

  // Synchronous execution fallback
  const result = await processMessageGenerationJobLocally(jobData);
  return {
    jobId: `sync_job_${jobData.businessId}`,
    synchronousResult: result,
  };
}
