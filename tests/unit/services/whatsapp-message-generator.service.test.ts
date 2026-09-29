import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  generatePersonalizedWhatsAppMessage,
  validateMessageQuality,
  LeadMessageInput,
} from '../../../src/services/whatsapp-message-generator.service';

describe('P4.3: Personalized WhatsApp Message Generation Tests', () => {

  // ─────────────────────────────────────────────────────────
  // TEST 1 — Valid Lead
  // Valid lead + Valid analysis + Valid opportunity → READY_TO_SEND
  // ─────────────────────────────────────────────────────────
  it('Test 1 — Valid Lead: Valid analysis + opportunity → READY_TO_SEND', async () => {
    const input: LeadMessageInput = {
      businessId: 101,
      businessName: 'Apex Dental Care',
      contactName: 'Dr. Vivek',
      phone: '+919822011223',
      website: 'https://apexdentalcare.in',
      city: 'Pune',
      category: 'Dental Clinic',
      pipelineStage: 'OUTREACH_READY',
      leadStatus: 'OUTREACH_READY',
      businessScore: 88,
      seoScore: 42,
      opportunity: 'Fix mobile discovery and appointment CTA visibility',
      leadReason: 'Low mobile SEO score with missing indexing tags',
      hasSSL: true,
      hasTitle: true,
      hasMeta: false,
    };

    const result = await generatePersonalizedWhatsAppMessage(input, {
      useAI: false, // tests deterministic quality engine
      skipDbPersist: true,
    });

    assert.equal(result.status, 'READY_TO_SEND');
    assert.equal(result.messageType, 'text');
    assert.ok(result.wordCount >= 30, `Expected word count >= 30, got ${result.wordCount}`);
    assert.ok(result.wordCount <= 150, `Expected word count <= 150, got ${result.wordCount}`);
    assert.ok(result.personalization.businessName, 'Should personalize with business name');
    assert.ok(result.personalization.contactName, 'Should personalize with contact name');
    assert.ok(result.personalization.specificObservation, 'Should have specific observation');
    assert.ok(result.sourceEvidence.length > 0, 'Source evidence must be documented');
    assert.match(result.body, /\?/); // Must have at least one question CTA
  });

  // ─────────────────────────────────────────────────────────
  // TEST 2 — Missing Analysis
  // No evidence → Do not generate unsupported claims → FAIL
  // ─────────────────────────────────────────────────────────
  it('Test 2 — Missing Analysis: No verified evidence → Fails without inventing claims', async () => {
    const input: LeadMessageInput = {
      businessId: 102,
      businessName: 'Empty Record LLP',
      phone: '+919822011224',
      website: null,
      websiteStatus: null,
      techStack: null,
      seoScore: null,
      loadTime: null,
      rating: null,
      reviewCount: null,
      opportunity: null,
      leadReason: null,
      pipelineStage: 'OUTREACH_READY',
    };

    const result = await generatePersonalizedWhatsAppMessage(input, {
      useAI: false,
      skipDbPersist: true,
    });

    assert.equal(result.status, 'MESSAGE_GENERATION_FAILED');
    assert.equal(result.error?.code, 'NO_ANALYSIS_EVIDENCE');
    assert.equal(result.body, '');
    assert.ok(result.error?.message.includes('no website audit findings'));
  });

  // ─────────────────────────────────────────────────────────
  // TEST 3 — Missing Contact Name
  // No contact name → Generate using business name → PASS
  // ─────────────────────────────────────────────────────────
  it('Test 3 — Missing Contact Name: Falls back to business name → PASS', async () => {
    const input: LeadMessageInput = {
      businessId: 103,
      businessName: 'Kalyani Auto Garage',
      contactName: null, // missing contact name
      phone: '+919822011225',
      website: 'https://kalyanigarage.com',
      city: 'Pune',
      pipelineStage: 'OUTREACH_READY',
      seoScore: 35,
      opportunity: 'Search visibility optimization',
      leadReason: 'Missing homepage meta tags',
    };

    const result = await generatePersonalizedWhatsAppMessage(input, {
      useAI: false,
      skipDbPersist: true,
    });

    assert.equal(result.status, 'READY_TO_SEND');
    assert.ok(result.personalization.businessName, 'Business name must be personalized');
    assert.equal(result.personalization.contactName, false, 'Contact name flag should be false');
    assert.ok(result.body.includes('Kalyani Auto Garage'), 'Message body must include business name');
  });

  // ─────────────────────────────────────────────────────────
  // TEST 4 — Missing Business Name
  // No business name → validation failure
  // ─────────────────────────────────────────────────────────
  it('Test 4 — Missing Business Name: Rejects with MISSING_BUSINESS_NAME', async () => {
    const input: LeadMessageInput = {
      businessId: 104,
      businessName: '', // empty name
      phone: '+919822011226',
      pipelineStage: 'OUTREACH_READY',
      opportunity: 'Website revamp',
    };

    const result = await generatePersonalizedWhatsAppMessage(input, {
      useAI: false,
      skipDbPersist: true,
    });

    assert.equal(result.status, 'MESSAGE_GENERATION_FAILED');
    assert.equal(result.error?.code, 'MISSING_BUSINESS_NAME');
  });

  // ─────────────────────────────────────────────────────────
  // TEST 5 — Duplicate Generation
  // Existing READY_TO_SEND message → reuse existing message
  // ─────────────────────────────────────────────────────────
  it('Test 5 — Duplicate Generation: Reuses existing valid message without regenerating', async () => {
    const existingMsg = 'Hi Dr. Sameer 👋\n\nI was looking into Sameer Clinic\'s web presence and noticed that several search discovery meta tags are unconfigured (SEO score: 38/100).\n\nThere may be a simple way to help with allowing your business to rank consistently when locals search for your services.\n\nWould you like me to show you what I found?';

    const input: LeadMessageInput = {
      businessId: 105,
      businessName: 'Sameer Clinic',
      contactName: 'Dr. Sameer',
      phone: '+919822011227',
      website: 'https://sameerclinic.com',
      pipelineStage: 'OUTREACH_READY',
      seoScore: 38,
      opportunity: 'SEO indexing tags',
      existingMessage: existingMsg,
      existingStatus: 'READY_TO_SEND',
      forceRegenerate: false,
    };

    const result = await generatePersonalizedWhatsAppMessage(input, {
      useAI: false,
      skipDbPersist: true,
    });

    assert.equal(result.status, 'READY_TO_SEND');
    assert.equal(result.body, existingMsg);
    assert.equal(result.generationReason, 'Reused existing valid message');
  });

  // ─────────────────────────────────────────────────────────
  // TEST 6 — Excessive Length
  // >150 words → reject/regenerate
  // ─────────────────────────────────────────────────────────
  it('Test 6 — Excessive Length: Rejects candidate > 150 words', () => {
    const input: LeadMessageInput = {
      businessId: 106,
      businessName: 'Long Text Corp',
      phone: '+919822011228',
    };

    // Construct 160 word message
    const longWords = Array(160).fill('word').join(' ');
    const longMessage = `Hi Long Text Corp 👋 ${longWords}?`;

    const validation = validateMessageQuality(longMessage, input);
    assert.equal(validation.isValid, false);
    assert.ok(validation.errors.some(e => e.includes('exceeds maximum limit of 150 words')));
  });

  // ─────────────────────────────────────────────────────────
  // TEST 7 — Unsupported Claim
  // "Increase revenue by 300%" without evidence → reject
  // ─────────────────────────────────────────────────────────
  it('Test 7 — Unsupported Claim: Rejects exaggerated revenue claims and guarantees', () => {
    const input: LeadMessageInput = {
      businessId: 107,
      businessName: 'Elite Motors',
      phone: '+919822011229',
    };

    const spamClaims = [
      'Hi Elite Motors! We guarantee to increase revenue by 300% in 30 days! Would you like to see how?',
      'Hi Elite Motors! Double your sales 100% guaranteed with our system. Want me to send the details?',
      'Hi Elite Motors! ACT NOW! LIMITED TIME OFFER to boost revenue by 50%! Can I show you?',
    ];

    for (const msg of spamClaims) {
      const validation = validateMessageQuality(msg, input);
      assert.equal(validation.isValid, false, `Expected message to fail: "${msg}"`);
      assert.ok(
        validation.errors.some(e => e.includes('unsupported claim') || e.includes('spam-like')),
        `Expected claim error in: ${validation.errors.join(', ')}`
      );
    }
  });

  // ─────────────────────────────────────────────────────────
  // TEST 8 — Missing CTA
  // Message without CTA → reject
  // ─────────────────────────────────────────────────────────
  it('Test 8 — Missing CTA: Rejects message without clear call-to-action', () => {
    const input: LeadMessageInput = {
      businessId: 108,
      businessName: 'No CTA Bakery',
      phone: '+919822011230',
    };

    const msgWithoutCta = 'Hi No CTA Bakery team. We noticed your website has a slow mobile load time of 4.5 seconds. Faster websites improve user engagement.';

    const validation = validateMessageQuality(msgWithoutCta, input);
    assert.equal(validation.isValid, false);
    assert.ok(validation.errors.some(e => e.includes('missing a clear, low-friction call-to-action')));
  });

  // ─────────────────────────────────────────────────────────
  // TEST 9 — Wrong Lead State
  // Lead not eligible (e.g. BUSINESS stage, not qualified) → reject
  // ─────────────────────────────────────────────────────────
  it('Test 9 — Wrong Lead State: Rejects lead with un-qualified stage="BUSINESS"', async () => {
    const input: LeadMessageInput = {
      businessId: 109,
      businessName: 'Raw Lead Co',
      phone: '+919822011231',
      pipelineStage: 'BUSINESS', // Not QUALIFIED or OUTREACH_READY
      leadStatus: 'NEW',
      opportunity: 'Website optimization',
    };

    const result = await generatePersonalizedWhatsAppMessage(input, {
      useAI: false,
      skipDbPersist: true,
    });

    assert.equal(result.status, 'MESSAGE_GENERATION_FAILED');
    assert.equal(result.error?.code, 'WRONG_LEAD_STATE');
  });

  // ─────────────────────────────────────────────────────────
  // TEST 10 — Multilingual Support (Marathi / Hindi / English)
  // Campaign language = Marathi / Hindi → Localized message
  // ─────────────────────────────────────────────────────────
  it('Test 10 — Language: Campaign language=mr produces valid Marathi outreach message', async () => {
    const input: LeadMessageInput = {
      businessId: 110,
      businessName: 'पुणे किराणा स्टोअर',
      contactName: 'अमोल',
      phone: '+919822011232',
      language: 'mr',
      pipelineStage: 'OUTREACH_READY',
      opportunity: 'Google reviews and WhatsApp booking',
      leadReason: 'High customer reviews with manual booking',
      rating: 4.6,
      reviewCount: 45,
    };

    const result = await generatePersonalizedWhatsAppMessage(input, {
      useAI: false,
      skipDbPersist: true,
    });

    assert.equal(result.status, 'READY_TO_SEND');
    assert.equal(result.language, 'mr');
    assert.ok(result.body.includes('पुणे किराणा स्टोअर'));
    assert.ok(result.body.includes('अमोल'));
    assert.match(result.body, /\?/);
  });

  // ─────────────────────────────────────────────────────────
  // STEP 18 — REAL LEAD TEST
  // Business: Rahul Dental Care
  // Finding: Appointment CTA difficult to find on mobile
  // Opportunity: Improve appointment conversion path
  // Contact: Rahul
  // ─────────────────────────────────────────────────────────
  it('Step 18 — Real Lead Test: Rahul Dental Care', async () => {
    const input: LeadMessageInput = {
      businessId: 201,
      businessName: 'Rahul Dental Care',
      contactName: 'Rahul',
      phone: '+919822099999',
      website: 'https://rahuldentalcare.com',
      city: 'Pune',
      category: 'Dental Clinic',
      pipelineStage: 'OUTREACH_READY',
      leadStatus: 'OUTREACH_READY',
      businessScore: 92,
      opportunity: 'Improve appointment conversion path (Appointment CTA difficult to find on mobile)',
      leadReason: 'High patient intent but appointment CTA is difficult to locate on mobile devices',
      sourceEvidence: [
        'Website Finding: Appointment CTA is difficult to locate on mobile devices',
        'Opportunity Finding: Improve appointment conversion path',
      ],
    };

    const result = await generatePersonalizedWhatsAppMessage(input, {
      useAI: false,
      skipDbPersist: true,
    });

    // 1. Status verification
    assert.equal(result.status, 'READY_TO_SEND');
    assert.equal(result.messageType, 'text');

    // 2. Personalization verification
    assert.ok(result.personalization.businessName, 'Must include business name');
    assert.ok(result.personalization.contactName, 'Must include contact name');
    assert.ok(result.personalization.specificObservation, 'Must include specific observation');
    assert.ok(result.body.includes('Rahul'), 'Body must greet Rahul');
    assert.ok(result.body.includes('Rahul Dental Care'), 'Body must cite Rahul Dental Care');

    // 3. Factual observation verification
    assert.ok(
      result.body.toLowerCase().includes('appointment cta') || result.body.toLowerCase().includes('mobile'),
      'Body must mention the actual mobile CTA finding'
    );

    // 4. Single low-friction CTA
    assert.match(result.body, /\?/);
    const questionMarks = (result.body.match(/\?/g) || []).length;
    assert.equal(questionMarks, 1, 'Must have exactly one CTA question');

    // 5. Length verification (60-120 words target, < 150 hard max)
    assert.ok(result.wordCount >= 30, `Word count (${result.wordCount}) must be >= 30`);
    assert.ok(result.wordCount <= 120, `Word count (${result.wordCount}) should ideally be <= 120`);

    // 6. Traceability verification
    assert.ok(result.sourceEvidence.length >= 1, 'Source evidence must be traceable');

    // Print sample message for review
    console.log('\n--- SAMPLE GENERATED MESSAGE (Rahul Dental Care) ---');
    console.log(result.body);
    console.log(`Word Count: ${result.wordCount} words | Status: ${result.status}\n`);
  });
});
