/**
 * Backfill Script for P1.3 Lead Pipeline Stages
 * 
 * Safely evaluates existing businesses in the database and assigns appropriate pipeline stages:
 * - Unanalyzed potential businesses -> BUSINESS
 * - Analyzed businesses -> ENRICHED
 * - Analyzed businesses meeting opportunity criteria + contact -> QUALIFIED
 * - Qualified leads with verified contact + opportunity + personalized message -> OUTREACH_READY
 * 
 * Run with: npx tsx scripts/backfill_lead_stages.ts [--execute]
 */

import { prisma } from '../src/lib/prisma';
import { qualifyLead, checkOutreachReadiness } from '../src/services/lead-qualification.service';

async function main() {
  const isExecute = process.argv.includes('--execute');
  console.log('================================================================');
  console.log(`🔄 Extractly Pipeline Stage Backfill (${isExecute ? 'EXECUTION MODE' : 'DRY RUN'})`);
  console.log('================================================================\n');

  const businesses = await prisma.business.findMany({
    select: {
      id: true,
      userId: true,
      name: true,
      phone: true,
      email: true,
      website: true,
      websiteStatus: true,
      seoScore: true,
      rating: true,
      reviewCount: true,
      category: true,
      techStack: true,
      businessScore: true,
      opportunity: true,
      priority: true,
      isHotLead: true,
      leadReason: true,
      lastAnalyzedAt: true,
      status: true,
      leadStatus: true,
      message: true,
      pipelineStage: true,
    },
  });

  console.log(`Found ${businesses.length} total businesses to inspect.\n`);

  let countBusiness = 0;
  let countEnriched = 0;
  let countQualified = 0;
  let countOutreachReady = 0;
  let updatedCount = 0;

  for (const b of businesses) {
    const qual = qualifyLead(b);
    const readiness = checkOutreachReadiness({
      ...b,
      opportunity: qual.opportunity,
      pipelineStage: qual.suggestedStage,
      businessScore: qual.score,
      isHotLead: qual.isHotLead,
    });

    let targetStage: 'BUSINESS' | 'ENRICHED' | 'QUALIFIED' | 'OUTREACH_READY' = 'BUSINESS';
    if (readiness.isReady) {
      targetStage = 'OUTREACH_READY';
      countOutreachReady++;
    } else if (qual.isQualified) {
      targetStage = 'QUALIFIED';
      countQualified++;
    } else if (b.lastAnalyzedAt) {
      targetStage = 'ENRICHED';
      countEnriched++;
    } else {
      targetStage = 'BUSINESS';
      countBusiness++;
    }

    if (b.pipelineStage !== targetStage) {
      updatedCount++;
      if (isExecute) {
        await prisma.business.update({
          where: { id: b.id },
          data: {
            pipelineStage: targetStage,
            opportunity: qual.opportunity || b.opportunity,
            leadReason: qual.leadReason || b.leadReason,
            ...(targetStage === 'QUALIFIED' || targetStage === 'OUTREACH_READY' ? {
              status: 'LEAD',
              leadStatus: targetStage === 'OUTREACH_READY' ? 'OUTREACH_READY' : (b.leadStatus || 'QUALIFIED'),
            } : {}),
          },
        });
      }
    }
  }

  console.log('Projected Pipeline Distribution:');
  console.log(`  - BUSINESS:       ${countBusiness}`);
  console.log(`  - ENRICHED:       ${countEnriched}`);
  console.log(`  - QUALIFIED:      ${countQualified}`);
  console.log(`  - OUTREACH_READY: ${countOutreachReady}`);
  console.log(`\nRecords requiring update: ${updatedCount} of ${businesses.length}`);

  if (!isExecute && updatedCount > 0) {
    console.log('\nTo apply these updates, run:');
    console.log('  npx tsx scripts/backfill_lead_stages.ts --execute\n');
  } else if (isExecute) {
    console.log(`\n✅ Successfully updated ${updatedCount} records in the database.\n`);
  }

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});
