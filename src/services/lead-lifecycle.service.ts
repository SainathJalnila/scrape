/**
 * P4.6 — Lead Lifecycle Synchronization Engine
 *
 * Provides a reliable, auditable, conflict-safe lead lifecycle synchronization service
 * ensuring consistency across Extractly, Sandesh, and WhatsApp events.
 */

import { prisma } from '@/lib/prisma';
import { logger } from '@/lib/logger';
import {
  LeadLifecycleStatus,
  LifecycleEventType,
  EVENT_TYPE_TO_STATUS,
  canTransitionLifecycle,
  LifecycleEventEnvelope,
} from '@/contracts/lead-lifecycle-contract';

export interface TransitionRequest extends Partial<LifecycleEventEnvelope> {
  leadId: string | number;
  tenantId: string;
  source: string;
  eventType?: string;
  targetStatus?: LeadLifecycleStatus;
  eventId?: string;
  campaignId?: string | null;
  messageId?: string | null;
  contactId?: string | null;
  correlationId?: string | null;
  reason?: string | null;
  metadata?: Record<string, unknown> | null;
  timestamp?: Date | string;
  isManualOverride?: boolean;
}

export interface TransitionResult {
  success: boolean;
  leadId: number;
  previousStatus: string | null;
  newStatus: string;
  eventId: string;
  isDuplicate?: boolean;
  conflictResolved?: boolean;
  businessName?: string;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export class LeadLifecycleService {
  /**
   * Records a lifecycle state transition with idempotency, tenant isolation,
   * monotonic conflict resolution, and full audit logging.
   */
  async recordLifecycleTransition(req: TransitionRequest): Promise<TransitionResult> {
    const rawLeadId = req.leadId;
    const numericLeadId =
      typeof rawLeadId === 'number' ? rawLeadId : parseInt(String(rawLeadId), 10);

    if (isNaN(numericLeadId) || numericLeadId <= 0) {
      return {
        success: false,
        leadId: 0,
        previousStatus: null,
        newStatus: '',
        eventId: req.eventId || '',
        error: {
          code: 'INVALID_LEAD_ID',
          message: `Invalid leadId provided: '${rawLeadId}'. Expected a positive integer.`,
        },
      };
    }

    const eventId =
      req.eventId ||
      `evt_${numericLeadId}_${req.eventType || req.targetStatus || 'TRANSITION'}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const eventTime = req.timestamp ? new Date(req.timestamp) : new Date();
    const source = req.source || 'SYSTEM';

    logger.info('STATUS_TRANSITION_STARTED', `Initiating transition for lead #${numericLeadId}`, {
      tenantId: req.tenantId,
      leadId: numericLeadId,
      campaignId: req.campaignId || undefined,
      messageId: req.messageId || undefined,
      eventId,
      source,
      eventType: req.eventType,
      targetStatus: req.targetStatus,
    });

    // 1. Idempotency Check (Step 14)
    const existingEvent = await prisma.leadLifecycleEvent.findUnique({
      where: { eventId },
    });

    if (existingEvent) {
      logger.info('DUPLICATE_EVENT', 'Event already processed. Returning idempotent response.', {
        tenantId: req.tenantId,
        leadId: numericLeadId,
        eventId,
      });

      return {
        success: true,
        leadId: numericLeadId,
        previousStatus: existingEvent.previousStatus,
        newStatus: existingEvent.newStatus,
        eventId,
        isDuplicate: true,
      };
    }

    // 2. Lead Resolution (Step 4)
    const business = await prisma.business.findUnique({
      where: { id: numericLeadId },
    });

    if (!business) {
      logger.warn('STATUS_TRANSITION_REJECTED', `Lead #${numericLeadId} not found in database`, {
        tenantId: req.tenantId,
        leadId: numericLeadId,
        eventId,
        reason: 'LEAD_NOT_FOUND',
      });

      return {
        success: false,
        leadId: numericLeadId,
        previousStatus: null,
        newStatus: '',
        eventId,
        error: {
          code: 'LEAD_NOT_FOUND',
          message: `Lead #${numericLeadId} not found in Extractly database.`,
        },
      };
    }

    // 3. Tenant Isolation (Step 19)
    const expectedTenantId = (process.env.SANDESH_TENANT_ID || '').trim();
    if (expectedTenantId && req.tenantId) {
      const isMatchingTenant =
        req.tenantId.toLowerCase() === expectedTenantId.toLowerCase();
      if (!isMatchingTenant) {
        logger.warn('STATUS_TRANSITION_REJECTED', `Tenant mismatch: ${req.tenantId} != ${expectedTenantId}`, {
          eventTenantId: req.tenantId,
          expectedTenantId,
          leadId: numericLeadId,
          eventId,
          reason: 'TENANT_MISMATCH',
        });

        return {
          success: false,
          leadId: numericLeadId,
          previousStatus: business.lifecycleStatus || business.leadStatus || null,
          newStatus: '',
          eventId,
          error: {
            code: 'TENANT_MISMATCH',
            message: `Tenant isolation violation: Event tenant '${req.tenantId}' is not authorized for workspace '${expectedTenantId}'.`,
          },
        };
      }
    }

