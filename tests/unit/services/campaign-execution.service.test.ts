import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  campaignExecutionService,
  CampaignExecutionRequest,
  SingleTestMessageRequest,
} from '../../../src/services/campaign-execution.service';

describe('P4.4: Extractly WhatsApp Campaign Execution Service Tests', () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };
  const mockTenantId = 'c493c7df-3a48-4f49-943a-08788e26dd39';
  const mockApiKey = 'snd_live_4a823bab4a09b14219b0ba2270786c72cf23d54bdbce503a';
  const mockApiUrl = 'http://localhost:5001/api/v1';

  beforeEach(() => {
    process.env.SANDESH_API_KEY = mockApiKey;
    process.env.SANDESH_TENANT_ID = mockTenantId;
    process.env.SANDESH_API_URL = mockApiUrl;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env = { ...originalEnv };
  });

  // Test 1: WhatsApp Connection Validation - Connected
  it('Validates WhatsApp connection successfully when CONNECTED', async () => {
    global.fetch = async (url: any, init: any) => {
      assert.match(String(url), /\/integrations\/extractly\/whatsapp\/connection/);
      assert.equal(init?.headers?.['Authorization'], `Bearer ${mockApiKey}`);
      assert.equal(init?.headers?.['x-tenant-id'], mockTenantId);

      return {
        ok: true,
        status: 200,
        json: async () => ({
          statusCode: 200,
          data: {
            connected: true,
            status: 'CONNECTED',
            connectionId: 'conn-live-101',
            tenantId: mockTenantId,
            phoneNumber: '+919766063484',
          },
        }),
      } as any;
    };

    const status = await campaignExecutionService.validateWhatsAppConnection();
    assert.equal(status.connected, true);
    assert.equal(status.status, 'CONNECTED');
    assert.equal(status.connectionId, 'conn-live-101');
  });

  // Test 2: WhatsApp Connection Validation - Disconnected
  it('Detects DISCONNECTED WhatsApp state and flags not connected', async () => {
    global.fetch = async () => {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          statusCode: 200,
          data: {
            connected: false,
            status: 'DISCONNECTED',
            connectionId: 'conn-live-101',
            tenantId: mockTenantId,
          },
        }),
      } as any;
    };

    const status = await campaignExecutionService.validateWhatsAppConnection();
    assert.equal(status.connected, false);
    assert.equal(status.status, 'DISCONNECTED');
  });

  // Test 3: Campaign Safety Summary calculation
  it('Fetches campaign safety summary with tenant and lead metrics', async () => {
    global.fetch = async (url: any) => {
      assert.match(String(url), /\/integrations\/extractly\/campaigns\/safety\?campaignId=camp-001/);

      return {
        ok: true,
        status: 200,
        json: async () => ({
          statusCode: 200,
          data: {
            campaignId: 'camp-001',
            campaignName: 'Pune Dentists Outreach',
            tenantId: mockTenantId,
            connectionStatus: 'CONNECTED',
            totalLeads: 10,
            eligibleLeads: 7,
            messagesReadyToSend: 7,
            invalidLeads: 1,
            alreadySent: 2,
            failedLeads: 0,
            estimatedDurationSeconds: 105,
            minDelayMs: 8000,
            maxDelayMs: 15000,
          },
        }),
      } as any;
    };

    const summary = await campaignExecutionService.getCampaignSafetySummary('camp-001');
    assert.equal(summary.campaignId, 'camp-001');
    assert.equal(summary.eligibleLeads, 7);
    assert.equal(summary.alreadySent, 2);
    assert.equal(summary.invalidLeads, 1);
    assert.equal(summary.connectionStatus, 'CONNECTED');
  });

  // Test 4: Controlled Campaign Execution (READY_TO_SEND -> QUEUED)
  it('Executes campaign, enqueues eligible READY_TO_SEND messages with tenant isolation', async () => {
    let capturedBody: any = null;

    global.fetch = async (url: any, init: any) => {
      assert.match(String(url), /\/integrations\/extractly\/campaigns\/execute/);
      assert.equal(init?.method, 'POST');
      assert.equal(init?.headers?.['Authorization'], `Bearer ${mockApiKey}`);
      assert.equal(init?.headers?.['x-tenant-id'], mockTenantId);

      capturedBody = JSON.parse(init.body);

      return {
        ok: true,
        status: 200,
        json: async () => ({
          statusCode: 200,
          data: {
            campaignId: 'camp-001',
            campaignStatus: 'RUNNING',
            enqueuedCount: 3,
            messageIds: ['msg-1', 'msg-2', 'msg-3'],
            requestId: 'req-exec-12345',
            estimatedDurationSeconds: 45,
          },
        }),
      } as any;
    };

    const req: CampaignExecutionRequest = {
      campaignId: 'camp-001',
      tenantId: mockTenantId,
      batchSize: 3,
      minDelayMs: 8000,
      maxDelayMs: 15000,
    };

    const result = await campaignExecutionService.executeWhatsAppCampaign(req);
    assert.equal(result.success, true);
    assert.equal(result.enqueuedCount, 3);
    assert.equal(result.campaignStatus, 'RUNNING');
    assert.equal(result.messageIds?.length, 3);
    assert.equal(capturedBody.tenantId, mockTenantId);
    assert.equal(capturedBody.campaignId, 'camp-001');
  });

  // Test 5: Rejects campaign execution if connection is disconnected
  it('Rejects execution when WhatsApp is not connected', async () => {
    global.fetch = async () => {
      return {
        ok: false,
        status: 400,
        json: async () => ({
          statusCode: 400,
          message: 'WHATSAPP_NOT_CONNECTED: Active WhatsApp connection is not authenticated',
          error: 'Bad Request',
        }),
      } as any;
    };

    const result = await campaignExecutionService.executeWhatsAppCampaign({
      campaignId: 'camp-001',
    });

    assert.equal(result.success, false);
    assert.match(result.error || '', /WHATSAPP_NOT_CONNECTED/);
  });

  // Test 6: Pause Campaign
  it('Dispatches pause command and returns PAUSED status', async () => {
    global.fetch = async (url: any, init: any) => {
      assert.match(String(url), /\/integrations\/extractly\/campaigns\/pause/);
      assert.equal(init?.method, 'POST');
      const body = JSON.parse(init.body);
      assert.equal(body.campaignId, 'camp-001');

      return {
        ok: true,
        status: 200,
        json: async () => ({
          statusCode: 200,
          data: {
            campaignId: 'camp-001',
            status: 'PAUSED',
            pausedAt: new Date().toISOString(),
          },
        }),
      } as any;
    };

    const res = await campaignExecutionService.pauseCampaign('camp-001');
    assert.equal(res.status, 'PAUSED');
  });

  // Test 7: Resume Campaign
  it('Dispatches resume command and returns RUNNING status', async () => {
    global.fetch = async (url: any, init: any) => {
      assert.match(String(url), /\/integrations\/extractly\/campaigns\/resume/);
      assert.equal(init?.method, 'POST');

      return {
        ok: true,
        status: 200,
        json: async () => ({
          statusCode: 200,
          data: {
            campaignId: 'camp-001',
            status: 'RUNNING',
            resumedAt: new Date().toISOString(),
          },
        }),
      } as any;
    };

    const res = await campaignExecutionService.resumeCampaign('camp-001');
    assert.equal(res.status, 'RUNNING');
  });

  // Test 8: Single Test Message Send (Step 15 Test Mode)
  it('Dispatches single test message with sendMode=test', async () => {
    global.fetch = async (url: any, init: any) => {
      assert.match(String(url), /\/integrations\/extractly\/test-message/);
      const body = JSON.parse(init.body);
      assert.equal(body.recipientPhone, '+919766063484');
      assert.equal(body.sendMode, 'test');

      return {
        ok: true,
        status: 200,
        json: async () => ({
          statusCode: 200,
          data: {
            status: 'SENT',
            providerMessageId: 'wamid.test_mock_123',
            sentAt: new Date().toISOString(),
            recipientPhone: '+919766063484',
          },
        }),
      } as any;
    };

    const testReq: SingleTestMessageRequest = {
      recipientPhone: '+919766063484',
      messageContent: 'Test single message from Extractly P4.4',
      sendMode: 'test',
    };

    const res = await campaignExecutionService.sendSingleTestMessage(testReq);
    assert.equal(res.success, true);
    assert.equal(res.status, 'SENT');
    assert.equal(res.providerMessageId, 'wamid.test_mock_123');
  });
});
