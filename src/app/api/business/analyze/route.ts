import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { runFullAnalysis } from '@/services/business-analyzer.service';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// POST /api/business/analyze
// Body: { businessId: number, force?: boolean }
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { businessId?: number; force?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const { businessId, force = false } = body;
  if (!businessId || typeof businessId !== 'number') {
    return NextResponse.json(
      { error: 'businessId (number) is required' },
      { status: 400 }
    );
  }

  // Ensure the business belongs to this user
  const business = await (prisma as any).business.findFirst({
    where: { id: businessId, userId: session.id },
    select: { id: true },
  });
  if (!business) {
    return NextResponse.json(
      { error: 'Business not found or access denied' },
      { status: 404 }
    );
  }

  try {
    const result = await runFullAnalysis(businessId, force);
    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    console.error('[analyze] Error:', err);
    return NextResponse.json(
      { error: 'Analysis failed', detail: String(err) },
      { status: 500 }
    );
  }
}
