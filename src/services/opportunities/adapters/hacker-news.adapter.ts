/**
 * Hacker News Source Adapter
 *
 * Discovers public developer vacancies and software project discussions using
 * the official Hacker News Firebase API and Algolia Search API.
 *
 * Requirements:
 * - Uses official documented endpoints:
 *   - Firebase: https://hacker-news.firebaseio.com/v0/
 *   - Algolia: https://hn.algolia.com/api/v1/ (documented officially by YC)
 * - Supports bounded retrieval (max 25-30 items per run).
 * - Extracts confirmed publication timestamps (item.time / created_at).
 * - Preserves canonical HN item IDs and URLs (https://news.ycombinator.com/item?id=...).
 * - Cleans HTML formatting into plain text without dropping emails or links.
 * - Anti-hallucination: Never invents emails from usernames or domains.
 * - Supports injectable fetch function for deterministic offline testing.
 */

import {
  OpportunityCategory,
  OpportunityCategoryEnum,
  OpportunitySearchProfileInput,
  PublicationDateConfidenceEnum,
  RemoteType,
  RemoteTypeEnum,
  SourceAdapterResponse,
  SourceOpportunityItem,
  SourceOpportunityItemSchema,
} from '@/contracts/opportunity-contract';
import { IOpportunityAdapter } from '../opportunity-adapter.interface';

export interface HackerNewsAdapterOptions {
  fetchFn?: typeof fetch;
  firebaseBaseUrl?: string;
  algoliaBaseUrl?: string;
  timeoutMs?: number;
}

export class HackerNewsAdapter implements IOpportunityAdapter {
  public readonly sourceId = 'HACKER_NEWS';
  public readonly displayName = 'Hacker News (YC Official API)';

  private fetchFn: typeof fetch;
  private firebaseBaseUrl: string;
  private algoliaBaseUrl: string;
  private timeoutMs: number;

  constructor(options?: HackerNewsAdapterOptions) {
    this.fetchFn = options?.fetchFn || globalThis.fetch;
    this.firebaseBaseUrl =
      options?.firebaseBaseUrl || 'https://hacker-news.firebaseio.com/v0';
    this.algoliaBaseUrl =
      options?.algoliaBaseUrl || 'https://hn.algolia.com/api/v1';
    this.timeoutMs = options?.timeoutMs || 8000;
  }

  /**
   * Fetches opportunities from Hacker News matching the profile
   */
  public async fetchOpportunities(
    profile: OpportunitySearchProfileInput,
    options?: { signal?: AbortSignal; limitOverride?: number }
  ): Promise<SourceAdapterResponse> {
    const startTime = Date.now();
    const limit = Math.min(options?.limitOverride || profile.resultLimit || 25, 30);
    const discoveredItems: SourceOpportunityItem[] = [];

    try {
      if (options?.signal?.aborted) {
        throw new Error('HackerNewsAdapter aborted by caller.');
      }

      if (profile.category === OpportunityCategoryEnum.PROJECT_REQUEST) {
        // Project Requests: Query Algolia Search API for freelance / client project briefs
        const queryTerms = profile.keywords && profile.keywords.length > 0
          ? profile.keywords.slice(0, 3).join(' ')
          : 'looking for developer build website';

        const hits = await this.searchAlgolia(queryTerms, limit, options?.signal);
        for (const hit of hits) {
          const item = this.normalizeAlgoliaHit(hit, profile.category);
          if (item) {
            discoveredItems.push(item);
          }
        }
      } else {
        // Job Postings / Public Hiring Posts:
        // 1. Fetch official job stories
        const jobStoryItems = await this.fetchFirebaseJobStories(
          Math.min(limit, 10),
          options?.signal
        );
        for (const raw of jobStoryItems) {
          const item = this.normalizeFirebaseJob(raw, profile.category);
          if (item) {
            discoveredItems.push(item);
          }
        }

        // 2. Fetch comments from latest "Ask HN: Who is hiring?" thread via Algolia
        const remaining = Math.max(0, limit - discoveredItems.length);
        if (remaining > 0 && !options?.signal?.aborted) {
          const hiringComments = await this.searchAlgolia(
            'Ask HN Who is hiring developer',
            remaining,
            options?.signal
          );
          for (const hit of hiringComments) {
            const item = this.normalizeAlgoliaHit(hit, profile.category);
            if (item) {
              discoveredItems.push(item);
            }
          }
        }
      }

      return {
        sourceId: this.sourceId,
        success: true,
        items: discoveredItems.slice(0, limit),
        totalFound: discoveredItems.length,
        durationMs: Date.now() - startTime,
        error: null,
      };
    } catch (err: unknown) {
      const errorMsg =
        err instanceof Error ? err.message : 'Unknown error in HackerNewsAdapter';
      return {
        sourceId: this.sourceId,
        success: false,
        items: discoveredItems,
        totalFound: discoveredItems.length,
        durationMs: Date.now() - startTime,
        error: errorMsg,
      };
    }
  }

