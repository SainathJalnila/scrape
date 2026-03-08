import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    console.log('[API] GET /api/scrape/status hit');
    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get('jobId');

    if (!jobId) {
        return NextResponse.json({ error: 'jobId is required' }, { status: 400 });
    }

    try {
        const job = await (prisma as any).scrapeJob.findUnique({
            where: { id: jobId }
        });

        if (!job) {
            return NextResponse.json({
                error: 'Job not found',
                status: 'error',
                current: 'Job status lost (Memory cleared on Vercel)'
            }, { status: 404 });
        }

        return NextResponse.json(job);
    } catch (error: any) {
        console.error('[API] Error fetching job status:', error.message);
        return NextResponse.json({ error: 'Database error' }, { status: 500 });
    }
}
