import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  handoffBusinessRecordToWhatsApp,
  isRetryableError,
  LeadHandoffResult,
} from '../../../src/services/lead-handoff.service';

describe('P4.2: Extractly Lead Handoff Service Tests', () => {
  const originalFetch = global.fetch;
  const mockTenantId = 'c493c7df-3a48-4f49-943a-08788e26dd39';
  const mockApiKey = 'snd_live_4a823bab4a09b14219b0ba2270786c72cf23d54bdbce503a';
  const mockApiUrl = 'http://localhost:5001/api/v1';

  const validBusiness = {
    id: 1042,
    name: 'Apollo Dental Hub',
    phone: '+919766063484',
    website: 'https://apollodentalhub.com',
    city: 'Pune',
    country: 'India',
    category: 'Dental Clinic',
    pipelineStage: 'OUTREACH_READY',
    leadStatus: 'OUTREACH_READY',
    businessScore: 89,
    seoScore: 72,
    message: 'Hello Dr. Apollo, we reviewed your dental practice web presence and noticed high patient search intent in Pune.',
    opportunity: 'Automated appointment reminder booking system',
    leadReason: 'High search volume with unoptimized load time',
  };

  afterEach(() => {
    global.fetch = originalFetch;
  });

  // Test 1: Valid lead handoff dispatches successfully
  it('Valid Lead: OUTREACH_READY -> dispatches canonical payload and receives status QUEUED', async () => {
    global.fetch = async (url: any, init: any) => {
      assert.match(String(url), /\/integrations\/extractly\/leads/);
      assert.equal(init?.headers?.['Authorization'], `Bearer ${mockApiKey}`);
      
      const parsedBody = JSON.parse(init?.body);
      assert.equal(parsedBody.contractVersion, '1.0');
      assert.equal(parsedBody.source, 'extractly');
      assert.equal(parsedBody.lead.qualification.status, 'OUTREACH_READY');
      assert.equal(parsedBody.tenant.tenantId, mockTenantId);

      return {
        ok: true,
        status: 201,
        json: async () => ({
          statusCode: 201,
          success: true,
          message: 'Lead outreach job queued successfully',
          data: {
            externalLeadId: '1042',
            contactId: 'contact_abc_123',
            jobId: 'job_queued_789',
            status: 'QUEUED',
          },
        }),
      } as any;
    };

    const result = await handoffBusinessRecordToWhatsApp(validBusiness as any, {
      tenantId: mockTenantId,
      apiKey: mockApiKey,
      apiUrl: mockApiUrl,
    });

    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.status, 'QUEUED');
      assert.equal(result.data.externalLeadId, '1042');
      assert.equal(result.data.jobId, 'job_queued_789');
      assert.equal(result.data.contactId, 'contact_abc_123');
    }
  });

  // Test 2: Invalid status rejected before dispatch
  it('Invalid Status: pipelineStage="QUALIFIED" -> immediately rejected with LEAD_NOT_OUTREACH_READY', async () => {
    let fetchCalled = false;
    global.fetch = async () => {
      fetchCalled = true;
      return {} as any;
    };

    const notReadyBusiness = {
      ...validBusiness,
      pipelineStage: 'QUALIFIED',
      leadStatus: 'QUALIFIED',
    };

    const result = await handoffBusinessRecordToWhatsApp(notReadyBusiness as any, {
      tenantId: mockTenantId,
      apiKey: mockApiKey,
      apiUrl: mockApiUrl,
    });

    assert.equal(result.success, false);
    assert.equal(fetchCalled, false, 'Network call must never be made for non-OUTREACH_READY leads');
    if (!result.success) {
      assert.equal(result.error.code, 'LEAD_NOT_OUTREACH_READY');
    }
  });

  // Test 3: Missing phone rejected before dispatch
  it('Missing Phone: null or empty phone -> immediately rejected with INVALID_PHONE', async () => {
    let fetchCalled = false;
    global.fetch = async () => {
      fetchCalled = true;
      return {} as any;
    };

    const noPhoneBusiness = {
      ...validBusiness,
      phone: null,
    };

    const result = await handoffBusinessRecordToWhatsApp(noPhoneBusiness as any, {
      tenantId: mockTenantId,
      apiKey: mockApiKey,
      apiUrl: mockApiUrl,
    });

    assert.equal(result.success, false);
    assert.equal(fetchCalled, false);
    if (!result.success) {
      assert.equal(result.error.code, 'INVALID_PHONE');
    }
  });

  // Test 4: Idempotent duplicate returns ALREADY_QUEUED
  it('Idempotent Duplicate: repeat call returns ALREADY_QUEUED with existing job', async () => {
    global.fetch = async () => {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          statusCode: 200,
          success: true,
          message: 'Lead outreach job is already queued (idempotent request)',
          data: {
            externalLeadId: '1042',
            contactId: 'contact_abc_123',
            jobId: 'job_queued_789',
            status: 'ALREADY_QUEUED',
          },
        }),
      } as any;
    };

    const result = await handoffBusinessRecordToWhatsApp(validBusiness as any, {
      tenantId: mockTenantId,
      apiKey: mockApiKey,
      apiUrl: mockApiUrl,
    });

    assert.equal(result.success, true);
    if (result.success) {
      assert.equal(result.data.status, 'ALREADY_QUEUED');
      assert.equal(result.data.jobId, 'job_queued_789');
    }
  });

  // Test 5: Missing tenantId fails validation
  it('Missing Tenant: empty tenantId -> rejected with TENANT_NOT_FOUND', async () => {
    const result = await handoffBusinessRecordToWhatsApp(validBusiness as any, {
      tenantId: '',
      apiKey: mockApiKey,
      apiUrl: mockApiUrl,
    });

    assert.equal(result.success, false);
    if (!result.success) {
      assert.equal(result.error.code, 'TENANT_NOT_FOUND');
    }
  });

  // Test 6: Missing API Key fails validation
  it('Missing API Key: empty apiKey -> rejected with AUTHENTICATION_FAILED', async () => {
    const result = await handoffBusinessRecordToWhatsApp(validBusiness as any, {
      tenantId: mockTenantId,
      apiKey: '',
      apiUrl: mockApiUrl,
    });

    assert.equal(result.success, false);
    if (!result.success) {
      assert.equal(result.error.code, 'AUTHENTICATION_FAILED');
    }
  });

  // Test 7: Downstream 404 tenant mapping error handled cleanly
  it('Downstream 404: unknown tenant mapping -> returned as structured error', async () => {
    global.fetch = async () => {
      return {
        ok: false,
        status: 404,
        json: async () => ({
          statusCode: 404,
          success: false,
          message: 'Target tenant/workspace not found or access denied',
          error: 'NotFoundException',
          code: 'TENANT_MAPPING_NOT_FOUND',
        }),
      } as any;
    };

    const result = await handoffBusinessRecordToWhatsApp(validBusiness as any, {
      tenantId: 'non_existent_tenant_999',
      apiKey: mockApiKey,
      apiUrl: mockApiUrl,
      maxRetries: 0,
    });

    assert.equal(result.success, false);
    if (!result.success) {
      assert.match(result.error.message, /not found/i);
    }
  });

  // Test 8: Retryable errors classification
  it('Retry Strategy: correctly classifies 5xx and 429 as retryable, and 4xx as non-retryable', () => {
    assert.equal(isRetryableError(500), true);
    assert.equal(isRetryableError(502), true);
    assert.equal(isRetryableError(503), true);
    assert.equal(isRetryableError(429), true);
    assert.equal(isRetryableError(400), false);
    assert.equal(isRetryableError(401), false);
    assert.equal(isRetryableError(404), false);
    assert.equal(isRetryableError(422), false);
  });
});
