/**
 * Mock Opportunity Adapter
 *
 * Deterministic source adapter providing realistic test fixtures exercising:
 * 1. Valid software-project request with a source-provided email.
 * 2. Project request without an email.
 * 3. Malformed email.
 * 4. Duplicate opportunity (identical canonical URL & external ID).
 * 5. Record with unknown publication date (freshness must remain unknown).
 * 6. Irrelevant post mentioning development without requesting a service.
 *
 * Uses only RFC 2606 reserved fictional domains (example.com, example.org).
 */

import {
  OpportunityCategoryEnum,
  PublicationDateConfidenceEnum,
  RemoteTypeEnum,
  SourceAdapterResponse,
  SourceOpportunityItem,
  SourceOpportunityItemSchema,
  OpportunitySearchProfileInput,
} from '@/contracts/opportunity-contract';
import { IOpportunityAdapter } from '../opportunity-adapter.interface';

export const MOCK_FIXTURES: SourceOpportunityItem[] = [
  // 1. Valid software-project request with verified source-provided email
  {
    sourceId: 'MOCK_OPPORTUNITY_ADAPTER',
    externalId: 'mock-proj-001',
    canonicalUrl: 'https://example.com/projects/rfp-ecommerce-redesign-2026',
    category: OpportunityCategoryEnum.PROJECT_REQUEST,
    title: 'Seeking React & Node.js Developer to Rebuild E-Commerce Platform',
    sourceText:
      'We are an established retail brand looking for a senior React and Node.js developer or boutique agency to rebuild our custom storefront. Budget is $15,000 fixed price. Send portfolio and proposal to projects@example.com.',
    organizationName: 'Acme Retail Group',
    authorName: 'Alex Mercer',
    authorProfileUrl: 'https://example.com/authors/alex-mercer',
    authorHeadline: 'Head of Digital Products',
    location: 'India',
    remoteType: RemoteTypeEnum.REMOTE,
    publishedAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(), // 4 hours ago
    dateConfidence: PublicationDateConfidenceEnum.CONFIRMED,
    sourceProvidedEmail: 'projects@example.com',
    sourceProvidedBudget: '$15,000 USD',
    projectScope: 'E-Commerce Storefront Rebuild',
    retrievedAt: new Date().toISOString(),
  },

  // 2. Project request without an email (valid intent, but no email provided in text)
  {
    sourceId: 'MOCK_OPPORTUNITY_ADAPTER',
    externalId: 'mock-proj-002',
    canonicalUrl: 'https://example.com/briefs/mobile-app-frontend-flutter',
    category: OpportunityCategoryEnum.PROJECT_REQUEST,
    title: 'Need a Flutter / React Native Developer for Cross-Platform Mobile App',
    sourceText:
      'Looking for a developer to build a cross-platform mobile client for our booking service. Scope involves connecting to existing REST APIs. Apply directly via our vendor portal or send a direct message on our forum.',
    organizationName: 'Metro Logistics',
    authorName: 'Jordan Lee',
    authorProfileUrl: 'https://example.com/authors/jordan-lee',
    authorHeadline: 'Operations Manager',
    location: 'India',
    remoteType: RemoteTypeEnum.REMOTE,
    publishedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(), // 12 hours ago
    dateConfidence: PublicationDateConfidenceEnum.CONFIRMED,
    sourceProvidedEmail: null,
    sourceProvidedBudget: null,
    projectScope: 'Cross-Platform Mobile App',
    retrievedAt: new Date().toISOString(),
  },

  // 3. Project request with a malformed email in source text
  {
    sourceId: 'MOCK_OPPORTUNITY_ADAPTER',
    externalId: 'mock-proj-003',
    canonicalUrl: 'https://example.com/rfps/crm-dashboard-integration',
    category: OpportunityCategoryEnum.PROJECT_REQUEST,
    title: 'Looking for a fullstack developer to build internal CRM dashboard',
    sourceText:
      'Need an experienced developer to create our internal sales tracking CRM. Please email your hourly rates to dev@@broken..example.com as soon as possible.',
    organizationName: 'Global Horizon Tech',
    authorName: 'Samira Rao',
    authorHeadline: 'VP Engineering',
    location: 'India',
    remoteType: RemoteTypeEnum.REMOTE,
    publishedAt: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(), // 8 hours ago
    dateConfidence: PublicationDateConfidenceEnum.CONFIRMED,
    sourceProvidedEmail: 'dev@@broken..example.com', // Malformed syntax
    sourceProvidedBudget: null,
    projectScope: 'Internal CRM Dashboard',
    retrievedAt: new Date().toISOString(),
  },

  // 4. Duplicate opportunity of fixture #1 (same canonical URL & external ID, simulating duplicate in same feed)
  {
    sourceId: 'MOCK_OPPORTUNITY_ADAPTER',
    externalId: 'mock-proj-001',
    canonicalUrl: 'https://example.com/projects/rfp-ecommerce-redesign-2026?utm_source=rss&utm_medium=feed',
    category: OpportunityCategoryEnum.PROJECT_REQUEST,
    title: 'Seeking React & Node.js Developer to Rebuild E-Commerce Platform (Repost)',
    sourceText:
      'We are an established retail brand looking for a senior React and Node.js developer or boutique agency to rebuild our custom storefront. Budget is $15,000 fixed price. Send portfolio and proposal to projects@example.com.',
    organizationName: 'Acme Retail Group',
    authorName: 'Alex Mercer',
    location: 'India',
    remoteType: RemoteTypeEnum.REMOTE,
    publishedAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    dateConfidence: PublicationDateConfidenceEnum.CONFIRMED,
    sourceProvidedEmail: 'projects@example.com',
    sourceProvidedBudget: '$15,000 USD',
    projectScope: 'E-Commerce Storefront Rebuild',
    retrievedAt: new Date().toISOString(),
  },

  // 5. Project request with unknown publication date
  {
    sourceId: 'MOCK_OPPORTUNITY_ADAPTER',
    externalId: 'mock-proj-004',
    canonicalUrl: 'https://example.com/forums/thread/undated-python-api-scraper-contract',
    category: OpportunityCategoryEnum.PROJECT_REQUEST,
    title: 'Contract Project: Python FastApi & Postgres Data Pipeline',
    sourceText:
      'We are looking for a contractor to help optimize our data ingestion pipelines built in FastAPI. Send inquiries and quote to contract-work@example.com.',
    organizationName: 'DataVentures LLC',
    authorName: 'Chris Evans',
    location: 'India',
    remoteType: RemoteTypeEnum.REMOTE,
    publishedAt: null, // Unknown publication timestamp
    dateConfidence: PublicationDateConfidenceEnum.UNKNOWN,
    sourceProvidedEmail: 'contract-work@example.com',
    sourceProvidedBudget: null,
    projectScope: 'Data Pipeline Optimization',
    retrievedAt: new Date().toISOString(),
  },

  // 6. Irrelevant post mentioning development without requesting a service (discussion / opinion piece)
  {
    sourceId: 'MOCK_OPPORTUNITY_ADAPTER',
    externalId: 'mock-proj-005',
    canonicalUrl: 'https://example.com/articles/react-vs-vue-development-tutorial',
    category: OpportunityCategoryEnum.PROJECT_REQUEST,
    title: 'Why we switched from Vue 3 to React 19 for our website development',
    sourceText:
      'In this tutorial and case study, I discuss my personal experiences building web applications. I am a freelance developer sharing tips on how to build fast websites. No hiring or open roles at this time.',
    organizationName: 'Tech Blog Insights',
    authorName: 'Priya Sharma',
    authorHeadline: 'Tech Blogger & Consultant',
    location: 'India',
    remoteType: RemoteTypeEnum.REMOTE,
    publishedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
    dateConfidence: PublicationDateConfidenceEnum.CONFIRMED,
    sourceProvidedEmail: 'contact@example.org',
    sourceProvidedBudget: null,
    projectScope: null,
    retrievedAt: new Date().toISOString(),
  },
];

