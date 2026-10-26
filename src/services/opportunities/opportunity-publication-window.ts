/**
 * Publication Window & Freshness Evaluation Helper
 *
 * Rules:
 * - A publication window must strictly evaluate the original publication timestamp (`publishedAt`).
 * - Never treats collection / retrieval time as publication time.
 * - If original publication timestamp is unknown, freshness is marked 'UNKNOWN' and
 *   the record is NOT silently qualified as fresh when a finite window is required.
 * - Handles timezone correctness via UTC ISO timestamps.
 */

import {
  PublicationDateConfidence,
  PublicationWindow,
  PublicationWindowEnum,
} from '@/contracts/opportunity-contract';

export interface FreshnessEvaluationResult {
  isWithinWindow: boolean;
  freshnessStatus: 'FRESH' | 'EXPIRED' | 'UNKNOWN_FRESHNESS';
  publishedAt: Date | null;
  cutoffTime: Date | null;
  reason: string | null;
}

export function evaluatePublicationWindow(
  publishedAtIso: string | null | undefined,
  dateConfidence: PublicationDateConfidence,
  window: PublicationWindow,
  referenceNow = new Date()
): FreshnessEvaluationResult {
  // 1. If profile accepts ANY publication time
  if (window === PublicationWindowEnum.ANY) {
    const publishedAt = publishedAtIso ? new Date(publishedAtIso) : null;
    return {
      isWithinWindow: true,
      freshnessStatus: publishedAt ? 'FRESH' : 'UNKNOWN_FRESHNESS',
      publishedAt,
      cutoffTime: null,
      reason: null,
    };
  }

  // 2. If publication date is missing or marked UNKNOWN
  if (!publishedAtIso || dateConfidence === 'UNKNOWN') {
    return {
      isWithinWindow: false,
      freshnessStatus: 'UNKNOWN_FRESHNESS',
      publishedAt: null,
      cutoffTime: null,
      reason: `Original publication date is unknown. Records with unknown publication dates cannot silently qualify for ${window}.`,
    };
  }

  const publishedAt = new Date(publishedAtIso);
  if (isNaN(publishedAt.getTime())) {
    return {
      isWithinWindow: false,
      freshnessStatus: 'UNKNOWN_FRESHNESS',
      publishedAt: null,
      cutoffTime: null,
      reason: `Malformed publication timestamp '${publishedAtIso}'.`,
    };
  }

  // Calculate cutoff duration in milliseconds
  let windowDurationMs: number;
  switch (window) {
    case PublicationWindowEnum.PAST_24_HOURS:
      windowDurationMs = 24 * 60 * 60 * 1000;
      break;
    case PublicationWindowEnum.PAST_3_DAYS:
      windowDurationMs = 3 * 24 * 60 * 60 * 1000;
      break;
    case PublicationWindowEnum.PAST_7_DAYS:
      windowDurationMs = 7 * 24 * 60 * 60 * 1000;
      break;
    case PublicationWindowEnum.PAST_30_DAYS:
      windowDurationMs = 30 * 24 * 60 * 60 * 1000;
      break;
    default:
      windowDurationMs = 7 * 24 * 60 * 60 * 1000;
  }

  const cutoffTime = new Date(referenceNow.getTime() - windowDurationMs);

  if (publishedAt.getTime() >= cutoffTime.getTime()) {
    return {
      isWithinWindow: true,
      freshnessStatus: 'FRESH',
      publishedAt,
      cutoffTime,
      reason: null,
    };
  }

  return {
    isWithinWindow: false,
    freshnessStatus: 'EXPIRED',
    publishedAt,
    cutoffTime,
    reason: `Opportunity publication date (${publishedAt.toISOString()}) is older than cutoff window (${cutoffTime.toISOString()}).`,
  };
}
