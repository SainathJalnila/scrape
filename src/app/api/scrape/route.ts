import { NextRequest, NextResponse } from 'next/server';
import { scrapeJobs, startScrapeJob, ScrapeOptions } from '@/lib/scraper-core';
import { randomUUID } from 'crypto';

// [SENIOR FIX]: Force Node.js runtime and ensure dynamic behavior
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Standard OPTIONS handler for CORS preflight
export async function OPTIONS() {
    return NextResponse.json({}, {
        headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        },
    });
}

export async function POST(request: NextRequest) {
    console.log('[API] POST /api/scrape hit');
    try {
        const body = await request.json();
        const { category, location, limit = 50, source = 'yellowpages.com' } = body;

        if (!category || !location) {
            return NextResponse.json({ error: 'category and location are required' }, { status: 400 });
        }

        const jobId = randomUUID();
        const opts: ScrapeOptions = {
            category,
            location,
            limit: Math.min(parseInt(String(limit)), 5000),
            source: source as ScrapeOptions['source'],
        };

        // Execution context warning: Vercel may kill this immediately
        startScrapeJob(jobId, opts).catch(err => console.error(`[Job ${jobId}] Error:`, err));

        return NextResponse.json({
            jobId,
            message: 'Scraping started (Check Vercel Root Directory if 405 persists)',
            limit: opts.limit
        });
    } catch (error: any) {
        console.error('[API] POST Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function GET(request: NextRequest) {
    console.log('[API] GET /api/scrape hit');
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
