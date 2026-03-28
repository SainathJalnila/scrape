import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { startScrapeJob, ScrapeOptions } from '@/lib/scraper-core';
import { randomUUID } from 'crypto';
import { startAnalysisWorker } from '@/services/analysis-queue.service';

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
    console.log('[API] POST /api/scrape/start hit');
    try {
        startAnalysisWorker(); // Ensure worker is running
        const session = await getSession();
        if (!session || !session.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const userId = session.id;

        const body = await request.json();
        const {
            category,
            location,
            limit = 50,
            source = 'yellowpages.com',
            requireWebsite = false,
            scrapeReviews = false,
            autoAnalyze = false,
        } = body;

        if (!category || !location) {
            return NextResponse.json({ error: 'category and location are required' }, { status: 400 });
        }

        const jobId = randomUUID();
        const opts: ScrapeOptions = {
            userId,
            category,
            location,
            limit: Math.min(parseInt(String(limit)), 5000),
            source: source as ScrapeOptions['source'],
            requireWebsite: Boolean(requireWebsite),
            scrapeReviews: Boolean(scrapeReviews),
            autoAnalyze: Boolean(autoAnalyze),
        };

        startScrapeJob(jobId, opts).catch(err => console.error(`[Job ${jobId}] Error:`, err));

        return NextResponse.json({
            jobId,
            message: 'Scraping started successfully',
            limit: opts.limit,
            requireWebsite: opts.requireWebsite,
            scrapeReviews: opts.scrapeReviews,
        });
    } catch (error: any) {
        console.error('[API] POST /api/scrape/start Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

