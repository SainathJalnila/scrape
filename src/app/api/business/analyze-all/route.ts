import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { enqueueBatchAnalysis } from '@/services/analysis-queue.service';
import { prisma } from '@/lib/prisma';
import { runFullAnalysis } from '@/services/business-analyzer.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST /api/business/analyze-all
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { force?: boolean; useQueue?: boolean } = {};
  try { body = await req.json().catch(() => ({})); } catch {}

  const { force = false, useQueue = false } = body;

  if (useQueue) {
    try {
      const count = await enqueueBatchAnalysis(session.id, force);
      return NextResponse.json({
        success: true,
        message: `Queued ${count} businesses for analysis`,
        queued: count,
      });
    } catch (err) {
      console.error('[analyze-all] Queue error:', err);
      return NextResponse.json(
        { error: 'Queue unavailable', detail: String(err) },
        { status: 503 }
      );
    }
  }

  // Inline batch — process first 20 concurrently
  const businesses = await (prisma as any).business.findMany({
    where: { 
      userId: session.id,
      ...(force ? {} : { lastAnalyzedAt: null }) // 🔥 Filter for "remaining" only
    },
    select: { id: true },
    take: 20,
    orderBy: { createdAt: 'desc' },
  });


  const results: { id: number; status: string }[] = [];
  const CHUNK = 3;
  for (let i = 0; i < businesses.length; i += CHUNK) {
    const chunk = businesses.slice(i, i + CHUNK);
    await Promise.all(
      chunk.map(async (b: { id: number }) => {
        try {
          await runFullAnalysis(b.id, force);
          results.push({ id: b.id, status: 'done' });
        } catch {
          results.push({ id: b.id, status: 'failed' });
        }
      })
    );
  }

  return NextResponse.json({ success: true, processed: results.length, results });
}
