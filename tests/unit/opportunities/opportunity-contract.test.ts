/**
 * Unit Tests: Opportunity Contracts and Validation
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  OpportunityCategoryEnum,
  OpportunitySearchProfileSchema,
  EmailRequirementPolicyEnum,
  PublicationWindowEnum,
} from '../../../src/contracts/opportunity-contract';
import { createDefaultOpportunityProfile } from '../../../src/services/opportunities/default-profile';

describe('Opportunities: Contracts & Schema Validation', () => {
  it('successfully validates default search profile template', () => {
    const profile = createDefaultOpportunityProfile(1, 'tenant-alpha');

    assert.equal(profile.userId, 1);
    assert.equal(profile.tenantId, 'tenant-alpha');
    assert.equal(profile.category, OpportunityCategoryEnum.PROJECT_REQUEST);
    assert.equal(profile.isEnabled, false, 'Default profile must start disabled');
    assert.ok(profile.keywords.length > 0);
  });

  it('accepts all valid opportunity categories', () => {
    const categories = [
      OpportunityCategoryEnum.JOB_POSTING,
      OpportunityCategoryEnum.PUBLIC_HIRING_POST,
      OpportunityCategoryEnum.PROJECT_REQUEST,
    ];

    for (const cat of categories) {
      const parsed = OpportunitySearchProfileSchema.safeParse({
        userId: 1,
        tenantId: 'default',
        name: `Test Profile ${cat}`,
        category: cat,
        keywords: ['react', 'next.js'],
      });
      assert.ok(parsed.success, `Category ${cat} must be valid`);
    }
  });

  it('rejects invalid category strings', () => {
    const invalidProfile = {
      userId: 1,
      name: 'Invalid Category Profile',
      category: 'UNLICENSED_SCRAPE_CATEGORY',
      keywords: ['react'],
    };

    const parsed = OpportunitySearchProfileSchema.safeParse(invalidProfile);
    assert.equal(parsed.success, false);
    if (!parsed.success) {
      assert.ok(
        parsed.error.issues.some((i) => i.path.includes('category')),
        'Must reject unapproved category'
      );
    }
  });

  it('rejects profiles with empty keyword list', () => {
    const emptyKeywords = {
      userId: 1,
      name: 'Empty Keywords Profile',
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      keywords: [],
    };

    const parsed = OpportunitySearchProfileSchema.safeParse(emptyKeywords);
    assert.equal(parsed.success, false);
    if (!parsed.success) {
      assert.ok(
        parsed.error.issues.some((i) => i.message.includes('At least one search keyword')),
        'Must require at least one keyword'
      );
    }
  });

  it('rejects invalid result limits (negative or exceeding 100)', () => {
    const zeroLimit = {
      userId: 1,
      name: 'Zero Limit',
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      keywords: ['web developer'],
      resultLimit: 0,
    };
    assert.equal(OpportunitySearchProfileSchema.safeParse(zeroLimit).success, false);

    const excessiveLimit = {
      userId: 1,
      name: 'Excessive Limit',
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      keywords: ['web developer'],
      resultLimit: 500,
    };
    assert.equal(OpportunitySearchProfileSchema.safeParse(excessiveLimit).success, false);

    const validLimit = {
      userId: 1,
      name: 'Valid Limit',
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      keywords: ['web developer'],
      resultLimit: 50,
    };
    assert.equal(OpportunitySearchProfileSchema.safeParse(validLimit).success, true);
  });

  it('validates publication window and email requirement policies', () => {
    const valid = OpportunitySearchProfileSchema.safeParse({
      userId: 42,
      tenantId: 'workspace-9',
      name: 'Custom Policy Profile',
      category: OpportunityCategoryEnum.PROJECT_REQUEST,
      keywords: ['frontend'],
      publicationWindow: PublicationWindowEnum.PAST_24_HOURS,
      emailPolicy: EmailRequirementPolicyEnum.REQUIRE_CORPORATE_ONLY,
    });

    assert.ok(valid.success);
    if (valid.success) {
      assert.equal(valid.data.publicationWindow, 'PAST_24_HOURS');
      assert.equal(valid.data.emailPolicy, 'REQUIRE_CORPORATE_ONLY');
    }
  });
});
