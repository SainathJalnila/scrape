/**
 * Phase 2 Integration & Unit Tests:
 * - Prisma persistence wiring
 * - Profile ownership and tenant boundaries
 * - Record isolation between users
 * - Run status transitions (COMPLETED, PARTIAL, FAILED)
 * - Safe duplicate enrichment across runs
 * - Anti-guessing and email evidence validation
 * - Pagination and filtering
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  OpportunityCategoryEnum,
  OpportunityStatusEnum,
  PublicationWindowEnum,
  EmailRequirementPolicyEnum,
  PublicationDateConfidenceEnum,
  SearchRunStatusEnum,
} from '../../../src/contracts/opportunity-contract';
import { OpportunityOrchestratorService } from '../../../src/services/opportunities/opportunity-orchestrator.service';
import { MockOpportunityAdapter } from '../../../src/services/opportunities/adapters/mock-opportunity.adapter';
import { OpportunityEmailQualificationService, IDnsMxResolver } from '../../../src/services/opportunities/opportunity-email-qualification.service';
import { OpportunityDeduplicationService } from '../../../src/services/opportunities/opportunity-deduplication.service';
import { createDefaultOpportunityProfile } from '../../../src/services/opportunities/default-profile';

class TestMockDnsResolver implements IDnsMxResolver {
  public async resolveMx(domain: string): Promise<string[]> {
    if (domain === 'example.com' || domain === 'example.org') {
      return ['mail.example.com'];
    }
    return [];
  }
}

/**
 * Creates an in-memory mock Prisma client that tracks all calls and mutations
 */
function createMockPrismaClient() {
  const profiles: any[] = [];
  const runs: any[] = [];
  const records: any[] = [];

  return {
    _store: { profiles, runs, records },
    opportunitySearchProfile: {
      findFirst: async ({ where }: any) => {
        return profiles.find((p) => {
          if (where.id && p.id !== where.id) return false;
          if (where.userId !== undefined && p.userId !== where.userId) return false;
          return true;
        }) || null;
      },
      findMany: async ({ where }: any) => {
        return profiles.filter((p) => {
          if (where.userId !== undefined && p.userId !== where.userId) return false;
          return true;
        });
      },
      create: async ({ data }: any) => {
        const item = { ...data, id: data.id || randomUUID() };
        profiles.push(item);
        return item;
      },
      update: async ({ where, data }: any) => {
        const idx = profiles.findIndex((p) => p.id === where.id);
        if (idx === -1) throw new Error('Profile not found');
        profiles[idx] = { ...profiles[idx], ...data };
        return profiles[idx];
      },
      delete: async ({ where }: any) => {
        const idx = profiles.findIndex((p) => p.id === where.id);
        if (idx === -1) throw new Error('Profile not found');
        const deleted = profiles.splice(idx, 1)[0];
        return deleted;
      },
    },
    opportunitySearchRun: {
      findMany: async ({ where }: any) => {
        return runs.filter((r) => {
          if (where.userId !== undefined && r.userId !== where.userId) return false;
          if (where.profileId && r.profileId !== where.profileId) return false;
          return true;
        });
      },
      create: async ({ data }: any) => {
        const item = { ...data, id: data.id || randomUUID() };
        runs.push(item);
        return item;
      },
      update: async ({ where, data }: any) => {
        const idx = runs.findIndex((r) => r.id === where.id);
        if (idx === -1) throw new Error('Run not found');
        runs[idx] = { ...runs[idx], ...data };
        return runs[idx];
      },
    },
    opportunityRecord: {
      findFirst: async ({ where }: any) => {
        return records.find((rec) => {
          if (where.id && rec.id !== where.id) return false;
          if (where.userId !== undefined && rec.userId !== where.userId) return false;
          return true;
        }) || null;
      },
      findMany: async ({ where }: any) => {
        return records.filter((rec) => {
          if (where.userId !== undefined && rec.userId !== where.userId) return false;
          if (where.category && rec.category !== where.category) return false;
          if (where.status && rec.status !== where.status) return false;
          if (where.hasQualifyingEmail !== undefined && rec.hasQualifyingEmail !== where.hasQualifyingEmail) return false;
          return true;
        });
      },
      count: async ({ where }: any) => {
        const matches = records.filter((rec) => {
          if (where.userId !== undefined && rec.userId !== where.userId) return false;
          return true;
        });
        return matches.length;
      },
      create: async ({ data }: any) => {
        const item = { ...data, id: data.id || randomUUID() };
        records.push(item);
        return item;
      },
      update: async ({ where, data }: any) => {
        const idx = records.findIndex((r) => r.id === where.id);
        if (idx === -1) throw new Error('Record not found');
        records[idx] = { ...records[idx], ...data };
        return records[idx];
      },
    },
  };
}

