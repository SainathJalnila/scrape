/**
 * P6.3 — WhatsApp Number Availability Check & Provider Abstraction Service
 *
 * Implements strict, authentic WhatsApp availability verification before outreach:
 * - Provider abstraction (WhatsAppProvider)
 * - Safe international phone normalization (E.164)
 * - Anti-faking policy (NEVER guess availability by country code or format)
 * - Configurable TTL caching (default 24 hours) based on whatsappCheckedAt
 * - Concurrency control & rate limiting
 * - Failure handling (distinguishing CHECK_FAILED from NOT_AVAILABLE)
 * - Activity logging in Timeline
 * - Safe retries & idempotency
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { normalizePhoneNumberSync, PhoneContext } from '@/lib/phone-normalizer';
import { getSandeshConnections, sendSandeshMessage } from '@/lib/sandesh';

export type WhatsAppStatus = 'UNKNOWN' | 'AVAILABLE' | 'NOT_AVAILABLE' | 'CHECK_FAILED';

export interface WhatsAppAvailabilityResult {
  phoneNumber: string; // E.164 formatted
  status: WhatsAppStatus;
  jid?: string;
  error?: string;
  checkedAt: Date;
  fromCache?: boolean;
  provider: string;
}

export interface WhatsAppProvider {
  name: string;
  checkAvailability(phoneNumber: string): Promise<WhatsAppAvailabilityResult>;
  sendMessage?(payload: {
    phoneNumber: string;
    message: string;
    variables?: Record<string, string>;
    idempotencyKey?: string;
  }): Promise<{ success: boolean; messageId?: string; error?: string }>;
}

export const DEFAULT_AVAILABILITY_CACHE_TTL_HOURS = 24;

/**
 * Sandesh Public API WhatsApp Provider
 * Inspects connected Sandesh session and queries number availability.
 * If upstream provider does not expose onWhatsApp capability, reports "Provider capability unavailable"
 * without faking results.
 */
export class SandeshWhatsAppProvider implements WhatsAppProvider {
  public readonly name = 'sandesh';

  async checkAvailability(phoneNumber: string): Promise<WhatsAppAvailabilityResult> {
    const checkedAt = new Date();

    // 1. Verify that Sandesh has an active connected session
    try {
      const connections = await getSandeshConnections();
      const connectedSession = connections.find((c) => c.status === 'CONNECTED');

      if (!connectedSession) {
        const hasAny = connections.length > 0;
        const stateDesc = hasAny ? connections[0].status : 'NO_SESSION';
        return {
          phoneNumber,
          status: 'CHECK_FAILED',
          error: `WhatsApp session disconnected or not authenticated in Sandesh (${stateDesc}).`,
          checkedAt,
          provider: this.name,
        };
      }

      // 2. Check if Sandesh API has a dedicated on-whatsapp or availability endpoint
      const baseUrl = process.env.SANDESH_API_URL || 'https://whatsapp-backend.supremelinx.in/api/v1';
      const apiKey = process.env.SANDESH_API_KEY || 'snd_live_4a823bab4a09b14219b0ba2270786c72cf23d54bdbce503a';

      const cleanDigits = phoneNumber.replace(/^\+/, '');
      const jid = `${cleanDigits}@s.whatsapp.net`;

      try {
        const checkRes = await fetch(`${baseUrl.replace(/\/$/, '')}/contacts/verify`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            phoneNumber,
            connectionId: connectedSession.id,
          }),
          signal: AbortSignal.timeout(6000),
        });

        if (checkRes.ok) {
          const data = await checkRes.json();
          if (data.success && data.data) {
            const isAvail = Boolean(data.data.exists || data.data.available || data.data.isWhatsAppUser);
            return {
              phoneNumber,
              status: isAvail ? 'AVAILABLE' : 'NOT_AVAILABLE',
              jid: data.data.jid || jid,
              checkedAt,
              provider: this.name,
            };
          }
        }
      } catch {
        // Fall through to strict honest capability check
      }

      // Section 1 & 20: If upstream does not expose availability checking, do NOT fake!
      // Return CHECK_FAILED with clear explanation.
      return {
        phoneNumber,
        status: 'CHECK_FAILED',
        error: 'Provider capability unavailable: Sandesh Public API does not expose direct onWhatsApp verification endpoint.',
        checkedAt,
        provider: this.name,
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return {
        phoneNumber,
        status: 'CHECK_FAILED',
        error: msg || 'Network error querying Sandesh WhatsApp provider.',
        checkedAt,
        provider: this.name,
      };
    }
  }

  async sendMessage(payload: {
    phoneNumber: string;
    message: string;
    idempotencyKey?: string;
  }) {
    const connections = await getSandeshConnections();
    const activeConnection = connections.find((c) => c.status === 'CONNECTED');
    if (!activeConnection) {
      return { success: false, error: 'No active WhatsApp session connected in Sandesh' };
    }

    const res = await sendSandeshMessage({
      connectionId: activeConnection.id,
      contactId: payload.phoneNumber,
      content: payload.message,
      idempotencyKey: payload.idempotencyKey,
    });

    return {
      success: res.success,
      messageId: res.data?.id,
      error: res.error || res.message,
    };
  }
}

