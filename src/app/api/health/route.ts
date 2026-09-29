import { NextResponse } from 'next/server';
import { checkSystemHealth } from '@/services/health.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const health = await checkSystemHealth();
    const httpStatus = health.status === 'Unavailable' ? 503 : 200;

    return NextResponse.json(health, { status: httpStatus });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to inspect health';
    return NextResponse.json(
      {
        status: 'Unavailable',
        timestamp: new Date().toISOString(),
        error: message,
      },
      { status: 503 }
    );
  }
}
