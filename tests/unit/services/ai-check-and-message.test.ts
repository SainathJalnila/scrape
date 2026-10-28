import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  generatePersonalizedWhatsAppMessage,
  validateMessageQuality,
  extractLeadEvidence,
  LeadMessageInput,
} from '@/services/whatsapp-message-generator.service';

describe('AI Check Business and Generate Message for Leads Table', () => {
  test('extractLeadEvidence extracts actionable evidence from audited lead', () => {
    const input: LeadMessageInput = {
      businessId: 501,
      businessName: 'Bright Smiles Dental Clinic',
      website: 'https://brightsmiles.example.com',
      rating: 4.2,
      reviewCount: 38,
      techStack: 'WordPress, PHP',
      seoScore: 48,
      loadTime: 3.8,
      opportunity: 'Speed Optimization & Modern Web Architecture',
      pipelineStage: 'OUTREACH_READY',
    };

    const evidence = extractLeadEvidence(input);
    assert.ok(evidence.hasValidEvidence);
    assert.ok(evidence.evidenceList.length > 0);
    assert.ok(evidence.primaryObservation);
  });

  test('generatePersonalizedWhatsAppMessage produces valid outreach message for audited lead', async () => {
    const input: LeadMessageInput = {
      businessId: 502,
      businessName: 'Pune Auto Services',
      contactName: 'Rohit Sharma',
      phone: '+919876543210',
      website: 'https://puneautoservice.example.com',
      rating: 4.5,
      reviewCount: 65,
      techStack: 'WordPress',
      seoScore: 45,
      opportunity: 'Mobile appointment CTA and local SEO',
      leadReason: 'Low mobile search visibility',
      pipelineStage: 'OUTREACH_READY',
    };

    const result = await generatePersonalizedWhatsAppMessage(input, {
      useAI: false, // rule-based fallback test
      skipDbPersist: true,
    });

    assert.equal(result.status, 'READY_TO_SEND');
    assert.ok(result.body);
    assert.ok(result.body.length > 20);

    const quality = validateMessageQuality(result.body, input);
    assert.equal(quality.isValid, true);
    assert.equal(quality.hasCTA, true);
    assert.equal(quality.hasUnsupportedClaim, false);
  });

  test('validateMessageQuality enforces anti-hallucination and claim safety', () => {
    const input: LeadMessageInput = {
      businessId: 503,
      businessName: 'Skyline Cafe',
      pipelineStage: 'OUTREACH_READY',
      opportunity: 'Mobile Booking System',
    };

    const spammyMessage = 'Hello! We guarantee 100% revenue increase and double your sales within 7 days!';
    const quality = validateMessageQuality(spammyMessage, input);
    assert.equal(quality.isValid, false);
    assert.equal(quality.hasUnsupportedClaim, true);
  });
});
