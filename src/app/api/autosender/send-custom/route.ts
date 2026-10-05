/**
 * POST /api/autosender/send-custom
 * Send a customized WhatsApp message to a specific business.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { sendWhatsAppMessage } from '@/services/autosender.service';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { businessId, message } = body;

    if (!businessId || !message) {
      return NextResponse.json({ error: 'Business ID and message are required' }, { status: 400 });
    }

    const business = await prisma.business.findUnique({
      where: { id: businessId },
    });

    if (!business || business.userId !== session.id) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 });
    }

    if (!business.phone) {
      return NextResponse.json({ error: 'Business has no phone number' }, { status: 400 });
    }

    // P6.3: WhatsApp Availability Verification (Requirement 10)
    const { whatsappAvailabilityService } = await import('@/services/whatsapp-availability.service');
    let whatsappStatus = (business as any).whatsappStatus || 'UNKNOWN';

    const isCacheValid = whatsappAvailabilityService.isCacheValid(
      (business as any).whatsappCheckedAt,
      whatsappStatus
    );

    if (!isCacheValid || whatsappStatus === 'UNKNOWN') {
      const checkRes = await whatsappAvailabilityService.checkLeadAvailability(business.id);
      whatsappStatus = checkRes.status;
    }

    if (whatsappStatus === 'NOT_AVAILABLE') {
      return NextResponse.json(
        {
          success: false,
          error: 'WHATSAPP_NOT_AVAILABLE',
          message: 'The recipient mobile number has been verified as unavailable on WhatsApp. Message sending is blocked.',
          whatsappStatus: 'NOT_AVAILABLE',
        },
        { status: 422 }
      );
    }

    if (whatsappStatus === 'CHECK_FAILED') {
      return NextResponse.json(
        {
          success: false,
          error: 'CHECK_FAILED',
          message: 'WhatsApp availability verification failed. Please retry verification or check session connection.',
          whatsappStatus: 'CHECK_FAILED',
        },
        { status: 422 }
      );
    }

    // Fetch config for channel ID and token (optional, falls back to Sandesh API)
    const config = await (prisma as any).autosenderConfig.findUnique({
      where: { userId: session.id },
    });

    const result = await sendWhatsAppMessage(
      business.phone,
      message,
      config?.channelId,
      config?.apiToken,
      {
        name: business.name,
        city: business.city,
        state: business.state,
        country: (business as any).country,
        address: business.address,
      }
    );

    // Log the result
    await (prisma as any).autosenderLog.create({
      data: {
        businessId: business.id,
        userId: session.id,
        phone: business.phone,
        message: message,
        status: result.success ? 'SENT' : 'FAILED',
        error: result.error || null,
      },
    });

    if (result.success) {
      await prisma.business.update({
        where: { id: business.id },
        data: { messageSent: true, lastMessageAt: new Date() },
      });

      await (prisma as any).timeline.create({
        data: {
          businessId: business.id,
          userId: session.id,
          type: 'WHATSAPP',
          content: `Manual Send: ${message.substring(0, 150)}...`,
          source: 'AUTOSENDER_MANUAL',
        },
      });

      return NextResponse.json({ success: true, messageId: result.messageId });
    } else {
      console.log("This result: ", result);
      return NextResponse.json({ error: result.error }, { status: 500 });
    }
  } catch (err: any) {
    console.log(err.message, err.code);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
