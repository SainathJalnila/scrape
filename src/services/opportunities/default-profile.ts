/**
 * Default Search Profile Example for Extractly Opportunities Engine
 *
 * Provides a validated, user-configurable template profile.
 * Defaults to disabled (isEnabled: false) until explicitly reviewed and enabled by the user.
 */

import {
  OpportunityCategoryEnum,
  PublicationWindowEnum,
  EmailRequirementPolicyEnum,
  OpportunitySearchProfileSchema,
  OpportunitySearchProfileInput,
} from '@/contracts/opportunity-contract';

export function createDefaultOpportunityProfile(
  userId = 1,
  tenantId = 'default'
): OpportunitySearchProfileInput {
  const profileCandidate = {
    userId,
    tenantId,
    name: 'Website Development Projects — India',
    category: OpportunityCategoryEnum.PROJECT_REQUEST,
    keywords: ['website developer', 'React', 'Node.js', 'web development'],
    negativeKeywords: ['unpaid', 'tutor', 'intern', 'equity only', 'homework'],
    location: 'India',
    publicationWindow: PublicationWindowEnum.PAST_24_HOURS,
    activeIntentRules: {
      minConfidenceScore: 0.7,
      requiredTriggerKeywords: ['looking for', 'need a developer', 'rfp', 'build', 'website'],
      negativeKeywords: ['tutorial', 'hire me', 'available for hire', 'course'],
      excludeAgencies: false,
    },
    emailPolicy: EmailRequirementPolicyEnum.REQUIRE_ANY_VALID,
    resultLimit: 25,
    isEnabled: false, // Must remain false until explicitly enabled by user
    sources: ['HACKER_NEWS', 'ARBEITNOW'],
  };

  // Validate strictly against Zod contract schema
  return OpportunitySearchProfileSchema.parse(profileCandidate);
}