  /**
   * Universal normalizer from raw payload to SourceOpportunityItem
   */
  public normalizeItem(raw: unknown): SourceOpportunityItem {
    const rawObj = (raw || {}) as Record<string, unknown>;
    if (rawObj.objectID) {
      const item = this.normalizeAlgoliaHit(rawObj, OpportunityCategoryEnum.PROJECT_REQUEST);
      if (item) return item;
    }
    const item = this.normalizeFirebaseJob(rawObj, OpportunityCategoryEnum.JOB_POSTING);
    if (item) return item;

    // Fallback minimal item
    return SourceOpportunityItemSchema.parse({
      sourceId: this.sourceId,
      externalId: String(rawObj.id || rawObj.objectID || 'unknown'),
      canonicalUrl: `https://news.ycombinator.com/item?id=${rawObj.id || rawObj.objectID || ''}`,
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      title: String(rawObj.title || 'Hacker News Submission'),
      sourceText: String(rawObj.text || rawObj.comment_text || ''),
      retrievedAt: new Date().toISOString(),
      dateConfidence: PublicationDateConfidenceEnum.UNKNOWN,
    });
  }

  /**
   * Queries Algolia Hacker News Search API with timeout and signal
   */
  private async searchAlgolia(
    query: string,
    limit: number,
    signal?: AbortSignal
  ): Promise<Array<Record<string, unknown>>> {
    const url = new URL(`${this.algoliaBaseUrl}/search_by_date`);
    url.searchParams.set('query', query);
    url.searchParams.set('tags', '(comment,story)');
    url.searchParams.set('hitsPerPage', String(limit));

    const timeoutCtrl = new AbortController();
    const timeoutId = setTimeout(() => timeoutCtrl.abort(), this.timeoutMs);

    const onCallerAbort = () => timeoutCtrl.abort();
    if (signal) {
      signal.addEventListener('abort', onCallerAbort);
    }

    try {
      const res = await this.fetchFn(url.toString(), {
        headers: { Accept: 'application/json' },
        signal: timeoutCtrl.signal,
      });

      if (!res.ok) {
        throw new Error(`Algolia HN search returned HTTP ${res.status}`);
      }

      const data = (await res.json()) as { hits?: Array<Record<string, unknown>> };
      return data.hits || [];
    } finally {
      clearTimeout(timeoutId);
      if (signal) {
        signal.removeEventListener('abort', onCallerAbort);
      }
    }
  }

  /**
   * Fetches latest job stories from Firebase HN API
   */
  private async fetchFirebaseJobStories(
    limit: number,
    signal?: AbortSignal
  ): Promise<Array<Record<string, unknown>>> {
    const timeoutCtrl = new AbortController();
    const timeoutId = setTimeout(() => timeoutCtrl.abort(), this.timeoutMs);

    const onCallerAbort = () => timeoutCtrl.abort();
    if (signal) {
      signal.addEventListener('abort', onCallerAbort);
    }

    try {
      const res = await this.fetchFn(`${this.firebaseBaseUrl}/jobstories.json`, {
        headers: { Accept: 'application/json' },
        signal: timeoutCtrl.signal,
      });

      if (!res.ok) {
        throw new Error(`Firebase HN jobstories returned HTTP ${res.status}`);
      }

      const ids = (await res.json()) as number[];
      if (!Array.isArray(ids) || ids.length === 0) {
        return [];
      }

      const selectedIds = ids.slice(0, limit);
      const items: Array<Record<string, unknown>> = [];

      for (const id of selectedIds) {
        if (signal?.aborted) break;
        try {
          const itemRes = await this.fetchFn(
            `${this.firebaseBaseUrl}/item/${id}.json`,
            { signal: timeoutCtrl.signal }
          );
          if (itemRes.ok) {
            const itemData = (await itemRes.json()) as Record<string, unknown>;
            if (itemData && !itemData.deleted && !itemData.dead) {
              items.push(itemData);
            }
          }
        } catch {
          // Skip individual failed items
        }
      }

      return items;
    } finally {
      clearTimeout(timeoutId);
      if (signal) {
        signal.removeEventListener('abort', onCallerAbort);
      }
    }
  }

