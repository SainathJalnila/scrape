import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { classifyError } from '../../src/lib/error-classifier';
import { logger, sanitizeContext } from '../../src/lib/logger';
import { checkSystemHealth } from '../../src/services/health.service';

describe('Unit: Observability & Monitoring Subsystem', () => {
  it('correctly classifies timeout errors', () => {
    const err = new Error('Navigation timeout of 30000ms exceeded');
    const result = classifyError(err);
    assert.equal(result.category, 'TIMEOUT');
    assert.equal(result.isRetryable, true);
    assert.ok(result.safeMessage.includes('timed out'));
  });

  it('correctly classifies Playwright browser crashes', () => {
    const err = new Error('Target closed / page crashed');
    const result = classifyError(err);
    assert.equal(result.category, 'PLAYWRIGHT');
    assert.equal(result.isRetryable, true);
  });

  it('correctly classifies database and prisma failures', () => {
    const err = new Error('PrismaClientKnownRequestError: Unique constraint failed');
    const result = classifyError(err);
    assert.equal(result.category, 'DATABASE');
  });

  it('correctly classifies network and DNS failures', () => {
    const err = new Error('getaddrinfo ENOTFOUND invalid-domain-xyz.com');
    const result = classifyError(err);
    assert.equal(result.category, 'NETWORK');
    assert.equal(result.isRetryable, false);
  });

  it('correctly classifies anti-bot and scraper blocks', () => {
    const err = new Error('Cloudflare challenge detected, HTTP 403');
    const result = classifyError(err);
    assert.equal(result.category, 'SCRAPER');
    assert.equal(result.isRetryable, true);
  });

  it('correctly redacts sensitive keys (passwords, tokens, JWTs, API keys)', () => {
    const rawContext = {
      jobId: 'job-123',
      userId: 42,
      password: 'supersecretpassword123',
      apiKey: 'test-api-key-placeholder',
      apiToken: 'test-api-token-placeholder',
      cookies: 'session_id=abc; auth=xyz',
      jwt: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.t-IDcSemACt8x4iTMC6Y5nV3iMWqJWihKZrPxFeaGTo',
      nested: {
        whatsapp_session: 'secret_binary_payload',
        normalField: 'safeValue',
      },
    };

    const sanitized = sanitizeContext(rawContext);
    assert.equal(sanitized?.jobId, 'job-123');
    assert.equal(sanitized?.userId, 42);
    assert.equal(sanitized?.password, '[REDACTED]');
    assert.equal(sanitized?.apiKey, '[REDACTED]');
    assert.equal(sanitized?.apiToken, '[REDACTED]');
    assert.equal(sanitized?.cookies, '[REDACTED]');
    assert.equal(sanitized?.jwt, '[REDACTED]');
    assert.deepEqual(sanitized?.nested, {
      whatsapp_session: '[REDACTED]',
      normalField: 'safeValue',
    });
  });

  it('records structured operational events into memory buffer', () => {
    logger.info('CAMPAIGN_STARTED', 'Test campaign initiated', {
      campaignId: 'camp-999',
      userId: 1,
    });

    const recent = logger.getRecentEvents(10);
    const found = recent.find((e) => e.message === 'Test campaign initiated');
    assert.ok(found);
    assert.equal(found.event, 'CAMPAIGN_STARTED');
    assert.equal(found.level, 'info');
    assert.equal(found.context?.campaignId, 'camp-999');
  });

  it('records structured failures with classified categories', () => {
    const err = new Error('Redis connection to 127.0.0.1:6379 failed - ECONNREFUSED');
    logger.error('JOB_FAILED', 'Test queue job failure', err, {
      jobId: 'test-job-fail-1',
    });

    const failures = logger.getRecentFailures(5);
    const found = failures.find((f) => f.context?.jobId === 'test-job-fail-1');
    assert.ok(found);
    assert.equal(found.level, 'error');
    assert.equal(found.error?.category, 'REDIS');
    assert.equal(found.error?.isRetryable, true);
  });

  it('runs system health check and returns comprehensive component vitals', async () => {
    const health = await checkSystemHealth();
    assert.ok(health.status === 'Healthy' || health.status === 'Degraded' || health.status === 'Unavailable');
    assert.ok(health.components.database);
    assert.ok(typeof health.components.database.latencyMs === 'number');
    assert.ok(health.components.redis);
    assert.ok(health.components.workers);
    assert.ok(health.components.queues);
  });
});
