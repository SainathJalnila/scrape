/**
 * Opportunity Deduplication & Fingerprint Service
 *
 * Requirements:
 * - Deterministic URL normalization (stripping tracking query parameters and trailing slashes).
 * - Stable SHA-256 fingerprint generation based on category and canonical URL.
 * - Cross-run deduplication and in-memory observation tracking.
 * - Preserves original firstSeenAt timestamp while updating lastObservedAt.
 * - Safely enriches previously discovered records if a subsequent observation supplies
 *   a newly verified email or publication timestamp.
 */

import { createHash } from 'node:crypto';
import {
  NormalizedOpportunityRecord,
  OpportunityCategory,
  OpportunityStatusEnum,
} from '@/contracts/opportunity-contract';

// Marketing and tracking query parameters to strip during URL normalization
const TRACKING_QUERY_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'ref',
  'fbclid',
  'gclid',
  'mc_eid',
  'yclid',
  '_hsenc',
  '_hsmi',
]);

export interface DeduplicationDecision {
  isDuplicate: boolean;
  isEnriched: boolean;
  canonicalRecord: NormalizedOpportunityRecord;
  reason: string;
}

export class OpportunityDeduplicationService {
  /**
   * Normalizes a canonical URL deterministically:
   * - Lowercases scheme and host
   * - Strips standard tracking query params
   * - Sorts remaining query params
   * - Strips trailing slash
   */
  public normalizeCanonicalUrl(url?: string | null): string {
    if (!url || typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';

    try {
      const parsed = new URL(trimmed);
      parsed.protocol = parsed.protocol.toLowerCase();
      parsed.hostname = parsed.hostname.toLowerCase();

      // Remove www prefix for consistent matching
      if (parsed.hostname.startsWith('www.')) {
        parsed.hostname = parsed.hostname.slice(4);
      }

      // Filter tracking parameters
      const cleanParams = new URLSearchParams();
      const sortedKeys = Array.from(parsed.searchParams.keys()).sort();
      for (const key of sortedKeys) {
        if (!TRACKING_QUERY_PARAMS.has(key.toLowerCase())) {
          for (const val of parsed.searchParams.getAll(key)) {
            cleanParams.append(key, val);
          }
        }
      }

      parsed.search = cleanParams.toString() ? `?${cleanParams.toString()}` : '';
      parsed.hash = ''; // Disregard fragment anchor

      let finalUrl = parsed.toString();
      // Remove trailing slash if path is not just /
      if (finalUrl.endsWith('/') && parsed.pathname !== '/') {
        finalUrl = finalUrl.slice(0, -1);
      }

      return finalUrl;
    } catch {
      // Fallback for non-standard URLs: lowercase and strip trailing slash
      return trimmed.toLowerCase().replace(/\/+$/, '');
    }
  }

  /**
   * Generates a deterministic SHA-256 fingerprint for the opportunity
   */
  public generateFingerprint(
    category: OpportunityCategory,
    canonicalUrl: string,
    source?: string,
    externalId?: string
  ): string {
    const normalizedUrl = this.normalizeCanonicalUrl(canonicalUrl);
    let rawKey: string;

    if (normalizedUrl) {
      rawKey = `${category}::${normalizedUrl}`;
    } else {
      rawKey = `${category}::${(source || 'UNKNOWN').toLowerCase()}::${(externalId || '').toLowerCase()}`;
    }

    return createHash('sha256').update(rawKey, 'utf8').digest('hex');
  }

  /**
   * Evaluates an incoming opportunity record against existing database/in-memory records.
   * If a match exists:
   * - Preserves the original `firstSeenAt` and ID.
   * - Updates `lastObservedAt`.
   * - If incoming has newly verified email evidence and existing had none, safely enriches existing record.
   * - If incoming has confirmed publication timestamp and existing had unknown, safely enriches existing record.
   */
  public deduplicateAndMerge(
    existing: NormalizedOpportunityRecord,
    incoming: NormalizedOpportunityRecord
  ): DeduplicationDecision {
    const isDuplicate = true;
    let isEnriched = false;
    let reason = 'Duplicate observation of previously discovered opportunity.';

    // 1. Update observation time
    existing.lastObservedAt = incoming.lastObservedAt || new Date().toISOString();

    // 2. Email Enrichment: If existing has no email, but incoming does
    if (!existing.hasQualifyingEmail && incoming.hasQualifyingEmail && incoming.primaryEmail) {
      existing.primaryEmail = incoming.primaryEmail;
      existing.hasQualifyingEmail = true;
      existing.emailEvidence = incoming.emailEvidence;

      // Re-evaluate status if it was previously excluded for lack of email
      if (existing.status === OpportunityStatusEnum.EXCLUDED_NO_QUALIFYING_EMAIL) {
        existing.status = OpportunityStatusEnum.QUALIFIED;
        existing.exclusionReason = null;
      }

      isEnriched = true;
      reason = 'Enriched previously discovered record with newly verified email from recent source observation.';
    }

    // 3. Publication Date Enrichment: If existing was unknown, but incoming is confirmed
    if (
      (!existing.publishedAt || existing.dateConfidence === 'UNKNOWN') &&
      incoming.publishedAt &&
      incoming.dateConfidence !== 'UNKNOWN'
    ) {
      existing.publishedAt = incoming.publishedAt;
      existing.dateConfidence = incoming.dateConfidence;
      isEnriched = true;
      reason = 'Enriched previously discovered record with confirmed publication timestamp.';
    }

    // 4. Budget Enrichment: If existing was missing budget, but incoming has it
    if (!existing.budgetOrSalary && incoming.budgetOrSalary) {
      existing.budgetOrSalary = incoming.budgetOrSalary;
      isEnriched = true;
    }

    // 5. Outreach Draft Enrichment: Preserve user's reviewed draft or adopt incoming draft
    if (!existing.outreachDraft && incoming.outreachDraft) {
      existing.outreachDraft = incoming.outreachDraft;
      isEnriched = true;
    }

    return {
      isDuplicate,
      isEnriched,
      canonicalRecord: existing,
      reason,
    };
  }
}

export const opportunityDeduplicationService = new OpportunityDeduplicationService();
