/**
 * Unit Tests: Opportunity Publication Window and Freshness Evaluation
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PublicationDateConfidenceEnum,
  PublicationWindowEnum,
} from '../../../src/contracts/opportunity-contract';
import { evaluatePublicationWindow } from '../../../src/services/opportunities/opportunity-publication-window';

describe('Opportunities: Publication Window & Freshness Evaluation', () => {
  const referenceNow = new Date('2026-10-21T12:00:00.000Z');

  it('correctly qualifies records published within the PAST_24_HOURS window', () => {
    // Published 6 hours before reference time
    const sixHoursAgo = new Date('2026-10-21T06:00:00.000Z').toISOString();
    const result = evaluatePublicationWindow(
      sixHoursAgo,
      PublicationDateConfidenceEnum.CONFIRMED,
      PublicationWindowEnum.PAST_24_HOURS,
      referenceNow
    );

    assert.equal(result.isWithinWindow, true);
    assert.equal(result.freshnessStatus, 'FRESH');
    assert.equal(result.reason, null);
  });

  it('rejects records older than 24 hours when window is PAST_24_HOURS', () => {
    // Published 25 hours before reference time
    const twentyFiveHoursAgo = new Date('2026-10-20T11:00:00.000Z').toISOString();
    const result = evaluatePublicationWindow(
      twentyFiveHoursAgo,
      PublicationDateConfidenceEnum.CONFIRMED,
      PublicationWindowEnum.PAST_24_HOURS,
      referenceNow
    );

    assert.equal(result.isWithinWindow, false);
    assert.equal(result.freshnessStatus, 'EXPIRED');
    assert.ok(result.reason?.includes('older than cutoff window'));
  });

  it('does NOT silently qualify records with unknown publication dates as fresh', () => {
    // When publishedAt is null and confidence is UNKNOWN
    const result = evaluatePublicationWindow(
      null,
      PublicationDateConfidenceEnum.UNKNOWN,
      PublicationWindowEnum.PAST_24_HOURS,
      referenceNow
    );

    assert.equal(result.isWithinWindow, false);
    assert.equal(result.freshnessStatus, 'UNKNOWN_FRESHNESS');
    assert.ok(
      result.reason?.includes('Records with unknown publication dates cannot silently qualify'),
      'Unknown publication date must NOT silently pass as fresh'
    );
  });

  it('allows unknown publication dates when window is explicitly ANY', () => {
    const result = evaluatePublicationWindow(
      null,
      PublicationDateConfidenceEnum.UNKNOWN,
      PublicationWindowEnum.ANY,
      referenceNow
    );

    assert.equal(result.isWithinWindow, true);
    assert.equal(result.freshnessStatus, 'UNKNOWN_FRESHNESS');
    assert.equal(result.reason, null);
  });

  it('evaluates across timezone offsets correctly using UTC timestamps', () => {
    // Asia/Kolkata is UTC+05:30. 2026-10-21 16:00:00 IST is 2026-10-21T10:30:00.000Z (1.5 hours before 12:00Z)
    const indianTimestamp = '2026-10-21T16:00:00.000+05:30';
    const result = evaluatePublicationWindow(
      indianTimestamp,
      PublicationDateConfidenceEnum.CONFIRMED,
      PublicationWindowEnum.PAST_24_HOURS,
      referenceNow
    );

    assert.equal(result.isWithinWindow, true);
    assert.equal(result.freshnessStatus, 'FRESH');
  });

  it('verifies boundary limits for PAST_3_DAYS and PAST_7_DAYS', () => {
    // 2.5 days ago -> passes PAST_3_DAYS
    const twoAndHalfDaysAgo = new Date(
      referenceNow.getTime() - 2.5 * 24 * 60 * 60 * 1000
    ).toISOString();
    assert.equal(
      evaluatePublicationWindow(
        twoAndHalfDaysAgo,
        PublicationDateConfidenceEnum.CONFIRMED,
        PublicationWindowEnum.PAST_3_DAYS,
        referenceNow
      ).isWithinWindow,
      true
    );

    // 4 days ago -> fails PAST_3_DAYS, passes PAST_7_DAYS
    const fourDaysAgo = new Date(
      referenceNow.getTime() - 4 * 24 * 60 * 60 * 1000
    ).toISOString();
    assert.equal(
      evaluatePublicationWindow(
        fourDaysAgo,
        PublicationDateConfidenceEnum.CONFIRMED,
        PublicationWindowEnum.PAST_3_DAYS,
        referenceNow
      ).isWithinWindow,
      false
    );
    assert.equal(
      evaluatePublicationWindow(
        fourDaysAgo,
        PublicationDateConfidenceEnum.CONFIRMED,
        PublicationWindowEnum.PAST_7_DAYS,
        referenceNow
      ).isWithinWindow,
      true
    );
  });
});
