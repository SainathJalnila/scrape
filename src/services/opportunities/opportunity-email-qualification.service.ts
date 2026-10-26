/**
 * Opportunity Email Qualification Service
 *
 * Enforces strict anti-hallucination rules:
 * - Only extracts emails present verbatim in source text or structured source fields.
 * - Never guesses, constructs, or infers email addresses.
 * - Strictly distinguishes syntax validity, MX routing readiness, and actual mailbox status.
 * - MX confirmation is NEVER claimed to be proof that a specific mailbox exists.
 * - Injectable DNS resolver prevents live DNS queries during automated tests.
 */

import * as dns from 'node:dns/promises';
import {
  EmailEvidence,
  EmailQualificationStatusEnum,
  EmailRequirementPolicyEnum,
  EmailRequirementPolicy,
  EmailQualificationStatus,
} from '@/contracts/opportunity-contract';

// Free consumer email providers
export const FREE_CONSUMER_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'ymail.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'aol.com',
  'zoho.com',
  'protonmail.com',
  'proton.me',
  'mail.com',
  'gmx.com',
  'yandex.com',
]);

// Known disposable / temporary email domains
export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'guerrillamail.com',
  '10minutemail.com',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
  'dispostable.com',
  'getairmail.com',
  'temp-mail.org',
  'fakeinbox.com',
]);

// Strict RFC 5322-compliant verbatim email regex pattern
const VERBATIM_EMAIL_REGEX =
  /\b[A-Za-z0-9](?:[A-Za-z0-9._%+-]{0,62}[A-Za-z0-9])?@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z]{2,})+\b/g;

export interface IDnsMxResolver {
  resolveMx(domain: string): Promise<string[]>;
}

export class DefaultDnsMxResolver implements IDnsMxResolver {
  public async resolveMx(domain: string): Promise<string[]> {
    try {
      const records = await dns.resolveMx(domain);
      return records
        .sort((a, b) => a.priority - b.priority)
        .map((r) => r.exchange.toLowerCase());
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'ENOTFOUND' || code === 'ENODATA') {
        return [];
      }
      throw err;
    }
  }
}

export interface EmailQualificationOptions {
  dnsResolver?: IDnsMxResolver;
  skipDnsCheck?: boolean;
  tenantBlocklist?: Set<string>;
}

export interface EmailQualificationResult {
  hasQualifyingEmail: boolean;
  email: string | null;
  evidence: EmailEvidence | null;
  status: EmailQualificationStatus;
  exclusionReason: string | null;
}

export class OpportunityEmailQualificationService {
  private dnsResolver: IDnsMxResolver;

  constructor(dnsResolver?: IDnsMxResolver) {
    this.dnsResolver = dnsResolver || new DefaultDnsMxResolver();
  }

  /**
   * Sets custom DNS resolver (useful for mocking in unit tests)
   */
  public setDnsResolver(resolver: IDnsMxResolver): void {
    this.dnsResolver = resolver;
  }

  /**
   * Normalizes an email address safely without altering content
   */
  public normalizeEmail(rawEmail?: string | null): string {
    if (!rawEmail || typeof rawEmail !== 'string') return '';
    return rawEmail.trim().toLowerCase();
  }

  /**
   * Validates email syntax strictly:
   * - No double dots (..)
   * - No trailing/leading dots in local part
   * - Valid domain and TLD (min 2 characters)
   */
  public isValidSyntax(email: string): boolean {
    if (!email || email.length > 254) return false;
    if (email.includes('..') || email.includes('@@')) return false;

    const parts = email.split('@');
    if (parts.length !== 2) return false;

    const [local, domain] = parts;
    if (!local || !domain) return false;
    if (local.startsWith('.') || local.endsWith('.')) return false;
    if (domain.startsWith('.') || domain.endsWith('.')) return false;

    // Domain must have at least one dot and valid TLD
    const domainParts = domain.split('.');
    if (domainParts.length < 2) return false;
    const tld = domainParts[domainParts.length - 1];
    if (tld.length < 2 || !/^[A-Za-z]+$/.test(tld)) return false;

    // Ensure entire string matches standard email regex
    const regex =
      /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
    return regex.test(email);
  }

  /**
   * Extracts verbatim emails from source text and structured fields with context snippets
   */
  public extractVerbatimEmails(
    text: string,
    structuredEmail?: string | null
  ): Array<{ email: string; snippet: string; sourceLocation: 'POST_BODY' | 'STRUCTURED_FIELD' }> {
    const results: Array<{
      email: string;
      snippet: string;
      sourceLocation: 'POST_BODY' | 'STRUCTURED_FIELD';
    }> = [];
    const seen = new Set<string>();

    // 1. Check structured field if provided
    if (structuredEmail && typeof structuredEmail === 'string' && structuredEmail.trim()) {
      const norm = structuredEmail.trim().toLowerCase();
      seen.add(norm);
      results.push({
        email: norm,
        snippet: `[STRUCTURED_FIELD] ${norm}`,
        sourceLocation: 'STRUCTURED_FIELD',
      });
    }

    // 2. Extract verbatim from text using regex
    if (text && typeof text === 'string') {
      const matches = Array.from(text.matchAll(VERBATIM_EMAIL_REGEX));
      for (const m of matches) {
        const rawEmail = m[0];
        const norm = rawEmail.toLowerCase();
        if (!seen.has(norm)) {
          seen.add(norm);

          // Extract up to 40 chars before and after for audit evidence
          const matchIndex = m.index ?? 0;
          const start = Math.max(0, matchIndex - 35);
          const end = Math.min(text.length, matchIndex + rawEmail.length + 35);
          const snippet = text.slice(start, end).replace(/\s+/g, ' ').trim();

          results.push({
            email: norm,
            snippet,
            sourceLocation: 'POST_BODY',
          });
        }
      }
    }

    return results;
  }