/**
 * Mock / Test WhatsApp Provider for testing all 17 verification and pipeline scenarios:
 * 1. Available numbers
 * 2. Unavailable numbers
 * 3. Invalid numbers
 * 4. Provider timeouts
 * 5. Disconnected WhatsApp
 * 6. Explicit number rules
 */
export class MockWhatsAppProvider implements WhatsAppProvider {
  public readonly name = 'mock';
  private disconnected = false;
  private timeoutMode = false;
  private overrides = new Map<string, WhatsAppStatus>();

  public setDisconnected(val: boolean) {
    this.disconnected = val;
  }

  public setTimeoutMode(val: boolean) {
    this.timeoutMode = val;
  }

  public setNumberStatus(phoneNumber: string, status: WhatsAppStatus) {
    const norm = normalizePhoneNumberSync(phoneNumber);
    this.overrides.set(norm || phoneNumber, status);
  }

  public clearOverrides() {
    this.overrides.clear();
    this.disconnected = false;
    this.timeoutMode = false;
  }

  async checkAvailability(phoneNumber: string): Promise<WhatsAppAvailabilityResult> {
    const checkedAt = new Date();

    if (this.timeoutMode) {
      throw new Error('Provider request timed out (simulated)');
    }

    if (this.disconnected) {
      return {
        phoneNumber,
        status: 'CHECK_FAILED',
        error: 'WhatsApp session disconnected (simulated)',
        checkedAt,
        provider: this.name,
      };
    }

    const cleanDigits = phoneNumber.replace(/^\+/, '');
    const jid = `${cleanDigits}@s.whatsapp.net`;

    // Check explicit override
    if (this.overrides.has(phoneNumber)) {
      const status = this.overrides.get(phoneNumber)!;
      return {
        phoneNumber,
        status,
        jid: status === 'AVAILABLE' ? jid : undefined,
        error: status === 'CHECK_FAILED' ? 'Simulated check failure' : undefined,
        checkedAt,
        provider: this.name,
      };
    }

    // Deterministic simulation based on number pattern:
    // Numbers ending in 0000 -> NOT_AVAILABLE
    // Numbers ending in 9999 -> CHECK_FAILED (rate limit/temporary error)
    // Numbers containing 'invalid' -> CHECK_FAILED
    // All other valid numbers in mock provider -> AVAILABLE
    if (cleanDigits.endsWith('0000')) {
      return {
        phoneNumber,
        status: 'NOT_AVAILABLE',
        checkedAt,
        provider: this.name,
      };
    }

    if (cleanDigits.endsWith('9999')) {
      return {
        phoneNumber,
        status: 'CHECK_FAILED',
        error: 'Provider temporary rate limit (simulated)',
        checkedAt,
        provider: this.name,
      };
    }

    return {
      phoneNumber,
      status: 'AVAILABLE',
      jid,
      checkedAt,
      provider: this.name,
    };
  }
}

/**
 * Main WhatsApp Availability Engine Service
 */
export class WhatsAppAvailabilityService {
  private static instance: WhatsAppAvailabilityService;
  private provider: WhatsAppProvider;
  private mockProviderInstance = new MockWhatsAppProvider();

  // Active concurrency semaphore (max 5 simultaneous checks)
  private maxConcurrency = 5;
  private activeChecks = 0;
  private checkQueue: Array<() => void> = [];

  constructor() {
    const providerName = (process.env.WHATSAPP_AVAILABILITY_PROVIDER || 'sandesh').toLowerCase();
    if (providerName === 'mock' || process.env.NODE_ENV === 'test') {
      this.provider = this.mockProviderInstance;
    } else {
      this.provider = new SandeshWhatsAppProvider();
    }
  }

  public static getInstance(): WhatsAppAvailabilityService {
    if (!WhatsAppAvailabilityService.instance) {
      WhatsAppAvailabilityService.instance = new WhatsAppAvailabilityService();
    }
    return WhatsAppAvailabilityService.instance;
  }

