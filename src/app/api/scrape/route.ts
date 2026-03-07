import { NextRequest, NextResponse } from 'next/server';
import { scrapeJobs, startScrapeJob, ScrapeOptions } from '@/lib/scraper-core';
import { randomUUID } from 'crypto';

// [SENIOR FIX]: Force Node.js runtime and prevent static optimization
// This ensures Vercel correctly routes POST/GET requests and doesn't return 405.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { category, location, limit = 50, source = 'yellowpages.com' } = body;

        if (!category || !location) {
            return NextResponse.json(
                { error: 'category and location are required' },
                { status: 400 }
            );
        }

        if (!['yellowpages.com', 'yellowpages.in', 'google-maps', 'yelp.com'].includes(source)) {
            return NextResponse.json(
                { error: 'source must be yellowpages.com, yellowpages.in, google-maps, or yelp.com' },
                { status: 400 }
            );
        }

        const parsedLimit = Math.min(Math.max(parseInt(String(limit)), 1), 5000);
        const jobId = randomUUID();

        const opts: ScrapeOptions = {
            category,
            location,
            limit: parsedLimit,
            source: source as ScrapeOptions['source'],
        };

        // Fire and forget - scraping runs in background, progress tracked by jobId
        startScrapeJob(jobId, opts).catch((err) => {
            console.error(`[Scrape Job ${jobId}] Fatal error:`, err);
        });

        return NextResponse.json({ jobId, message: 'Scraping started', limit: parsedLimit });
    } catch (error: any) {
        console.error('[POST /api/scrape] Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get('jobId');

    if (!jobId) {
        return NextResponse.json({ error: 'jobId is required' }, { status: 400 });
    }

    const job = scrapeJobs[jobId];
    if (!job) {
        return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    return NextResponse.json(job);
}
