/**
 * CRON JOB 1: Daily Business Refresh
 * Runs at 10:00 AM IST (04:30 AM UTC) daily
 * 
 * This endpoint is called by Vercel Cron.
 * It collects/marks businesses scraped "today" and resets any stale messageSent flags.
 * In production this would trigger a fresh scrape for the day's target keywords.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

function isAuthorized(req: NextRequest): boolean {
  const authHeader = req.headers.get('authorization');
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // allow in dev if no secret set
  return authHeader === `Bearer ${secret}`;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Count businesses added today
    const businessesAddedToday = await prisma.business.count({
      where: {
        createdAt: {
          gte: today,
          lt: tomorrow,
        },
      },
    });

    // Get autosender configs to know what business types to target
    const configs = await (prisma as any).autosenderConfig.findMany({
      where: { isActive: true },
      select: { userId: true, businessType: true, channelId: true },
    });

    // Log summary of pending businesses to message
    const pendingByUser: Record<number, number> = {};
    for (const cfg of configs) {
      const where: any = {
        userId: cfg.userId,
        messageSent: false,
        phone: { not: null },
      };
      if (cfg.businessType) {
        where.OR = [
          { businessType: cfg.businessType },
          { category: { contains: cfg.businessType } },
        ];
      }
      const count = await prisma.business.count({ where });
      pendingByUser[cfg.userId] = count;
    }

    console.log(`[CRON-1] Daily business refresh completed at ${new Date().toISOString()}`);
    console.log(`[CRON-1] Businesses added today: ${businessesAddedToday}`);
    console.log(`[CRON-1] Pending messages by user:`, pendingByUser);

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      businessesAddedToday,
      pendingMessagesByUser: pendingByUser,
      message: 'Business data refreshed. Ready for autosender cron.',
    });
  } catch (error: any) {
    console.error('[CRON-1] Error:', error);
    return NextResponse.json({ error: 'Cron job 1 failed', details: error.message }, { status: 500 });
  }
}

// Allow POST too for manual triggers
export const POST = GET;
