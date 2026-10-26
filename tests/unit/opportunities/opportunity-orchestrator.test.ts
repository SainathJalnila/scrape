/**
 * Unit Tests: Opportunity Orchestrator Service
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  OpportunityCategoryEnum,
  PublicationWindowEnum,
  SearchRunStatusEnum,
  SourceAdapterResponse,
  OpportunitySearchProfileInput,
} from '../../../src/contracts/opportunity-contract';
import { IOpportunityAdapter } from '../../../src/services/opportunities/opportunity-adapter.interface';
import { MockOpportunityAdapter } from '../../../src/services/opportunities/adapters/mock-opportunity.adapter';
import { OpportunityOrchestratorService } from '../../../src/services/opportunities/opportunity-orchestrator.service';
import {
  OpportunityEmailQualificationService,
  IDnsMxResolver,
} from '../../../src/services/opportunities/opportunity-email-qualification.service';
import { createDefaultOpportunityProfile } from '../../../src/services/opportunities/default-profile';

class TestMockDnsResolver implements IDnsMxResolver {
  public async resolveMx(domain: string): Promise<string[]> {
    if (domain === 'example.com' || domain === 'example.org') {
      return ['mail.example.com'];
    }
    return [];
  }
}

describe('Opportunities: Orchestrator Service', () => {
  const testResolver = new TestMockDnsResolver();
  const testEmailService = new OpportunityEmailQualificationService(testResolver);

  it('executes full mock pipeline and calculates accurate telemetry counters', async () => {
    const orchestrator = new OpportunityOrchestratorService({
      emailService: testEmailService,
      adapters: [new MockOpportunityAdapter()],
    });

    const profile = createDefaultOpportunityProfile(1, 'tenant-test');
    // Ensure window is PAST_24_HOURS as defined in requirements
    profile.publicationWindow = PublicationWindowEnum.PAST_24_HOURS;

    const result = await orchestrator.executeProfileRun(profile);

    assert.equal(result.run.status, SearchRunStatusEnum.COMPLETED);
    assert.equal(result.run.metrics.totalDiscovered, 6, 'Mock adapter supplies 6 fixtures');
    assert.equal(
      result.run.metrics.totalQualified,
      1,
      'Exactly 1 fixture (mock-proj-001) is valid project with valid email and fresh date'
    );
    assert.ok(
      result.run.metrics.totalExcludedNoEmail >= 2,
      'Fixtures without email or with malformed email must be excluded'
    );
    assert.ok(
      result.run.metrics.totalExcludedOutsideWindow >= 1,
      'Fixture with unknown publication date must be excluded from finite 24-hour window'
    );
    assert.ok(
      result.run.metrics.totalExcludedLowIntent >= 1,
      'Irrelevant blog post fixture must be excluded for low intent'
    );
    assert.ok(
      result.run.metrics.totalDuplicates >= 1,
      'Duplicate fixture (repost of mock-proj-001) must be detected as duplicate'
    );

    // Verify deduplication registry size
    assert.ok(
      result.allRegistryRecords.length < result.run.metrics.totalDiscovered,
      'Registry must not contain duplicate rows for the repost'
    );
  });

  it('supports cancellation token through AbortSignal', async () => {
    const orchestrator = new OpportunityOrchestratorService({
      emailService: testEmailService,
      adapters: [new MockOpportunityAdapter()],
    });

    const profile = createDefaultOpportunityProfile(1, 'tenant-test');
    const controller = new AbortController();
    controller.abort(); // Cancel before or at start

    const result = await orchestrator.executeProfileRun(profile, {
      signal: controller.signal,
    });

    assert.equal(result.run.status, SearchRunStatusEnum.CANCELLED);
    assert.ok(result.run.errorMessage?.includes('cancelled'));
  });

  it('handles partial source adapter failure gracefully', async () => {
    // Failing adapter that throws
    const failingAdapter: IOpportunityAdapter = {
      sourceId: 'FAILING_SOURCE',
      displayName: 'Failing Provider',
      async fetchOpportunities(): Promise<SourceAdapterResponse> {
        throw new Error('ETIMEDOUT: Connection to provider failed');
      },
      normalizeItem(raw: unknown) {
        return raw as any;
      },
    };

    const orchestrator = new OpportunityOrchestratorService({
      emailService: testEmailService,
      adapters: [failingAdapter, new MockOpportunityAdapter()],
    });

    const profile = createDefaultOpportunityProfile(1, 'tenant-test');
    const result = await orchestrator.executeProfileRun(profile);

    assert.equal(
      result.run.status,
      SearchRunStatusEnum.PARTIAL,
      'Run status must be PARTIAL when one adapter fails but other succeeds'
    );
    assert.ok(result.run.metrics.totalDiscovered > 0);
  });

  it('rejects invalid search profile before run execution', async () => {
    const orchestrator = new OpportunityOrchestratorService();
    const invalidProfile = {
      userId: -1, // Invalid userId
      name: 'ab', // Too short
      category: 'INVALID_CATEGORY' as any,
      keywords: [],
    };

    await assert.rejects(
      async () => {
        await orchestrator.executeProfileRun(invalidProfile as any);
      },
      (err: Error) => {
        return err.name === 'ZodError';
      }
    );
  });
});
