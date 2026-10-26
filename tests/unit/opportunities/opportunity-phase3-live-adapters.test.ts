/**
 * Phase 3 Unit Tests: Live Source Adapters & Capability Matrix
 *
 * Tests:
 * 1. HackerNewsAdapter normalization of Firebase job items and Algolia search hits.
 * 2. HTML stripping and preservation of verbatim contact details and links.
 * 3. Confirmed publication timestamp extraction across formats (created_at ISO vs time epoch).
 * 4. Deleted, dead, and inaccessible item skipping.
 * 5. Network timeout and HTTP failure handling.
 * 6. ArbeitnowAdapter normalization, remote flags, and category isolation.
 * 7. Source capability matrix verification (active permitted vs restricted commercial vs unauthorized).
 *
 * All external network calls are mocked deterministically using injectable fetchFn.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  OpportunityCategoryEnum,
  PublicationDateConfidenceEnum,
  RemoteTypeEnum,
  SourceAccessStatusEnum,
} from '../../../src/contracts/opportunity-contract';
import { HackerNewsAdapter } from '../../../src/services/opportunities/adapters/hacker-news.adapter';
import { ArbeitnowAdapter } from '../../../src/services/opportunities/adapters/arbeitnow.adapter';
import {
  SOURCE_CAPABILITY_MATRIX,
  getRegisteredAdapters,
} from '../../../src/services/opportunities/adapters/source-registry';
import { createDefaultOpportunityProfile } from '../../../src/services/opportunities/default-profile';

describe('Opportunities Phase 3: Live Source Adapters', () => {
  it('HackerNewsAdapter normalizes Algolia search hits and strips HTML cleanly', async () => {
    const mockAlgoliaHit = {
      objectID: '49926618',
      author: 'founder_alice',
      story_title: 'Ask HN: Who is hiring? (October 2026)',
      created_at: '2026-10-15T14:30:00.000Z',
      created_at_i: 1792074600,
      comment_text:
        'Acme Tech | Senior React &amp; Node.js Developer | Austin, TX | REMOTE | $140k-$170k<p>We are building an open-source platform. Looking for full-stack engineer.<p>Email us at: jobs@acme-corp.com&#x27;s team.</p>',
    };

    const mockFetch = async () =>
      new Response(JSON.stringify({ hits: [mockAlgoliaHit] }), { status: 200 });

    const adapter = new HackerNewsAdapter({ fetchFn: mockFetch as any });
    const profile = createDefaultOpportunityProfile(1, 'tenant-test');
    profile.category = OpportunityCategoryEnum.PROJECT_REQUEST;

    const res = await adapter.fetchOpportunities(profile, { limitOverride: 10 });
    assert.equal(res.success, true);
    assert.equal(res.items.length, 1);

    const item = res.items[0];
    assert.equal(item.sourceId, 'HACKER_NEWS');
    assert.equal(item.externalId, '49926618');
    assert.equal(item.canonicalUrl, 'https://news.ycombinator.com/item?id=49926618');
    assert.equal(item.authorName, 'founder_alice');
    assert.equal(item.authorProfileUrl, 'https://news.ycombinator.com/user?id=founder_alice');
    assert.equal(item.remoteType, RemoteTypeEnum.REMOTE);
    assert.equal(item.publishedAt, '2026-10-15T14:30:00.000Z');
    assert.equal(item.dateConfidence, PublicationDateConfidenceEnum.CONFIRMED);

    // Verify HTML was cleaned while preserving the verbatim email and unescaping entities
    assert.ok(item.sourceText.includes('jobs@acme-corp.com'));
    assert.ok(!item.sourceText.includes('<p>'));
    assert.ok(!item.sourceText.includes('&#x27;'));
    assert.ok(!item.sourceText.includes('&amp;'));
  });

  it('HackerNewsAdapter normalizes Firebase job story items', async () => {
    const mockJob = {
      id: 50179455,
      by: 'ukd1',
      score: 1,
      time: 1792584024,
      title: '9 Mothers Is Hiring in Austin, TX',
      type: 'job',
      url: 'https://example.com/careers/lead-developer',
    };

    const mockFetch = async (url: string) => {
      if (url.includes('jobstories.json')) {
        return new Response(JSON.stringify([50179455]), { status: 200 });
      }
      if (url.includes('item/50179455.json')) {
        return new Response(JSON.stringify(mockJob), { status: 200 });
      }
      return new Response(JSON.stringify({ hits: [] }), { status: 200 });
    };

    const adapter = new HackerNewsAdapter({ fetchFn: mockFetch as any });
    const profile = createDefaultOpportunityProfile(1, 'tenant-test');
    profile.category = OpportunityCategoryEnum.JOB_POSTING;

    const res = await adapter.fetchOpportunities(profile, { limitOverride: 5 });
    assert.equal(res.success, true);
    assert.ok(res.items.length >= 1);

    const item = res.items[0];
    assert.equal(item.externalId, '50179455');
    assert.equal(item.category, OpportunityCategoryEnum.JOB_POSTING);
    assert.equal(item.title, '9 Mothers Is Hiring in Austin, TX');
    assert.equal(item.organizationName, '9 Mothers');
    assert.equal(item.dateConfidence, PublicationDateConfidenceEnum.CONFIRMED);
    assert.equal(item.publishedAt, new Date(1792584024 * 1000).toISOString());
  });

  it('HackerNewsAdapter handles API failures and network timeouts gracefully', async () => {
    const mockFailingFetch = async () => {
      throw new Error('ETIMEDOUT: Connection to Firebase failed');
    };

    const adapter = new HackerNewsAdapter({ fetchFn: mockFailingFetch as any });
    const profile = createDefaultOpportunityProfile(1, 'tenant-test');

    const res = await adapter.fetchOpportunities(profile);
    assert.equal(res.success, false);
    assert.equal(res.items.length, 0);
    assert.ok(res.error?.includes('ETIMEDOUT'));
  });

  it('HackerNewsAdapter skips deleted or dead items', async () => {
    const mockDeleted = { id: 50179999, deleted: true };

    const mockFetch = async (url: string) => {
      if (url.includes('jobstories.json')) {
        return new Response(JSON.stringify([50179999]), { status: 200 });
      }
      if (url.includes('item/50179999.json')) {
        return new Response(JSON.stringify(mockDeleted), { status: 200 });
      }
      return new Response(JSON.stringify({ hits: [] }), { status: 200 });
    };

    const adapter = new HackerNewsAdapter({ fetchFn: mockFetch as any });
    const profile = createDefaultOpportunityProfile(1, 'tenant-test');
    profile.category = OpportunityCategoryEnum.JOB_POSTING;

    const res = await adapter.fetchOpportunities(profile, { limitOverride: 5 });
    assert.equal(res.success, true);
    assert.equal(res.items.length, 0);
  });

  it('ArbeitnowAdapter normalizes developer jobs and enforces category constraints', async () => {
    const mockJobs = [
      {
        slug: 'senior-fullstack-developer-berlin-12345',
        company_name: 'TechCorp Europe',
        title: 'Senior Fullstack TypeScript Developer (m/f/d)',
        description: '<p>Looking for a senior developer. Contact: careers@techcorp.de</p>',
        remote: true,
        url: 'https://www.arbeitnow.com/jobs/senior-fullstack-developer-berlin-12345',
        location: 'Berlin, Germany',
        created_at: 1792500000,
      },
    ];

    const mockFetch = async () =>
      new Response(JSON.stringify({ data: mockJobs }), { status: 200 });

    const adapter = new ArbeitnowAdapter({ fetchFn: mockFetch as any });
    const profile = createDefaultOpportunityProfile(1, 'tenant-test');
    profile.category = OpportunityCategoryEnum.JOB_POSTING;

    const res = await adapter.fetchOpportunities(profile);
    assert.equal(res.success, true);
    assert.equal(res.items.length, 1);

    const item = res.items[0];
    assert.equal(item.sourceId, 'ARBEITNOW');
    assert.equal(item.externalId, 'senior-fullstack-developer-berlin-12345');
    assert.equal(item.organizationName, 'TechCorp Europe');
    assert.equal(item.remoteType, RemoteTypeEnum.REMOTE);
    assert.equal(item.dateConfidence, PublicationDateConfidenceEnum.CONFIRMED);

    // Verify Arbeitnow skips when profile asks for PROJECT_REQUEST
    profile.category = OpportunityCategoryEnum.PROJECT_REQUEST;
    const projectRes = await adapter.fetchOpportunities(profile);
    assert.equal(projectRes.items.length, 0, 'Arbeitnow must return empty for commercial project requests');
  });

  it('ArbeitnowAdapter handles HTTP 500 error cleanly', async () => {
    const mockErrorFetch = async () =>
      new Response('Internal Server Error', { status: 500 });

    const adapter = new ArbeitnowAdapter({ fetchFn: mockErrorFetch as any });
    const profile = createDefaultOpportunityProfile(1, 'tenant-test');
    profile.category = OpportunityCategoryEnum.JOB_POSTING;

    const res = await adapter.fetchOpportunities(profile);
    assert.equal(res.success, false);
    assert.ok(res.error?.includes('500'));
  });

  it('SOURCE_CAPABILITY_MATRIX documents source governance and access restrictions', () => {
    // 1. Hacker News must be ACTIVE_PERMITTED with no paid license requirement
    assert.equal(
      SOURCE_CAPABILITY_MATRIX.HACKER_NEWS.accessStatus,
      SourceAccessStatusEnum.ACTIVE_PERMITTED
    );
    assert.equal(SOURCE_CAPABILITY_MATRIX.HACKER_NEWS.requiresPaidLicense, false);

    // 2. Arbeitnow must be ACTIVE_PERMITTED
    assert.equal(
      SOURCE_CAPABILITY_MATRIX.ARBEITNOW.accessStatus,
      SourceAccessStatusEnum.ACTIVE_PERMITTED
    );

    // 3. Remotive must be RESTRICTED_COMMERCIAL due to terms forbidding email lead gen on free tier
    assert.equal(
      SOURCE_CAPABILITY_MATRIX.REMOTIVE.accessStatus,
      SourceAccessStatusEnum.RESTRICTED_COMMERCIAL
    );
    assert.equal(SOURCE_CAPABILITY_MATRIX.REMOTIVE.requiresPaidLicense, true);

    // 4. LinkedIn and Naukri must be strictly UNAUTHORIZED
    assert.equal(
      SOURCE_CAPABILITY_MATRIX.LINKEDIN.accessStatus,
      SourceAccessStatusEnum.UNAUTHORIZED
    );
    assert.equal(
      SOURCE_CAPABILITY_MATRIX.NAUKRI.accessStatus,
      SourceAccessStatusEnum.UNAUTHORIZED
    );

    // 5. getRegisteredAdapters filters out restricted and unauthorized sources
    const mockAdapters = {
      HACKER_NEWS: new HackerNewsAdapter(),
      ARBEITNOW: new ArbeitnowAdapter(),
    };

    const { activeAdapters, restrictedSources } = getRegisteredAdapters(
      ['HACKER_NEWS', 'LINKEDIN', 'REMOTIVE', 'ARBEITNOW'],
      mockAdapters as any
    );

    assert.equal(activeAdapters.length, 2);
    assert.ok(restrictedSources.includes('LINKEDIN'));
    assert.ok(restrictedSources.includes('REMOTIVE'));
  });
});
