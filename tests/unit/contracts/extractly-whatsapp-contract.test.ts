import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  mapExtractlyBusinessToContract,
  validateContractPayload,
  generateContractIdempotencyKey,
  serializeContractPayload,
  deserializeContractPayload,
  ContractErrorCode,
  ExtractlyBusinessInput,
  CONTRACT_VERSION,
  CONTRACT_SOURCE,
} from '../../../src/contracts/extractly-whatsapp-contract';

describe('P4.1: Extractly → WhatsApp AutoSender Data Contract Tests', () => {
  const baseValidBusiness: ExtractlyBusinessInput = {
    id: 1042,
    name: 'Apex Dental Care Pune',
    phone: '+919876543210',
    email: 'contact@apexdental.com',
    website: 'https://apexdental.com',
    address: 'FC Road, Deccan',
    city: 'Pune',
    state: 'Maharashtra',
    country: 'IN',
    category: 'Healthcare',
    businessType: 'Dental Clinic',
    pipelineStage: 'OUTREACH_READY',
    leadStatus: 'OUTREACH_READY',
    businessScore: 84,
    seoScore: 42,
    opportunity: 'Local SEO gap and no online appointment booking widget',
    leadReason: 'High customer rating (4.8) but sub-50 SEO audit with zero structured data',
    message: 'Hi Apex Dental Care! We noticed your clinic has an outstanding 4.8-star reputation in Pune, but lacks mobile appointment booking. We help healthcare clinics automate patient scheduling via WhatsApp. Would you be open to a 3-minute preview this week?',
    techStack: '["WordPress", "Google Analytics", "Yoast SEO"]',
    websiteStatus: 'ACTIVE',
    loadTime: 1.8,
    demoUrl: 'https://extractly.ai/demo/dental',
  };

  const validOptions = {
    tenantId: 'tenant_sandbox_workspace_01',
    campaignId: 'job_scrape_pune_dentists_2026',
    whatsappConnectionId: 'conn_wa_active_001',
  };

  // ─────────────────────────────────────────────────────────────
  // 1. VALID LEAD TEST
  // ─────────────────────────────────────────────────────────────
  it('Valid Lead: OUTREACH_READY + valid phone + message → PASS with canonical schema', () => {
    const result = mapExtractlyBusinessToContract(baseValidBusiness, validOptions);

    assert.equal(result.success, true);
    if (!result.success) return;

    const contract = result.data;
    assert.equal(contract.contractVersion, CONTRACT_VERSION);
    assert.equal(contract.source, CONTRACT_SOURCE);
    assert.equal(contract.tenant.tenantId, 'tenant_sandbox_workspace_01');
    assert.equal(contract.tenant.whatsappConnectionId, 'conn_wa_active_001');

    // Lead identifiers
    assert.equal(contract.lead.externalLeadId, '1042');
    assert.equal(contract.lead.externalBusinessId, '1042');
    assert.equal(contract.lead.campaignId, 'job_scrape_pune_dentists_2026');

    // Business & Contact
    assert.equal(contract.lead.business.name, 'Apex Dental Care Pune');
    assert.equal(contract.lead.business.phone, '+919876543210');
    assert.equal(contract.lead.contact.phone, '+919876543210');
    assert.equal(contract.lead.business.website, 'https://apexdental.com');

    // Qualification
    assert.equal(contract.lead.qualification.status, 'OUTREACH_READY');
    assert.equal(contract.lead.qualification.score, 84);
    assert.ok(contract.lead.qualification.opportunity.length > 5);

    // Analysis
    assert.equal(contract.lead.analysis.seoScore, 42);
    assert.deepEqual(contract.lead.analysis.technology, ['WordPress', 'Google Analytics', 'Yoast SEO']);

    // Outreach
    assert.equal(contract.lead.outreach.messageType, 'text');
    assert.ok(contract.lead.outreach.message.startsWith('Hi Apex Dental Care!'));
    assert.equal(contract.lead.outreach.demoUrl, 'https://extractly.ai/demo/dental');

    // Idempotency key present and formatted
    assert.ok(contract.idempotencyKey.startsWith('ext_lead_1042_job_scrape_pune_dentists_2026_'));
  });

  it('Valid Lead: Normalizes Indian 10-digit mobile number with geographic context to E.164', () => {
    const biz: ExtractlyBusinessInput = {
      ...baseValidBusiness,
      phone: '9822012345',
      city: 'Pune',
      state: 'Maharashtra',
      country: 'India',
    };

    const result = mapExtractlyBusinessToContract(biz, validOptions);
    assert.equal(result.success, true);
    if (!result.success) return;
    assert.equal(result.data.lead.business.phone, '+919822012345');
    assert.equal(result.data.lead.contact.phone, '+919822012345');
  });

  // ─────────────────────────────────────────────────────────────
  // 2. INVALID STATUS TEST
  // ─────────────────────────────────────────────────────────────
  it('Invalid Status: Lead with pipelineStage="QUALIFIED" → FAIL with LEAD_NOT_OUTREACH_READY', () => {
    const qualifiedBiz: ExtractlyBusinessInput = {
      ...baseValidBusiness,
      pipelineStage: 'QUALIFIED',
      leadStatus: 'QUALIFIED',
    };

    const result = mapExtractlyBusinessToContract(qualifiedBiz, validOptions);
    assert.equal(result.success, false);
    if (result.success) return;

    assert.equal(result.error.code, ContractErrorCode.LEAD_NOT_OUTREACH_READY);
    assert.ok(result.error.message.includes("pipelineStage='QUALIFIED'"));
    assert.ok(result.error.message.includes("Only 'OUTREACH_READY' leads are eligible"));
  });

  it('Invalid Status: Lead with pipelineStage="BUSINESS" (un-enriched) → FAIL with LEAD_NOT_OUTREACH_READY', () => {
    const rawBiz: ExtractlyBusinessInput = {
      ...baseValidBusiness,
      pipelineStage: 'BUSINESS',
      leadStatus: 'NEW',
    };

    const result = mapExtractlyBusinessToContract(rawBiz, validOptions);
    assert.equal(result.success, false);
    if (result.success) return;
    assert.equal(result.error.code, ContractErrorCode.LEAD_NOT_OUTREACH_READY);
  });

  // ─────────────────────────────────────────────────────────────
  // 3. MISSING OR INVALID PHONE TEST
  // ─────────────────────────────────────────────────────────────
  it('Missing Phone: OUTREACH_READY with null phone → FAIL with INVALID_PHONE', () => {
    const noPhoneBiz: ExtractlyBusinessInput = {
      ...baseValidBusiness,
      phone: null,
    };

    const result = mapExtractlyBusinessToContract(noPhoneBiz, validOptions);
    assert.equal(result.success, false);
    if (result.success) return;

    assert.equal(result.error.code, ContractErrorCode.INVALID_PHONE);
    assert.ok(result.error.message.includes('does not have a phone number'));
  });

  it('Invalid Phone: Malformed non-phone string "123" → FAIL with INVALID_PHONE', () => {
    const badPhoneBiz: ExtractlyBusinessInput = {
      ...baseValidBusiness,
      phone: '123',
    };

    const result = mapExtractlyBusinessToContract(badPhoneBiz, validOptions);
    assert.equal(result.success, false);
    if (result.success) return;

    assert.equal(result.error.code, ContractErrorCode.INVALID_PHONE);
    assert.ok(result.error.message.includes('could not be resolved to a valid international E.164 format'));
  });

  // ─────────────────────────────────────────────────────────────
  // 4. IDEMPOTENCY TEST
  // ─────────────────────────────────────────────────────────────
  it('Duplicate / Idempotency: Same externalLeadId + campaignId + tenantId generates identical deterministic key', () => {
    const key1 = generateContractIdempotencyKey({
      tenantId: 'tenant_abc_123',
      externalLeadId: 9999,
      campaignId: 'camp_autumn_2026',
    });

    const key2 = generateContractIdempotencyKey({
      tenantId: 'tenant_abc_123',
      externalLeadId: 9999,
      campaignId: 'camp_autumn_2026',
    });

    const differentLeadKey = generateContractIdempotencyKey({
      tenantId: 'tenant_abc_123',
      externalLeadId: 10000,
      campaignId: 'camp_autumn_2026',
    });

    assert.equal(key1, key2);
    assert.notEqual(key1, differentLeadKey);
    assert.ok(key1.length >= 16 && key1.length <= 128);

    // Full contract idempotency output consistency
    const res1 = mapExtractlyBusinessToContract(baseValidBusiness, validOptions);
    const res2 = mapExtractlyBusinessToContract(baseValidBusiness, validOptions);

    assert.equal(res1.success, true);
    assert.equal(res2.success, true);
    if (res1.success && res2.success) {
      assert.equal(res1.data.idempotencyKey, res2.data.idempotencyKey);
    }
  });

  // ─────────────────────────────────────────────────────────────
  // 5. INVALID PAYLOAD TEST
  // ─────────────────────────────────────────────────────────────
  it('Invalid Payload: Missing business name → FAIL with VALIDATION_FAILED', () => {
    const noNameBiz: ExtractlyBusinessInput = {
      ...baseValidBusiness,
      name: '',
    };

    const result = mapExtractlyBusinessToContract(noNameBiz, validOptions);
    assert.equal(result.success, false);
    if (result.success) return;

    assert.equal(result.error.code, ContractErrorCode.VALIDATION_FAILED);
    assert.ok(result.error.message.includes('has no valid name'));
  });

  it('Invalid Payload: Message too short (<20 characters) → FAIL with VALIDATION_FAILED', () => {
    const shortMsgBiz: ExtractlyBusinessInput = {
      ...baseValidBusiness,
      message: 'Hello, buy this!', // 16 characters
    };

    const result = mapExtractlyBusinessToContract(shortMsgBiz, validOptions);
    assert.equal(result.success, false);
    if (result.success) return;

    assert.equal(result.error.code, ContractErrorCode.VALIDATION_FAILED);
    assert.ok(result.error.message.includes('too short'));
  });

  it('Invalid Payload: Direct validation of corrupted contract JSON fails schema validation', () => {
    const corruptedPayload = {
      contractVersion: '1.0',
      source: 'extractly',
      idempotencyKey: 'short',
      createdAt: 'not-a-date',
      tenant: {},
      lead: {
        qualification: {
          status: 'NOT_READY',
        },
      },
    };

    const result = validateContractPayload(corruptedPayload);
    assert.equal(result.success, false);
    if (result.success) return;

    assert.equal(result.error.code, ContractErrorCode.VALIDATION_FAILED);
    assert.ok(result.error.details && result.error.details.length > 0);
  });

  // ─────────────────────────────────────────────────────────────
  // 6. TENANT MAPPING TEST
  // ─────────────────────────────────────────────────────────────
  it('Tenant Mapping: Valid tenant workspace → PASS', () => {
    const result = mapExtractlyBusinessToContract(baseValidBusiness, {
      ...validOptions,
      tenantId: '0c76db3a-0e9e-4a67-b5b4-d7d8eefc8901',
    });

    assert.equal(result.success, true);
    if (!result.success) return;
    assert.equal(result.data.tenant.tenantId, '0c76db3a-0e9e-4a67-b5b4-d7d8eefc8901');
  });

  it('Tenant Mapping: Missing/empty tenantId → FAIL with TENANT_NOT_FOUND', () => {
    const result = mapExtractlyBusinessToContract(baseValidBusiness, {
      ...validOptions,
      tenantId: '',
    });

    assert.equal(result.success, false);
    if (result.success) return;
    assert.equal(result.error.code, ContractErrorCode.TENANT_NOT_FOUND);
    assert.ok(result.error.message.includes('tenantId is required'));
  });

  // ─────────────────────────────────────────────────────────────
  // 7. SERIALIZATION & DESERIALIZATION ROUNDTRIP
  // ─────────────────────────────────────────────────────────────
  it('Serialization Roundtrip: Contract serializes to JSON and deserializes with validation', () => {
    const mapResult = mapExtractlyBusinessToContract(baseValidBusiness, validOptions);
    assert.equal(mapResult.success, true);
    if (!mapResult.success) return;

    const jsonString = serializeContractPayload(mapResult.data);
    assert.equal(typeof jsonString, 'string');

    const deserializeResult = deserializeContractPayload(jsonString);
    assert.equal(deserializeResult.success, true);
    if (!deserializeResult.success) return;

    assert.equal(deserializeResult.data.lead.externalLeadId, '1042');
    assert.equal(deserializeResult.data.lead.qualification.status, 'OUTREACH_READY');
    assert.equal(deserializeResult.data.tenant.tenantId, 'tenant_sandbox_workspace_01');
  });
});
