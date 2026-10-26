/**
 * Source Adapter Interface for Opportunities Engine
 *
 * Defines the contract for all permitted source providers (feeds, APIs, aggregators, or mocks).
 */

import {
  OpportunitySearchProfileInput,
  SourceAdapterResponse,
  SourceOpportunityItem,
} from '@/contracts/opportunity-contract';

export interface IOpportunityAdapter {
  readonly sourceId: string;
  readonly displayName: string;

  /**
   * Discovers and fetches candidate opportunity records matching the given profile.
   */
  fetchOpportunities(
    profile: OpportunitySearchProfileInput,
    options?: { signal?: AbortSignal; limitOverride?: number }
  ): Promise<SourceAdapterResponse>;

  /**
   * Normalizes a raw source payload into a standard SourceOpportunityItem contract.
   */
  normalizeItem(raw: unknown): SourceOpportunityItem;
}
