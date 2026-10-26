/**
 * Unit Tests: Opportunity Email Qualification Service
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EmailQualificationStatusEnum,
  EmailRequirementPolicyEnum,
} from '../../../src/contracts/opportunity-contract';
import {
  OpportunityEmailQualificationService,
  IDnsMxResolver,
} from '../../../src/services/opportunities/opportunity-email-qualification.service';

/**
 * Deterministic Mock DNS Resolver to guarantee zero real network/DNS lookups
 */
class MockDnsResolver implements IDnsMxResolver {
  private records: Map<string, string[]>;

  constructor(records: Record<string, string[]> = {}) {
    this.records = new Map(Object.entries(records));
  }

  public async resolveMx(domain: string): Promise<string[]> {
    if (domain === 'timeout.example.com') {
      throw new Error('ETIMEDOUT: DNS resolution timed out');
    }
    return this.records.get(domain) || [];
  }
}

describe('Opportunities: Email Qualification Service', () => {
  const mockResolver = new MockDnsResolver({
    'example.com': ['mail.example.com', 'alt.mail.example.com'],
    'corporate-client.org': ['mx1.corporate-client.org'],
    'gmail.com': ['gmail-smtp-in.l.google.com'],
  });

  const emailService = new OpportunityEmailQualificationService(mockResolver);

  it('extracts verbatim email from source text and structured field with audit snippet', async () => {
    const text = 'Please send all proposals to rfp-rfp@example.com before the end of the week.';
    const result = await emailService.qualifyOpportunityEmail(
      text,
      null,
      'https://example.com/item/1',
      EmailRequirementPolicyEnum.REQUIRE_ANY_VALID
    );

    assert.equal(result.hasQualifyingEmail, true);
    assert.equal(result.email, 'rfp-rfp@example.com');
    assert.equal(result.status, EmailQualificationStatusEnum.VERIFIED_CORPORATE);
    assert.ok(result.evidence);
    assert.equal(result.evidence?.extractionMethod, 'VERBATIM_SOURCE_REGEX');
    assert.ok(result.evidence?.snippet.includes('rfp-rfp@example.com'));
    assert.equal(result.evidence?.mxStatus, 'CONFIRMED');
    assert.deepEqual(result.evidence?.mxHosts, ['mail.example.com', 'alt.mail.example.com']);
  });

  it('strictly rejects synthesized or guessed email addresses', async () => {
    // If text only mentions a company and name but no verbatim email:
    const text = 'John Doe at Acme Corp is looking for a developer.';
    const result = await emailService.qualifyOpportunityEmail(
      text,
      null,
      'https://example.com/posts/10',
      EmailRequirementPolicyEnum.REQUIRE_ANY_VALID
    );

    assert.equal(result.hasQualifyingEmail, false);
    assert.equal(result.email, null);
    assert.equal(result.evidence, null);
    assert.equal(result.status, EmailQualificationStatusEnum.NOT_PROVIDED);
    assert.ok(
      result.exclusionReason?.includes('no email was present in source text'),
      'Must state no email was present rather than guessing john.doe@acme.com'
    );
  });

  it('distinguishes syntax validity from domain MX status', async () => {
    // Domain has valid syntax, but domain has no MX records
    const text = 'Inquiries to valid-syntax@domain-with-no-mx.example';
    const result = await emailService.qualifyOpportunityEmail(
      text,
      null,
      'https://example.com/1',
      EmailRequirementPolicyEnum.REQUIRE_ANY_VALID
    );

    assert.equal(result.hasQualifyingEmail, false);
    assert.equal(result.status, EmailQualificationStatusEnum.REJECTED_NO_MX_ROUTE);
    assert.ok(result.exclusionReason?.includes('has no active MX DNS records'));
  });

  it('verifies that MX confirmation is routing readiness, not mailbox verification', async () => {
    const text = 'Contact lead: hello@corporate-client.org for contract details.';
    const result = await emailService.qualifyOpportunityEmail(
      text,
      null,
      'https://corporate-client.org/rfp',
      EmailRequirementPolicyEnum.REQUIRE_ANY_VALID
    );

    assert.equal(result.hasQualifyingEmail, true);
    assert.ok(result.evidence);
    assert.equal(result.evidence?.mxStatus, 'CONFIRMED');
    // Important: Evidence records mxStatus as CONFIRMED routing, not mailbox existence
    assert.equal(result.evidence?.extractionMethod, 'VERBATIM_SOURCE_REGEX');
  });

  it('rejects disposable and temporary email domains', async () => {
    const text = 'Send questions to anonymous-rfp@mailinator.com immediately.';
    const result = await emailService.qualifyOpportunityEmail(
      text,
      null,
      'https://example.com/2',
      EmailRequirementPolicyEnum.REQUIRE_ANY_VALID
    );

    assert.equal(result.hasQualifyingEmail, false);
    assert.equal(result.status, EmailQualificationStatusEnum.REJECTED_DISPOSABLE_DOMAIN);
    assert.ok(result.exclusionReason?.includes('disposable or temporary'));
  });

  it('rejects free generic consumer emails when corporate only is required', async () => {
    const text = 'Freelance project inquiry: acme.founder@gmail.com';
    const result = await emailService.qualifyOpportunityEmail(
      text,
      null,
      'https://example.com/3',
      EmailRequirementPolicyEnum.REQUIRE_CORPORATE_ONLY
    );

    assert.equal(result.hasQualifyingEmail, false);
    assert.equal(result.status, EmailQualificationStatusEnum.REJECTED_GENERIC_PROVIDER);
    assert.ok(result.exclusionReason?.includes('generic consumer email provider'));
  });

  it('rejects malformed syntax like dev@@broken..example.com', async () => {
    const text = 'Email dev@@broken..example.com for questions.';
    const result = await emailService.qualifyOpportunityEmail(
      text,
      null,
      'https://example.com/4',
      EmailRequirementPolicyEnum.REQUIRE_ANY_VALID
    );

    assert.equal(result.hasQualifyingEmail, false);
    assert.ok(
      result.status === EmailQualificationStatusEnum.REJECTED_INVALID_SYNTAX ||
        result.status === EmailQualificationStatusEnum.NOT_PROVIDED
    );
  });

  it('respects tenant blocklist entries', async () => {
    const blocklist = new Set(['blocked-user@example.com']);
    const text = 'Inquire at blocked-user@example.com';
    const result = await emailService.qualifyOpportunityEmail(
      text,
      null,
      'https://example.com/5',
      EmailRequirementPolicyEnum.REQUIRE_ANY_VALID,
      { tenantBlocklist: blocklist }
    );

    assert.equal(result.hasQualifyingEmail, false);
    assert.equal(result.status, EmailQualificationStatusEnum.REJECTED_OPTED_OUT);
    assert.ok(result.exclusionReason?.includes('matches tenant blocklist'));
  });
});
