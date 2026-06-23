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
        demoUrl: demoUrl || null,
        isActive: isActive ?? true,
      },
      update: {
        ...(channelId !== undefined && { channelId }),
        ...(apiToken !== undefined && { apiToken }),
        ...(messageTemplate !== undefined && { messageTemplate }),
        ...(businessType !== undefined && { businessType }),
        ...(demoUrl !== undefined && { demoUrl }),
        ...(isActive !== undefined && { isActive }),
      },
    });

    return NextResponse.json({ success: true, config });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
