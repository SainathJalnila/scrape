/**
 * Unit Tests: Opportunity Deduplication and Fingerprint Service
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  NormalizedOpportunityRecord,
  OpportunityCategoryEnum,
  OpportunityStatusEnum,
} from '../../../src/contracts/opportunity-contract';
import { opportunityDeduplicationService } from '../../../src/services/opportunities/opportunity-deduplication.service';

describe('Opportunities: Deduplication & Fingerprint Stability', () => {
  it('normalizes canonical URLs by stripping tracking parameters, www, and trailing slashes', () => {
    const rawUrl1 = 'https://www.example.com/projects/rfp-2026/?utm_source=twitter&utm_medium=social';
    const rawUrl2 = 'https://example.com/projects/rfp-2026';
    const rawUrl3 = 'HTTPS://EXAMPLE.COM/projects/rfp-2026?ref=newsletter&utm_campaign=launch';

    const norm1 = opportunityDeduplicationService.normalizeCanonicalUrl(rawUrl1);
    const norm2 = opportunityDeduplicationService.normalizeCanonicalUrl(rawUrl2);
    const norm3 = opportunityDeduplicationService.normalizeCanonicalUrl(rawUrl3);

    assert.equal(norm1, 'https://example.com/projects/rfp-2026');
    assert.equal(norm2, 'https://example.com/projects/rfp-2026');
    assert.equal(norm3, 'https://example.com/projects/rfp-2026');
  });

  it('generates deterministic and stable SHA-256 fingerprints', () => {
    const fp1 = opportunityDeduplicationService.generateFingerprint(
      OpportunityCategoryEnum.PROJECT_REQUEST,
      'https://www.example.com/projects/rfp-2026?utm_source=feed'
    );
    const fp2 = opportunityDeduplicationService.generateFingerprint(
      OpportunityCategoryEnum.PROJECT_REQUEST,
      'https://example.com/projects/rfp-2026'
    );

    assert.equal(fp1.length, 64, 'Fingerprint must be 64-char hex hash');
    assert.equal(fp1, fp2, 'Normalized identical URLs in the same category must yield identical fingerprint');
  });

  it('differentiates distinct categories even if canonical URL is identical', () => {
    const fpJob = opportunityDeduplicationService.generateFingerprint(
      OpportunityCategoryEnum.JOB_POSTING,
      'https://example.com/careers/lead-engineer'
    );
    const fpProject = opportunityDeduplicationService.generateFingerprint(
      OpportunityCategoryEnum.PROJECT_REQUEST,
      'https://example.com/careers/lead-engineer'
    );

    assert.notEqual(fpJob, fpProject, 'Different categories must produce distinct fingerprints');
  });

  it('preserves firstSeenAt and updates lastObservedAt on duplicate observation', () => {
    const originalFirstSeen = '2026-10-20T10:00:00.000Z';
    const originalLastObserved = '2026-10-20T10:00:00.000Z';
    const newObservationTime = '2026-10-21T18:00:00.000Z';

    const existingRecord: NormalizedOpportunityRecord = {
      id: 'existing-uuid-1',
      userId: 1,
      tenantId: 'default',
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      source: 'MOCK_SOURCE',
      externalId: 'ext-1',
      sourceUrl: 'https://example.com/item/1',
      canonicalUrl: 'https://example.com/item/1',
      fingerprint: 'mock-fp-1',
      title: 'Original Title',
      description: 'Original Description',
      firstSeenAt: originalFirstSeen,
      lastObservedAt: originalLastObserved,
      hasQualifyingEmail: true,
      primaryEmail: 'contact@example.com',
      intentScore: 0.9,
      status: OpportunityStatusEnum.QUALIFIED,
    };

    const incomingRecord: NormalizedOpportunityRecord = {
      ...existingRecord,
      id: 'incoming-uuid-2',
      lastObservedAt: newObservationTime,
    };

    const decision = opportunityDeduplicationService.deduplicateAndMerge(
      existingRecord,
      incomingRecord
    );

    assert.equal(decision.isDuplicate, true);
    assert.equal(decision.canonicalRecord.id, 'existing-uuid-1', 'Must retain original ID');
    assert.equal(
      decision.canonicalRecord.firstSeenAt,
      originalFirstSeen,
      'Must preserve original firstSeenAt'
    );
    assert.equal(
      decision.canonicalRecord.lastObservedAt,
      newObservationTime,
      'Must update lastObservedAt'
    );
  });

  it('safely enriches previously discovered record without email when incoming observation supplies verified email', () => {
    const existingRecordWithoutEmail: NormalizedOpportunityRecord = {
      id: 'record-no-email',
      userId: 1,
      tenantId: 'default',
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      source: 'MOCK_SOURCE',
      externalId: 'ext-2',
      sourceUrl: 'https://example.com/item/2',
      canonicalUrl: 'https://example.com/item/2',
      fingerprint: 'mock-fp-2',
      title: 'Project Without Email Initially',
      description: 'Looking for a dev.',
      firstSeenAt: '2026-10-20T10:00:00.000Z',
      lastObservedAt: '2026-10-20T10:00:00.000Z',
      hasQualifyingEmail: false,
      primaryEmail: null,
      intentScore: 0.8,
      status: OpportunityStatusEnum.EXCLUDED_NO_QUALIFYING_EMAIL,
      exclusionReason: 'No email found in initial observation',
    };

    const incomingWithEmail: NormalizedOpportunityRecord = {
      ...existingRecordWithoutEmail,
      id: 'incoming-with-email',
      lastObservedAt: '2026-10-21T11:00:00.000Z',
      hasQualifyingEmail: true,
      primaryEmail: 'verified-project@example.com',
      emailEvidence: {
        rawEmail: 'verified-project@example.com',
        normalizedEmail: 'verified-project@example.com',
        snippet: 'Contact: verified-project@example.com',
        sourceLocation: 'POST_BODY',
        sourceUrl: 'https://example.com/item/2',
        extractionMethod: 'VERBATIM_SOURCE_REGEX',
        extractedAt: '2026-10-21T11:00:00.000Z',
        domain: 'example.com',
        domainType: 'CORPORATE',
        syntaxValid: true,
        mxStatus: 'CONFIRMED',
        mxHosts: ['mail.example.com'],
        isDisposable: false,
        isBlocked: false,
        qualificationStatus: 'VERIFIED_CORPORATE',
        exclusionReason: null,
      },
    };

    const decision = opportunityDeduplicationService.deduplicateAndMerge(
      existingRecordWithoutEmail,
      incomingWithEmail
    );

    assert.equal(decision.isDuplicate, true);
    assert.equal(decision.isEnriched, true);
    assert.equal(decision.canonicalRecord.hasQualifyingEmail, true);
    assert.equal(decision.canonicalRecord.primaryEmail, 'verified-project@example.com');
    assert.equal(
      decision.canonicalRecord.status,
      OpportunityStatusEnum.QUALIFIED,
      'Record should be re-qualified from EXCLUDED_NO_QUALIFYING_EMAIL to QUALIFIED'
    );
    assert.equal(decision.canonicalRecord.exclusionReason, null);
  });
});
