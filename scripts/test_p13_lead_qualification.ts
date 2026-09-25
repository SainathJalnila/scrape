/**
 * Test Suite for P1.3: Formal Lead Qualification + Outreach-Ready Lead
 * 
 * Verifies:
 * 1. Business -> BUSINESS initial state
 * 2. Enrichment -> ENRICHED state when technical intelligence is present
 * 3. Qualification -> QUALIFIED state when targeting criteria and opportunity are met
 * 4. Failed qualification -> NOT QUALIFIED / remains ENRICHED with explainable reasons
 * 5. Outreach readiness -> OUTREACH_READY when verified contact + opportunity + personalized message exist
 * 6. Not ready -> NOT OUTREACH_READY when requirements are missing (e.g. missing phone/email or message)
 * 7. No WhatsApp confirmation: OUTREACH_READY explicitly does NOT require WhatsApp connectivity, sessions, or sending
 * 8. State transition validation: Enforces allowed transitions (e.g. BUSINESS cannot directly become OUTREACH_READY)
 * 9. End-to-End database integration: Full lifecycle from creation to OUTREACH_READY with timeline audit logs
 */

import { prisma } from '../src/lib/prisma';
import {
  qualifyLead,
  checkOutreachReadiness,
  generatePersonalizedOutreachMessage,
  canTransitionPipeline,
  processAndPromoteLead,
  PipelineStage,
} from '../src/services/lead-qualification.service';

