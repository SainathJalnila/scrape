import { NextRequest, NextResponse } from 'next/server';
import { scrapeJobs } from '@/lib/scraper-core';

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    console.log('[API] GET /api/scrape/status hit');
    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get('jobId');

    if (!jobId) {
        return NextResponse.json({ error: 'jobId is required' }, { status: 400 });
    }

    const job = scrapeJobs[jobId];
    if (!job) {
        return NextResponse.json({ error: 'Job not found (Memory reset on Vercel)' }, { status: 404 });
    }

    return NextResponse.json(job);
}
