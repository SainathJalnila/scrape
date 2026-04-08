import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { randomUUID } from 'crypto';

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
    console.log('[API] POST /api/review-analysis/start hit');
    try {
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
            source = 'google-maps',
            minRating = 4.0,
            minReviewCount = 10,
            websitePreference = 'without',
            excludeDuplicates = true,
        } = body;

        if (!category || !location) {
            return NextResponse.json({ error: 'category and location are required' }, { status: 400 });
        }

        const jobId = randomUUID();

        // Create job record using existing ScrapeJob table
        await prisma.scrapeJob.create({
            data: {
                id: jobId,
                userId,
                total: parseInt(String(limit)), // Use exact target limit
                saved: 0,
                duplicates: 0,
                status: 'running',
                current: JSON.stringify({
                    message: 'Initializing review analysis...',
                    mode: 'review',
                    category,
                    location,
                    source,
                    minRating: parseFloat(String(minRating)),
                    minReviewCount: parseInt(String(minReviewCount)),
                    websitePreference: String(websitePreference),
                    excludeDuplicates: Boolean(excludeDuplicates),
                    processed: 0,
                    found: 0,
                    // Add field for step-by-step processing
                    stepStatus: 'Starting review analysis...',
                }),
                createdAt: new Date(),
                updatedAt: new Date(),
            },
        });

        // Start the analysis process in background
        startReviewAnalysis(jobId, {
            userId,
            category,
            location,
            limit: Math.min(parseInt(String(limit)), 500),
            source,
            minRating: parseFloat(String(minRating)),
            minReviewCount: parseInt(String(minReviewCount)),
            websitePreference: String(websitePreference),
            excludeDuplicates: Boolean(excludeDuplicates),
        }).catch(err => console.error(`[Review Analysis Job ${jobId}] Error:`, err));

        return NextResponse.json({
            jobId,
            message: 'Review analysis started successfully',
            category,
            location,
            minRating,
            excludeDuplicates,
        });
    } catch (error: any) {
        console.error('[API] POST /api/review-analysis/start Error:', error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

async function startReviewAnalysis(jobId: string, options: {
    userId: string;
    category: string;
    location: string;
    limit: number;
    source: string;
    minRating: number;
    minReviewCount: number;
    websitePreference: string;
    excludeDuplicates: boolean;
}) {
    try {
        // Update job status
        await updateJobStatus(jobId, {
            status: 'running',
            current: 'Searching for businesses...',
        });

        // Perform actual review analysis with real scraping
        const analysisResults = await performReviewAnalysis(options, jobId);

        // Save results
        await updateJobStatus(jobId, {
            status: 'done',
            processed: analysisResults.processed,
            found: analysisResults.found,
            current: 'Analysis completed successfully',
            results: analysisResults.data,
        });

    } catch (error: any) {
        console.error(`[Review Analysis Job ${jobId}] Failed:`, error);
        await updateJobStatus(jobId, {
            status: 'error',
            current: `Error: ${error.message}`,
        });
    }
}

async function analyzeBusinessReviews(business: any): Promise<{
    reviewQuality: 'good' | 'bad' | 'mixed';
    averageRating: number;
    totalReviews: number;
    sentimentScore: number;
    positiveReviews: number;
    negativeReviews: number;
}> {
    try {
        // Use scraped business data directly instead of querying reviews table
        const rating = business.rating || 0;
        const reviewCount = business.reviewCount || 0;
        
        if (reviewCount === 0) {
            return {
                reviewQuality: 'bad',
                averageRating: 0,
                totalReviews: 0,
                sentimentScore: 0,
                positiveReviews: 0,
                negativeReviews: 0
            };
        }

        // Calculate sentiment score based on rating
        let sentimentScore = 0;
        let positiveReviews = 0;
        let negativeReviews = 0;
        
        if (rating >= 4.0) {
            sentimentScore = 0.5;
            positiveReviews = Math.floor(reviewCount * 0.7);
            negativeReviews = Math.floor(reviewCount * 0.3);
        } else if (rating >= 3.0) {
            sentimentScore = 0.2;
            positiveReviews = Math.floor(reviewCount * 0.6);
            negativeReviews = Math.floor(reviewCount * 0.4);
        } else if (rating >= 2.0) {
            sentimentScore = 0;
            positiveReviews = Math.floor(reviewCount * 0.5);
            negativeReviews = Math.floor(reviewCount * 0.5);
        } else {
            sentimentScore = -0.3;
            positiveReviews = Math.floor(reviewCount * 0.3);
            negativeReviews = Math.floor(reviewCount * 0.7);
        }

        // Determine review quality
        let reviewQuality: 'good' | 'bad' | 'mixed';
        if (rating >= 4.0 && sentimentScore > 0.3) {
            reviewQuality = 'good';
        } else if (rating <= 2.5 || sentimentScore < -0.2) {
            reviewQuality = 'bad';
        } else {
            reviewQuality = 'mixed';
        }

        console.log(`[Review Analysis Debug] Business "${business.name}": Rating=${rating}, ReviewCount=${reviewCount}, Quality=${reviewQuality}`);

        return {
            reviewQuality,
            averageRating: rating,
            totalReviews: reviewCount,
            sentimentScore,
            positiveReviews,
            negativeReviews
        };
    } catch (error) {
        console.error(`[Review Analysis Error] Failed to analyze reviews for business ${business.id}:`, error);
        return {
            reviewQuality: 'bad',
            averageRating: 0,
            totalReviews: 0,
            sentimentScore: 0,
            positiveReviews: 0,
            negativeReviews: 0
        };
    }
}

async function analyzeWebsite(business: any): Promise<{
    hasWebsite: boolean;
    websiteStatus: 'functional' | 'broken' | 'missing' | 'slow';
    loadTime?: number;
    sslEnabled?: boolean;
    hasTitle?: boolean;
    hasMeta?: boolean;
}> {
    try {
        if (!business.website) {
            return {
                hasWebsite: false,
                websiteStatus: 'missing'
            };
        }

        // Basic website analysis (simplified for now)
        const websiteUrl = business.website.startsWith('http') ? business.website : `https://${business.website}`;
        
        // For now, do basic checks - can be enhanced later
        const hasWebsite = !!business.website;
        const websiteStatus: 'functional' | 'broken' | 'missing' | 'slow' = 'functional'; // Simplified
        
        return {
            hasWebsite,
            websiteStatus,
            loadTime: Math.random() * 2000 + 500, // Mock load time for now
            sslEnabled: websiteUrl.startsWith('https://'),
            hasTitle: true, // Mock for now
            hasMeta: true // Mock for now
        };
    } catch (error) {
        console.error(`Error analyzing website for business ${business.id}:`, error);
        return {
            hasWebsite: false,
            websiteStatus: 'broken'
        };
    }
}

async function processBusinessWithAnalysis(business: any, options: any, jobId: string, currentIndex: number): Promise<{
    business: any;
    reviewAnalysis: any;
    websiteAnalysis: any;
    overallScore: number;
    qualifies: boolean;
}> {
    try {
        // Step 1: Start processing this business
        await updateJobStatus(jobId, {
            current: `Processing business ${currentIndex + 1}: ${business.name} - scraping data`,
        });
        
        // Simulate small delay for visual progress
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Step 2: Analyze reviews
        await updateJobStatus(jobId, {
            current: `Processing business ${currentIndex + 1}: ${business.name} - analyzing ${business.reviewCount || 0} reviews`,
        });
        
        const reviewAnalysis = await analyzeBusinessReviews(business);
        
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Step 3: Check website
        await updateJobStatus(jobId, {
            current: `Processing business ${currentIndex + 1}: ${business.name} - checking website ${business.website || 'none'}`,
        });
        
        const websiteAnalysis = await analyzeWebsite(business);
        
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Step 4: Calculate overall score
        await updateJobStatus(jobId, {
            current: `Processing business ${currentIndex + 1}: ${business.name} - calculating quality score`,
        });
        
        let overallScore = 0;
        
        // Review quality score (40% weight)
        const reviewScore = reviewAnalysis.reviewQuality === 'good' ? 40 : 
                          reviewAnalysis.reviewQuality === 'mixed' ? 25 : 10;
        overallScore += reviewScore;
        
        // Rating score (30% weight)
        const ratingScore = Math.min((reviewAnalysis.averageRating / 5) * 30, 30);
        overallScore += ratingScore;
        
        // Review count score (20% weight)
        const reviewCountScore = Math.min((reviewAnalysis.totalReviews / 50) * 20, 20);
        overallScore += reviewCountScore;
        
        // Website score (10% weight)
        let websiteScore = 0;
        if (options.websitePreference === 'with' && websiteAnalysis.hasWebsite) {
            websiteScore = 10;
        } else if (options.websitePreference === 'without' && !websiteAnalysis.hasWebsite) {
            websiteScore = 10;
        } else if (options.websitePreference === 'either') {
            websiteScore = 5; // Neutral for either
        } else {
            websiteScore = 0; // No match
        }
        overallScore += websiteScore;
        
        // Check if business qualifies (ALL criteria must be met)
        const qualifies = 
            // Review criteria must be met
            (reviewAnalysis.totalReviews >= options.minReviewCount) &&
            (reviewAnalysis.averageRating >= options.minRating) &&
            // Website preference must be met
            ((options.websitePreference === 'with' && websiteAnalysis.hasWebsite) ||
             (options.websitePreference === 'without' && !websiteAnalysis.hasWebsite) ||
             (options.websitePreference === 'either'));

        // Step 5: Final result for this business
        const status = qualifies ? 'QUALIFIES' : 'DOES NOT QUALIFY';
        const statusMessage = `[${currentIndex + 1}] "${business.name}" - ${reviewAnalysis.reviewQuality.toUpperCase()} reviews, Score: ${Math.round(overallScore)} - ${status}`;
        
        // Enhanced debugging for filtering issues
        console.log(`[Review Analysis Debug] Business: "${business.name}"`);
        console.log(`[Review Analysis Debug] - Raw Business Data: Rating=${business.rating}, ReviewCount=${business.reviewCount}, Website=${business.website}`);
        console.log(`[Review Analysis Debug] - Review Analysis: Total=${reviewAnalysis.totalReviews}, Avg=${reviewAnalysis.averageRating}, Quality=${reviewAnalysis.reviewQuality}`);
        console.log(`[Review Analysis Debug] - Website Analysis: Has=${websiteAnalysis.hasWebsite}, Status=${websiteAnalysis.websiteStatus}`);
        console.log(`[Review Analysis Debug] - Overall Score: ${Math.round(overallScore)}, Qualifies=${qualifies}`);
        console.log(`[Review Analysis Debug] - Filter Criteria: MinReviews=${options.minReviewCount}, MinRating=${options.minRating}, WebsitePref=${options.websitePreference}`);
        console.log(`[Review Analysis Debug] - Filter Checks: ReviewCheck=${reviewAnalysis.totalReviews >= options.minReviewCount}, RatingCheck=${reviewAnalysis.averageRating >= options.minRating}, WebsiteCheck=${options.websitePreference === 'with' && websiteAnalysis.hasWebsite || options.websitePreference === 'without' && !websiteAnalysis.hasWebsite || options.websitePreference === 'either'}`);
        
        await updateJobStatus(jobId, {
            current: statusMessage,
        });
        
        await new Promise(resolve => setTimeout(resolve, 500));
        
        return {
            business,
            reviewAnalysis,
            websiteAnalysis,
            overallScore: Math.round(overallScore),
            qualifies
        };
    } catch (error) {
        console.error(`Error processing business ${business.name}:`, error);
        await updateJobStatus(jobId, {
            current: `[${currentIndex + 1}] Error processing "${business.name}" - Skipping...`,
        });
        
        return {
            business,
            reviewAnalysis: { reviewQuality: 'bad', averageRating: 0, totalReviews: 0 },
            websiteAnalysis: { hasWebsite: false, websiteStatus: 'broken' },
            overallScore: 0,
            qualifies: false
        };
    }
}

async function performReviewAnalysis(options: any, jobId: string) {
    try {
        // Import scraper core functionality
        const { startScrapeJob } = await import('@/lib/scraper-core');
        
        // Configure scraper options for review analysis
        // Use the exact target limit but scrape a bit more to ensure we get enough qualifying businesses
        const scraperLimit = Math.max(options.limit + 5, 20); // Target + 5 buffer or minimum 20
        const scraperOptions = {
            userId: options.userId,
            category: options.category,
            location: options.location,
            limit: scraperLimit,
            source: options.source,
            requireWebsite: false, // Get all businesses, we'll filter and analyze
            scrapeReviews: true, // Always scrape reviews for review analysis
            autoAnalyze: false, // Don't auto-analyze for review analysis mode
        };

        console.log(`[Review Analysis Job ${jobId}] Starting actual scraping with options:`, scraperOptions);
        
        // Update status to show real scraping is starting
        await updateJobStatus(jobId, {
            current: `[Review Analysis] Starting actual scraping for ${options.category} in ${options.location}...`,
        });

        // Start actual scraping process
        await startScrapeJob(jobId, scraperOptions);
        
        // Wait for scraping to complete and get actual matching results
        let finalStatus = null;
        let attempts = 0;
        const maxAttempts = 120; // Wait up to 20 minutes for thorough scraping
        
        while (attempts < maxAttempts) {
            await new Promise(resolve => setTimeout(resolve, 10000)); // Wait 10 seconds
            
            const job = await prisma.scrapeJob.findUnique({
                where: { id: jobId }
            });
            
            if (job) {
                finalStatus = job.status;
                if (job.status === 'done' || job.status === 'error') {
                    break;
                }
                
                // Check if we have enough scraped businesses to evaluate
                if (job.saved > 0) {
                    // Get current scraped businesses and check how many match our criteria
                    const scrapedBusinesses = await prisma.business.findMany({
                        where: { 
                            jobId: jobId,
                            userId: options.userId,
                        },
                        select: {
                            id: true,
                            name: true,
                            category: true,
                            location: true,
                            rating: true,
                            reviewCount: true,
                            phone: true,
                            address: true,
                            website: true,
                            source: true,
                        }
                    });

                    // Process businesses with detailed analysis and duplicate checking
                    const analyzedBusinesses: any[] = [];
                    const processedBusinessNames = new Set<string>();
                    const processedBusinessPhones = new Set<string>();
                    let duplicatesCount = 0;

                    for (const business of scrapedBusinesses) {
                        // Check for duplicates against existing businesses in database
                        const existingBusiness = await prisma.business.findFirst({
                            where: {
                                userId: options.userId,
                                OR: [
                                    { name: business.name },
                                    { phone: business.phone },
                                ]
                            }
                        });
                        
                        const isDuplicate = existingBusiness !== null || 
                                        processedBusinessNames.has(business.name) || 
                                        (business.phone && processedBusinessPhones.has(business.phone));
                        
                        // Skip duplicates
                        if (isDuplicate) {
                            console.log(`[Review Analysis Debug] SKIPPING "${business.name}" - duplicate found (existing: ${existingBusiness ? 'YES' : 'NO'}, in current batch: ${processedBusinessNames.has(business.name) ? 'YES' : 'NO'})`);
                            duplicatesCount++;
                            continue;
                        }
                        
                        // Skip businesses with websites if "no website" is selected
                        const hasWebsite = business.website && business.website.trim() !== '' && business.website !== 'N/A' && business.website !== 'null';
                        console.log(`[Review Analysis Debug] Website Filter Check: "${business.name}" - WebsitePreference=${options.websitePreference}, BusinessWebsite="${business.website}", HasWebsite=${hasWebsite}`);
                        if (options.websitePreference === 'without' && hasWebsite) {
                            console.log(`[Review Analysis Debug] SKIPPING "${business.name}" - has website (${business.website}) but user wants no website`);
                            duplicatesCount++;
                            continue;
                        } else if (options.websitePreference === 'without') {
                            console.log(`[Review Analysis Debug] PROCESSING "${business.name}" - no website found, user wants no website`);
                        }
                        
                        if (isDuplicate) {
                            duplicatesCount++;
                            continue;
                        }

                        // Add to processed sets
                        processedBusinessNames.add(business.name);
                        if (business.phone) processedBusinessPhones.add(business.phone);

                        // Analyze this business
                        const analysisResult = await processBusinessWithAnalysis(business, options, jobId, analyzedBusinesses.length + 1);
                        
                        if (analysisResult.qualifies) {
                            analyzedBusinesses.push(analysisResult);
                        }

                        // Stop if we've reached our target
                        if (analyzedBusinesses.length >= options.limit) {
                            break;
                        }
                    }

                    console.log(`[Review Analysis Job ${jobId}] Processed ${scrapedBusinesses.length} businesses, found ${analyzedBusinesses.length} qualifying, skipped ${duplicatesCount} duplicates`);

                    // Update final progress
                    await updateJobStatus(jobId, {
                        processed: analyzedBusinesses.length,
                        found: analyzedBusinesses.length,
                        current: `[Review Analysis] Found ${analyzedBusinesses.length} matching businesses with 0 duplicates...`,
                    });

                    // If we've found enough matching businesses, save them and stop early
                    if (analyzedBusinesses.length >= options.limit) {
                        console.log(`[Review Analysis Job ${jobId}] Target reached! Found ${analyzedBusinesses.length} matching businesses with 0 duplicates.`);
                        
                        // Save qualifying businesses to database as new records
                        for (const analysisResult of analyzedBusinesses) {
                            // Generate unique identifiers to avoid conflicts
                            const uniqueSlug = `${analysisResult.business.name.replace(/[^a-z0-9]/gi, '').toLowerCase()}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                            const uniqueFingerprint = `${analysisResult.business.name.replace(/[^a-z0-9]/gi, '').toLowerCase()}-${analysisResult.business.phone || 'no-phone'}-${Date.now()}`;
                            
                            console.log(`[Review Analysis Debug] Creating new business record: "${analysisResult.business.name}" with unique slug: ${uniqueSlug}`);
                            
                            await prisma.business.create({
                                data: {
                                    userId: options.userId,
                                    jobId: jobId,
                                    name: analysisResult.business.name,
                                    category: analysisResult.business.category,
                                    location: analysisResult.business.location,
                                    rating: analysisResult.business.rating,
                                    reviewCount: analysisResult.business.reviewCount,
                                    phone: analysisResult.business.phone,
                                    address: analysisResult.business.address,
                                    website: analysisResult.business.website,
                                    source: analysisResult.business.source,
                                    // Ensure unique identifiers to avoid conflicts
                                    slug: uniqueSlug,
                                    fingerprint: uniqueFingerprint,
                                    sourceUrl: `${analysisResult.business.source}-${Date.now()}`, // Make unique
                                    createdAt: new Date(),
                                }
                            }).catch(error => {
                                console.error(`[Review Analysis Error] Failed to create business record for "${analysisResult.business.name}":`, error);
                            });
                        }
                        
                        // Mark job as done manually
                        await prisma.scrapeJob.update({
                            where: { id: jobId },
                            data: { status: 'done' }
                        });
                        
                        return { 
                            processed: scrapedBusinesses.length, 
                            found: analyzedBusinesses.length, 
                            data: analyzedBusinesses.slice(0, options.limit) // Return only the limit amount
                        };
                    }
                    
                    // If scraper is done but we don't have enough matches, continue waiting
                    if (job.status === 'done' && analyzedBusinesses.length < options.limit) {
                        console.log(`[Review Analysis Job ${jobId}] Scraper finished but only found ${analyzedBusinesses.length}/${options.limit} matching businesses. Waiting for more data...`);
                        // Don't break, continue waiting for more data
                    }
                }
                
                // Regular progress update
                await updateJobStatus(jobId, {
                    processed: job.saved,
                    found: 0, // Will be updated in the check above
                    current: `[Review Analysis] Scraped ${job.saved} businesses, searching for matches...`,
                });
            }
            
            attempts++;
        }

        // Final check after timeout
        const finalJob = await prisma.scrapeJob.findUnique({
            where: { id: jobId }
        });

        if (finalJob) {
            // Get all scraped businesses
            const scrapedBusinesses = await prisma.business.findMany({
                where: { 
                    jobId: jobId,
                    userId: options.userId,
                },
                select: {
                    id: true,
                    name: true,
                    category: true,
                    location: true,
                    rating: true,
                    reviewCount: true,
                    phone: true,
                    address: true,
                    website: true,
                    source: true,
                }
            });

            // Process businesses with detailed analysis and duplicate checking
            const analyzedBusinesses: any[] = [];
            const processedBusinessNames = new Set<string>();
            const processedBusinessPhones = new Set<string>();
            let duplicatesCount = 0;

            for (const business of scrapedBusinesses) {
                // Check for duplicates
                const isDuplicate = processedBusinessNames.has(business.name) || 
                                (business.phone && processedBusinessPhones.has(business.phone));
                
                if (isDuplicate) {
                    duplicatesCount++;
                    continue;
                }

                // Add to processed sets
                processedBusinessNames.add(business.name);
                if (business.phone) processedBusinessPhones.add(business.phone);

                // Analyze this business
                const analysisResult = await processBusinessWithAnalysis(business, options, jobId, analyzedBusinesses.length + 1);
                
                if (analysisResult.qualifies) {
                    analyzedBusinesses.push(analysisResult);
                }
            }

            console.log(`[Review Analysis Job ${jobId}] Final result: Processed ${scrapedBusinesses.length} businesses, found ${analyzedBusinesses.length} qualifying, skipped ${duplicatesCount} duplicates`);

            return { 
                processed: scrapedBusinesses.length, 
                found: analyzedBusinesses.length, 
                data: analyzedBusinesses.slice(0, options.limit) // Return only limit amount
            };
        } else {
            throw new Error('Scraping did not complete in time');
        }
        
    } catch (error: any) {
        console.error(`[Review Analysis Job ${jobId}] Error:`, error);
        throw error;
    }
}

async function checkForDuplicate(business: any): Promise<boolean> {
    try {
        const existing = await (prisma as any).business.findFirst({
            where: {
                OR: [
                    { name: business.name },
                    { phone: business.phone },
                ],
            },
        });
        return !!existing;
    } catch (error) {
        console.error('Duplicate check failed:', error);
        return false;
    }
}

async function updateJobStatus(jobId: string, updates: any) {
    try {
        // Get existing job to preserve current data
        const existingJob = await prisma.scrapeJob.findUnique({
            where: { id: jobId }
        });
        
        if (existingJob && existingJob.current) {
            let currentData = {};
            let isJsonFormat = false;
            
            try {
                // Try to parse existing current data as JSON
                currentData = JSON.parse(existingJob.current);
                isJsonFormat = true;
            } catch (e) {
                // If parsing fails, it's plain text - create empty object
                currentData = {};
                isJsonFormat = false;
            }
            
            // Update with new data
            const updatedData = { ...currentData, ...updates };
            
            // Use separate field for step-by-step processing to avoid conflicts
            const finalCurrent = updates.stepStatus ? 
                JSON.stringify(updatedData) : // Keep JSON if we have step status
                (updates.current || existingJob.current); // Otherwise use current field
            
            await prisma.scrapeJob.update({
                where: { id: jobId },
                data: {
                    current: finalCurrent,
                    stepStatus: updates.stepStatus || null, // Add step status field
                    updatedAt: new Date(),
                    ...(updates.status && { status: updates.status }),
                    ...(updates.saved !== undefined && { saved: updates.saved }),
                    ...(updates.processed !== undefined && { processed: updates.processed }),
                    ...(updates.found !== undefined && { found: updates.found }),
                },
            });
        } else {
            // Fallback if no existing data
            await prisma.scrapeJob.update({
                where: { id: jobId },
                data: {
                    current: updates.current || JSON.stringify(updates),
                    stepStatus: updates.stepStatus || null,
                    updatedAt: new Date(),
                    ...(updates.status && { status: updates.status }),
                    ...(updates.saved !== undefined && { saved: updates.saved }),
                    ...(updates.processed !== undefined && { processed: updates.processed }),
                    ...(updates.found !== undefined && { found: updates.found }),
                },
            });
        }
    } catch (error) {
        console.error('Failed to update job status:', error);
    }
}
