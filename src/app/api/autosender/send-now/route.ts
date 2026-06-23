/**
 * POST /api/autosender/send-now
 * Manually trigger the autosender for specific business IDs or run full campaign
 * Body: { businessIds?: number[], all?: boolean }
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { generateAIMessage, sendWhatsAppMessage } from '@/services/autosender.service';

const DELAY_MS = 1500;
function delay(ms: number) { return new Promise(r => setTimeout(r, ms)); }

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { businessIds, all = false } = body;

    // Fetch config
    const config = await (prisma as any).autosenderConfig.findUnique({
      where: { userId: session.id },
    });

    if (!config) {
      return NextResponse.json({ error: 'No autosender config found. Please configure first.' }, { status: 400 });
    }

    if (!config.isActive) {
      return NextResponse.json({ error: 'AutoSender is disabled. Enable it in settings first.' }, { status: 400 });
    }

    // Build business filter
    let where: any = { userId: session.id, phone: { not: null } };

    if (businessIds?.length > 0) {
      where.id = { in: businessIds };
    } else if (all) {
      where.messageSent = false;
      if (config.businessType) {
        where.OR = [
          { businessType: config.businessType },
          { category: { contains: config.businessType, mode: 'insensitive' } },
        ];
      }
    } else {
      return NextResponse.json({ error: 'Provide businessIds array or all=true' }, { status: 400 });
    }

    const businesses = await prisma.business.findMany({
      where,
      take: 100,
      orderBy: [{ isHotLead: 'desc' }, { businessScore: 'desc' }],
    });

    if (businesses.length === 0) {
      return NextResponse.json({ success: true, sent: 0, message: 'No matching businesses found.' });
    }

    let sent = 0, failed = 0;
    const errors: string[] = [];

    for (const business of businesses) {
      if (!business.phone) continue;

      try {
        const aiMessage = await generateAIMessage(
          {
            name: business.name,
            category: business.category,
            city: business.city,
            website: business.website,
            rating: business.rating,
            reviewCount: business.reviewCount,
            businessType: (business as any).businessType || config.businessType,
            demoUrl: (business as any).demoUrl || config.demoUrl,
            seoScore: business.seoScore,
            opportunity: business.opportunity,
          },
          config.messageTemplate
        );

        const result = await sendWhatsAppMessage(
          business.phone,
          aiMessage,
          config.channelId,
          config.apiToken
        );

        await (prisma as any).autosenderLog.create({
          data: {
            businessId: business.id,
            userId: session.id,
            phone: business.phone,
            message: aiMessage,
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
              content: `AutoSender: ${aiMessage.substring(0, 150)}...`,
              source: 'AUTOSENDER',
            },
          });

          sent++;
        } else {
          failed++;
          errors.push(`${business.name}: ${result.error}`);
        }

        await delay(DELAY_MS);
      } catch (err: any) {
        failed++;
        errors.push(`${business.name}: ${err.message}`);
      }
    }

    return NextResponse.json({
      success: true,
      sent,
      failed,
      total: businesses.length,
      errors: errors.slice(0, 10),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