    // 4. Resolve Target Status
    let targetStatus: LeadLifecycleStatus | undefined = req.targetStatus;
    if (!targetStatus && req.eventType) {
      targetStatus = EVENT_TYPE_TO_STATUS[req.eventType as LifecycleEventType];
    }

    if (!targetStatus) {
      return {
        success: false,
        leadId: numericLeadId,
        previousStatus: business.lifecycleStatus || business.leadStatus || null,
        newStatus: '',
        eventId,
        error: {
          code: 'UNKNOWN_TARGET_STATUS',
          message: `Could not resolve target lifecycle status from eventType '${req.eventType}' or targetStatus '${req.targetStatus}'.`,
        },
      };
    }

    // Derive current lifecycle state
    const currentStatus =
      business.lifecycleStatus ||
      (business.status === 'CUSTOMER'
        ? LeadLifecycleStatus.CUSTOMER
        : business.leadStatus === 'REPLIED'
        ? LeadLifecycleStatus.REPLIED
        : business.leadStatus === 'OUTREACH_READY'
        ? LeadLifecycleStatus.OUTREACH_READY
        : business.leadStatus === 'QUALIFIED'
        ? LeadLifecycleStatus.QUALIFIED
        : business.leadStatus === 'CONTACTED'
        ? LeadLifecycleStatus.SENT
        : business.leadStatus === 'LOST'
        ? LeadLifecycleStatus.LOST
        : business.pipelineStage === 'OUTREACH_READY'
        ? LeadLifecycleStatus.OUTREACH_READY
        : business.pipelineStage === 'QUALIFIED'
        ? LeadLifecycleStatus.QUALIFIED
        : business.pipelineStage === 'ENRICHED'
        ? LeadLifecycleStatus.ANALYZED
        : LeadLifecycleStatus.DISCOVERED);

    // 5. Transition Rules & Conflict Handling (Step 5, 15, 17)
    const transitionCheck = canTransitionLifecycle(currentStatus, targetStatus, {
      allowManualOverride: req.isManualOverride,
    });

    if (!transitionCheck.allowed) {
      if (transitionCheck.isConflict) {
        // Conflict resolution: Monotonically preserve advanced status (e.g. keep READ over delayed SENT)
        logger.warn('SYNC_CONFLICT', `Sync conflict on lead #${numericLeadId}: ${transitionCheck.reason}`, {
          tenantId: req.tenantId,
          leadId: numericLeadId,
          currentStatus,
          targetStatus,
          eventId,
          reason: transitionCheck.reason,
        });

        // Record the event in history for complete auditability without overwriting the state
        await prisma.leadLifecycleEvent.create({
          data: {
            eventId,
            leadId: numericLeadId,
            tenantId: req.tenantId,
            campaignId: req.campaignId || null,
            messageId: req.messageId || null,
            correlationId: req.correlationId || null,
            previousStatus: currentStatus,
            newStatus: currentStatus, // Keep current
            source: req.source || 'WHATSAPP',
            reason: `[SYNC_CONFLICT_RESOLVED] ${transitionCheck.reason}`,
            metadata: {
              attemptedStatus: targetStatus,
              conflictResolved: true,
              ...(req.metadata || {}),
            },
            timestamp: eventTime,
          },
        });

        return {
          success: true,
          leadId: numericLeadId,
          previousStatus: currentStatus,
          newStatus: currentStatus,
          eventId,
          conflictResolved: true,
          businessName: business.name,
        };
      }

      logger.warn('STATUS_TRANSITION_REJECTED', `Transition rejected for lead #${numericLeadId}: ${transitionCheck.reason}`, {
        tenantId: req.tenantId,
        leadId: numericLeadId,
        currentStatus,
        targetStatus,
        eventId,
        reason: transitionCheck.reason,
      });

      return {
        success: false,
        leadId: numericLeadId,
        previousStatus: currentStatus,
        newStatus: targetStatus,
        eventId,
        error: {
          code: 'INVALID_TRANSITION',
          message: transitionCheck.reason || `Transition from '${currentStatus}' to '${targetStatus}' rejected.`,
        },
      };
    }

    // 6. Execute Atomic Transition & Synchronization (Step 8, 9, 10, 11, 12)
    const updateData: Record<string, unknown> = {
      lifecycleStatus: targetStatus,
    };

    let timelineType: 'WHATSAPP' | 'NOTE' | 'LEAD_CONVERSION' = 'NOTE';
    let timelineContent: string = req.reason || `Lead lifecycle updated to ${targetStatus}`;

