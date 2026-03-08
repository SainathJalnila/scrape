import { NextRequest, NextResponse } from 'next/server';
import { scrapeJobs, startScrapeJob, ScrapeOptions } from '@/lib/scraper-core';
import { randomUUID } from 'crypto';

// [SENIOR FIX]: Force Node.js runtime and complete dynamic behavior
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";
export const revalidate = 0;

// Handle Preflight OPTIONS requests (Common 405 cause on Vercel)
export async function OPTIONS() {
    return new NextResponse(null, {
        status: 204,
        headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-requested-with',
        },
    });
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { category, location, limit = 50, source = 'yellowpages.com' } = body;

        if (!category || !location) {
            return NextResponse.json({ error: 'category and location are required' }, { status: 400 });
        }

        const validSources = ['yellowpages.com', 'yellowpages.in', 'google-maps', 'yelp.com'];
        if (!validSources.includes(source)) {
            return NextResponse.json({ error: 'source must be yellowpages.com, yellowpages.in, google-maps, or yelp.com' }, { status: 400 });
        }

        const parsedLimit = Math.min(Math.max(parseInt(String(limit)), 1), 5000);
        const jobId = randomUUID();

        const opts: ScrapeOptions = {
            category,
            location,
            limit: parsedLimit,
            source: source as ScrapeOptions['source'],
        };

        // Fire and forget - scraping starts in background
        // NOTE: On Vercel, this job may be killed after the response is sent.
        startScrapeJob(jobId, opts).catch((err) => {
            console.error(`[Scrape Job ${jobId}] Fatal error:`, err);
        });

        return NextResponse.json(
            { jobId, message: 'Scraping started (Note: Persistence not guaranteed on Vercel)', limit: parsedLimit },
            { headers: { 'Access-Control-Allow-Origin': '*' } }
        );
    } catch (error: any) {
        console.error('[POST /api/scrape] Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const jobId = searchParams.get('jobId');

        if (!jobId) {
            return NextResponse.json({ error: 'jobId is required' }, { status: 400 });
        }

        const job = scrapeJobs[jobId];
        if (!job) {
            return NextResponse.json(
                { error: 'Job not found (Memory reset on Vercel instance)' },
                { status: 404, headers: { 'Access-Control-Allow-Origin': '*' } }
            );
        }

        return NextResponse.json(job, { headers: { 'Access-Control-Allow-Origin': '*' } });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}
