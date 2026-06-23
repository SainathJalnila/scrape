import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Fetch the most recent scrapeJob for this user (created within the last 4 hours)
    const fourHoursAgo = new Date(Date.now() - 4 * 60 * 60 * 1000);
    const lastJob = await (prisma as any).scrapeJob.findFirst({
      where: {
        userId: session.id,
        createdAt: { gte: fourHoursAgo },
      },
      orderBy: { createdAt: 'desc' },
    });

    return NextResponse.json({ job: lastJob || null });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