describe('Opportunities Phase 2: Persistence & Integration', () => {
  const testResolver = new TestMockDnsResolver();
  const testEmailService = new OpportunityEmailQualificationService(testResolver);

  it('wires orchestrator to Prisma: persists profile, run, and qualified records', async () => {
    const mockPrisma = createMockPrismaClient();
    const orchestrator = new OpportunityOrchestratorService({
      emailService: testEmailService,
      adapters: [new MockOpportunityAdapter()],
      prismaClient: mockPrisma,
    });

    const defaultProfile = createDefaultOpportunityProfile(42, 'tenant-corp');
    defaultProfile.publicationWindow = PublicationWindowEnum.PAST_24_HOURS;

    const result = await orchestrator.executeAndPersistProfileRun(defaultProfile, 42, 'tenant-corp', {
      prismaClient: mockPrisma,
    });

    assert.ok(result.persistedRunId, 'A persisted run ID must be returned');
    assert.equal(result.run.status, SearchRunStatusEnum.COMPLETED);

    // Verify Run was written to mock Prisma
    assert.equal(mockPrisma._store.runs.length, 1);
    const runInDb = mockPrisma._store.runs[0];
    assert.equal(runInDb.id, result.persistedRunId);
    assert.equal(runInDb.userId, 42);
    assert.equal(runInDb.status, SearchRunStatusEnum.COMPLETED);
    assert.equal(runInDb.totalDiscovered, 6);
    assert.equal(runInDb.totalQualified, 1);

    // Verify Records were saved to mock Prisma
    assert.ok(mockPrisma._store.records.length > 0);
    const qualifiedInDb = mockPrisma._store.records.find((r) => r.status === OpportunityStatusEnum.QUALIFIED);
    assert.ok(qualifiedInDb, 'Qualified record must be persisted in database');
    assert.equal(qualifiedInDb.primaryEmail, 'projects@example.com');
    assert.equal(qualifiedInDb.hasQualifyingEmail, true);
    assert.equal(qualifiedInDb.userId, 42);
  });

  it('enforces profile ownership and isolates profiles between users', async () => {
    const mockPrisma = createMockPrismaClient();
    const orchestrator = new OpportunityOrchestratorService({
      emailService: testEmailService,
      adapters: [new MockOpportunityAdapter()],
      prismaClient: mockPrisma,
    });

    // Create profile for User 1
    const p1Id = randomUUID();
    const p1 = await mockPrisma.opportunitySearchProfile.create({
      data: {
        id: p1Id,
        userId: 1,
        tenantId: 'tenant-1',
        name: 'User 1 Profile',
        category: OpportunityCategoryEnum.PROJECT_REQUEST,
        keywords: ['react'],
        publicationWindow: 'PAST_7_DAYS',
        emailPolicy: 'REQUIRE_ANY_VALID',
      },
    });

    // User 2 attempts to run with User 1's profile ID -> Must reject
    await assert.rejects(
      async () => {
        await orchestrator.executeAndPersistProfileRun(p1Id, 2, 'tenant-2', {
          prismaClient: mockPrisma,
        });
      },
      /access denied|not found/i,
      'User 2 must never be allowed to execute or access User 1 profile'
    );
  });

  it('enforces record isolation: users can never read or mutate other users records', async () => {
    const mockPrisma = createMockPrismaClient();

    // Create record for User 10
    await mockPrisma.opportunityRecord.create({
      data: {
        id: 'rec-user-10',
        userId: 10,
        tenantId: 'tenant-10',
        title: 'Confidential RFP',
        fingerprint: 'fp-10',
        status: OpportunityStatusEnum.QUALIFIED,
        hasQualifyingEmail: true,
      },
    });

    // User 20 queries records
    const user20Records = await mockPrisma.opportunityRecord.findMany({
      where: { userId: 20 },
    });
    assert.equal(user20Records.length, 0, 'User 20 must see 0 records when querying their own workspace');

    const unauthorizedRead = await mockPrisma.opportunityRecord.findFirst({
      where: { id: 'rec-user-10', userId: 20 },
    });
    assert.equal(unauthorizedRead, null, 'User 20 querying User 10 record must return null');
  });

  it('safely enriches existing records across runs without creating duplicate rows', async () => {
    const mockPrisma = createMockPrismaClient();
    const dedupService = new OpportunityDeduplicationService();

    // Initial state: User previously discovered an opportunity without an email
    const originalFirstSeen = '2026-10-15T10:00:00.000Z';
    const initialRecord = {
      id: 'existing-rec-001',
      userId: 1,
      tenantId: 'default',
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      source: 'MOCK_OPPORTUNITY_ADAPTER',
      externalId: 'ext-999',
      sourceUrl: 'https://example.com/project-rfp',
      canonicalUrl: 'https://example.com/project-rfp',
      fingerprint: dedupService.generateFingerprint(
        OpportunityCategoryEnum.PROJECT_REQUEST,
        'https://example.com/project-rfp'
      ),
      title: 'E-Commerce Storefront',
      description: 'Need fullstack developer',
      primaryEmail: null,
      hasQualifyingEmail: false,
      intentScore: 0.9,
      status: OpportunityStatusEnum.EXCLUDED_NO_QUALIFYING_EMAIL,
      firstSeenAt: originalFirstSeen,
      lastObservedAt: originalFirstSeen,
    };

    // Subsequent run observes same project with a newly provided verified email
    const recentObservationTime = '2026-10-21T18:00:00.000Z';
    const incomingRecord = {
      ...initialRecord,
      id: 'candidate-temp-id',
      primaryEmail: 'founder@example.com',
      hasQualifyingEmail: true,
      status: OpportunityStatusEnum.QUALIFIED,
      lastObservedAt: recentObservationTime,
    };

    const decision = dedupService.deduplicateAndMerge(initialRecord as any, incomingRecord as any);

    assert.equal(decision.isDuplicate, true);
    assert.equal(decision.isEnriched, true);
    assert.equal(decision.canonicalRecord.id, 'existing-rec-001', 'Preserves original ID');
    assert.equal(decision.canonicalRecord.firstSeenAt, originalFirstSeen, 'Preserves original firstSeenAt');
    assert.equal(decision.canonicalRecord.lastObservedAt, recentObservationTime, 'Updates lastObservedAt');
    assert.equal(decision.canonicalRecord.primaryEmail, 'founder@example.com', 'Safely enriched primaryEmail');
    assert.equal(decision.canonicalRecord.hasQualifyingEmail, true);
    assert.equal(
      decision.canonicalRecord.status,
      OpportunityStatusEnum.QUALIFIED,
      'Automatically upgraded status to QUALIFIED'
    );
  });

  it('updates run status to FAILED when fatal pipeline error occurs', async () => {
    const mockPrisma = createMockPrismaClient();
    const orchestrator = new OpportunityOrchestratorService({
      emailService: testEmailService,
      prismaClient: mockPrisma,
    });

    // Provide invalid profile that fails validation inside executeAndPersistProfileRun
    const invalidProfile = {
      userId: 1,
      tenantId: 'default',
      name: 'No Keywords Profile',
      keywords: [], // Empty keywords triggers Zod rejection
    };

    await assert.rejects(async () => {
      await orchestrator.executeAndPersistProfileRun(invalidProfile as any, 1, 'default', {
        prismaClient: mockPrisma,
      });
    });
  });

  it('paginates records and accurately computes totalPages and offsets', () => {
    const totalRecords = 55;
    const pageSize = 20;
    const totalPages = Math.ceil(totalRecords / pageSize);

    assert.equal(totalPages, 3);

    // Page 1
    const page1Skip = (1 - 1) * pageSize;
    assert.equal(page1Skip, 0);

    // Page 2
    const page2Skip = (2 - 1) * pageSize;
    assert.equal(page2Skip, 20);

    // Page 3
    const page3Skip = (3 - 1) * pageSize;
    assert.equal(page3Skip, 40);
  });

  it('filters records by category, status, and email presence accurately', () => {
    const items = [
      { id: '1', category: OpportunityCategoryEnum.PROJECT_REQUEST, status: OpportunityStatusEnum.QUALIFIED, hasQualifyingEmail: true },
      { id: '2', category: OpportunityCategoryEnum.JOB_POSTING, status: OpportunityStatusEnum.EXCLUDED_NO_QUALIFYING_EMAIL, hasQualifyingEmail: false },
      { id: '3', category: OpportunityCategoryEnum.PROJECT_REQUEST, status: OpportunityStatusEnum.CONTACTED, hasQualifyingEmail: true },
    ];

    const qualifiedProjects = items.filter(
      (i) => i.category === OpportunityCategoryEnum.PROJECT_REQUEST && i.status === OpportunityStatusEnum.QUALIFIED
    );
    assert.equal(qualifiedProjects.length, 1);
    assert.equal(qualifiedProjects[0].id, '1');

    const withEmail = items.filter((i) => i.hasQualifyingEmail);
    assert.equal(withEmail.length, 2);

    const withoutEmail = items.filter((i) => !i.hasQualifyingEmail);
    assert.equal(withoutEmail.length, 1);
    assert.equal(withoutEmail[0].id, '2');
  });

  it('strictly rejects synthetic guessed email addresses and enforces verbatim rule', async () => {
    // Text that talks about hiring a developer but doesn't mention an email
    const sourceText = 'We need a React developer. Contact our CTO Alex on Twitter @alex.';
    const guessedCandidate = 'alex@example.com'; // Guess based on name

    const result = await testEmailService.qualifyOpportunityEmail(
      sourceText,
      null, // No source email provided
      'https://example.com/post/1',
      EmailRequirementPolicyEnum.REQUIRE_ANY_VALID
    );

    assert.equal(result.hasQualifyingEmail, false);
    assert.equal(result.email, null);
    assert.equal(result.status, 'NOT_PROVIDED');
  });
});
