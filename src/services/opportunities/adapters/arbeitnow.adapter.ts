/**
 * Arbeitnow Source Adapter
 *
 * Discovers developer job postings using the free, publicly documented Arbeitnow Job Board API.
 *
 * Requirements:
 * - Public API: https://www.arbeitnow.com/api/job-board-api
 * - Categorized as JOB_POSTING.
 * - Extracts confirmed publication timestamps (created_at epoch).
 * - Preserves canonical job URLs and company names.
 * - Strips HTML markup cleanly to plain text.
 * - Supports injectable fetch function for deterministic offline testing.
 */

import {
  OpportunityCategoryEnum,
  OpportunitySearchProfileInput,
  PublicationDateConfidenceEnum,
  RemoteTypeEnum,
  SourceAdapterResponse,
  SourceOpportunityItem,
  SourceOpportunityItemSchema,
} from '@/contracts/opportunity-contract';
import { IOpportunityAdapter } from '../opportunity-adapter.interface';

export interface ArbeitnowAdapterOptions {
  fetchFn?: typeof fetch;
  apiUrl?: string;
  timeoutMs?: number;
}

export class ArbeitnowAdapter implements IOpportunityAdapter {
  public readonly sourceId = 'ARBEITNOW';
  public readonly displayName = 'Arbeitnow Job Board';

  private fetchFn: typeof fetch;
  private apiUrl: string;
  private timeoutMs: number;

  constructor(options?: ArbeitnowAdapterOptions) {
    this.fetchFn = options?.fetchFn || globalThis.fetch;
    this.apiUrl = options?.apiUrl || 'https://www.arbeitnow.com/api/job-board-api';
    this.timeoutMs = options?.timeoutMs || 8000;
  }

  /**
   * Fetches job vacancies from Arbeitnow API
   */
  public async fetchOpportunities(
    profile: OpportunitySearchProfileInput,
    options?: { signal?: AbortSignal; limitOverride?: number }
  ): Promise<SourceAdapterResponse> {
    const startTime = Date.now();
    const limit = Math.min(options?.limitOverride || profile.resultLimit || 25, 30);
    const discoveredItems: SourceOpportunityItem[] = [];

    // Arbeitnow is exclusively a job board; skip if profile seeks client project requests
    if (profile.category === OpportunityCategoryEnum.PROJECT_REQUEST) {
      return {
        sourceId: this.sourceId,
        success: true,
        items: [],
        totalFound: 0,
        durationMs: Date.now() - startTime,
        error: null,
      };
    }

    const timeoutCtrl = new AbortController();
    const timeoutId = setTimeout(() => timeoutCtrl.abort(), this.timeoutMs);

    const onCallerAbort = () => timeoutCtrl.abort();
    if (options?.signal) {
      options.signal.addEventListener('abort', onCallerAbort);
    }

    try {
      if (options?.signal?.aborted) {
        throw new Error('ArbeitnowAdapter aborted by caller.');
      }

      const res = await this.fetchFn(this.apiUrl, {
        headers: { Accept: 'application/json' },
        signal: timeoutCtrl.signal,
      });

      if (!res.ok) {
        throw new Error(`Arbeitnow API returned HTTP ${res.status}`);
      }

      const json = (await res.json()) as { data?: Array<Record<string, unknown>> };
      const rawList = Array.isArray(json?.data) ? json.data : [];

      for (const raw of rawList) {
        if (discoveredItems.length >= limit) break;
        const item = this.normalizeItem(raw);
        if (item) {
          discoveredItems.push(item);
        }
      }

      return {
        sourceId: this.sourceId,
        success: true,
        items: discoveredItems,
        totalFound: discoveredItems.length,
        durationMs: Date.now() - startTime,
        error: null,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unknown error in ArbeitnowAdapter';
      return {
        sourceId: this.sourceId,
        success: false,
        items: discoveredItems,
        totalFound: discoveredItems.length,
        durationMs: Date.now() - startTime,
        error: msg,
      };
    } finally {
      clearTimeout(timeoutId);
      if (options?.signal) {
        options.signal.removeEventListener('abort', onCallerAbort);
      }
    }
  }

  /**
   * Normalizes an Arbeitnow API item into canonical SourceOpportunityItem
   */
  public normalizeItem(raw: unknown): SourceOpportunityItem {
    const obj = (raw || {}) as Record<string, unknown>;
    const slug = String(obj.slug || '').trim();
    const title = String(obj.title || 'Developer Position').trim();
    const company = obj.company_name ? String(obj.company_name).trim() : null;
    const url = String(obj.url || `https://www.arbeitnow.com/jobs/${slug}`);
    const rawDesc = String(obj.description || '');
    const cleanDesc = this.stripHtml(rawDesc);
    const fullText = cleanDesc ? `${title} at ${company || 'Organization'}\n\n${cleanDesc}` : title;

    const createdAtEpoch = typeof obj.created_at === 'number' ? obj.created_at : null;
    const publishedAt = createdAtEpoch ? new Date(createdAtEpoch * 1000).toISOString() : null;
    const isRemote = Boolean(obj.remote);

    return SourceOpportunityItemSchema.parse({
      sourceId: this.sourceId,
      externalId: slug || String(Math.random()),
      canonicalUrl: url,
      category: OpportunityCategoryEnum.JOB_POSTING,
      title: title.slice(0, 280),
      sourceText: fullText,
      organizationName: company,
      authorName: null,
      authorProfileUrl: null,
      authorHeadline: null,
      location: obj.location ? String(obj.location).trim() : null,
      remoteType: isRemote ? RemoteTypeEnum.REMOTE : RemoteTypeEnum.ONSITE,
      publishedAt,
      dateConfidence: publishedAt
        ? PublicationDateConfidenceEnum.CONFIRMED
        : PublicationDateConfidenceEnum.UNKNOWN,
      sourceProvidedEmail: null,
      sourceProvidedBudget: null,
      projectScope: null,
      retrievedAt: new Date().toISOString(),
      rawPayload: obj,
    });
  }

  /**
   * Cleans HTML markup into plain readable text
   */
  private stripHtml(html: string): string {
    if (!html) return '';
    return html
      .replace(/<p>/gi, '\n\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<li[^>]*>/gi, '• ')
      .replace(/<\/li>/gi, '\n')
      .replace(/<a\s+(?:[^>]*?\s+)?href="([^"]*)"[^>]*>(.*?)<\/a>/gi, '$2 ($1)')
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#x27;/g, "'")
      .trim();
  }
}

export const arbeitnowAdapter = new ArbeitnowAdapter();