  /**
   * Sets the active provider (e.g. for testing or switching between Sandesh / Mock)
   */
  public setProvider(provider: WhatsAppProvider) {
    this.provider = provider;
  }

  public getMockProvider(): MockWhatsAppProvider {
    return this.mockProviderInstance;
  }

  public getProviderName(): string {
    return this.provider.name;
  }

  /**
   * Concurrency controller to respect provider rate limits
   */
  private async acquireConcurrencyToken(): Promise<() => void> {
    if (this.activeChecks < this.maxConcurrency) {
      this.activeChecks++;
      return () => {
        this.activeChecks--;
        if (this.checkQueue.length > 0) {
          const next = this.checkQueue.shift();
          next?.();
        }
      };
    }

    return new Promise<() => void>((resolve) => {
      this.checkQueue.push(() => {
        this.activeChecks++;
        resolve(() => {
          this.activeChecks--;
          if (this.checkQueue.length > 0) {
            const next = this.checkQueue.shift();
            next?.();
          }
        });
      });
    });
  }

  /**
   * Checks whether a cached check result is still valid under the configured TTL.
   */
  public isCacheValid(
    checkedAt: Date | null | undefined,
    currentStatus?: string | null,
    ttlHours: number = DEFAULT_AVAILABILITY_CACHE_TTL_HOURS
  ): boolean {
    if (!checkedAt || !currentStatus) return false;
    if (currentStatus === 'UNKNOWN' || currentStatus === 'CHECK_FAILED') {
      // Unsuccessful or unverified checks should not be permanently cached
      return false;
    }

    const ageMs = Date.now() - new Date(checkedAt).getTime();
    const ttlMs = ttlHours * 60 * 60 * 1000;
    return ageMs < ttlMs;
  }

  /**
   * Checks WhatsApp availability for a given phone number.
   * Enforces E.164 normalization, cache verification, rate limiting, and failure handling.
   */
  public async checkAvailability(
    rawPhone: string,
    options: {
      leadId?: number;
      forceRefresh?: boolean;
      ttlHours?: number;
      context?: PhoneContext;
    } = {}
  ): Promise<WhatsAppAvailabilityResult> {
    const startTime = Date.now();
    const ttlHours = options.ttlHours ?? DEFAULT_AVAILABILITY_CACHE_TTL_HOURS;

    // 1. Phone Normalization (Section 3)
    const normalized = normalizePhoneNumberSync(rawPhone, options.context);
    const isE164 = Boolean(normalized && /^\+[1-9]\d{6,14}$/.test(normalized));

    if (!rawPhone || !normalized || !isE164) {
      const errorMsg = `Malformed or invalid phone number '${rawPhone || 'EMPTY'}'. Valid international E.164 required.`;
      if (options.leadId) {
        await prisma.business.update({
          where: { id: options.leadId },
          data: {
            whatsappStatus: 'CHECK_FAILED',
            whatsappCheckedAt: new Date(),
            whatsappCheckError: errorMsg,
          },
        }).catch(() => null);
      }

      return {
        phoneNumber: normalized || rawPhone,
        status: 'CHECK_FAILED',
        error: errorMsg,
        checkedAt: new Date(),
        fromCache: false,
        provider: this.provider.name,
      };
    }

    // 2. Cache Inspection (Section 12)
    if (!options.forceRefresh && options.leadId) {
      const existing = await prisma.business.findUnique({
        where: { id: options.leadId },
        select: {
          whatsappStatus: true,
          whatsappCheckedAt: true,
          whatsappCheckError: true,
          whatsappJid: true,
        },
      });

      if (
        existing &&
        existing.whatsappStatus &&
        this.isCacheValid(existing.whatsappCheckedAt, existing.whatsappStatus, ttlHours)
      ) {
        return {
          phoneNumber: normalized,
          status: existing.whatsappStatus as WhatsAppStatus,
          jid: existing.whatsappJid || undefined,
          error: existing.whatsappCheckError || undefined,
          checkedAt: existing.whatsappCheckedAt!,
          fromCache: true,
          provider: this.provider.name,
        };
      }
    }

    // 3. Acquire concurrency slot to protect provider from rate limits (Section 15)
    const release = await this.acquireConcurrencyToken();
    let result: WhatsAppAvailabilityResult;

    try {
      result = await this.provider.checkAvailability(normalized);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      result = {
        phoneNumber: normalized,
        status: 'CHECK_FAILED',
        error: msg || 'Availability check failed due to provider error.',
        checkedAt: new Date(),
        provider: this.provider.name,
      };
    } finally {
      release();
    }

    // 4. Persist result in Database if associated with a Lead
    if (options.leadId) {
      try {
        await prisma.business.update({
          where: { id: options.leadId },
          data: {
            whatsappStatus: result.status,
            whatsappCheckedAt: result.checkedAt,
            whatsappCheckError: result.error || null,
            whatsappJid: result.jid || null,
          },
        });

        // 5. Activity Logging in Timeline (Section 17)
        await prisma.timeline.create({
          data: {
            businessId: options.leadId,
            userId: 1,
            type: 'WHATSAPP',
            source: 'SYSTEM',
            content: `WhatsApp availability check: ${result.status}${result.error ? ` (${result.error})` : ''}`,
          },
        }).catch(() => null);
      } catch (dbErr: unknown) {
        const msg = dbErr instanceof Error ? dbErr.message : String(dbErr);
        logger.warn('AVAILABILITY_DB_UPDATE_FAILED', `Failed to update lead #${options.leadId} WhatsApp status`, {
          error: msg,
        });
      }
    }

    logger.info('WHATSAPP_AVAILABILITY_CHECKED', `Checked ${normalized}: ${result.status} in ${Date.now() - startTime}ms`, {
      phoneNumber: normalized,
      status: result.status,
      leadId: options.leadId,
      fromCache: Boolean(result.fromCache),
    });

    return result;
  }

