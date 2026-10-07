import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  isRetryableError,
  isNonRetryableError,
  calculateBackoff,
  executeWithRetry,
  executeStageWithRetry,
  StageTracker,
  DEFAULT_RETRY_POLICY,
  RETRYABLE_ERROR_PATTERNS,
  NON_RETRYABLE_ERROR_PATTERNS,
} from '@/lib/retry-engine';
import {
  CanonicalStage,
  StageExecutionStatus,
  PipelineCheckpoint,
  PipelineRunStatus,
  PipelineStopReason,
} from '@/contracts/daily-pipeline-contract';

describe('Global Daily Target Retry Engine — Unit Tests', () => {
  // ─────────────────────────────────────────────────────────────
  // 1. Taxonomy & Classification (Section 3 & 22)
  // ─────────────────────────────────────────────────────────────
  describe('Error Classification Taxonomy', () => {
    it('classifies network, browser, database, and rate-limit errors as retryable', () => {
      const retryableSamples = [
        new Error('Fetch timeout: ETIMEDOUT after 30000ms'),
        new Error('page.goto: timeout 30000ms exceeded'),
        new Error('Chromium crashed unexpectedly on worker 4'),
        new Error('PrismaClientInitializationError: Connection pool timeout'),
        new Error('Sandesh temporary error: rate limit 429 exceeded'),
        new Error('Gateway timeout: HTTP 504 from Google Maps API'),
        new Error('OpenRouter timeout: AI provider overloaded HTTP 503'),
        new Error('Temporary Google failure: Captcha required'),
        new Error('Redis connection error: transient worker failure'),
      ];

      for (const err of retryableSamples) {
        assert.strictEqual(
          isRetryableError(err),
          true,
          `Expected retryable: ${err.message}`
        );
        assert.strictEqual(
          isNonRetryableError(err),
          false,
          `Expected NOT non-retryable: ${err.message}`
        );
      }
    });

    it('classifies auth, bad request, user cancellation, and invalid numbers as non-retryable', () => {
      const nonRetryableSamples = [
        new Error('Invalid configuration: category is missing'),
        new Error('Unauthorized: SANDESH_API_KEY is invalid (HTTP 401)'),
        new Error('Forbidden: Workspace deleted or archived (HTTP 403)'),
        new Error('Bad request: validation failed with ZodError'),
        new Error('Recipient opted_out: permanently invalid phone number'),
        new Error('Pipeline cancelled by user via dashboard'),
      ];

      for (const err of nonRetryableSamples) {
        assert.strictEqual(
          isNonRetryableError(err),
          true,
          `Expected non-retryable: ${err.message}`
        );
        assert.strictEqual(
          isRetryableError(err),
          false,
          `Expected NOT retryable: ${err.message}`
        );
      }
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 2. Exponential Backoff & Jitter (Section 20)
  // ─────────────────────────────────────────────────────────────
  describe('Exponential Backoff & Jitter', () => {
    it('calculates deterministic backoff when jitter is false', () => {
      const policy = { ...DEFAULT_RETRY_POLICY, jitter: false, initialBackoffMs: 1000, backoffFactor: 2 };
      assert.strictEqual(calculateBackoff(1, policy), 1000);
      assert.strictEqual(calculateBackoff(2, policy), 2000);
      assert.strictEqual(calculateBackoff(3, policy), 4000);
    });

    it('caps backoff delay at maxBackoffMs', () => {
      const policy = { ...DEFAULT_RETRY_POLICY, jitter: false, initialBackoffMs: 1000, maxBackoffMs: 5000, backoffFactor: 2 };
      assert.strictEqual(calculateBackoff(10, policy), 5000);
    });

    it('adds bounded jitter within 0..200ms when jitter is true', () => {
      const policy = { ...DEFAULT_RETRY_POLICY, jitter: true, initialBackoffMs: 1000, backoffFactor: 2 };
      const delay = calculateBackoff(1, policy);
      assert(delay >= 1000, 'Delay must be at least 1000ms');
      assert(delay <= 1200, 'Delay must include at most 200ms jitter');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 3. executeWithRetry Execution Behavior (Section 20 & 25)
  // ─────────────────────────────────────────────────────────────
  describe('executeWithRetry', () => {
    it('succeeds on first attempt without retrying', async () => {
      let callCount = 0;
      const res = await executeWithRetry(async () => {
        callCount++;
        return 'SUCCESS';
      });
      assert.strictEqual(res, 'SUCCESS');
      assert.strictEqual(callCount, 1);
    });

    it('recovers from transient retryable error after backoff', async () => {
      let callCount = 0;
      const retryAttempts: number[] = [];

      const res = await executeWithRetry(
        async () => {
          callCount++;
          if (callCount === 1) {
            throw new Error('Playwright timeout 30000ms');
          }
          return { discovered: 10 };
        },
        { maxAttempts: 3, initialBackoffMs: 10, jitter: false },
        (attempt) => {
          retryAttempts.push(attempt);
        }
      );

      assert.deepStrictEqual(res, { discovered: 10 });
      assert.strictEqual(callCount, 2);
      assert.deepStrictEqual(retryAttempts, [1]);
    });

    it('terminates immediately without retrying non-retryable error', async () => {
      let callCount = 0;
      await assert.rejects(
        async () => {
          await executeWithRetry(
            async () => {
              callCount++;
              throw new Error('Unauthorized: invalid API key');
            },
            { maxAttempts: 3, initialBackoffMs: 10, jitter: false }
          );
        },
        /Unauthorized/
      );
      assert.strictEqual(callCount, 1, 'Non-retryable error must never retry');
    });

    it('respects bounded maxAttempts and fails safely when exhausted', async () => {
      let callCount = 0;
      await assert.rejects(
        async () => {
          await executeWithRetry(
            async () => {
              callCount++;
              throw new Error('Network timeout: ETIMEDOUT');
            },
            { maxAttempts: 3, initialBackoffMs: 10, jitter: false }
          );
        },
        /ETIMEDOUT/
      );
      assert.strictEqual(callCount, 3, 'Must stop at maxAttempts (bounded execution)');
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 4. StageTracker & 14 Canonical Stages (Section 2 & 26)
  // ─────────────────────────────────────────────────────────────
  describe('StageTracker Lifecycle & Status Tracking', () => {
    it('initializes all 14 canonical stages in PENDING state', () => {
      const tracker = new StageTracker();
      const statuses = tracker.getAllStatuses();

      const expectedStages = [
        CanonicalStage.CONFIGURATION,
        CanonicalStage.DISCOVERY,
        CanonicalStage.BUSINESS_PERSISTENCE,
        CanonicalStage.ANALYSIS,
        CanonicalStage.QUALIFICATION,
        CanonicalStage.TARGET_CHECK,
        CanonicalStage.WHATSAPP_CONNECTION,
        CanonicalStage.WHATSAPP_AVAILABILITY,
        CanonicalStage.MESSAGE_GENERATION,
        CanonicalStage.MESSAGE_VALIDATION,
        CanonicalStage.OUTREACH_QUEUE,
        CanonicalStage.SEND,
        CanonicalStage.DELIVERY_TRACKING,
        CanonicalStage.REPLY_TRACKING,
      ];

      for (const stage of expectedStages) {
        assert.strictEqual(
          statuses[stage],
          StageExecutionStatus.PENDING,
          `Stage ${stage} must start as PENDING`
        );
      }
    });

    it('transitions stages through RUNNING, RETRYING, and COMPLETED', () => {
      const tracker = new StageTracker();

      tracker.setRunning(CanonicalStage.DISCOVERY);
      assert.strictEqual(tracker.getStage(CanonicalStage.DISCOVERY).status, StageExecutionStatus.RUNNING);

      tracker.setRetrying(CanonicalStage.DISCOVERY, 2, 'Scraper timeout');
      assert.strictEqual(tracker.getStage(CanonicalStage.DISCOVERY).status, StageExecutionStatus.RETRYING);
      assert.strictEqual(tracker.getStage(CanonicalStage.DISCOVERY).attempts, 2);
      assert.strictEqual(tracker.getStage(CanonicalStage.DISCOVERY).lastError, 'Scraper timeout');

      tracker.setCompleted(CanonicalStage.DISCOVERY, { succeeded: 40, processed: 40 });
      assert.strictEqual(tracker.getStage(CanonicalStage.DISCOVERY).status, StageExecutionStatus.COMPLETED);
      assert.strictEqual(tracker.getStage(CanonicalStage.DISCOVERY).itemsSucceeded, 40);
    });

    it('supports WAITING and PARTIAL statuses', () => {
      const tracker = new StageTracker();

      tracker.setWaiting(CanonicalStage.WHATSAPP_CONNECTION, 'WhatsApp disconnected');
      assert.strictEqual(tracker.getStage(CanonicalStage.WHATSAPP_CONNECTION).status, StageExecutionStatus.WAITING);
      assert.strictEqual(tracker.getStage(CanonicalStage.WHATSAPP_CONNECTION).lastError, 'WhatsApp disconnected');

      tracker.setPartial(CanonicalStage.DISCOVERY, { succeeded: 7, failed: 3 });
      assert.strictEqual(tracker.getStage(CanonicalStage.DISCOVERY).status, StageExecutionStatus.PARTIAL);
      assert.strictEqual(tracker.getStage(CanonicalStage.DISCOVERY).itemsSucceeded, 7);
    });

    it('correctly tracks retry counts across stages', () => {
      const tracker = new StageTracker();
      tracker.setRunning(CanonicalStage.ANALYSIS);
      tracker.setRetrying(CanonicalStage.ANALYSIS, 3, 'Timeout');
      tracker.setCompleted(CanonicalStage.ANALYSIS);

      const retryCounts = tracker.getRetryCounts();
      assert.strictEqual(retryCounts[CanonicalStage.ANALYSIS], 2);
      assert.strictEqual(retryCounts[CanonicalStage.CONFIGURATION], 0);
    });
  });

  // ─────────────────────────────────────────────────────────────
  // 5. executeStageWithRetry Integration (Section 4 & 7)
  // ─────────────────────────────────────────────────────────────
  describe('executeStageWithRetry', () => {
    it('executes stage with StageTracker and logs retries', async () => {
      const tracker = new StageTracker();
      let attempts = 0;

      const result = await executeStageWithRetry(
        CanonicalStage.ANALYSIS,
        tracker,
        async () => {
          attempts++;
          if (attempts < 2) {
            throw new Error('AI provider timeout HTTP 504');
          }
          return { analyzed: 5, qualified: 2 };
        },
        {
          policy: { maxAttempts: 3, initialBackoffMs: 10, jitter: false },
        }
      );

      assert.strictEqual(result.success, true);
      assert.strictEqual(result.attempts, 2);
      assert.strictEqual(tracker.getStage(CanonicalStage.ANALYSIS).status, StageExecutionStatus.COMPLETED);
      assert.strictEqual(tracker.getRetryCounts()[CanonicalStage.ANALYSIS], 1);
    });

    it('marks stage as FAILED when retries are exhausted', async () => {
      const tracker = new StageTracker();

      const result = await executeStageWithRetry(
        CanonicalStage.DISCOVERY,
        tracker,
        async () => {
          throw new Error('Persistent Playwright timeout');
        },
        {
          policy: { maxAttempts: 2, initialBackoffMs: 10, jitter: false },
        }
      );

      assert.strictEqual(result.success, false);
      assert.strictEqual(tracker.getStage(CanonicalStage.DISCOVERY).status, StageExecutionStatus.FAILED);
      assert.strictEqual(tracker.getStage(CanonicalStage.DISCOVERY).attempts, 2);
    });
  });
});
