/**
 * P5.3 — Automated Discovery & Scraping Contract
 *
 * Defines contracts, interfaces, and types for orchestrating the Extractly
 * discovery and scraping phase for daily outreach pipeline runs.
 */

export const P53_CONTRACT_VERSION = '1.0' as const;

export type DiscoverySourceType =
  | 'google-maps'
  | 'yellowpages.in'
  | 'yellowpages.com'
  | 'yelp.com'
  | 'custom'
  | 'test';

export interface CustomRunnerParams {
  jobId: string;
  tenantId: string;
  userId: number;
  pipelineRunId: string;
  target: number;
  category: string;
  location: string;
  requireWebsite?: boolean;
}

export interface CustomRunnerResult {
  discovered: number;
  stored: number;
  businessIds: number[];
}

export interface TenantSourceConfig {
  sourceId: string;
  name: string;
  type: DiscoverySourceType | string;
  enabled: boolean;
  priority?: number;
  maxRecords?: number;
  maxPages?: number;
  timeoutMs?: number;
  maxRetries?: number;
  tenantId?: string;
  urlPattern?: string;
  searchConfig?: {
    category?: string;
    location?: string;
    requireWebsite?: boolean;
  };
  customRunner?: (params: CustomRunnerParams) => Promise<CustomRunnerResult>;
}

export type ScrapeJobStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'SUCCESS'
  | 'FAILED'
  | 'TIMEOUT'
  | 'SKIPPED'
  | 'NO_DATA';

export interface ScrapeJobExecutionResult {
  jobId: string;
  sourceId: string;
  sourceName: string;
  status: ScrapeJobStatus;
  recordsFound: number;
  recordsStored: number;
  durationMs: number;
  retryCount: number;
  error?: string;
  businessIds: number[];
}

export type DiscoveryPipelineStatus =
  | 'DISCOVERY_COMPLETED'
  | 'DISCOVERY_PARTIAL'
  | 'NO_DATA';

export interface DiscoveryHandoffPayload {
  pipelineRunId: string;
  tenantId: string;
  runDate: string;
  target: number;
  sourcesTotal: number;
  sourcesExecuted: number;
  sourcesSuccessful: number;
  sourcesFailed: number;
  recordsDiscovered: number;
  recordsStored: number;
  scrapedBusinessIds: number[];
  sourceSummaries: ScrapeJobExecutionResult[];
  status: DiscoveryPipelineStatus;
  handoffTo: 'P5.4_DEDUPLICATION';
  timestamp: string;
}

export interface RawBusinessData {
  name: string;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  address?: string | null;
  city?: string | null;
  category?: string | null;
  location?: string | null;
  source: string;
  sourceUrl?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  images?: string[] | null;
  rawPayload?: Record<string, unknown> | null;
}
