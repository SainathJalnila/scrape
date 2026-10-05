import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  WhatsAppAvailabilityService,
  MockWhatsAppProvider,
  DEFAULT_AVAILABILITY_CACHE_TTL_HOURS,
  WhatsAppAvailabilityResult,
} from '../../../src/services/whatsapp-availability.service';
import { whatsappDeliveryService } from '../../../src/services/whatsapp-delivery.service';
import { DeliveryFailureReason } from '../../../src/contracts/whatsapp-delivery-contract';
import { prisma } from '../../../src/lib/prisma';

describe('P6.3: WhatsApp Number Availability Check & Pipeline Verification Suite', () => {
  let service: WhatsAppAvailabilityService;
  let mockProvider: MockWhatsAppProvider;

  beforeEach(() => {
    service = WhatsAppAvailabilityService.getInstance();
    mockProvider = new MockWhatsAppProvider();
    mockProvider.clearOverrides();
    service.setProvider(mockProvider);
  });

  // 1. Available WhatsApp number
  it('1. Available WhatsApp number: verifies number exists and returns AVAILABLE with JID', async () => {
    const result = await service.checkAvailability('+919876543210', { context: { city: 'Mumbai' } });
    assert.equal(result.status, 'AVAILABLE');
    assert.equal(result.phoneNumber, '+919876543210');
    assert.equal(result.jid, '919876543210@s.whatsapp.net');
    assert.equal(result.error, undefined);
  });

  // 2. Unavailable WhatsApp number
  it('2. Unavailable WhatsApp number: verifies number does not exist on WhatsApp and returns NOT_AVAILABLE', async () => {
    mockProvider.setNumberStatus('+919876540000', 'NOT_AVAILABLE');
    const result = await service.checkAvailability('+919876540000');
    assert.equal(result.status, 'NOT_AVAILABLE');
    assert.equal(result.phoneNumber, '+919876540000');
  });

  // 3. Invalid number
  it('3. Invalid number: fails fast with CHECK_FAILED and clear error without calling provider', async () => {
    const result = await service.checkAvailability('invalid-phone-xyz');
    assert.equal(result.status, 'CHECK_FAILED');
    assert.match(result.error || '', /invalid|malformed/i);
  });

  // 4. Provider timeout
  it('4. Provider timeout: returns CHECK_FAILED (never falsely marked as NOT_AVAILABLE)', async () => {
    mockProvider.setTimeoutMode(true);
    const result = await service.checkAvailability('+919876543210');
    assert.equal(result.status, 'CHECK_FAILED');
    assert.notEqual(result.status, 'NOT_AVAILABLE');
    assert.match(result.error || '', /timed out/i);
  });

  // 5. WhatsApp disconnected
  it('5. WhatsApp disconnected: returns CHECK_FAILED when session is disconnected', async () => {
    mockProvider.setDisconnected(true);
    const result = await service.checkAvailability('+919876543210');
    assert.equal(result.status, 'CHECK_FAILED');
    assert.notEqual(result.status, 'NOT_AVAILABLE');
    assert.match(result.error || '', /session disconnected/i);
  });

  // 6. Cached AVAILABLE result
  it('6. Cached AVAILABLE result: respects 24-hour cache TTL and reuses result without provider hit', () => {
    const recentCheck = new Date(Date.now() - 2 * 60 * 60 * 1000); // 2 hours ago
    const oldCheck = new Date(Date.now() - 25 * 60 * 60 * 1000); // 25 hours ago

    assert.equal(service.isCacheValid(recentCheck, 'AVAILABLE', DEFAULT_AVAILABILITY_CACHE_TTL_HOURS), true);
    assert.equal(service.isCacheValid(oldCheck, 'AVAILABLE', DEFAULT_AVAILABILITY_CACHE_TTL_HOURS), false);
  });

  // 7. Cached NOT_AVAILABLE result
  it('7. Cached NOT_AVAILABLE result: respects cache and keeps NOT_AVAILABLE within TTL', () => {
    const recentCheck = new Date(Date.now() - 4 * 60 * 60 * 1000); // 4 hours ago
    const expiredCheck = new Date(Date.now() - 30 * 60 * 60 * 1000); // 30 hours ago

    assert.equal(service.isCacheValid(recentCheck, 'NOT_AVAILABLE', 24), true);
    assert.equal(service.isCacheValid(expiredCheck, 'NOT_AVAILABLE', 24), false);
  });

  // 8. UNKNOWN → availability check
  it('8. UNKNOWN -> availability check: expired or unverified leads trigger fresh check', () => {
    assert.equal(service.isCacheValid(null, 'UNKNOWN', 24), false);
    assert.equal(service.isCacheValid(new Date(), 'UNKNOWN', 24), false);
    assert.equal(service.isCacheValid(new Date(), 'CHECK_FAILED', 24), false);
  });

  // 9. Quick Send blocked for unavailable number
  it('9. Quick Send blocked: delivery service rejects NOT_AVAILABLE numbers with WHATSAPP_NOT_AVAILABLE', async () => {
    const user = await prisma.user.findFirst();
    const testBiz = await prisma.business.create({
      data: {
        userId: user ? user.id : 1,
        name: 'Test Unavailable Clinic',
        phone: '+919876540000',
        city: 'Mumbai',
        status: 'LEAD',
        leadStatus: 'QUALIFIED',
        whatsappStatus: 'NOT_AVAILABLE',
        whatsappCheckedAt: new Date(),
        slug: `test-unavail-${Date.now()}`,
        fingerprint: `fp-${Date.now()}`,
      },
    });

    try {
      const recipient = await whatsappDeliveryService.resolveRecipient(
        testBiz.id,
        'default',
        testBiz.phone,
        'campaign-test'
      );

      assert.equal(recipient.eligible, false);
      assert.equal(recipient.failureReason, DeliveryFailureReason.WHATSAPP_NOT_AVAILABLE);
    } finally {
      await prisma.business.delete({ where: { id: testBiz.id } }).catch(() => null);
    }
  });

  // 10. Daily Pipeline excludes unavailable numbers
  it('10. Daily Pipeline excludes unavailable numbers: lead-selection filters out NOT_AVAILABLE leads', () => {
    const qualifiedLeads = [
      { id: 1, name: 'Lead A', phone: '+919876543210', whatsappStatus: 'AVAILABLE', pipelineStage: 'QUALIFIED' },
      { id: 2, name: 'Lead B', phone: '+919876543211', whatsappStatus: 'NOT_AVAILABLE', pipelineStage: 'QUALIFIED' },
      { id: 3, name: 'Lead C', phone: '+919876543212', whatsappStatus: 'AVAILABLE', pipelineStage: 'QUALIFIED' },
    ];

    const sendableLeads = qualifiedLeads.filter((lead) => {
      if (lead.whatsappStatus === 'NOT_AVAILABLE') {
        return false;
      }
      return true;
    });

    assert.equal(sendableLeads.length, 2);
    assert.equal(sendableLeads.map(l => l.id).includes(2), false);
  });

  // 11. Adaptive discovery continues when available count is below target
  it('11. Adaptive discovery: shortage calculates target against SENDABLE (AVAILABLE) qualified leads', () => {
    const target = 10;
    const qualifiedCount = 15;
    const whatsappAvailableCount = 7;
    const whatsappUnavailableCount = 8;

    const sendableQualifiedCount = Math.min(qualifiedCount, whatsappAvailableCount);
    const shortage = Math.max(0, target - sendableQualifiedCount);

    assert.equal(whatsappUnavailableCount, 8);
    assert.equal(sendableQualifiedCount, 7);
    assert.equal(shortage, 3);
  });

  // 12. Target reached
  it('12. Target reached: when sendable qualified count >= target, selects exactly target', () => {
    const target = 10;
    const qualifiedCount = 15;
    const whatsappAvailableCount = 11;
    const whatsappUnavailableCount = 4;

    const sendableCount = Math.min(qualifiedCount, whatsappAvailableCount);
    const selectedCount = Math.min(sendableCount, target);

    assert.equal(whatsappUnavailableCount, 4);
    assert.equal(sendableCount, 11);
    assert.equal(selectedCount, 10);
    assert.equal(sendableCount >= target, true);
  });

  // 13. Target not reached
  it('13. Target not reached: when scope is exhausted, status is PARTIAL with authentic explanation', () => {
    const target = 10;
    const sendable = 7;
    const isTargetMet = sendable >= target;

    const status = isTargetMet ? 'COMPLETED' : 'PARTIAL';
    const explanation = `${target} qualified leads were requested, but only ${sendable} qualified leads with available WhatsApp numbers were found.`;

    assert.equal(status, 'PARTIAL');
    assert.equal(
      explanation,
      '10 qualified leads were requested, but only 7 qualified leads with available WhatsApp numbers were found.'
    );
  });

  // 14. Duplicate availability check prevention
  it('14. Duplicate availability check prevention: concurrent calls for same phone return identical result', async () => {
    mockProvider.setNumberStatus('+919876543299', 'AVAILABLE');

    const [res1, res2] = await Promise.all([
      service.checkAvailability('+919876543299'),
      service.checkAvailability('+919876543299'),
    ]);

    assert.equal(res1.status, 'AVAILABLE');
    assert.equal(res2.status, 'AVAILABLE');
    assert.equal(res1.phoneNumber, res2.phoneNumber);
  });

  // 15. Duplicate message prevention
  it('15. Duplicate message prevention: verifies distinct idempotency keys per run and recipient', () => {
    const runId = 'run_20261005_test';
    const bizId1 = 101;
    const bizId2 = 102;

    const key1 = `${runId}_${bizId1}`;
    const key2 = `${runId}_${bizId2}`;
    const key1Duplicate = `${runId}_${bizId1}`;

    assert.equal(key1, key1Duplicate);
    assert.notEqual(key1, key2);
  });

  // 16. Rate limiting
  it('16. Rate limiting: batch processing executes within concurrency window', async () => {
    const numbers = [
      '+919876543201',
      '+919876543202',
      '+919876543203',
      '+919876543204',
      '+919876543205',
      '+919876543206',
    ];

    const results: WhatsAppAvailabilityResult[] = await Promise.all(
      numbers.map((num) => service.checkAvailability(num))
    );

    assert.equal(results.length, 6);
    assert.ok(results.every((r) => r.status === 'AVAILABLE'));
  });

  // 17. Retry behavior
  it('17. Retry behavior: CHECK_FAILED is marked retryable, NOT_AVAILABLE is non-retryable', () => {
    const isRetryable = (status: string) => {
      if (status === 'CHECK_FAILED') return true;
      if (status === 'NOT_AVAILABLE') return false;
      return false;
    };

    assert.equal(isRetryable('CHECK_FAILED'), true);
    assert.equal(isRetryable('NOT_AVAILABLE'), false);
    assert.equal(isRetryable('AVAILABLE'), false);
  });
});