export class MockOpportunityAdapter implements IOpportunityAdapter {
  public readonly sourceId = 'MOCK_OPPORTUNITY_ADAPTER';
  public readonly displayName = 'Mock Permitted Feeds Provider';

  private fixtures: SourceOpportunityItem[];

  constructor(customFixtures?: SourceOpportunityItem[]) {
    this.fixtures = customFixtures || [...MOCK_FIXTURES];
  }

  public normalizeItem(raw: unknown): SourceOpportunityItem {
    return SourceOpportunityItemSchema.parse(raw);
  }

  public async fetchOpportunities(
    profile: OpportunitySearchProfileInput,
    options?: { signal?: AbortSignal; limitOverride?: number }
  ): Promise<SourceAdapterResponse> {
    const startTime = Date.now();

    if (options?.signal?.aborted) {
      throw new Error('Search operation was cancelled by caller.');
    }

    // Filter fixtures deterministically by profile criteria if needed
    let matchedItems = [...this.fixtures];

    // Category filter
    matchedItems = matchedItems.filter((item) => item.category === profile.category);

    // Apply limit
    const limit = options?.limitOverride || profile.resultLimit || 25;
    matchedItems = matchedItems.slice(0, limit);

    return {
      sourceId: this.sourceId,
      success: true,
      items: matchedItems,
      totalFound: matchedItems.length,
      durationMs: Date.now() - startTime,
      error: null,
    };
  }
}

export const mockOpportunityAdapter = new MockOpportunityAdapter();