  /**
   * Qualifies extracted email against syntax, disposable lists, corporate policy, and MX routing
   */
  public async qualifyOpportunityEmail(
    sourceText: string,
    sourceProvidedEmail: string | null | undefined,
    canonicalUrl: string,
    policy: EmailRequirementPolicy,
    options?: EmailQualificationOptions
  ): Promise<EmailQualificationResult> {
    const resolver = options?.dnsResolver || this.dnsResolver;
    const extracted = this.extractVerbatimEmails(sourceText, sourceProvidedEmail);

    // If no email was found verbatim in the source
    if (extracted.length === 0) {
      const isExcluded = policy !== EmailRequirementPolicyEnum.OPTIONAL;
      return {
        hasQualifyingEmail: false,
        email: null,
        evidence: null,
        status: EmailQualificationStatusEnum.NOT_PROVIDED,
        exclusionReason: isExcluded
          ? 'Profile requires a qualifying email, but no email was present in source text.'
          : null,
      };
    }

    // Evaluate each extracted email candidate in order
    for (const item of extracted) {
      const email = item.email;
      const domain = email.split('@')[1] || '';
      const isSyntaxValid = this.isValidSyntax(email);

      // 1. Syntax Check
      if (!isSyntaxValid) {
        continue; // Try next candidate or record invalid
      }

      // 2. Tenant Blocklist Check
      if (options?.tenantBlocklist && options.tenantBlocklist.has(email)) {
        return {
          hasQualifyingEmail: false,
          email,
          evidence: null,
          status: EmailQualificationStatusEnum.REJECTED_OPTED_OUT,
          exclusionReason: `Email address '${email}' matches tenant blocklist or previous opt-out.`,
        };
      }

      // 3. Disposable Domain Check
      const isDisposable = DISPOSABLE_EMAIL_DOMAINS.has(domain);
      if (isDisposable) {
        return {
          hasQualifyingEmail: false,
          email,
          evidence: null,
          status: EmailQualificationStatusEnum.REJECTED_DISPOSABLE_DOMAIN,
          exclusionReason: `Domain '${domain}' is a recognized disposable or temporary email provider.`,
        };
      }

      // 4. Free Consumer vs Corporate Classification
      const isConsumer = FREE_CONSUMER_DOMAINS.has(domain);
      const domainType = isConsumer ? 'FREE_CONSUMER' : 'CORPORATE';

      if (policy === EmailRequirementPolicyEnum.REQUIRE_CORPORATE_ONLY && isConsumer) {
        return {
          hasQualifyingEmail: false,
          email,
          evidence: null,
          status: EmailQualificationStatusEnum.REJECTED_GENERIC_PROVIDER,
          exclusionReason: `Domain '${domain}' is a generic consumer email provider; corporate domain required by profile.`,
        };
      }

      // 5. DNS MX Record Verification
      let mxStatus: 'NOT_CHECKED' | 'CONFIRMED' | 'NO_MX_RECORDS' | 'DNS_TIMEOUT' | 'DNS_ERROR' =
        'NOT_CHECKED';
      let mxHosts: string[] = [];

      if (!options?.skipDnsCheck) {
        try {
          mxHosts = await resolver.resolveMx(domain);
          if (mxHosts.length > 0) {
            mxStatus = 'CONFIRMED';
          } else {
            mxStatus = 'NO_MX_RECORDS';
          }
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : String(err);
          if (errMsg.toLowerCase().includes('timeout') || errMsg.toLowerCase().includes('etimedout')) {
            mxStatus = 'DNS_TIMEOUT';
          } else {
            mxStatus = 'DNS_ERROR';
          }
        }
      }

      // If MX check was performed and yielded no mail servers
      if (mxStatus === 'NO_MX_RECORDS') {
        return {
          hasQualifyingEmail: false,
          email,
          evidence: null,
          status: EmailQualificationStatusEnum.REJECTED_NO_MX_ROUTE,
          exclusionReason: `Domain '${domain}' has no active MX DNS records and cannot receive mail.`,
        };
      }

      // Candidate passed qualification!
      const qualStatus =
        domainType === 'CORPORATE'
          ? EmailQualificationStatusEnum.VERIFIED_CORPORATE
          : EmailQualificationStatusEnum.VERIFIED_CONSUMER;

      const evidence: EmailEvidence = {
        rawEmail: email,
        normalizedEmail: email,
        snippet: item.snippet,
        sourceLocation: item.sourceLocation,
        sourceUrl: canonicalUrl,
        extractionMethod: 'VERBATIM_SOURCE_REGEX',
        extractedAt: new Date().toISOString(),
        domain,
        domainType,
        syntaxValid: true,
        mxStatus,
        mxHosts,
        isDisposable: false,
        isBlocked: false,
        qualificationStatus: qualStatus,
        exclusionReason: null,
      };

      return {
        hasQualifyingEmail: true,
        email,
        evidence,
        status: qualStatus,
        exclusionReason: null,
      };
    }

    // If all candidates had invalid syntax
    return {
      hasQualifyingEmail: false,
      email: extracted[0].email,
      evidence: null,
      status: EmailQualificationStatusEnum.REJECTED_INVALID_SYNTAX,
      exclusionReason: `Extracted email address '${extracted[0].email}' failed RFC syntax validation.`,
    };
  }
}

export const opportunityEmailQualificationService = new OpportunityEmailQualificationService();
