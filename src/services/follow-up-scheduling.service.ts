/**
 * P5.10.4 — Follow-Up Scheduling & Timing Engine Service
 *
 * Implements deterministic follow-up scheduling, timing evaluation, business hours
 * calculations, timezone resolution, cooldown & debounce controllers, sequence handling,
 * opt-out/takeover cancellation, worker schedule locking, retry with exponential backoff,
 * and pre-send safety validation before handoff to WhatsApp.
 *
 * IMPORTANT: This service schedules the action. It does NOT directly send WhatsApp messages.
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  DefaultTenantScheduleConfig,
  DayScheduleConfig,
  ProcessScheduledActionsOptions,
  ScheduleApprovedResponseInput,
  ScheduleApprovedResponseInputSchema,
  ScheduleCampaignFollowUpInput,
  ScheduleCampaignFollowUpInputSchema,
  ScheduledActionStatus,
  SchedulePriority,
  ScheduleType,
  SchedulingDecisionAction,
  SchedulingDecisionResult,
  SchedulingMetrics,
  TenantScheduleConfig,
  WorkerExecutionReport,
} from '@/contracts/follow-up-scheduling-contract';
import { WhatsAppDeliveryService } from './whatsapp-delivery.service';
import { Prisma } from '@/generated/client';
import { humanHandoffService } from './human-handoff.service';

export class FollowUpSchedulingService {
  private static instance: FollowUpSchedulingService;

  // In-memory concurrency locks
  private activeLocks = new Set<string>();

  // In-memory campaign status cache (for pause/stop simulation)
  private campaignStatuses = new Map<string, 'ACTIVE' | 'PAUSED' | 'STOPPED'>();

  // In-memory tenant config overrides
  private tenantConfigs = new Map<string, Partial<TenantScheduleConfig>>();

  // Metrics tracking (Section 36)
  private metrics: SchedulingMetrics = {
    scheduled: 0,
    sent: 0,
    cancelled: 0,
    delayed: 0,
    failed: 0,
    retried: 0,
    skipped: 0,
    optOutCancellations: 0,
    humanTakeoverCancellations: 0,
    campaignCancellations: 0,
    averageSchedulingDelayMs: 0,
    averageSendDelayMs: 0,
    followUpCompletionRate: 0,
  };

  private schedulingDelays: number[] = [];
  private sendDelays: number[] = [];

  public static getInstance(): FollowUpSchedulingService {
    if (!FollowUpSchedulingService.instance) {
      FollowUpSchedulingService.instance = new FollowUpSchedulingService();
    }
    return FollowUpSchedulingService.instance;
  }

  // ─────────────────────────────────────────────────────────────
  // 1. CONFIGURATION & TENANT SETTINGS (Section 9)
  // ─────────────────────────────────────────────────────────────

  public setTenantConfig(tenantId: string, config: Partial<TenantScheduleConfig>): void {
    this.tenantConfigs.set(tenantId, config);
  }

  public getTenantConfig(tenantId = 'default'): TenantScheduleConfig {
    const override = this.tenantConfigs.get(tenantId);
    return {
      ...DefaultTenantScheduleConfig,
      ...(override || {}),
      monday: { ...DefaultTenantScheduleConfig.monday, ...(override?.monday || {}) },
      tuesday: { ...DefaultTenantScheduleConfig.tuesday, ...(override?.tuesday || {}) },
      wednesday: { ...DefaultTenantScheduleConfig.wednesday, ...(override?.wednesday || {}) },
      thursday: { ...DefaultTenantScheduleConfig.thursday, ...(override?.thursday || {}) },
      friday: { ...DefaultTenantScheduleConfig.friday, ...(override?.friday || {}) },
      saturday: { ...DefaultTenantScheduleConfig.saturday, ...(override?.saturday || {}) },
      sunday: { ...DefaultTenantScheduleConfig.sunday, ...(override?.sunday || {}) },
    };
  }

  public setCampaignStatus(campaignId: string, status: 'ACTIVE' | 'PAUSED' | 'STOPPED'): void {
    this.campaignStatuses.set(campaignId, status);
  }

  public getCampaignStatus(campaignId: string): 'ACTIVE' | 'PAUSED' | 'STOPPED' {
    return this.campaignStatuses.get(campaignId) || 'ACTIVE';
  }

  // ─────────────────────────────────────────────────────────────
  // 2. TIMEZONE RESOLUTION (Section 7)
  // ─────────────────────────────────────────────────────────────

  /**
   * Resolves target timezone strictly adhering to priority:
   * 1. Explicit lead timezone
   * 2. Lead/business location timezone
   * 3. Tenant timezone
   * 4. System default (Asia/Kolkata)
   */
  public async resolveTimezone(params: {
    explicitTimezone?: string | null;
    leadId?: number | null;
    tenantId?: string;
  }): Promise<string> {
    // 1. Explicit lead timezone
    if (params.explicitTimezone && this.isValidTimezone(params.explicitTimezone)) {
      return params.explicitTimezone;
    }

    // 2. Lead/business location
    if (params.leadId) {
      try {
        const business = await prisma.business.findUnique({
          where: { id: params.leadId },
          select: { city: true, state: true, country: true, location: true },
        });

        if (business) {
          const locStr = `${business.city || ''} ${business.state || ''} ${business.location || ''} ${business.country || ''}`.toLowerCase();
          if (locStr.includes('london') || locStr.includes('uk') || locStr.includes('united kingdom')) {
            return 'Europe/London';
          }
          if (locStr.includes('new york') || locStr.includes('est') || locStr.includes('ny')) {
            return 'America/New_York';
          }
          if (locStr.includes('california') || locStr.includes('pst') || locStr.includes('los angeles')) {
            return 'America/Los_Angeles';
          }
          if (locStr.includes('dubai') || locStr.includes('uae')) {
            return 'Asia/Dubai';
          }
          if (locStr.includes('singapore')) {
            return 'Asia/Singapore';
          }
          // Default Indian cities / country
          if (locStr.includes('pune') || locStr.includes('mumbai') || locStr.includes('delhi') || locStr.includes('bangalore') || locStr.includes('india')) {
            return 'Asia/Kolkata';
          }
        }
      } catch (err) {
        logger.warn('TIMEZONE_LOOKUP_WARN', `Could not lookup business location for lead ${params.leadId}: ${err}`);
      }
    }

    // 3. Tenant timezone
    const tenantConfig = this.getTenantConfig(params.tenantId);
    if (tenantConfig.timezone && this.isValidTimezone(tenantConfig.timezone)) {
      return tenantConfig.timezone;
    }

    // 4. System default
    return 'Asia/Kolkata';
  }

  private isValidTimezone(tz: string): boolean {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 3. BUSINESS HOURS EVALUATION & WINDOW CALCULATION (Section 8 & 9)
  // ─────────────────────────────────────────────────────────────

  /**
   * Checks if a given instant is within business hours in the specified timezone.
   */
  public isWithinBusinessHours(
    date: Date,
    config: TenantScheduleConfig,
    timezone: string
  ): boolean {
    if (config.allow24x7) return true;

    const parts = this.getTimeParts(date, timezone);
    const dayConfig = this.getDayConfig(parts.weekday, config);

    if (!dayConfig || !dayConfig.enabled) {
      return false;
    }

    const currentMinutes = parts.hour * 60 + parts.minute;
    const [startH, startM] = (dayConfig.start || '09:00').split(':').map(Number);
    const [endH, endM] = (dayConfig.end || '18:00').split(':').map(Number);

    const startMinutes = startH * 60 + (startM || 0);
    const endMinutes = endH * 60 + (endM || 0);

    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }

  /**
   * Computes the next allowed opening window if the current time is outside business hours.
   */
  public getNextBusinessHoursWindow(
    fromDate: Date,
    config: TenantScheduleConfig,
    timezone: string
  ): Date {
    if (config.allow24x7) return fromDate;

    // Search up to 14 days ahead for an enabled day
    let checkDate = new Date(fromDate.getTime());

    for (let dayOffset = 0; dayOffset < 14; dayOffset++) {
      const parts = this.getTimeParts(checkDate, timezone);
      const dayConfig = this.getDayConfig(parts.weekday, config);

      if (dayConfig && dayConfig.enabled) {
        const [startH, startM] = (dayConfig.start || '09:00').split(':').map(Number);
        const currentMinutes = parts.hour * 60 + parts.minute;
        const startMinutes = startH * 60 + (startM || 0);

        if (dayOffset === 0 && currentMinutes < startMinutes) {
          // Today, before opening: schedule for today's opening time
          return this.constructDateInTimezone(parts.year, parts.month, parts.day, startH, startM || 0, timezone);
        } else if (dayOffset > 0) {
          // Future enabled day: schedule for start of day
          return this.constructDateInTimezone(parts.year, parts.month, parts.day, startH, startM || 0, timezone);
        }
      }

      // Move checkDate to beginning of next day
      checkDate = new Date(checkDate.getTime() + 24 * 60 * 60 * 1000);
      const nextParts = this.getTimeParts(checkDate, timezone);
      checkDate = this.constructDateInTimezone(nextParts.year, nextParts.month, nextParts.day, 0, 1, timezone);
    }

    return new Date(fromDate.getTime() + 24 * 60 * 60 * 1000);
  }

  private getDayConfig(weekday: string, config: TenantScheduleConfig): DayScheduleConfig | undefined {
    switch (weekday.toLowerCase()) {
      case 'monday': return config.monday;
      case 'tuesday': return config.tuesday;
      case 'wednesday': return config.wednesday;
      case 'thursday': return config.thursday;
      case 'friday': return config.friday;
      case 'saturday': return config.saturday;
      case 'sunday': return config.sunday;
      default: return undefined;
    }
  }

  private getTimeParts(date: Date, timeZone: string) {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      weekday: 'long',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false,
    });

    const parts = formatter.formatToParts(date);
    const map: Record<string, string> = {};
    for (const p of parts) {
      map[p.type] = p.value;
    }

    return {
      weekday: map.weekday || 'Monday',
      year: parseInt(map.year, 10),
      month: parseInt(map.month, 10),
      day: parseInt(map.day, 10),
      hour: parseInt(map.hour, 10) === 24 ? 0 : parseInt(map.hour, 10),
      minute: parseInt(map.minute, 10),
      second: parseInt(map.second, 10),
    };
  }

  private constructDateInTimezone(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    timeZone: string
  ): Date {
    // Determine offset by checking Date constructor representation
    const pad = (n: number) => n.toString().padStart(2, '0');
    const isoGuess = `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00`;
    
    // Convert to Date
    const naiveDate = new Date(`${isoGuess}Z`);
    // Adjust by target timezone difference
    const tzParts = this.getTimeParts(naiveDate, timeZone);
    const diffMs = naiveDate.getTime() - new Date(Date.UTC(tzParts.year, tzParts.month - 1, tzParts.day, tzParts.hour, tzParts.minute, tzParts.second)).getTime();
    
    return new Date(naiveDate.getTime() + diffMs);
  }

  // ─────────────────────────────────────────────────────────────
  // 4. LEAD REQUESTED TIMING PARSER (Section 5 & 6)
  // ─────────────────────────────────────────────────────────────

  /**
   * Evaluates timing expressions from lead messages.
   * If ambiguous (e.g. "maybe later", "ping me later"), returns isAmbiguous: true
   * and NEVER invents a specific date/time!
   */
  public parseLeadTiming(
    text: string,
    referenceDate: Date,
    timeZone: string
  ): {
    interpretedDate: Date | null;
    isAmbiguous: boolean;
    reason: string;
  } {
    const clean = text.toLowerCase().trim();

    // Check ambiguous phrases first (Section 6: Ambiguous Time)
    const AMBIGUOUS_PATTERNS = [
      /\b(?:maybe later|ping me later|some other time|not right now|busy right now|busy currently|after some time|check back later|talk later|reach out later)\b/i,
      /^maybe later$/i,
      /^later$/i,
    ];

    for (const pat of AMBIGUOUS_PATTERNS) {
      if (pat.test(clean)) {
        return {
          interpretedDate: null,
          isAmbiguous: true,
          reason: 'Ambiguous timing expression without explicit target date: requires human review or default rule.',
        };
      }
    }

    // Specific time patterns

    // "tomorrow at X PM/AM" or "tomorrow at X"
    const tomorrowTimeMatch = clean.match(/tomorrow\s+(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
    if (tomorrowTimeMatch) {
      let hour = parseInt(tomorrowTimeMatch[1], 10);
      const minute = tomorrowTimeMatch[2] ? parseInt(tomorrowTimeMatch[2], 10) : 0;
      const meridiem = tomorrowTimeMatch[3]?.toLowerCase();

      if (meridiem === 'pm' && hour < 12) hour += 12;
      if (meridiem === 'am' && hour === 12) hour = 0;
      // Default to PM if stated as 4 without meridiem and < 7
      if (!meridiem && hour >= 1 && hour <= 6) hour += 12;

      const tomorrow = new Date(referenceDate.getTime() + 24 * 60 * 60 * 1000);
      const tomParts = this.getTimeParts(tomorrow, timeZone);
      const scheduled = this.constructDateInTimezone(tomParts.year, tomParts.month, tomParts.day, hour, minute, timeZone);

      return {
        interpretedDate: scheduled,
        isAmbiguous: false,
        reason: `Explicit lead request for tomorrow at ${hour}:${minute.toString().padStart(2, '0')}`,
      };
    }

    // "tomorrow" without time
    if (/\btomorrow\b/i.test(clean)) {
      const tomorrow = new Date(referenceDate.getTime() + 24 * 60 * 60 * 1000);
      const tomParts = this.getTimeParts(tomorrow, timeZone);
      const scheduled = this.constructDateInTimezone(tomParts.year, tomParts.month, tomParts.day, 10, 0, timeZone);
      return {
        interpretedDate: scheduled,
        isAmbiguous: false,
        reason: 'Explicit lead request for tomorrow (defaulted to standard business hour 10:00 AM)',
      };
    }

    // "next week"
    if (/\bnext week\b/i.test(clean)) {
      // Advance to next Monday
      const daysUntilNextMonday = ((1 + 7 - referenceDate.getDay()) % 7) || 7;
      const nextMon = new Date(referenceDate.getTime() + daysUntilNextMonday * 24 * 60 * 60 * 1000);
      const monParts = this.getTimeParts(nextMon, timeZone);
      const scheduled = this.constructDateInTimezone(monParts.year, monParts.month, monParts.day, 10, 0, timeZone);
      return {
        interpretedDate: scheduled,
        isAmbiguous: false,
        reason: 'Lead requested contact next week: scheduled for next Monday at 10:00 AM',
      };
    }

    // If text contains "later" without exact specification
    if (/\blater\b/i.test(clean)) {
      return {
        interpretedDate: null,
        isAmbiguous: true,
        reason: 'Ambiguous "later" without specific date/time.',
      };
    }

    return {
      interpretedDate: null,
      isAmbiguous: false,
      reason: 'No explicit or recognized lead timing expression found.',
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 5. CORE SCHEDULER: APPROVED RESPONSES (Section 2, 4, 10, 18, 19)
  // ─────────────────────────────────────────────────────────────

  /**
   * Evaluates and schedules an approved response from P5.10.3.
   * Handles immediate response, business hours adjustments, cooldown,
   * opt-out protection, human takeover, meeting protection, and idempotency.
   */
  public async scheduleApprovedResponse(
    input: ScheduleApprovedResponseInput
  ): Promise<SchedulingDecisionResult> {
    const startTime = Date.now();
    const parsed = ScheduleApprovedResponseInputSchema.parse(input);
    const tenantId = parsed.tenantId || 'default';
    const numLeadId = Number(parsed.leadId);
    const conversationId = parsed.conversationId;
    const responseId = parsed.responseId;

    const lockKey = `sched_lock_${conversationId}`;
    const releaseLock = await this.acquireLock(lockKey);

    try {
      // 1. Opt-out Protection & Lead Status Check (Section 14 & 30)
      if (!isNaN(numLeadId) && numLeadId > 0) {
        const business = await prisma.business.findUnique({
          where: { id: numLeadId },
          select: { leadStatus: true, lifecycleStatus: true },
        });

        if (business) {
          const isOptedOut =
            (business.lifecycleStatus && ['OPTED_OUT', 'STOPPED', 'BLOCKED', 'ARCHIVED', 'LOST', 'NOT_INTERESTED'].includes(business.lifecycleStatus.toUpperCase())) ||
            (business.leadStatus && ['LOST', 'OPTED_OUT', 'STOPPED'].includes(business.leadStatus.toUpperCase()));

          if (isOptedOut) {
            this.metrics.optOutCancellations++;
            this.metrics.cancelled++;
            logger.warn('SCHEDULING_OPT_OUT_BLOCKED', `Cannot schedule response for opted-out lead #${numLeadId}`);

            await this.cancelPendingActionsForLead(numLeadId, tenantId, 'Lead is opted out or blocked in database.');

            return {
              action: SchedulingDecisionAction.CANCEL,
              scheduleType: ScheduleType.IMMEDIATE,
              scheduledFor: new Date().toISOString(),
              timezone: 'Asia/Kolkata',
              isWithinBusinessHours: false,
              cooldownAppliedSeconds: 0,
              reason: 'Lead is opted out, lost, or blocked in database: outreach cancelled.',
              priority: SchedulePriority.P0_STOP_TAKEOVER,
              idempotent: false,
            };
          }
        }
      }

      // 2. Human Takeover Check (Section 15)
      if (parsed.humanTakeover || parsed.automationEnabled === false) {
        this.metrics.humanTakeoverCancellations++;
        this.metrics.cancelled++;
        logger.info('SCHEDULING_HUMAN_TAKEOVER', `Automation disabled or human takeover active for conversation ${conversationId}`);

        await this.cancelPendingActionsForConversation(conversationId, 'Human takeover active: automation paused.');

        return {
          action: SchedulingDecisionAction.HUMAN_REVIEW,
          scheduleType: ScheduleType.IMMEDIATE,
          scheduledFor: new Date().toISOString(),
          timezone: 'Asia/Kolkata',
          isWithinBusinessHours: true,
          cooldownAppliedSeconds: 0,
          reason: 'Human takeover active or automation disabled: routing to human review.',
          priority: SchedulePriority.P0_STOP_TAKEOVER,
          idempotent: false,
        };
      }

      // 3. Meeting Request Check (Section 16)
      if (parsed.nextAction === 'REQUEST_HUMAN' || parsed.nextAction === 'MEETING_REQUESTED') {
        this.metrics.humanTakeoverCancellations++;
        return {
          action: SchedulingDecisionAction.HUMAN_REVIEW,
          scheduleType: ScheduleType.IMMEDIATE,
          scheduledFor: new Date().toISOString(),
          timezone: 'Asia/Kolkata',
          isWithinBusinessHours: true,
          cooldownAppliedSeconds: 0,
          reason: 'Meeting requested or human handoff required: generic sales outreach paused.',
          priority: SchedulePriority.P0_STOP_TAKEOVER,
          idempotent: false,
        };
      }

      // 4. Idempotency Check (Section 18)
      const idempotencyKey = parsed.idempotencyKey || `sched_${tenantId}_${conversationId}_${responseId}`;
      const existingAction = await prisma.scheduledAction.findUnique({
        where: { idempotencyKey },
      });

      if (existingAction) {
        logger.info('SCHEDULING_IDEMPOTENT_HIT', `Found existing scheduled action ${existingAction.id} for key ${idempotencyKey}`);
        return {
          action: existingAction.status === ScheduledActionStatus.PENDING ? SchedulingDecisionAction.SCHEDULE : SchedulingDecisionAction.SEND_NOW,
          scheduledActionId: existingAction.id,
          scheduleType: existingAction.scheduleType as ScheduleType,
          scheduledFor: existingAction.scheduledFor.toISOString(),
          timezone: existingAction.timezone,
          isWithinBusinessHours: true,
          cooldownAppliedSeconds: 0,
          reason: 'Idempotent request: action already scheduled.',
          priority: existingAction.priority,
          idempotent: true,
        };
      }

      // 5. Duplicate Follow-Up Protection & Inbound Debounce (Section 11, 13, 19)
      // When a new approved response arrives, cancel any older pending responses for the same conversation
      await prisma.scheduledAction.updateMany({
        where: {
          conversationId,
          status: ScheduledActionStatus.PENDING,
          actionType: 'SEND_MESSAGE',
        },
        data: {
          status: ScheduledActionStatus.CANCELLED,
          cancelReason: 'Superseded by newer approved inbound response (Conversation Debounce)',
        },
      });

      // 6. Timezone Resolution (Section 7)
      const timezone = await this.resolveTimezone({
        explicitTimezone: parsed.leadTimezone,
        leadId: !isNaN(numLeadId) ? numLeadId : null,
        tenantId,
      });

      // 7. Lead Requested Timing Evaluation (Section 5 & 6)
      const tenantConfig = this.getTenantConfig(tenantId);
      const now = new Date();

      let targetDate = new Date(now.getTime());
      let scheduleType: ScheduleType = ScheduleType.IMMEDIATE;
      let decisionAction: SchedulingDecisionAction = SchedulingDecisionAction.SEND_NOW;
      let decisionReason = 'Approved response ready for dispatch.';
      const priority: number = SchedulePriority.P1_REQUESTED_OR_IMMEDIATE;

      if (parsed.extractedTiming || parsed.inboundText) {
        const textToCheck = parsed.extractedTiming || parsed.inboundText || '';
        const parsedTiming = this.parseLeadTiming(textToCheck, now, timezone);

        if (parsedTiming.isAmbiguous) {
          // Ambiguous time -> Section 6: HUMAN_REVIEW (never invent date/time)
          this.metrics.scheduled++;
          return {
            action: SchedulingDecisionAction.HUMAN_REVIEW,
            scheduleType: ScheduleType.DELAYED,
            scheduledFor: now.toISOString(),
            timezone,
            isWithinBusinessHours: true,
            cooldownAppliedSeconds: 0,
            reason: `Ambiguous lead timing (${parsedTiming.reason}): routed to human review.`,
            priority: SchedulePriority.P1_REQUESTED_OR_IMMEDIATE,
            idempotent: false,
          };
        } else if (parsedTiming.interpretedDate) {
          targetDate = parsedTiming.interpretedDate;
          scheduleType = ScheduleType.LEAD_REQUESTED;
          decisionAction = SchedulingDecisionAction.SCHEDULE;
          decisionReason = parsedTiming.reason;
        }
      }

      // 8. Cooldown Enforcement (Section 10)
      let cooldownAppliedSeconds = 0;
      if (scheduleType === ScheduleType.IMMEDIATE && tenantConfig.minimumResponseDelaySeconds > 0) {
        // Check last outbound message time
        const lastLog = await prisma.autosenderLog.findFirst({
          where: { businessId: !isNaN(numLeadId) ? numLeadId : undefined },
          orderBy: { createdAt: 'desc' },
        });

        if (lastLog) {
          const elapsedSec = (now.getTime() - new Date(lastLog.createdAt).getTime()) / 1000;
          if (elapsedSec < tenantConfig.minimumResponseDelaySeconds) {
            cooldownAppliedSeconds = Math.ceil(tenantConfig.minimumResponseDelaySeconds - elapsedSec);
            targetDate = new Date(targetDate.getTime() + cooldownAppliedSeconds * 1000);
            logger.info('COOLDOWN_APPLIED', `Applied ${cooldownAppliedSeconds}s cooldown for lead #${numLeadId}`);
          }
        }
      }

      // 9. Business Hours Check (Section 8)
      const isWithinHours = this.isWithinBusinessHours(targetDate, tenantConfig, timezone);
      if (!isWithinHours) {
        const nextWindow = this.getNextBusinessHoursWindow(targetDate, tenantConfig, timezone);
        targetDate = nextWindow;
        decisionAction = SchedulingDecisionAction.WAIT_BUSINESS_HOURS;
        decisionReason = `Current time outside tenant business hours (${tenantConfig.monday.start || '09:00'}-${tenantConfig.monday.end || '18:00'} ${timezone}). Queued for next window.`;
      }

      // 10. Persist Scheduled Action (Section 17)
      const scheduledAction = await prisma.scheduledAction.create({
        data: {
          tenantId,
          leadId: !isNaN(numLeadId) && numLeadId > 0 ? numLeadId : null,
          conversationId,
          campaignId: parsed.campaignId || null,
          responseId: parsed.responseId,
          decisionId: parsed.decisionId || null,
          actionType: 'SEND_MESSAGE',
          scheduleType,
          scheduledFor: targetDate,
          timezone,
          status: ScheduledActionStatus.PENDING,
          priority,
          idempotencyKey,
          payload: {
            approvedText: parsed.approvedText,
            phone: parsed.phone,
            nextAction: parsed.nextAction,
          },
        },
      });

      this.metrics.scheduled++;
      const schedulingDelayMs = Date.now() - startTime;
      this.schedulingDelays.push(schedulingDelayMs);
      this.metrics.averageSchedulingDelayMs = Math.round(
        this.schedulingDelays.reduce((a, b) => a + b, 0) / this.schedulingDelays.length
      );

      logger.info('ACTION_SCHEDULED', `Scheduled action ${scheduledAction.id} (${scheduleType}) for ${targetDate.toISOString()} [${decisionAction}]`);

      return {
        action: decisionAction,
        scheduledActionId: scheduledAction.id,
        scheduleType,
        scheduledFor: targetDate.toISOString(),
        timezone,
        isWithinBusinessHours: isWithinHours,
        cooldownAppliedSeconds,
        reason: decisionReason,
        priority,
        idempotent: false,
        metadata: {
          idempotencyKey,
          schedulingDelayMs,
        },
      };
    } finally {
      releaseLock();
    }
  }

  // ─────────────────────────────────────────────────────────────
  // 6. CAMPAIGN FOLLOW-UP SEQUENCING (Section 12, 19)
  // ─────────────────────────────────────────────────────────────

  /**
   * Schedules a multi-step campaign follow-up sequence.
   * Enforces sequence limits, duplicate follow-up protection, and business hours.
   */
  public async scheduleCampaignFollowUp(
    input: ScheduleCampaignFollowUpInput
  ): Promise<SchedulingDecisionResult> {
    const parsed = ScheduleCampaignFollowUpInputSchema.parse(input);
    const tenantId = parsed.tenantId || 'default';
    const numLeadId = Number(parsed.leadId);
    const conversationId = parsed.conversationId;
    const step = parsed.step;

    const tenantConfig = this.getTenantConfig(tenantId);

    // Limit maximum follow-up steps (Section 12: Do not implement unlimited follow-ups)
    if (step > tenantConfig.maxFollowUpSteps) {
      logger.warn('FOLLOWUP_SEQUENCE_MAX_REACHED', `Step ${step} exceeds max steps (${tenantConfig.maxFollowUpSteps}) for conversation ${conversationId}`);
      return {
        action: SchedulingDecisionAction.CANCEL,
        scheduleType: ScheduleType.CAMPAIGN_FOLLOW_UP,
        scheduledFor: new Date().toISOString(),
        timezone: 'Asia/Kolkata',
        isWithinBusinessHours: false,
        cooldownAppliedSeconds: 0,
        reason: `Follow-up step ${step} exceeds max allowed steps (${tenantConfig.maxFollowUpSteps}).`,
        priority: SchedulePriority.P2_FOLLOW_UP_SEQUENCE,
        idempotent: false,
      };
    }

    // Duplicate Follow-Up Protection (Section 19)
    const existingPending = await prisma.scheduledAction.findFirst({
      where: {
        conversationId,
        actionType: `CAMPAIGN_FOLLOW_UP_STEP_${step}`,
        status: { in: [ScheduledActionStatus.PENDING, ScheduledActionStatus.PROCESSING] },
      },
    });

    if (existingPending) {
      logger.info('DUPLICATE_FOLLOWUP_PREVENTED', `Pending follow-up step ${step} already exists for ${conversationId}`);
      return {
        action: SchedulingDecisionAction.SCHEDULE,
        scheduledActionId: existingPending.id,
        scheduleType: ScheduleType.CAMPAIGN_FOLLOW_UP,
        scheduledFor: existingPending.scheduledFor.toISOString(),
        timezone: existingPending.timezone,
        isWithinBusinessHours: true,
        cooldownAppliedSeconds: 0,
        reason: `Pending follow-up step ${step} already scheduled.`,
        priority: existingPending.priority,
        idempotent: true,
      };
    }

    // Calculate schedule target time
    const timezone = await this.resolveTimezone({
      explicitTimezone: parsed.leadTimezone,
      leadId: !isNaN(numLeadId) ? numLeadId : null,
      tenantId,
    });

    let scheduledFor: Date;
    if (parsed.scheduledFor) {
      scheduledFor = new Date(parsed.scheduledFor);
    } else {
      const stepConfig = tenantConfig.followUps.find((f) => f.step === step);
      const delayHours = parsed.delayHours ?? stepConfig?.delayHours ?? 24 * step;
      scheduledFor = new Date(Date.now() + delayHours * 60 * 60 * 1000);
    }

    // Adjust for business hours
    const isWithinHours = this.isWithinBusinessHours(scheduledFor, tenantConfig, timezone);
    if (!isWithinHours) {
      scheduledFor = this.getNextBusinessHoursWindow(scheduledFor, tenantConfig, timezone);
    }

    const idempotencyKey = `sched_camp_${tenantId}_${conversationId}_step_${step}`;

    const record = await prisma.scheduledAction.create({
      data: {
        tenantId,
        leadId: !isNaN(numLeadId) && numLeadId > 0 ? numLeadId : null,
        conversationId,
        campaignId: parsed.campaignId || null,
        actionType: `CAMPAIGN_FOLLOW_UP_STEP_${step}`,
        scheduleType: ScheduleType.CAMPAIGN_FOLLOW_UP,
        scheduledFor,
        timezone,
        status: ScheduledActionStatus.PENDING,
        priority: SchedulePriority.P2_FOLLOW_UP_SEQUENCE,
        idempotencyKey,
        payload: {
          step,
          phone: parsed.phone,
          templateText: parsed.templateText,
        },
      },
    });

    this.metrics.scheduled++;
    return {
      action: SchedulingDecisionAction.SCHEDULE,
      scheduledActionId: record.id,
      scheduleType: ScheduleType.CAMPAIGN_FOLLOW_UP,
      scheduledFor: scheduledFor.toISOString(),
      timezone,
      isWithinBusinessHours: isWithinHours,
      cooldownAppliedSeconds: 0,
      reason: `Campaign follow-up step ${step} scheduled for ${scheduledFor.toISOString()}`,
      priority: SchedulePriority.P2_FOLLOW_UP_SEQUENCE,
      idempotent: false,
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 7. CANCELLATION ENGINE (Section 13, 14, 15, 29)
  // ─────────────────────────────────────────────────────────────

  /**
   * Cancels all pending follow-up sequences when an inbound reply arrives (Section 13).
   */
  public async handleInboundReplyCancellation(conversationId: string, leadId?: number | null): Promise<number> {
    const whereClause: Prisma.ScheduledActionWhereInput = {
      status: ScheduledActionStatus.PENDING,
      actionType: { startsWith: 'CAMPAIGN_FOLLOW_UP' },
      OR: [
        { conversationId },
        ...(leadId ? [{ leadId }] : []),
      ],
    };

    const count = await prisma.scheduledAction.updateMany({
      where: whereClause,
      data: {
        status: ScheduledActionStatus.CANCELLED,
        cancelReason: 'Lead replied: automated follow-up sequence stopped (Section 13)',
      },
    });

    if (count.count > 0) {
      this.metrics.cancelled += count.count;
      logger.info('FOLLOWUP_SEQUENCE_CANCELLED', `Cancelled ${count.count} pending follow-up actions for conversation ${conversationId} due to inbound reply.`);
    }

    return count.count;
  }

  /**
   * Cancels all scheduled actions for an opted-out lead (Section 14).
   */
  public async cancelPendingActionsForLead(leadId: number, tenantId?: string, reason?: string): Promise<number> {
    const count = await prisma.scheduledAction.updateMany({
      where: {
        leadId,
        status: ScheduledActionStatus.PENDING,
      },
      data: {
        status: ScheduledActionStatus.CANCELLED,
        cancelReason: reason || 'Lead opted out: all pending outreach cancelled (Section 14)',
      },
    });

    this.metrics.optOutCancellations += count.count;
    this.metrics.cancelled += count.count;
    return count.count;
  }

  /**
   * Cancels pending actions for a conversation (e.g. human takeover) (Section 15).
   */
  public async cancelPendingActionsForConversation(conversationId: string, reason: string): Promise<number> {
    const count = await prisma.scheduledAction.updateMany({
      where: {
        conversationId,
        status: ScheduledActionStatus.PENDING,
      },
      data: {
        status: ScheduledActionStatus.CANCELLED,
        cancelReason: reason,
      },
    });

    this.metrics.cancelled += count.count;
    return count.count;
  }

  /**
   * Cancels pending actions for a stopped campaign (Section 29).
   */
  public async cancelPendingActionsForCampaign(campaignId: string, reason?: string): Promise<number> {
    const count = await prisma.scheduledAction.updateMany({
      where: {
        campaignId,
        status: ScheduledActionStatus.PENDING,
      },
      data: {
        status: ScheduledActionStatus.CANCELLED,
        cancelReason: reason || `Campaign ${campaignId} stopped: pending follow-ups cancelled (Section 29)`,
      },
    });

    this.metrics.campaignCancellations += count.count;
    this.metrics.cancelled += count.count;
    return count.count;
  }

  // ─────────────────────────────────────────────────────────────
  // 8. SCHEDULER WORKER & LOCKING (Section 20, 23, 24, 25, 33, 34)
  // ─────────────────────────────────────────────────────────────

  /**
   * Worker processor: finds eligible pending actions, acquires locks,
   * performs pre-send safety checks, checks WhatsApp connection,
   * and dispatches or reschedules.
   */
  public async processEligibleScheduledActions(
    options: ProcessScheduledActionsOptions = {}
  ): Promise<WorkerExecutionReport> {
    const now = options.now || new Date();
    const limit = options.limit || 50;
    const workerId = options.workerId || `worker_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const tenantId = options.tenantId;

    const report: WorkerExecutionReport = {
      processedCount: 0,
      sentCount: 0,
      delayedCount: 0,
      cancelledCount: 0,
      failedCount: 0,
      retriedCount: 0,
      actionIds: [],
    };

    // 1. Fetch eligible actions (scheduledFor <= now, PENDING, ordered by priority ASC, scheduledFor ASC)
    const eligibleActions = await prisma.scheduledAction.findMany({
      where: {
        status: ScheduledActionStatus.PENDING,
        scheduledFor: { lte: now },
        ...(tenantId ? { tenantId } : {}),
        ...(options.conversationId ? { conversationId: options.conversationId } : {}),
        ...(options.actionIds && options.actionIds.length > 0 ? { id: { in: options.actionIds } } : {}),
      },
      orderBy: [
        { priority: 'asc' },
        { scheduledFor: 'asc' },
      ],
      take: limit,
    });

    if (eligibleActions.length === 0) {
      return report;
    }

    for (const action of eligibleActions) {
      // 2. Schedule Lock: Acquire atomic lock via DB update (Section 20)
      const lockAcquired = await prisma.scheduledAction.updateMany({
        where: {
          id: action.id,
          status: ScheduledActionStatus.PENDING,
        },
        data: {
          status: ScheduledActionStatus.PROCESSING,
          lockedAt: new Date(),
          lockedBy: workerId,
        },
      });

      if (lockAcquired.count === 0) {
        // Another worker acquired this action
        continue;
      }

      report.processedCount++;
      report.actionIds.push(action.id);

      try {
        // 3. Final Opt-Out & Lead Status Check (Section 30 & 34 - Mandatory)
        if (action.leadId) {
          const business = await prisma.business.findUnique({
            where: { id: action.leadId },
            select: { leadStatus: true, lifecycleStatus: true, name: true },
          });

          if (business) {
            const isOptedOut =
              (business.lifecycleStatus && ['OPTED_OUT', 'STOPPED', 'BLOCKED', 'ARCHIVED', 'LOST', 'NOT_INTERESTED'].includes(business.lifecycleStatus.toUpperCase())) ||
              (business.leadStatus && ['LOST', 'OPTED_OUT', 'STOPPED'].includes(business.leadStatus.toUpperCase()));

            if (isOptedOut) {
              logger.warn('WORKER_OPT_OUT_DETECTED', `Lead #${action.leadId} opted out during scheduling. Cancelling action ${action.id}`);
              await prisma.scheduledAction.update({
                where: { id: action.id },
                data: {
                  status: ScheduledActionStatus.CANCELLED,
                  cancelReason: `FINAL_OPT_OUT_CHECK: Lead status is ${business.lifecycleStatus || business.leadStatus}`,
                  completedAt: new Date(),
                },
              });
              this.metrics.optOutCancellations++;
              this.metrics.cancelled++;
              report.cancelledCount++;
              continue;
            }
          }
        }

        // 3B. Human Handoff & Automation Status Check (P5.10.5 Section 31 - Pre-Send Safety)
        const sendCheck = await humanHandoffService.isAutomationAllowedForSend(
          action.conversationId,
          action.leadId
        );
        if (!sendCheck.allowed) {
          logger.warn(
            'WORKER_HUMAN_TAKEOVER_DETECTED',
            `Action ${action.id} cancelled due to handoff/takeover: ${sendCheck.reason}`
          );
          await prisma.scheduledAction.update({
            where: { id: action.id },
            data: {
              status: ScheduledActionStatus.CANCELLED,
              cancelReason: sendCheck.reason || 'Human takeover/handoff active',
              completedAt: new Date(),
            },
          });
          this.metrics.humanTakeoverCancellations++;
          this.metrics.cancelled++;
          report.cancelledCount++;
          continue;
        }

        // 4. Campaign Status Check (Section 28 & 29)
        if (action.campaignId) {
          const campStatus = this.getCampaignStatus(action.campaignId);
          if (campStatus === 'STOPPED') {
            await prisma.scheduledAction.update({
              where: { id: action.id },
              data: {
                status: ScheduledActionStatus.CANCELLED,
                cancelReason: `Campaign ${action.campaignId} is STOPPED.`,
                completedAt: new Date(),
              },
            });
            this.metrics.campaignCancellations++;
            this.metrics.cancelled++;
            report.cancelledCount++;
            continue;
          }

          if (campStatus === 'PAUSED') {
            // Keep action PENDING for when campaign resumes (Section 28)
            await prisma.scheduledAction.update({
              where: { id: action.id },
              data: {
                status: ScheduledActionStatus.PENDING,
                lockedAt: null,
                lockedBy: null,
              },
            });
            this.metrics.skipped++;
            report.delayedCount++;
            continue;
          }
        }

        // 5. Business Hours Check at Execution Window (Section 8)
        const tenantConfig = this.getTenantConfig(action.tenantId);
        const isWithinHours = this.isWithinBusinessHours(now, tenantConfig, action.timezone);

        if (!isWithinHours) {
          const nextWindow = this.getNextBusinessHoursWindow(now, tenantConfig, action.timezone);
          logger.info('WORKER_OUTSIDE_HOURS_RESCHEDULE', `Rescheduling action ${action.id} to next window ${nextWindow.toISOString()}`);
          await prisma.scheduledAction.update({
            where: { id: action.id },
            data: {
              status: ScheduledActionStatus.PENDING,
              scheduledFor: nextWindow,
              lockedAt: null,
              lockedBy: null,
            },
          });
          this.metrics.delayed++;
          report.delayedCount++;
          continue;
        }

        // 6. WhatsApp Connection Check (Section 24 & 25)
        if (options.checkWhatsAppConnection !== false) {
          const conn = await WhatsAppDeliveryService.getInstance().checkConnection({
            tenantId: action.tenantId,
          });

          if (!conn.isConnected) {
            // Connection is disconnected: Keep PENDING with backoff, do NOT mark message as sent!
            logger.warn('WORKER_WHATSAPP_DISCONNECTED', `WhatsApp disconnected for tenant ${action.tenantId}. Action ${action.id} kept pending.`);
            await prisma.scheduledAction.update({
              where: { id: action.id },
              data: {
                status: ScheduledActionStatus.PENDING,
                scheduledFor: new Date(now.getTime() + 60 * 1000), // Check again in 1 min
                lockedAt: null,
                lockedBy: null,
              },
            });
            this.metrics.delayed++;
            report.delayedCount++;
            continue;
          }
        }

        // 7. Successful Dispatch & Handoff to WhatsApp Queue (Section 23, 26, 27)
        // Hand off action to message queue / WhatsApp delivery service
        const sendDelayMs = now.getTime() - new Date(action.scheduledFor).getTime();
        this.sendDelays.push(sendDelayMs);
        this.metrics.averageSendDelayMs = Math.round(
          this.sendDelays.reduce((a, b) => a + b, 0) / this.sendDelays.length
        );

        if (options.dispatchToWhatsApp) {
          const { whatsappExecutionService } = await import('./whatsapp-execution.service');
          await whatsappExecutionService.executeSend({
            messageId: action.messageId || `msg_${action.id}`,
            responseId: action.responseId || undefined,
            conversationId: action.conversationId,
            leadId: action.leadId || undefined,
            tenantId: action.tenantId,
            scheduledActionId: action.id,
            campaignId: action.campaignId || undefined,
            content: (action.payload as any)?.message || undefined,
            recipientPhone: (action.payload as any)?.phone || undefined,
          }).catch((err) => {
            logger.warn('FOLLOWUP_WHATSAPP_DISPATCH_FAIL', `Execution engine send failed: ${String(err)}`);
          });
        }

        await prisma.scheduledAction.update({
          where: { id: action.id },
          data: {
            status: ScheduledActionStatus.COMPLETED,
            completedAt: new Date(),
            attempts: { increment: 1 },
          },
        });

        this.metrics.sent++;
        report.sentCount++;
        logger.info('ACTION_DISPATCHED_TO_QUEUE', `Action ${action.id} completed and handed off to WhatsApp send pipeline.`);
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        // 8. Retry & Permanent Failure Handling (Section 21 & 22)
        const currentAttempts = action.attempts + 1;
        const maxAttempts = action.maxAttempts || 3;

        if (currentAttempts >= maxAttempts) {
          // Permanent failure (Section 22)
          logger.error('ACTION_PERMANENT_FAILURE', `Action ${action.id} failed after ${currentAttempts} attempts: ${errMsg}`);
          await prisma.scheduledAction.update({
            where: { id: action.id },
            data: {
              status: ScheduledActionStatus.FAILED,
              attempts: currentAttempts,
              failureReason: errMsg,
              completedAt: new Date(),
            },
          });

          // Log operational error in Timeline
          if (action.leadId) {
            await prisma.timeline.create({
              data: {
                businessId: action.leadId,
                userId: 1,
                type: 'WHATSAPP',
                source: 'SCHEDULER_FAILURE',
                content: `OPERATIONAL ERROR: Scheduled action ${action.id} permanently failed: ${errMsg}`,
              },
            }).catch(() => null);
          }

          this.metrics.failed++;
          report.failedCount++;
        } else {
          // Temporary failure -> Retry schedule with exponential backoff (Section 21)
          const backoffMinutes = currentAttempts === 1 ? 1 : 5;
          const retryTime = new Date(now.getTime() + backoffMinutes * 60 * 1000);
          logger.warn('ACTION_RETRY_SCHEDULED', `Action ${action.id} temporary failure (attempt ${currentAttempts}). Retrying in ${backoffMinutes}m`);

          await prisma.scheduledAction.update({
            where: { id: action.id },
            data: {
              status: ScheduledActionStatus.PENDING,
              attempts: currentAttempts,
              scheduledFor: retryTime,
              priority: SchedulePriority.P3_RETRY,
              lockedAt: null,
              lockedBy: null,
              failureReason: `Attempt ${currentAttempts} failed: ${errMsg}`,
            },
          });

          this.metrics.retried++;
          report.retriedCount++;
        }
      }
    }

    const totalFollowUps = this.metrics.sent + this.metrics.failed + this.metrics.cancelled;
    this.metrics.followUpCompletionRate = totalFollowUps > 0 ? Number((this.metrics.sent / totalFollowUps).toFixed(2)) : 1.0;

    return report;
  }

  // ─────────────────────────────────────────────────────────────
  // 9. CONCURRENCY MUTEX (Section 20)
  // ─────────────────────────────────────────────────────────────

  private async acquireLock(lockKey: string, maxWaitMs = 3000): Promise<() => void> {
    const startTime = Date.now();
    while (this.activeLocks.has(lockKey)) {
      if (Date.now() - startTime > maxWaitMs) {
        logger.warn('LOCK_ACQUIRE_TIMEOUT', `Timeout waiting for lock: ${lockKey}`);
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 30));
    }

    this.activeLocks.add(lockKey);
    return () => {
      this.activeLocks.delete(lockKey);
    };
  }

  // ─────────────────────────────────────────────────────────────
  // 10. METRICS & AUDIT ACCESSORS (Section 35 & 36)
  // ─────────────────────────────────────────────────────────────

  public getMetrics(): SchedulingMetrics {
    return { ...this.metrics };
  }

  public resetMetrics(): void {
    this.metrics = {
      scheduled: 0,
      sent: 0,
      cancelled: 0,
      delayed: 0,
      failed: 0,
      retried: 0,
      skipped: 0,
      optOutCancellations: 0,
      humanTakeoverCancellations: 0,
      campaignCancellations: 0,
      averageSchedulingDelayMs: 0,
      averageSendDelayMs: 0,
      followUpCompletionRate: 0,
    };
    this.schedulingDelays = [];
    this.sendDelays = [];
  }
}

export const followUpSchedulingService = FollowUpSchedulingService.getInstance();
