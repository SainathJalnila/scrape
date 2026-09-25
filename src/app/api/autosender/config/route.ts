/**
 * GET  /api/autosender/config  — fetch current user's autosender config
 * POST /api/autosender/config  — create or update config (upsert)
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const config = await (prisma as any).autosenderConfig.findUnique({
      where: { userId: session.id },
    });

    return NextResponse.json({ config: config || null });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const {
      channelId,
      apiToken,
      messageTemplate,
      businessType,
      location,
      minRating,
      maxRating,
      minReviews,
      onlyWithWebsite,
      onlyHotLeads,
      demoUrl,
      isActive,
    } = body;

    const config = await (prisma as any).autosenderConfig.upsert({
      where: { userId: session.id },
      create: {
        userId: session.id,
        channelId: channelId || process.env.AUTOSENDER_CHANNEL_ID || '48303',
        apiToken: apiToken || process.env.AUTOSENDER_API_TOKEN || '',
        messageTemplate: messageTemplate || null,
        businessType: businessType || null,
        location: location || 'Pune',
        minRating: minRating !== undefined ? (minRating === null ? null : parseFloat(minRating)) : 3.5,
        maxRating: maxRating !== undefined ? (maxRating === null ? null : parseFloat(maxRating)) : 5.0,
        minReviews: minReviews !== undefined ? (minReviews === null ? null : parseInt(minReviews, 10)) : 5,
        onlyWithWebsite: onlyWithWebsite ?? false,
        onlyHotLeads: onlyHotLeads ?? false,
        demoUrl: demoUrl || null,
        isActive: isActive ?? true,
      },
      update: {
        ...(channelId !== undefined && { channelId }),
        ...(apiToken !== undefined && { apiToken }),
        ...(messageTemplate !== undefined && { messageTemplate }),
        ...(businessType !== undefined && { businessType }),
        ...(location !== undefined && { location }),
        ...(minRating !== undefined && { minRating: minRating === null ? null : parseFloat(minRating) }),
        ...(maxRating !== undefined && { maxRating: maxRating === null ? null : parseFloat(maxRating) }),
        ...(minReviews !== undefined && { minReviews: minReviews === null ? null : parseInt(minReviews, 10) }),
        ...(onlyWithWebsite !== undefined && { onlyWithWebsite }),
        ...(onlyHotLeads !== undefined && { onlyHotLeads }),
        ...(demoUrl !== undefined && { demoUrl }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    return NextResponse.json({ success: true, config });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
