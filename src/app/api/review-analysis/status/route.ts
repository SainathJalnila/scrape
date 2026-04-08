import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
    console.log('[API] GET /api/review-analysis/status hit');
    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get('jobId');

    if (!jobId) {
        return NextResponse.json({ error: 'jobId is required' }, { status: 400 });
    }

    try {
        const session = await getSession();
        if (!session || !session.id) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const userId = session.id;

        const job = await prisma.scrapeJob.findFirst({
            where: { 
                id: jobId,
                userId: userId
            }
        });

        if (!job) {
            return NextResponse.json({
                error: 'Job not found',
                status: 'error',
                current: 'Job status lost (Memory cleared on Vercel)'
            }, { status: 404 });
        }

        // Parse current field if it's a review analysis job
        let responseJob: any = { ...job };
        let isReviewAnalysis = false;
        
        // First check if this looks like a review analysis job before trying JSON parsing
        const looksLikeReviewAnalysis = job.current && 
            typeof job.current === 'string' && 
            (job.current.toLowerCase().includes('review analysis') || 
             job.current.toLowerCase().includes('review scraped') ||
             job.current.toLowerCase().includes('actual scraping'));
        
        if (job.current) {
            if (looksLikeReviewAnalysis) {
                // This is likely a review analysis job, try to parse as JSON
                try {
                    const currentData = JSON.parse(job.current);
                    if (currentData.mode === 'review') {
                        isReviewAnalysis = true;
                        responseJob = {
                            ...job,
                            current: currentData.message || currentData.current,
                            processed: currentData.processed || 0,
                            found: currentData.found || 0,
                            total: job.total,
                            saved: job.saved,
                        };
                    }
                } catch (e) {
                    // JSON parsing failed, but we know it's a review analysis job
                    console.log('[Review Analysis] Parsing JSON failed, using plain text format');
                    isReviewAnalysis = true;
                    responseJob = {
                        ...job,
                        current: job.current,
                        processed: job.saved || 0,
                        found: job.saved || 0,
                        total: job.total,
                    };
                }
            } else {
                // This looks like a standard scraper job, try JSON parsing just in case
                try {
                    const currentData = JSON.parse(job.current);
                    if (currentData.mode === 'review') {
                        isReviewAnalysis = true;
                        responseJob = {
                            ...job,
                            current: currentData.message || currentData.current,
                            processed: currentData.processed || 0,
                            found: currentData.found || 0,
                            total: job.total,
                            saved: job.saved,
                        };
                    }
                    // If not a review job, just return the original job
                } catch (e) {
                    // This is expected for standard scraper jobs - they use plain text
                    // No error logging needed for this case
                }
            }
        }
        
        // For review analysis jobs, ensure we have the right structure
        if (isReviewAnalysis) {
            responseJob = {
                ...responseJob,
                processed: responseJob.processed || responseJob.saved || 0,
                found: responseJob.found || responseJob.saved || 0,
            };
        }

        // Add debugging for progress display issues
        console.log(`[Status Debug] Job ${jobId} status:`, {
            status: responseJob.status,
            total: responseJob.total,
            found: responseJob.found,
            processed: responseJob.processed,
            current: responseJob.current
        });
        
        return NextResponse.json(responseJob);
    } catch (error: any) {
        console.error('[API] Error fetching review analysis job status:', error.message);
        return NextResponse.json({ error: 'Database error' }, { status: 500 });
    }
}
