/**
 * Opportunity Engine — Source Registry & Capability Matrix
 *
 * Tracks all candidate data sources, documented access conditions, attribution rules,
 * commercial constraints, and availability status.
 *
 * In accordance with Phase 3 guidelines:
 * - Sources with login walls, CAPTCHAs, or terms forbidding extraction (LinkedIn, Naukri) are marked UNAUTHORIZED.
 * - Sources requiring private paid licenses for commercial outreach (Remotive) are marked RESTRICTED_COMMERCIAL.
 * - Publicly permitted official APIs (Hacker News, Arbeitnow) are ACTIVE_PERMITTED.
 */

import {
  OpportunityCategoryEnum,
  SourceAccessStatusEnum,
  SourceCapability,
} from '@/contracts/opportunity-contract';
import { IOpportunityAdapter } from '../opportunity-adapter.interface';

export const SOURCE_CAPABILITY_MATRIX: Record<string, SourceCapability> = {
  HACKER_NEWS: {
    sourceId: 'HACKER_NEWS',
    name: 'Hacker News (Official Firebase & Algolia APIs)',
    type: 'OFFICIAL_API',
    supportedCategories: [
      OpportunityCategoryEnum.JOB_POSTING,
      OpportunityCategoryEnum.PUBLIC_HIRING_POST,
      OpportunityCategoryEnum.PROJECT_REQUEST,
    ],
    accessStatus: SourceAccessStatusEnum.ACTIVE_PERMITTED,
    attributionRequired: true,
    attributionText: 'Source: Hacker News (news.ycombinator.com)',
    rateLimitGuidance: 'Official API with bounded retrieval; max 30 items per discovery run.',
    requiresPaidLicense: false,
    notes:
      'Official public APIs documented by YC. Discovers Ask HN Who is hiring threads, Seeking freelancer threads, and job posts with verbatim author contact details.',
  },
  ARBEITNOW: {
    sourceId: 'ARBEITNOW',
    name: 'Arbeitnow Job Board API',
    type: 'PUBLIC_FEED',
    supportedCategories: [OpportunityCategoryEnum.JOB_POSTING],
    accessStatus: SourceAccessStatusEnum.ACTIVE_PERMITTED,
    attributionRequired: true,
    attributionText: 'Source: Arbeitnow (arbeitnow.com)',
    rateLimitGuidance: 'Public JSON feed; 1 request per discovery cycle, page size bounded.',
    requiresPaidLicense: false,
    notes:
      'Publicly documented developer job feed providing remote and European software engineering positions.',
  },
  REMOTIVE: {
    sourceId: 'REMOTIVE',
    name: 'Remotive Remote Jobs Feed',
    type: 'PUBLIC_FEED',
    supportedCategories: [OpportunityCategoryEnum.JOB_POSTING],
    accessStatus: SourceAccessStatusEnum.RESTRICTED_COMMERCIAL,
    attributionRequired: true,
    attributionText: 'Source: Remotive (remotive.com)',
    rateLimitGuidance: 'Max 4 requests per day allowed by terms.',
    requiresPaidLicense: true,
    notes:
      'Remotive terms explicitly state that collecting emails or commercial lead generation requires their private paid API ($5,000/mo). Free feed disabled to protect compliance.',
  },
  LINKEDIN: {
    sourceId: 'LINKEDIN',
    name: 'LinkedIn Job Search',
    type: 'AGGREGATOR',
    supportedCategories: [
      OpportunityCategoryEnum.JOB_POSTING,
      OpportunityCategoryEnum.PROJECT_REQUEST,
    ],
    accessStatus: SourceAccessStatusEnum.UNAUTHORIZED,
    attributionRequired: true,
    rateLimitGuidance: 'N/A (Prohibited)',
    requiresPaidLicense: false,
    notes:
      'Access requires bypassing login walls, CAPTCHAs, or rotating stealth proxies. Strict prohibition against unauthorized scraping under Extractly Phase 3 policy.',
  },
  NAUKRI: {
    sourceId: 'NAUKRI',
    name: 'Naukri Jobs Portal',
    type: 'AGGREGATOR',
    supportedCategories: [OpportunityCategoryEnum.JOB_POSTING],
    accessStatus: SourceAccessStatusEnum.UNAUTHORIZED,
    attributionRequired: true,
    rateLimitGuidance: 'N/A (Prohibited)',
    requiresPaidLicense: false,
    notes:
      'Protected by anti-bot controls, session cookies, and strict terms of service. Automated scraping strictly disabled.',
  },
  MOCK_OPPORTUNITY_ADAPTER: {
    sourceId: 'MOCK_OPPORTUNITY_ADAPTER',
    name: 'Mock Opportunity Fixture Adapter',
    type: 'MOCK',
    supportedCategories: [
      OpportunityCategoryEnum.PROJECT_REQUEST,
      OpportunityCategoryEnum.JOB_POSTING,
      OpportunityCategoryEnum.PUBLIC_HIRING_POST,
    ],
    accessStatus: SourceAccessStatusEnum.OFFLINE_TEST,
    attributionRequired: false,
    rateLimitGuidance: 'In-memory deterministic execution; 0 external calls.',
    requiresPaidLicense: false,
    notes:
      'Provides deterministic RFC 2606 fixtures for automated testing, regression suites, and offline development.',
  },
};

/**
 * Resolves registered adapters given a list of source identifiers.
 */
export function getRegisteredAdapters(
  sourceIds: string[],
  adapterInstances: Record<string, IOpportunityAdapter>
): {
  activeAdapters: IOpportunityAdapter[];
  unsupportedSources: string[];
  restrictedSources: string[];
} {
  const activeAdapters: IOpportunityAdapter[] = [];
  const unsupportedSources: string[] = [];
  const restrictedSources: string[] = [];

  for (const id of sourceIds) {
    const meta = SOURCE_CAPABILITY_MATRIX[id];
    if (!meta) {
      unsupportedSources.push(id);
      continue;
    }

    if (
      meta.accessStatus === SourceAccessStatusEnum.UNAUTHORIZED ||
      meta.accessStatus === SourceAccessStatusEnum.RESTRICTED_COMMERCIAL
    ) {
      restrictedSources.push(id);
      continue;
    }

    const instance = adapterInstances[id];
    if (instance) {
      activeAdapters.push(instance);
    } else {
      unsupportedSources.push(id);
    }
  }

  return { activeAdapters, unsupportedSources, restrictedSources };
}
