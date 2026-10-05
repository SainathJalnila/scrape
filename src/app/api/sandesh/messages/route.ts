import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { 
  getSandeshMessages, 
  sendSandeshMessage, 
  findOrCreateSandeshContact, 
  getSandeshConnections 
} from '@/lib/sandesh';
import { resolvePhoneWithAI } from '@/lib/phone-normalizer';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = Number(session.id);

    const { searchParams } = new URL(request.url);
    const contactId = searchParams.get('contactId');
    const phone = searchParams.get('phone');
    const businessIdStr = searchParams.get('businessId');
    const businessId = businessIdStr ? Number(businessIdStr) : null;

    const messagesList: any[] = [];

    // 1. Fetch Sandesh messages
    if (contactId) {
      const allSandeshMessages = await getSandeshMessages({ limit: 100 });
      const contactMsgs = allSandeshMessages.filter(m => m.contactId === contactId);
      for (const m of contactMsgs) {
        messagesList.push({
          id: m.id,
          source: 'SANDESH',
          content: m.content,
          direction: m.direction || 'OUTBOUND',
          status: m.status || 'SENT',
          createdAt: m.createdAt,
        });
      }
    }

    // 2. Fetch local Timeline entries for this business
    if (businessId) {
      const timelines = await prisma.timeline.findMany({
        where: {
          userId,
          businessId,
        },
        orderBy: { createdAt: 'asc' },
      });

      for (const t of timelines) {
        // If content isn't already in list
        const exists = messagesList.some(m => m.content === t.content && Math.abs(new Date(m.createdAt).getTime() - new Date(t.createdAt).getTime()) < 60000);
        if (!exists) {
          messagesList.push({
            id: `timeline-${t.id}`,
            source: 'TIMELINE',
            type: t.type,
            content: t.content || '',
            direction: 'OUTBOUND',
            status: 'SENT',
            createdAt: t.createdAt.toISOString(),
          });
        }
      }
    }

    // Sort chronologically
    messagesList.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    return NextResponse.json({
      success: true,
      messages: messagesList,
    });
  } catch (error: any) {
    console.error('[API] Error loading messages:', error);
    return NextResponse.json({ error: error.message || 'Failed to load messages' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = Number(session.id);

    const body = await request.json();
    const { phone, businessId: bId, contactId: cId, connectionId: connId, content, contactName } = body;

    if (!content || !content.trim()) {
      return NextResponse.json({ error: 'Message content cannot be empty' }, { status: 400 });
    }

    if (!phone && !cId) {
      return NextResponse.json({ error: 'Phone number or contactId is required' }, { status: 400 });
    }

    // 1. Resolve contactId in Sandesh
    let resolvedContactId = cId;
    let normalizedPhone = phone;

    if (phone) {
      let bizContext: any = { name: contactName };
      if (bId) {
        const biz = await prisma.business.findUnique({
          where: { id: Number(bId) },
          select: { name: true, city: true, state: true, address: true },
        });
        if (biz) {
          bizContext = { ...bizContext, ...biz };
        }
      }
      normalizedPhone = await resolvePhoneWithAI(phone, bizContext);
    }

    if (!resolvedContactId && normalizedPhone) {
      const contact = await findOrCreateSandeshContact({
        phoneNumber: normalizedPhone,
        firstName: contactName || 'Lead',
      });
      if (contact) {
        resolvedContactId = contact.id;
      }
    }

    // P6.3: WhatsApp Availability Check
    if (bId) {
      const biz = await prisma.business.findUnique({
        where: { id: Number(bId) },
        select: { id: true, whatsappStatus: true, whatsappCheckedAt: true },
      });
      if (biz) {
        const { whatsappAvailabilityService } = await import('@/services/whatsapp-availability.service');
        let status = (biz as any).whatsappStatus || 'UNKNOWN';
        if (!whatsappAvailabilityService.isCacheValid((biz as any).whatsappCheckedAt, status) || status === 'UNKNOWN') {
          const checkRes = await whatsappAvailabilityService.checkLeadAvailability(biz.id);
          status = checkRes.status;
        }

        if (status === 'NOT_AVAILABLE') {
          return NextResponse.json({
            success: false,
            error: 'WHATSAPP_NOT_AVAILABLE',
            message: 'This mobile number is verified as unavailable on WhatsApp. Message sending blocked.',
            whatsappStatus: 'NOT_AVAILABLE',
          }, { status: 422 });
        }
      }
    }

    if (!resolvedContactId) {
      return NextResponse.json({ error: 'Could not create or find contact in WhatsApp API' }, { status: 400 });
    }

    // 2. Resolve connectionId in Sandesh
    let resolvedConnectionId = connId;
    if (!resolvedConnectionId) {
      const connections = await getSandeshConnections();
      const active = connections.find(c => c.status === 'CONNECTED') || connections[0];
      if (active) {
        resolvedConnectionId = active.id;
      }
    }

    // If no active connection exists on Sandesh platform
    if (!resolvedConnectionId) {
      // Record locally in Timeline and AutosenderLog so user's message is preserved
      if (bId) {
        await prisma.timeline.create({
          data: {
            businessId: Number(bId),
            userId,
            type: 'WHATSAPP',
            content: content.trim(),
            source: 'MESSAGE_ROOM',
          },
        });
      }

      return NextResponse.json({
        success: false,
        warning: 'NO_ACTIVE_CONNECTION',
        message: 'No active WhatsApp connection found in your Sandesh workspace. Please scan the QR code in your Sandesh dashboard to connect WhatsApp. Message was saved to your local CRM timeline.',
        savedLocally: true,
      }, { status: 200 });
    }

    // 3. Dispatch to Sandesh Public API
    const idempotencyKey = `snd-msg-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const sendResult = await sendSandeshMessage({
      connectionId: resolvedConnectionId,
      contactId: resolvedContactId,
      content: content.trim(),
      idempotencyKey,
    });

    // 4. Record in local Timeline & AutosenderLog
    const businessId = bId ? Number(bId) : null;
    if (businessId) {
      await prisma.timeline.create({
        data: {
          businessId,
          userId,
          type: 'WHATSAPP',
          content: content.trim(),
          source: 'SANDESH',
        },
      });

      await prisma.autosenderLog.create({
        data: {
          businessId,
          userId,
          phone: phone || '',
          message: content.trim(),
          status: sendResult.success ? 'SENT' : 'FAILED',
          error: sendResult.success ? null : (sendResult.message || 'Send failed'),
        },
      });
    }

    if (!sendResult.success) {
      return NextResponse.json({
        success: false,
        error: sendResult.message || 'WhatsApp sending failed',
        details: sendResult,
      }, { status: sendResult.statusCode || 400 });
    }

    return NextResponse.json({
      success: true,
      data: sendResult.data,
      message: 'Message enqueued successfully',
    });
  } catch (error: any) {
    console.error('[API] Error sending message:', error);
    return NextResponse.json({ error: error.message || 'Failed to send message' }, { status: 500 });
  }
}
