/**
 * P4.5 — WhatsApp Inbound Reply Handling Service for Extractly
 */

import { prisma } from '@/lib/prisma';
import { LeadStatus } from '@/generated/client';

export interface ProcessInboundReplyInput {
  leadId: number;
  content: string;
  contactPhone?: string;
  replyToMessageId?: string | null;
  receivedAt?: Date;
}

export interface ProcessInboundReplyResult {
  success: boolean;
  leadId: number;
  leadStatus: LeadStatus;
  timelineId?: number;
  businessName: string;
  error?: string;
}

export async function processInboundReply(
  input: ProcessInboundReplyInput
): Promise<ProcessInboundReplyResult> {
  const { leadId, content, receivedAt, replyToMessageId } = input;
  const replyDate = receivedAt || new Date();

  const business = await prisma.business.findUnique({
    where: { id: leadId },
  });

  if (!business) {
    throw new Error(`Lead with id #${leadId} not found`);
  }

  // Step 11: Mark lead as REPLIED (never automatically INTERESTED)
  const updated = await prisma.business.update({
    where: { id: leadId },
    data: {
      leadStatus: LeadStatus.REPLIED,
    },
  });

  // Step 8: Update conversation history in timeline
  const timeline = await prisma.timeline.create({
    data: {
      businessId: leadId,
      userId: business.userId,
      type: 'WHATSAPP',
      source: 'INBOUND_REPLY',
      content: content || '[Inbound WhatsApp reply]',
      createdAt: replyDate,
    },
  });

  return {
    success: true,
    leadId,
    leadStatus: updated.leadStatus!,
    timelineId: timeline.id,
    businessName: updated.name,
  };
}