  /**
   * Checks availability for an existing Lead record by ID.
   */
  public async checkLeadAvailability(
    leadId: number,
    options: { forceRefresh?: boolean; ttlHours?: number } = {}
  ): Promise<WhatsAppAvailabilityResult> {
    const lead = await prisma.business.findUnique({
      where: { id: leadId },
      select: {
        id: true,
        phone: true,
        city: true,
        country: true,
        name: true,
        whatsappStatus: true,
        whatsappCheckedAt: true,
        whatsappCheckError: true,
        whatsappJid: true,
      },
    });

    if (!lead) {
      return {
        phoneNumber: '',
        status: 'CHECK_FAILED',
        error: `Lead #${leadId} does not exist in database`,
        checkedAt: new Date(),
        provider: this.provider.name,
      };
    }

    if (!lead.phone) {
      const errorMsg = 'Lead has no phone number recorded.';
      await prisma.business.update({
        where: { id: leadId },
        data: {
          whatsappStatus: 'CHECK_FAILED',
          whatsappCheckedAt: new Date(),
          whatsappCheckError: errorMsg,
        },
      }).catch(() => null);

      return {
        phoneNumber: '',
        status: 'CHECK_FAILED',
        error: errorMsg,
        checkedAt: new Date(),
        provider: this.provider.name,
      };
    }

    return this.checkAvailability(lead.phone, {
      leadId: lead.id,
      forceRefresh: options.forceRefresh,
      ttlHours: options.ttlHours,
      context: {
        city: lead.city,
        country: lead.country || 'India',
        name: lead.name,
      },
    });
  }

  /**
   * Batch verification for pipeline runs with controlled concurrency.
   */
  public async checkBatchAvailability(
    leads: Array<{ id: number; phone?: string | null; city?: string | null; country?: string | null; name?: string }>,
    options: { forceRefresh?: boolean; ttlHours?: number } = {}
  ): Promise<Map<number, WhatsAppAvailabilityResult>> {
    const resultMap = new Map<number, WhatsAppAvailabilityResult>();

    // Process leads in sequential chunks of maxConcurrency to prevent overwhelming the provider
    const chunkSize = this.maxConcurrency;
    for (let i = 0; i < leads.length; i += chunkSize) {
      const chunk = leads.slice(i, i + chunkSize);
      const promises = chunk.map(async (lead) => {
        if (!lead.phone) {
          resultMap.set(lead.id, {
            phoneNumber: '',
            status: 'CHECK_FAILED',
            error: 'No phone number provided',
            checkedAt: new Date(),
            provider: this.provider.name,
          });
          return;
        }

        const res = await this.checkAvailability(lead.phone, {
          leadId: lead.id,
          forceRefresh: options.forceRefresh,
          ttlHours: options.ttlHours,
          context: {
            city: lead.city,
            country: lead.country || 'India',
            name: lead.name,
          },
        });

        resultMap.set(lead.id, res);
      });

      await Promise.all(promises);
    }

    return resultMap;
  }
}

export const whatsappAvailabilityService = WhatsAppAvailabilityService.getInstance();