    switch (targetStatus) {
      case LeadLifecycleStatus.QUALIFIED:
        updateData.pipelineStage = 'QUALIFIED';
        updateData.leadStatus = 'QUALIFIED';
        break;

      case LeadLifecycleStatus.OUTREACH_READY:
        updateData.pipelineStage = 'OUTREACH_READY';
        updateData.leadStatus = 'OUTREACH_READY';
        break;

      case LeadLifecycleStatus.QUEUED:
        // Sandesh has accepted the lead for campaign dispatch
        timelineType = 'WHATSAPP';
        timelineContent = `WhatsApp outreach queued (Campaign: ${req.campaignId || 'Default'})`;
        break;

      case LeadLifecycleStatus.SENDING:
        timelineType = 'WHATSAPP';
        timelineContent = 'WhatsApp message sending in progress';
        break;

      case LeadLifecycleStatus.SENT:
        updateData.leadStatus = 'CONTACTED';
        updateData.messageSent = true;
        updateData.lastMessageAt = eventTime;
        timelineType = 'WHATSAPP';
        timelineContent = req.reason || `WhatsApp outreach message sent (Message ID: ${req.messageId || 'wamid'})`;
        break;

      case LeadLifecycleStatus.DELIVERED:
        timelineType = 'WHATSAPP';
        timelineContent = `WhatsApp message delivered to recipient`;
        break;

      case LeadLifecycleStatus.READ:
        timelineType = 'WHATSAPP';
        timelineContent = `WhatsApp message read by recipient`;
        break;

      case LeadLifecycleStatus.REPLIED:
        // Step 11 & Step 24: Set strictly to REPLIED. Never auto-classify as INTERESTED.
        updateData.leadStatus = 'REPLIED';
        timelineType = 'WHATSAPP';
        timelineContent = req.reason || `Customer replied to WhatsApp outreach`;
        break;

      case LeadLifecycleStatus.INTERESTED:
        updateData.leadStatus = 'PROPOSAL';
        break;

      case LeadLifecycleStatus.OPPORTUNITY:
        updateData.leadStatus = 'NEGOTIATION';
        break;

      case LeadLifecycleStatus.CUSTOMER:
        updateData.status = 'CUSTOMER';
        updateData.leadStatus = 'WON';
        updateData.leadConvertedAt = eventTime;
        if (req.metadata && typeof req.metadata === 'object') {
          const meta = req.metadata as Record<string, unknown>;
          const rawRevenue = meta.revenue ?? meta.leadValue ?? meta.amount;
          if (rawRevenue !== undefined && rawRevenue !== null) {
            const numRev = Number(rawRevenue);
            if (!isNaN(numRev) && numRev >= 0) {
              updateData.leadValue = numRev;
            }
          }
        }
        timelineType = 'LEAD_CONVERSION';
        timelineContent = 'Lead converted to CUSTOMER';
        break;

      case LeadLifecycleStatus.LOST:
        updateData.leadStatus = 'LOST';
        timelineContent = req.reason || 'Lead marked as LOST';
        break;
    }

    // Atomic update of Business + LeadLifecycleEvent audit log
    await prisma.$transaction(async (tx) => {
      await tx.business.update({
        where: { id: numericLeadId },
        data: updateData,
      });

      await tx.leadLifecycleEvent.create({
        data: {
          eventId,
          leadId: numericLeadId,
          tenantId: req.tenantId,
          campaignId: req.campaignId || null,
          messageId: req.messageId || null,
          correlationId: req.correlationId || null,
          previousStatus: currentStatus,
          newStatus: targetStatus,
          source,
          reason: req.reason || null,
          metadata: req.metadata ? JSON.parse(JSON.stringify(req.metadata)) : undefined,
          timestamp: eventTime,
        },
      });

      // Record timeline entry if applicable
      await tx.timeline.create({
        data: {
          businessId: numericLeadId,
          userId: business.userId,
          type: timelineType,
          source,
          content: timelineContent,
          createdAt: eventTime,
        },
      });
    });

    logger.info('STATUS_TRANSITION_SUCCESS', `Lead #${numericLeadId} transitioned from ${currentStatus} to ${targetStatus}`, {
      tenantId: req.tenantId,
      leadId: numericLeadId,
      previousStatus: currentStatus,
      newStatus: targetStatus,
      eventId,
      source,
    });

    return {
      success: true,
      leadId: numericLeadId,
      previousStatus: currentStatus,
      newStatus: targetStatus,
      eventId,
      businessName: business.name,
    };
  }

  /**
   * Retrieves full lifecycle audit history for a lead.
   */
  async getLeadLifecycleHistory(leadId: number) {
    return prisma.leadLifecycleEvent.findMany({
      where: { leadId },
      orderBy: { timestamp: 'asc' },
    });
  }
}

export const leadLifecycleService = new LeadLifecycleService();
