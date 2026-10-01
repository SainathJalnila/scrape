/**
 * P5.4 — Deduplication & Lead Eligibility Service
 *
 * Cleans the discovered dataset from P5.3, detects exact and cross-source duplicates,
 * validates data integrity, checks previous contact history, opt-outs, and blocklists,
 * verifies WhatsApp contactability, and safely hands off eligible records to P5.5.
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { normalizePhoneNumberSync } from '@/lib/phone-normalizer';
import { generateFingerprint, generateSlug } from '@/lib/import-utils';
import { pipelineRunService } from './pipeline-run.service';
import {
  DeduplicationExecutionParams,
  DeduplicationHandoffPayload,
  DeduplicationMetrics,
  EligibilityReasonCode,
  EligibilityStatus,
  NormalizedBusinessRecord,
  RecordEligibilityResult,
} from '@/contracts/deduplication-contract';
import type { Business } from '@/generated/client';

export interface TenantBlocklistEntry {
  phones: Set<string>;
  emails: Set<string>;
  domains: Set<string>;
}

// In-memory tenant blocklist / opt-out registry
const tenantBlocklistRegistry = new Map<string, TenantBlocklistEntry>();

export class DeduplicationService {
  /**
   * Registers blocked or opted-out identifiers for a specific tenant.
   */
  public registerBlocklist(
    tenantId: string,
    entries: { phones?: string[]; emails?: string[]; domains?: string[] }
  ): void {
    const validatedTenant = pipelineRunService.validateTenant(tenantId);
    let current = tenantBlocklistRegistry.get(validatedTenant);
    if (!current) {
      current = { phones: new Set(), emails: new Set(), domains: new Set() };
      tenantBlocklistRegistry.set(validatedTenant, current);
    }
    if (entries.phones) {
      entries.phones.forEach((p) => {
        const norm = normalizePhoneNumberSync(p) || p.replace(/\D/g, '');
        if (norm) current?.phones.add(norm);
      });
    }
    if (entries.emails) {
      entries.emails.forEach((e) => {
        const norm = e.trim().toLowerCase();
        if (norm) current?.emails.add(norm);
      });
    }
    if (entries.domains) {
      entries.domains.forEach((d) => {
        const norm = this.extractCanonicalDomain(d);
        if (norm) current?.domains.add(norm);
      });
    }
  }

  /**
   * Resets tenant blocklist (primarily for testing).
   */
  public resetTenantBlocklists(): void {
    tenantBlocklistRegistry.clear();
  }

  /**
   * Normalizes a business name for comparison without destroying the original.
   */
  public normalizeBusinessName(name: string): string {
    if (!name || typeof name !== 'string') return '';
    return name
      .toLowerCase()
      .trim()
      .replace(/\b(inc|ltd|corp|co|limited|corporation|llc|plc)\b/g, '')
      .replace(/[^a-z0-9\s]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Normalizes phone number to strict E.164.
   */
  public normalizePhone(
    phone?: string | null,
    context?: { city?: string | null; country?: string | null }
  ): string {
    if (!phone || typeof phone !== 'string' || !phone.trim()) return '';
    return normalizePhoneNumberSync(phone.trim(), {
      city: context?.city || undefined,
      country: context?.country || undefined,
    });
  }

  /**
   * Validates if a normalized phone number is valid E.164.
   */
  public isValidPhone(phone?: string | null): boolean {
    if (!phone) return false;
    const digits = phone.replace(/[^\d+]/g, '');
    // Standard international format starts with + and has 10-15 digits
    return /^\+\d{10,15}$/.test(digits);
  }

  /**
   * Normalizes email address.
   */
  public normalizeEmail(email?: string | null): string {
    if (!email || typeof email !== 'string') return '';
    return email.trim().toLowerCase();
  }

  /**
   * Validates email syntax.
   */
  public isValidEmail(email?: string | null): boolean {
    if (!email) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  /**
   * Extracts canonical domain from website URL, distinguishing subdomains if relevant.
   */
  public extractCanonicalDomain(website?: string | null): string {
    if (!website || typeof website !== 'string') return '';
    let cleaned = website.trim().toLowerCase();
    if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
      cleaned = 'https://' + cleaned;
    }
    try {
      const parsed = new URL(cleaned);
      let host = parsed.hostname.toLowerCase();
      if (host.startsWith('www.')) {
        host = host.slice(4);
      }
      return host;
    } catch {
      return '';
    }
  }

  /**
   * Normalizes city or location string.
   */
  public normalizeLocation(location?: string | null): string {
    if (!location || typeof location !== 'string') return '';
    return location.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ');
  }

  /**
   * Normalizes address string.
   */
  public normalizeAddress(address?: string | null): string {
    if (!address || typeof address !== 'string') return '';
    return address.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ');
  }

  /**
   * Checks whether a phone, email, or domain is on the tenant blocklist / opt-out list.
   */
  public isTenantBlocked(
    tenantId: string,
    phone?: string | null,
    email?: string | null,
    domain?: string | null
  ): boolean {
    const list = tenantBlocklistRegistry.get(tenantId);
    if (!list) return false;
    if (phone && list.phones.has(phone)) return true;
    if (email && list.emails.has(email)) return true;
    if (domain && list.domains.has(domain)) return true;
    return false;
  }

  /**
   * Merges fields from a duplicate business record into the canonical record.
   * Safe merge: Never overwrite non-empty reliable data with empty/null values.
   */
  public mergeCanonicalRecord(
    canonical: NormalizedBusinessRecord,
    incoming: NormalizedBusinessRecord
  ): NormalizedBusinessRecord {
    // Merge phone if canonical is missing phone
    if (!canonical.normalizedPhone && incoming.normalizedPhone) {
      canonical.normalizedPhone = incoming.normalizedPhone;
      canonical.originalPhone = incoming.originalPhone;
    }

    // Merge email if canonical is missing email
    if (!canonical.normalizedEmail && incoming.normalizedEmail) {
      canonical.normalizedEmail = incoming.normalizedEmail;
      canonical.originalEmail = incoming.originalEmail;
    }

    // Merge website if canonical is missing website
    if (!canonical.canonicalDomain && incoming.canonicalDomain) {
      canonical.canonicalDomain = incoming.canonicalDomain;
      canonical.originalWebsite = incoming.originalWebsite;
    }

    // Merge address / city
    if (!canonical.originalAddress && incoming.originalAddress) {
      canonical.originalAddress = incoming.originalAddress;
      canonical.normalizedAddress = incoming.normalizedAddress;
    }
    if (!canonical.city && incoming.city) {
      canonical.city = incoming.city;
      canonical.normalizedCity = incoming.normalizedCity;
    }

    // Merge rating / reviews if incoming has higher review count
    if (
      incoming.reviewCount &&
      (!canonical.reviewCount || incoming.reviewCount > canonical.reviewCount)
    ) {
      canonical.reviewCount = incoming.reviewCount;
      canonical.rating = incoming.rating || canonical.rating;
    }

    // Merge sources & sourceUrls
    for (const src of incoming.sources) {
      if (!canonical.sources.includes(src)) {
        canonical.sources.push(src);
      }
    }
    for (const url of incoming.sourceUrls) {
      if (url && !canonical.sourceUrls.includes(url)) {
        canonical.sourceUrls.push(url);
      }
    }

    return canonical;
  }

  /**
   * Main entrypoint for P5.4: Deduplication & Lead Eligibility.
   */
  public async executeDeduplication(
    params: DeduplicationExecutionParams
  ): Promise<DeduplicationHandoffPayload> {
    const validatedTenant = pipelineRunService.validateTenant(params.tenantId);
    const userId = params.userId || 1;
    const target = params.target || 10;
    const requireWhatsApp = params.requireWhatsAppContactable ?? true;

    logger.info(
      'DEDUPLICATION_STARTED',
      `Starting P5.4 Deduplication for run ${params.pipelineRunId}, tenant ${validatedTenant}`,
      {
        tenantId: validatedTenant,
        pipelineRunId: params.pipelineRunId,
        runDate: params.runDate,
        target,
      }
    );

    // Initial metrics counters
    const metrics: DeduplicationMetrics = {
      recordsReceived: 0,
      uniqueRecords: 0,
      duplicates: 0,
      invalid: 0,
      alreadyProcessed: 0,
      alreadyContacted: 0,
      optedOut: 0,
      blocked: 0,
      notContactable: 0,
      eligible: 0,
    };

    // 1. Load Raw Candidate Records
    let candidatesToProcess: NormalizedBusinessRecord[] = [];

    if (params.rawBusinesses && params.rawBusinesses.length > 0) {
      // In-memory records passed directly (e.g. unit tests or streaming)
      candidatesToProcess = params.rawBusinesses;
    } else {
      // Load from database: records matching candidate IDs or linked to this pipeline run's scrape jobs
      const dbQuery: {
        userId: number;
        id?: { in: number[] };
        jobId?: { startsWith: string };
      } = {
        userId,
      };

      if (params.candidateBusinessIds && params.candidateBusinessIds.length > 0) {
        dbQuery.id = { in: params.candidateBusinessIds };
      } else {
        dbQuery.jobId = { startsWith: params.pipelineRunId };
      }

      const rawDbBusinesses: Business[] = await prisma.business.findMany({
        where: dbQuery,
        orderBy: { id: 'asc' },
      });

      candidatesToProcess = rawDbBusinesses.map((b) => {
        const normPhone = this.normalizePhone(b.phone, { city: b.city, country: b.country });
        const normEmail = this.normalizeEmail(b.email);
        const domain = this.extractCanonicalDomain(b.website);
        return {
          id: b.id,
          jobId: b.jobId,
          originalName: b.name,
          normalizedName: this.normalizeBusinessName(b.name),
          originalPhone: b.phone,
          normalizedPhone: normPhone,
          originalEmail: b.email,
          normalizedEmail: normEmail,
          originalWebsite: b.website,
          canonicalDomain: domain,
          originalAddress: b.address,
          normalizedAddress: this.normalizeAddress(b.address),
          city: b.city,
          normalizedCity: this.normalizeLocation(b.city),
          category: b.category,
          location: b.location,
          source: b.source || 'UNKNOWN',
          sourceUrl: b.sourceUrl,
          rating: b.rating,
          reviewCount: b.reviewCount,
          fingerprint: b.fingerprint || generateFingerprint(b.name, b.phone, b.address),
          sources: b.source ? [b.source] : ['UNKNOWN'],
          sourceUrls: b.sourceUrl ? [b.sourceUrl] : [],
        };
      });
    }

    metrics.recordsReceived = candidatesToProcess.length;

    // 2. Fetch Existing Database History for this Tenant / User
    // To check previously contacted businesses, past campaigns, and existing records
    const existingBusinesses = await prisma.business.findMany({
      where: {
        userId,
        // Exclude current run's newly created candidate records if they are already in DB
        ...(candidatesToProcess.some((c) => c.id) && {
          id: { notIn: candidatesToProcess.map((c) => c.id).filter((id): id is number => Boolean(id)) },
        }),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        website: true,
        fingerprint: true,
        status: true,
        leadStatus: true,
        lifecycleStatus: true,
        messageSent: true,
        lastMessageAt: true,
      },
    });

    // Build lookup maps for existing database records
    const existingByPhone = new Map<string, typeof existingBusinesses[0]>();
    const existingByEmail = new Map<string, typeof existingBusinesses[0]>();
    const existingByDomain = new Map<string, typeof existingBusinesses[0]>();
    const existingByFingerprint = new Map<string, typeof existingBusinesses[0]>();

    for (const eb of existingBusinesses) {
      if (eb.phone) {
        const norm = this.normalizePhone(eb.phone);
        if (norm) existingByPhone.set(norm, eb);
      }
      if (eb.email) {
        const norm = this.normalizeEmail(eb.email);
        if (norm) existingByEmail.set(norm, eb);
      }
      if (eb.website) {
        const domain = this.extractCanonicalDomain(eb.website);
        if (domain) existingByDomain.set(domain, eb);
      }
      if (eb.fingerprint) {
        existingByFingerprint.set(eb.fingerprint, eb);
      }
    }

    // 3. Process records with In-Memory Canonical Tracking
    const results: RecordEligibilityResult[] = [];
    const eligibleBusinessIds: number[] = [];

    // Track active canonical records within this run
    const canonicalList: NormalizedBusinessRecord[] = [];
    const canonicalByPhone = new Map<string, NormalizedBusinessRecord>();
    const canonicalByEmail = new Map<string, NormalizedBusinessRecord>();
    const canonicalByDomainName = new Map<string, NormalizedBusinessRecord>(); // domain + normName
    const canonicalByFingerprint = new Map<string, NormalizedBusinessRecord>();

    for (const record of candidatesToProcess) {
      // Auto-populate normalized helper fields if missing from candidate
      if (!record.normalizedName && record.originalName) {
        record.normalizedName = this.normalizeBusinessName(record.originalName);
      }
      if (!record.normalizedPhone && record.originalPhone) {
        record.normalizedPhone = this.normalizePhone(record.originalPhone, { city: record.city });
      }
      if (!record.normalizedEmail && record.originalEmail) {
        record.normalizedEmail = this.normalizeEmail(record.originalEmail);
      }
      if (!record.canonicalDomain && record.originalWebsite) {
        record.canonicalDomain = this.extractCanonicalDomain(record.originalWebsite);
      }

      // Step A: Basic Identity Validation
      if (!record.originalName || !record.normalizedName) {
        metrics.invalid++;
        results.push({
          recordId: record.id,
          businessName: record.originalName || 'UNKNOWN',
          eligible: false,
          whatsappContactable: false,
          status: EligibilityStatus.INVALID,
          reasonCode: EligibilityReasonCode.MISSING_BUSINESS_NAME,
          reasonDetails: 'Business name is missing or empty.',
          isDuplicate: false,
          sources: record.sources,
        });
        continue;
      }

      // Step B: Phone Validation & Contactability Check
      const hasPhone = Boolean(record.originalPhone && record.originalPhone.trim());
      const validPhone = hasPhone && this.isValidPhone(record.normalizedPhone);

      if (hasPhone && !validPhone) {
        metrics.invalid++;
        results.push({
          recordId: record.id,
          businessName: record.originalName,
          eligible: false,
          whatsappContactable: false,
          status: EligibilityStatus.INVALID,
          reasonCode: EligibilityReasonCode.INVALID_PHONE,
          reasonDetails: `Phone number '${record.originalPhone}' cannot be normalized to valid E.164.`,
          isDuplicate: false,
          sources: record.sources,
        });
        continue;
      }

      // Step C: Email Validation if present
      if (record.originalEmail && !this.isValidEmail(record.normalizedEmail)) {
        metrics.invalid++;
        results.push({
          recordId: record.id,
          businessName: record.originalName,
          eligible: false,
          whatsappContactable: validPhone,
          status: EligibilityStatus.INVALID,
          reasonCode: EligibilityReasonCode.INVALID_EMAIL,
          reasonDetails: `Email '${record.originalEmail}' is malformed.`,
          isDuplicate: false,
          sources: record.sources,
        });
        continue;
      }

      // Step D: Tenant Blocklist / Opt-out check
      const isBlocked = this.isTenantBlocked(
        validatedTenant,
        record.normalizedPhone,
        record.normalizedEmail,
        record.canonicalDomain
      );
      if (isBlocked) {
        metrics.blocked++;
        results.push({
          recordId: record.id,
          businessName: record.originalName,
          eligible: false,
          whatsappContactable: validPhone,
          status: EligibilityStatus.BLOCKED,
          reasonCode: EligibilityReasonCode.BLOCKED,
          reasonDetails: 'Record matched tenant blocklist entry.',
          isDuplicate: false,
          sources: record.sources,
        });
        continue;
      }

      // Step E: Check Against Historical Database Records (Existing Businesses)
      const existingMatch =
        (record.normalizedPhone ? existingByPhone.get(record.normalizedPhone) : null) ||
        (record.normalizedEmail ? existingByEmail.get(record.normalizedEmail) : null) ||
        (record.fingerprint ? existingByFingerprint.get(record.fingerprint) : null);

      if (existingMatch) {
        // Check if already contacted or opted out historically
        if (
          existingMatch.messageSent ||
          existingMatch.lastMessageAt ||
          existingMatch.leadStatus === 'CONTACTED' ||
          existingMatch.leadStatus === 'REPLIED' ||
          existingMatch.leadStatus === 'PROPOSAL' ||
          existingMatch.leadStatus === 'NEGOTIATION' ||
          existingMatch.leadStatus === 'WON'
        ) {
          metrics.alreadyContacted++;
          results.push({
            recordId: record.id,
            businessName: record.originalName,
            canonicalBusinessId: existingMatch.id,
            eligible: false,
            whatsappContactable: validPhone,
            status: EligibilityStatus.ALREADY_CONTACTED,
            reasonCode: EligibilityReasonCode.ALREADY_CONTACTED,
            reasonDetails: `Business #${existingMatch.id} was already contacted in previous campaign.`,
            isDuplicate: true,
            duplicateOfId: existingMatch.id,
            sources: record.sources,
          });
          continue;
        }

        if (existingMatch.status === 'ARCHIVED') {
          metrics.blocked++;
          results.push({
            recordId: record.id,
            businessName: record.originalName,
            canonicalBusinessId: existingMatch.id,
            eligible: false,
            whatsappContactable: validPhone,
            status: EligibilityStatus.BLOCKED,
            reasonCode: EligibilityReasonCode.BLOCKED,
            reasonDetails: `Business #${existingMatch.id} is marked as ARCHIVED.`,
            isDuplicate: true,
            duplicateOfId: existingMatch.id,
            sources: record.sources,
          });
          continue;
        }

        if (existingMatch.leadStatus === 'LOST' || existingMatch.lifecycleStatus === 'LOST') {
          metrics.optedOut++;
          results.push({
            recordId: record.id,
            businessName: record.originalName,
            canonicalBusinessId: existingMatch.id,
            eligible: false,
            whatsappContactable: validPhone,
            status: EligibilityStatus.OPTED_OUT,
            reasonCode: EligibilityReasonCode.OPTED_OUT,
            reasonDetails: `Business #${existingMatch.id} previously opted out / marked LOST.`,
            isDuplicate: true,
            duplicateOfId: existingMatch.id,
            sources: record.sources,
          });
          continue;
        }

        // P5.13 Section 29: Business already exists in database -> Duplicate protection
        metrics.duplicates++;
        const dupReason =
          record.normalizedPhone && this.normalizePhone(existingMatch.phone) === record.normalizedPhone
            ? EligibilityReasonCode.EXACT_DUPLICATE_PHONE
            : record.normalizedEmail && this.normalizeEmail(existingMatch.email) === record.normalizedEmail
            ? EligibilityReasonCode.EXACT_DUPLICATE_EMAIL
            : EligibilityReasonCode.EXACT_DUPLICATE_FINGERPRINT;

        results.push({
          recordId: record.id,
          businessName: record.originalName,
          canonicalBusinessId: existingMatch.id,
          eligible: false,
          whatsappContactable: validPhone,
          status: EligibilityStatus.DUPLICATE,
          reasonCode: dupReason,
          reasonDetails: `Business #${existingMatch.id} already exists in database (${dupReason}).`,
          isDuplicate: true,
          duplicateOfId: existingMatch.id,
          sources: record.sources,
        });
        continue;
      }

      // Step F: In-Batch Exact & Cross-Source Duplicate Matching
      // Hierarchy:
      // 1. Exact phone match
      // 2. Exact email match
      // 3. Exact canonical domain + matching normalized name
      // 4. Exact fingerprint match
      let matchedCanonical: NormalizedBusinessRecord | null = null;
      let duplicateReason: EligibilityReasonCode = EligibilityReasonCode.EXACT_DUPLICATE_PHONE;

      if (record.normalizedPhone && canonicalByPhone.has(record.normalizedPhone)) {
        matchedCanonical = canonicalByPhone.get(record.normalizedPhone)!;
        duplicateReason = EligibilityReasonCode.EXACT_DUPLICATE_PHONE;
      } else if (record.normalizedEmail && canonicalByEmail.has(record.normalizedEmail)) {
        matchedCanonical = canonicalByEmail.get(record.normalizedEmail)!;
        duplicateReason = EligibilityReasonCode.EXACT_DUPLICATE_EMAIL;
      } else if (
        record.canonicalDomain &&
        canonicalByDomainName.has(`${record.canonicalDomain}_${record.normalizedName}`)
      ) {
        matchedCanonical = canonicalByDomainName.get(
          `${record.canonicalDomain}_${record.normalizedName}`
        )!;
        duplicateReason = EligibilityReasonCode.WEBSITE_MATCH_DUPLICATE;
      } else if (record.fingerprint && canonicalByFingerprint.has(record.fingerprint)) {
        matchedCanonical = canonicalByFingerprint.get(record.fingerprint)!;
        duplicateReason = EligibilityReasonCode.EXACT_DUPLICATE_FINGERPRINT;
      }

      if (matchedCanonical) {
        // Cross-source duplicate detected!
        metrics.duplicates++;
        const isCrossSource = !matchedCanonical.sources.includes(record.source);
        const reason = isCrossSource
          ? EligibilityReasonCode.CROSS_SOURCE_DUPLICATE
          : duplicateReason;

        // Safely merge fields into canonical record
        this.mergeCanonicalRecord(matchedCanonical, record);

        logger.info(
          'DUPLICATE_DETECTED',
          `Duplicate business detected: '${record.originalName}' matching canonical '${matchedCanonical.originalName}'`,
          {
            tenantId: validatedTenant,
            pipelineRunId: params.pipelineRunId,
            reason,
            recordId: record.id,
            canonicalId: matchedCanonical.id,
            isCrossSource,
          }
        );

        results.push({
          recordId: record.id,
          businessName: record.originalName,
          canonicalBusinessId: matchedCanonical.id,
          eligible: false,
          whatsappContactable: validPhone,
          status: EligibilityStatus.DUPLICATE,
          reasonCode: reason,
          reasonDetails: `Duplicate of canonical record '${matchedCanonical.originalName}' (${reason}).`,
          isDuplicate: true,
          duplicateOfId: matchedCanonical.id,
          sources: record.sources,
        });

        continue;
      }

      // Step G: Contactability requirement for WhatsApp outreach
      if (requireWhatsApp && !validPhone) {
        metrics.notContactable++;
        results.push({
          recordId: record.id,
          businessName: record.originalName,
          eligible: false,
          whatsappContactable: false,
          status: EligibilityStatus.NOT_CONTACTABLE,
          reasonCode: EligibilityReasonCode.NOT_CONTACTABLE,
          reasonDetails: 'Business has no valid phone number required for WhatsApp outreach.',
          isDuplicate: false,
          sources: record.sources,
        });
        // Preserved as unique non-contactable business, not deleted
        metrics.uniqueRecords++;
        continue;
      }

      // Step H: Record is UNIQUE and ELIGIBLE!
      metrics.uniqueRecords++;
      metrics.eligible++;

      canonicalList.push(record);
      if (record.normalizedPhone) {
        canonicalByPhone.set(record.normalizedPhone, record);
      }
      if (record.normalizedEmail) {
        canonicalByEmail.set(record.normalizedEmail, record);
      }
      if (record.canonicalDomain) {
        canonicalByDomainName.set(`${record.canonicalDomain}_${record.normalizedName}`, record);
      }
      if (record.fingerprint) {
        canonicalByFingerprint.set(record.fingerprint, record);
      }

      if (record.id) {
        eligibleBusinessIds.push(record.id);
      }

      results.push({
        recordId: record.id,
        businessName: record.originalName,
        canonicalBusinessId: record.id,
        eligible: true,
        whatsappContactable: validPhone,
        status: EligibilityStatus.ELIGIBLE,
        reasonCode: EligibilityReasonCode.ELIGIBLE,
        reasonDetails: 'Record is valid, unique, and eligible for analysis.',
        isDuplicate: false,
        sources: record.sources,
      });
    }

    // 4. Update Database State & Persist Merged Info If Running With DB Records
    if (eligibleBusinessIds.length > 0) {
      await prisma.business.updateMany({
        where: {
          id: { in: eligibleBusinessIds },
        },
        data: {
          status: 'LEAD',
          pipelineStage: 'BUSINESS',
          lifecycleStatus: 'DISCOVERED',
        },
      }).catch(() => null);
    }

    // 5. Build Final Deduplication Status
    let pipelineStatus: 'DEDUPLICATION_COMPLETED' | 'DEDUPLICATION_PARTIAL' | 'NO_ELIGIBLE_LEADS';
    if (metrics.eligible === 0) {
      pipelineStatus = 'NO_ELIGIBLE_LEADS';
      logger.warn(
        'NO_ELIGIBLE_LEADS',
        `No eligible leads found for run ${params.pipelineRunId} out of ${metrics.recordsReceived} records`,
        {
          tenantId: validatedTenant,
          pipelineRunId: params.pipelineRunId,
          metrics,
        }
      );
    } else if (metrics.duplicates > 0 || metrics.invalid > 0 || metrics.alreadyContacted > 0) {
      pipelineStatus = 'DEDUPLICATION_PARTIAL';
      logger.info(
        'DEDUPLICATION_COMPLETED',
        `Deduplication completed with partial rejections: ${metrics.eligible} eligible out of ${metrics.recordsReceived}`,
        {
          tenantId: validatedTenant,
          pipelineRunId: params.pipelineRunId,
          metrics,
        }
      );
    } else {
      pipelineStatus = 'DEDUPLICATION_COMPLETED';
      logger.info(
        'DEDUPLICATION_COMPLETED',
        `Deduplication completed: all ${metrics.eligible} records eligible`,
        {
          tenantId: validatedTenant,
          pipelineRunId: params.pipelineRunId,
          metrics,
        }
      );
    }

    // 6. Formulate P5.5 Handoff Payload
    const handoffPayload: DeduplicationHandoffPayload = {
      pipelineRunId: params.pipelineRunId,
      tenantId: validatedTenant,
      runDate: params.runDate,
      target,
      metrics,
      eligibleBusinessIds,
      results,
      status: pipelineStatus,
      handoffTo: 'P5.5_ANALYSIS_AND_QUALIFICATION',
      timestamp: new Date().toISOString(),
    };

    return handoffPayload;
  }
}

export const deduplicationService = new DeduplicationService();