  /**
   * Normalizes an Algolia HN search hit
   */
  private normalizeAlgoliaHit(
    hit: Record<string, unknown>,
    category: OpportunityCategory
  ): SourceOpportunityItem | null {
    const id = String(hit.objectID || hit.id || '').trim();
    if (!id) return null;

    const hlResult = hit._highlightResult as Record<string, { value?: string }> | undefined;
    const rawText = String(hit.comment_text || hit.story_text || hlResult?.comment_text?.value || '');
    const cleanText = this.stripHtml(rawText);
    const storyTitle = String(hit.story_title || hit.title || 'Hacker News Post');

    if (!cleanText && !storyTitle) {
      return null;
    }

    const fullSourceText = cleanText ? `${storyTitle}\n\n${cleanText}` : storyTitle;
    const author = hit.author ? String(hit.author) : null;
    const publishedAt = hit.created_at
      ? new Date(String(hit.created_at)).toISOString()
      : hit.created_at_i
      ? new Date(Number(hit.created_at_i) * 1000).toISOString()
      : null;

    // Detect title from first line or story title
    let title = storyTitle;
    if (cleanText) {
      const firstLine = cleanText.split('\n')[0].trim();
      if (firstLine.length >= 10 && firstLine.length <= 150) {
        title = firstLine;
      }
    }

    return SourceOpportunityItemSchema.parse({
      sourceId: this.sourceId,
      externalId: id,
      canonicalUrl: `https://news.ycombinator.com/item?id=${id}`,
      category,
      title: title.slice(0, 280),
      sourceText: fullSourceText,
      organizationName: null,
      authorName: author,
      authorProfileUrl: author ? `https://news.ycombinator.com/user?id=${author}` : null,
      authorHeadline: null,
      location: this.extractLocation(fullSourceText),
      remoteType: this.detectRemoteType(fullSourceText),
      publishedAt,
      dateConfidence: publishedAt
        ? PublicationDateConfidenceEnum.CONFIRMED
        : PublicationDateConfidenceEnum.UNKNOWN,
      sourceProvidedEmail: null,
      sourceProvidedBudget: null,
      projectScope: category === OpportunityCategoryEnum.PROJECT_REQUEST ? 'Web & Software Development' : null,
      retrievedAt: new Date().toISOString(),
      rawPayload: hit,
    });
  }

  /**
   * Normalizes a Firebase HN job item
   */
  private normalizeFirebaseJob(
    raw: Record<string, unknown>,
    category: OpportunityCategory
  ): SourceOpportunityItem | null {
    const id = String(raw.id || '').trim();
    if (!id) return null;

    const title = String(raw.title || '').trim();
    if (!title) return null;

    const rawText = String(raw.text || '');
    const cleanText = this.stripHtml(rawText);
    const fullText = cleanText ? `${title}\n\n${cleanText}` : title;

    const timeSeconds = typeof raw.time === 'number' ? raw.time : null;
    const publishedAt = timeSeconds ? new Date(timeSeconds * 1000).toISOString() : null;
    const author = raw.by ? String(raw.by) : null;
    const extUrl = raw.url ? String(raw.url) : `https://news.ycombinator.com/item?id=${id}`;

    return SourceOpportunityItemSchema.parse({
      sourceId: this.sourceId,
      externalId: id,
      canonicalUrl: `https://news.ycombinator.com/item?id=${id}`,
      category,
      title: title.slice(0, 280),
      sourceText: fullText,
      organizationName: this.extractOrganizationFromTitle(title),
      authorName: author,
      authorProfileUrl: author ? `https://news.ycombinator.com/user?id=${author}` : null,
      authorHeadline: null,
      location: this.extractLocation(fullText),
      remoteType: this.detectRemoteType(fullText),
      publishedAt,
      dateConfidence: publishedAt
        ? PublicationDateConfidenceEnum.CONFIRMED
        : PublicationDateConfidenceEnum.UNKNOWN,
      sourceProvidedEmail: null,
      sourceProvidedBudget: null,
      projectScope: null,
      retrievedAt: new Date().toISOString(),
      rawPayload: raw,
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
      .replace(/<a\s+(?:[^>]*?\s+)?href="([^"]*)"[^>]*>(.*?)<\/a>/gi, '$2 ($1)')
      .replace(/<[^>]+>/g, '')
      .replace(/&#x27;/g, "'")
      .replace(/&#x2F;/g, '/')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();
  }

  /**
   * Parses remote work indicator
   */
  private detectRemoteType(text: string): RemoteType {
    const upper = text.toUpperCase();
    if (upper.includes('REMOTE')) return RemoteTypeEnum.REMOTE;
    if (upper.includes('HYBRID')) return RemoteTypeEnum.HYBRID;
    if (upper.includes('ONSITE') || upper.includes('ON-SITE')) return RemoteTypeEnum.ONSITE;
    return RemoteTypeEnum.UNKNOWN;
  }

  /**
   * Extracts location hint if present in common HN formats like "City, State | REMOTE"
   */
  private extractLocation(text: string): string | null {
    const locMatch = text.match(/\b(?:in\s+([A-Z][a-zA-Z\s,]+(?:CA|NY|TX|UK|EU|India|Germany|London|Berlin))|([A-Z][a-zA-Z\s]+,\s*[A-Z]{2}))\b/);
    if (locMatch) {
      return (locMatch[1] || locMatch[2] || '').trim();
    }
    return null;
  }

  /**
   * Extracts company name if formatted as "Company Name (YC X26) Is Hiring"
   */
  private extractOrganizationFromTitle(title: string): string | null {
    const parts = title.split(/\s+is\s+hiring/i);
    if (parts.length > 1 && parts[0].trim().length < 60) {
      return parts[0].trim();
    }
    const pipeParts = title.split('|');
    if (pipeParts.length > 1 && pipeParts[0].trim().length < 50) {
      return pipeParts[0].trim();
    }
    return null;
  }
}

export const hackerNewsAdapter = new HackerNewsAdapter();