async function runTests() {
  console.log('================================================================');
  console.log('🧪 P1.3 Test Suite: Formal Lead Qualification + Outreach Readiness');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
      failed++;
    }
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 1: Raw Discovered Business -> Stage BUSINESS
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- Section 1: Raw Business State & Qualification Defaults ---');
  {
    const rawBusiness = {
      id: 99901,
      name: 'Apex Dental Care',
      phone: '+14155550199',
      address: '123 Market St',
      city: 'San Francisco',
      website: null,
      category: 'dental',
      lastAnalyzedAt: null,
      pipelineStage: 'BUSINESS' as const,
      status: 'POTENTIAL' as const,
    };

    const qual = qualifyLead(rawBusiness);
    assert(qual.evidence.hasContact === true, 'Raw business detects contact information');
    assert(qual.evidence.categoryMatch === 'dental', 'Detects high-yield vertical match');
    assert(qual.evidence.digitalPresenceStatus === 'No active website', 'Detects digital presence gap');
    assert(qual.isQualified === true, 'Qualifies dental business lacking website with valid phone');
    assert(qual.reasons.length > 0, 'Produces explainable reasons array');
    assert(typeof qual.explanation === 'string' && qual.explanation.length > 10, 'Generates human-readable explanation');
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 2: Enrichment -> ENRICHED Prospect
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- Section 2: Technical Enrichment Verification ---');
  {
    const enrichedBusiness = {
      id: 99902,
      name: 'Metro Fitness Gym',
      phone: null, // missing contact
      website: 'https://metrofitness.test',
      websiteStatus: 'ACTIVE',
      seoScore: 78,
      rating: 4.8,
      reviewCount: 120,
      category: 'gym',
      lastAnalyzedAt: new Date(),
      pipelineStage: 'ENRICHED' as const,
    };

    const qual = qualifyLead(enrichedBusiness);
    assert(qual.isQualified === false, 'Cannot be qualified without a contact point (phone or email)');
    assert(qual.suggestedStage === 'ENRICHED', 'Suggests ENRICHED stage when analysis exists but qualification criteria fail');
    assert(qual.evidence.hasContact === false, 'Marks hasContact as false when phone and email missing');
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 3: Qualification Rules & Campaign Targeting
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- Section 3: Qualification Engine & Campaign Matching ---');
  {
    const businessToQualify = {
      id: 99903,
      name: 'Downtown Family Clinic',
      phone: '+14155552678',
      email: 'contact@downtownclinic.test',
      website: 'https://downtownclinic.test',
      websiteStatus: 'ACTIVE',
      seoScore: 35, // low SEO!
      rating: 3.4, // low rating!
      reviewCount: 22, // low reviews!
      category: 'clinic',
      lastAnalyzedAt: new Date(),
      pipelineStage: 'ENRICHED' as const,
    };

    // Case 3a: Standard qualification
    const qual = qualifyLead(businessToQualify);
    assert(qual.isQualified === true, 'Qualifies business with low SEO, low rating, and high-value category');
    assert(qual.priority === 'HIGH', 'Assigns HIGH priority when multiple deficits are identified');
    assert(qual.isHotLead === true, 'Marks as hot lead due to strong pain-point convergence');
    assert(qual.suggestedStage === 'QUALIFIED', 'Suggests QUALIFIED stage');
    assert(qual.evidence.identifiedIssues.length >= 2, 'Lists concrete identified issues');

    // Case 3b: Campaign criteria filtering (e.g. requires min rating of 4.0)
    const failedCampaign = qualifyLead(businessToQualify, {
      minRating: 4.0, // business has 3.4, so will fail campaign criteria
    });
    assert(failedCampaign.isQualified === false, 'Fails qualification when campaign criteria threshold (minRating) is not met');
    assert(failedCampaign.explanation.includes('Fails campaign criteria'), 'Explanation reflects campaign rejection');
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 4: Outreach Readiness Deterministic Check
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- Section 4: Deterministic Outreach Readiness ---');
  {
    // Case 4a: Fully satisfied OUTREACH_READY lead
    const readyLead = {
      id: 99904,
      name: 'Solace Luxury Spa',
      phone: '+14155558899',
      email: 'owner@solacespa.test',
      opportunity: 'Need Website & SEO Optimization',
      message: 'Hi Solace Luxury Spa! We completed a technical analysis of your online presence and identified opportunities to increase your bookings. Would you be open to a 5-minute review call?',
      pipelineStage: 'QUALIFIED' as const,
      userId: 1,
      businessScore: 75,
      isHotLead: true,
    };

    const readiness = checkOutreachReadiness(readyLead);
    assert(readiness.isReady === true, 'Confirms lead is OUTREACH_READY when all 6 requirements are met');
    assert(readiness.stage === 'OUTREACH_READY', 'Assigns stage OUTREACH_READY');
    assert(readiness.missingRequirements.length === 0, 'No missing requirements reported');
    assert(readiness.checks.hasContact === true, 'Check: hasContact passed');
    assert(readiness.checks.isQualified === true, 'Check: isQualified passed');
    assert(readiness.checks.hasOpportunity === true, 'Check: hasOpportunity passed');
    assert(readiness.checks.hasPersonalizedMessage === true, 'Check: hasPersonalizedMessage passed');

    // Case 4b: Missing contact information
    const missingContactLead = {
      ...readyLead,
      phone: null,
      email: null,
    };
    const notReadyContact = checkOutreachReadiness(missingContactLead);
    assert(notReadyContact.isReady === false, 'Fails outreach readiness when contact is missing');
    assert(notReadyContact.missingRequirements.some(r => r.toLowerCase().includes('contact')), 'Flags missing contact in requirements');

    // Case 4c: Missing personalized message
    const missingMessageLead = {
      ...readyLead,
      message: '', // empty message
    };
    const notReadyMessage = checkOutreachReadiness(missingMessageLead);
    assert(notReadyMessage.isReady === false, 'Fails outreach readiness when personalized message is missing');
    assert(notReadyMessage.missingRequirements.some(r => r.toLowerCase().includes('message')), 'Flags missing message in requirements');
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 5: NO WhatsApp Requirement Confirmation
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- Section 5: WhatsApp Independence Verification ---');
  {
    const leadWithoutWhatsApp = {
      id: 99905,
      name: 'Summit Real Estate',
      phone: '+14155559090',
      opportunity: 'Review Growth & Local SEO',
      message: 'Hi Summit Real Estate! We noticed your local presence and have insights to help you capture more seller listings.',
      pipelineStage: 'QUALIFIED' as const,
      userId: 1,
      businessScore: 65,
    };

    // Verify readiness without ANY WhatsApp parameters or dependencies
    const readiness = checkOutreachReadiness(leadWithoutWhatsApp);
    assert(readiness.isReady === true, 'OUTREACH_READY passes without requiring WhatsApp connection');
    assert(!('whatsappSession' in readiness.checks), 'Readiness check does not depend on whatsappSession');
    assert(!('messageSent' in readiness.checks), 'Readiness check does not require messageSent');
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 6: Message Generation from Real Business Evidence
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- Section 6: Evidence-Based Outreach Message Generation ---');
  {
    const messageNoSite = await generatePersonalizedOutreachMessage({
      name: 'Golden Gate Bistro',
      city: 'San Francisco',
      category: 'restaurant',
      website: null,
      reviewCount: 45,
      opportunity: 'Need Website',
    });
    assert(messageNoSite.includes('Golden Gate Bistro'), 'Message contains business name');
    assert(messageNoSite.includes('San Francisco'), 'Message contains business city');
    assert(messageNoSite.toLowerCase().includes('website'), 'Message targets missing website opportunity');

    const messageWithSite = await generatePersonalizedOutreachMessage({
      name: 'Bay Area Dental',
      city: 'Oakland',
      category: 'dental',
      website: 'https://bayareadental.test',
      seoScore: 42,
      opportunity: 'SEO Needed',
    });
    assert(messageWithSite.includes('Bay Area Dental'), 'Message addresses Bay Area Dental');
    assert(messageWithSite.includes('42/100'), 'Message quotes exact SEO audit score');
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 7: Pipeline State Transition Machine
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- Section 7: Pipeline State Transition Rules ---');
  {
    // Valid transitions
    assert(canTransitionPipeline('BUSINESS', 'ENRICHED').allowed === true, 'Allows BUSINESS -> ENRICHED');
    assert(canTransitionPipeline('ENRICHED', 'QUALIFIED').allowed === true, 'Allows ENRICHED -> QUALIFIED');
    assert(canTransitionPipeline('QUALIFIED', 'OUTREACH_READY').allowed === true, 'Allows QUALIFIED -> OUTREACH_READY');

    // Invalid transitions (disallowed skip)
    const invalidSkip = canTransitionPipeline('BUSINESS', 'OUTREACH_READY');
    assert(invalidSkip.allowed === false, 'Blocks direct invalid skip from BUSINESS to OUTREACH_READY');
    assert(typeof invalidSkip.reason === 'string', 'Returns descriptive transition error reason');

    const invalidBackwards = canTransitionPipeline('BUSINESS', 'QUALIFIED');
    assert(invalidBackwards.allowed === false, 'Blocks direct skip from BUSINESS to QUALIFIED');
  }

  // ─────────────────────────────────────────────────────────────
  // TEST 8: End-to-End Database Lifecycle & Timeline Integration
  // ─────────────────────────────────────────────────────────────
  console.log('\n--- Section 8: End-to-End Database Integration ---');
  let testBusinessId: number | null = null;
  let testUserId: number | null = null;

  try {
    // 1. Get or create a test user
    let user = await prisma.user.findFirst();
    if (!user) {
      user = await prisma.user.create({
        data: {
          email: `test_p13_${Date.now()}@extractly.test`,
          password: 'hashedpassword',
        },
      });
    }
    testUserId = user.id;

    // 2. Create raw business in DB
    const testBusiness = await prisma.business.create({
      data: {
        userId: testUserId,
        name: 'P13 Verification Health Clinic',
        phone: '+14155554433',
        city: 'Pune',
        category: 'clinic',
        rating: 3.6,
        reviewCount: 25,
        website: 'https://p13-clinic.test',
        websiteStatus: 'ACTIVE',
        seoScore: 40,
        pipelineStage: 'BUSINESS',
        fingerprint: `p13_test_${Date.now()}`,
        status: 'POTENTIAL',
      },
    });
    testBusinessId = testBusiness.id;
    assert(testBusiness.pipelineStage === 'BUSINESS', 'Initial DB state is BUSINESS');

    // 3. Promote business through qualification and outreach readiness
    const promotionResult = await processAndPromoteLead(testBusinessId, testUserId, {
      generateMessageIfMissing: true,
    });

    assert(promotionResult.qualification.isQualified === true, 'E2E: Lead qualifies based on clinic + low SEO + low reviews');
    assert(promotionResult.readiness.isReady === true, 'E2E: Lead passes outreach readiness check');
    assert(promotionResult.currentStage === 'OUTREACH_READY', 'E2E: Lead promoted to OUTREACH_READY');
    assert(promotionResult.business.status === 'LEAD', 'E2E: Upgraded business.status to LEAD');
    assert(promotionResult.business.leadStatus === 'OUTREACH_READY', 'E2E: Set leadStatus to OUTREACH_READY');
    assert(typeof promotionResult.business.message === 'string' && promotionResult.business.message.length > 20, 'E2E: Attached personalized message');

    // 4. Verify DB persistence and Timeline audit log
    const savedInDb = await prisma.business.findUnique({
      where: { id: testBusinessId },
    });
    assert(savedInDb?.pipelineStage === 'OUTREACH_READY', 'DB verification: pipelineStage persisted as OUTREACH_READY');
    assert(savedInDb?.isHotLead === true, 'DB verification: isHotLead persisted');

    const timelineEntries = await prisma.timeline.findMany({
      where: { businessId: testBusinessId },
    });
    assert(timelineEntries.length > 0, 'DB verification: Timeline audit entry recorded for state transition');
    assert(timelineEntries[0].content?.includes('OUTREACH_READY') ?? false, 'Timeline content documents transition to OUTREACH_READY');

  } catch (err: any) {
    console.error('End-to-End DB Test encountered an error:', err);
    failed++;
  } finally {
    // Cleanup test record
    if (testBusinessId) {
      try {
        await prisma.timeline.deleteMany({ where: { businessId: testBusinessId } });
        await prisma.business.delete({ where: { id: testBusinessId } });
        console.log(`[Cleanup] Successfully removed temporary test business #${testBusinessId}`);
      } catch (cleanupErr) {
        console.warn('[Cleanup] Failed to clean up test business:', cleanupErr);
      }
    }
  }

  // ─────────────────────────────────────────────────────────────
  // SUMMARY
  // ─────────────────────────────────────────────────────────────
  console.log('\n================================================================');
  console.log(`📊 P1.3 TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  await prisma.$disconnect();

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((e) => {
  console.error('Fatal test runner error:', e);
  process.exit(1);
});
