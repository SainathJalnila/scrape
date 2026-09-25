/**
 * CRON JOB 2: AutoSender — AI-Personalized WhatsApp Campaigns
 * Runs at 10:30 AM IST (05:00 AM UTC) daily
 *
 * For each active AutosenderConfig:
 *  1. Fetches unsent businesses matching the businessType filter
 *  2. Generates a personalized message via OpenRouter AI
 *  3. Sends via MessageAutoSender WhatsApp API
 *  4. Logs result in AutosenderLog + marks Business.messageSent = true
 * 
 * Rate-limited: 1 message per 2 seconds to avoid spam blocks.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { generateAIMessage, sendWhatsAppMessage } from '@/services/autosender.service';
import { startScrapeJob } from '@/lib/scraper-core';
import { runFullAnalysis } from '@/services/business-analyzer.service';
import { randomUUID } from 'crypto';

const BATCH_LIMIT = 5; // max messages/scrapes per run per user to keep it fast
const DELAY_MS = 2000; // 2 second delay between messages

function isAuthorized(req: NextRequest): boolean {
  const authHeader = req.headers.get('authorization');
  const secret = process.env.CRON_SECRET;
  if (!secret) return true;
  return authHeader === `Bearer ${secret}`;
}

function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const startTime = Date.now();
  const results: {
    userId: number;
    scraped: number;
    analyzed: number;
    sent: number;
    failed: number;
    skipped: number;
    errors: string[];
  }[] = [];

  try {
    // Fetch all active autosender configurations
    const configs = await (prisma as any).autosenderConfig.findMany({
      where: { isActive: true },
    });

    if (configs.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No active autosender configurations found.',
        results: [],
      });
    }

    for (const config of configs) {
      const userResult = {
        userId: config.userId,
        scraped: 0,
        analyzed: 0,
        sent: 0,
        failed: 0,
        skipped: 0,
        errors: [] as string[],
      };

      try {
        const targetType = config.businessType || 'restaurant';
        const jobId = randomUUID();

        const targetLocation = config.location || 'Pune';
        console.log(`[CRON-2] User ${config.userId}: Starting scrape for "${targetType}" in ${targetLocation}...`);
        
        // 1. Scrape fresh businesses
        await startScrapeJob(jobId, {
          userId: config.userId,
          category: targetType,
          location: targetLocation,
          limit: BATCH_LIMIT,
          source: 'google-maps',
          requireWebsite: config.onlyWithWebsite ?? true,
          scrapeReviews: false,
          autoAnalyze: false, // We will run analyze ourselves synchronously next
        });

        // 2. Fetch the businesses scraped in this job
        const scrapedBusinesses = await prisma.business.findMany({
          where: {
            jobId: jobId,
            userId: config.userId,
          },
        });

        userResult.scraped = scrapedBusinesses.length;
        console.log(`[CRON-2] User ${config.userId}: Scraped ${scrapedBusinesses.length} businesses. Running analysis...`);

        // 3. Analyze each business
        for (const business of scrapedBusinesses) {
          try {
            await runFullAnalysis(business.id, true);
            userResult.analyzed++;
          } catch (analyzeErr: any) {
            console.error(`[CRON-2] Analysis failed for ${business.name}:`, analyzeErr.message);
            userResult.errors.push(`Analysis error for ${business.name}: ${analyzeErr.message}`);
          }
        }

        // 4. Fetch the analyzed businesses that have not been messaged yet and match targeting criteria
        const messageWhere: any = {
          id: { in: scrapedBusinesses.map(b => b.id) },
          messageSent: false,
          phone: { not: null },
        };

        if (config.minRating !== null && config.minRating !== undefined) {
          messageWhere.rating = { ...(messageWhere.rating || {}), gte: Number(config.minRating) };
        }
        if (config.maxRating !== null && config.maxRating !== undefined) {
          messageWhere.rating = { ...(messageWhere.rating || {}), lte: Number(config.maxRating) };
        }
        if (config.minReviews !== null && config.minReviews !== undefined) {
          messageWhere.reviewCount = { gte: Number(config.minReviews) };
        }
        if (config.onlyWithWebsite) {
          messageWhere.website = { not: null };
        }
        if (config.onlyHotLeads) {
          messageWhere.isHotLead = true;
        }

        let businessesToMessage = await prisma.business.findMany({
          where: messageWhere,
        });

        // Fallback: If newly scraped businesses are already messaged, supplement from pending unsent leads in DB
        if (businessesToMessage.length < BATCH_LIMIT) {
          const fallbackWhere: any = {
            userId: config.userId,
            messageSent: false,
            phone: { not: null },
            id: { notIn: businessesToMessage.map(b => b.id) },
          };
          if (config.minRating !== null && config.minRating !== undefined) {
            fallbackWhere.rating = { ...(fallbackWhere.rating || {}), gte: Number(config.minRating) };
          }
          if (config.maxRating !== null && config.maxRating !== undefined) {
            fallbackWhere.rating = { ...(fallbackWhere.rating || {}), lte: Number(config.maxRating) };
          }
          if (config.minReviews !== null && config.minReviews !== undefined) {
            fallbackWhere.reviewCount = { gte: Number(config.minReviews) };
          }
          if (config.onlyWithWebsite) {
            fallbackWhere.website = { not: null };
          }
          if (config.onlyHotLeads) {
            fallbackWhere.isHotLead = true;
          }
          const pendingLeads = await prisma.business.findMany({
            where: fallbackWhere,
            take: BATCH_LIMIT - businessesToMessage.length,
          });
          businessesToMessage = [...businessesToMessage, ...pendingLeads];
        }

        console.log(`[CRON-2] User ${config.userId}: ${businessesToMessage.length} analyzed businesses to message`);

        for (const business of businessesToMessage) {
          if (!business.phone) {
            userResult.skipped++;
            continue;
          }

          try {
            // Generate personalized AI message
            const aiMessage = await generateAIMessage(
              {
                name: business.name,
                category: business.category,
                city: business.city,
                website: business.website,
                rating: business.rating,
                reviewCount: business.reviewCount,
                businessType: business.businessType || config.businessType,
                demoUrl: business.demoUrl || config.demoUrl,
                seoScore: business.seoScore,
                opportunity: business.opportunity,
              },
              config.messageTemplate
            );

            // Send via Sandesh WhatsApp Engine with intelligent country code
            const sendResult = await sendWhatsAppMessage(
              business.phone,
              aiMessage,
              config.channelId,
              config.apiToken,
              {
                name: business.name,
                city: business.city,
                state: business.state,
                country: (business as any).country,
                address: business.address,
                location: config.location,
              }
            );

            // Log the result
            await (prisma as any).autosenderLog.create({
              data: {
                businessId: business.id,
                userId: config.userId,
                phone: business.phone,
                message: aiMessage,
                status: sendResult.success ? 'SENT' : 'FAILED',
                error: sendResult.error || null,
              },
            });

            if (sendResult.success) {
              // Mark business as messaged
              await prisma.business.update({
                where: { id: business.id },
                data: {
                  messageSent: true,
                  lastMessageAt: new Date(),
                },
              });

              // Also create a timeline entry
              await (prisma as any).timeline.create({
                data: {
                  businessId: business.id,
                  userId: config.userId,
                  type: 'WHATSAPP',
                  content: `AutoSender: ${aiMessage.substring(0, 150)}...`,
                  source: 'AUTOSENDER',
                },
              });

              userResult.sent++;
              console.log(`[CRON-2] ✓ Sent to ${business.name} (${business.phone})`);
            } else {
              userResult.failed++;
              userResult.errors.push(`${business.name}: ${sendResult.error}`);
              console.warn(`[CRON-2] ✗ Failed for ${business.name}: ${sendResult.error}`);
            }

            // Rate limit between messages
            await delay(DELAY_MS);
          } catch (bizErr: any) {
            userResult.failed++;
            userResult.errors.push(`${business.name}: ${bizErr.message}`);

            // Log the failure
            await (prisma as any).autosenderLog.create({
              data: {
                businessId: business.id,
                userId: config.userId,
                phone: business.phone || '',
                message: '',
                status: 'FAILED',
                error: bizErr.message,
              },
            }).catch(() => {});
          }
        }
      } catch (userErr: any) {
        userResult.errors.push(`Config error: ${userErr.message}`);
        console.error(`[CRON-2] Error processing user ${config.userId}:`, userErr);
      }

      results.push(userResult);
    }

    const totalSent = results.reduce((s, r) => s + r.sent, 0);
    const totalFailed = results.reduce((s, r) => s + r.failed, 0);
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    console.log(`[CRON-2] Done in ${elapsed}s — Sent: ${totalSent}, Failed: ${totalFailed}`);

    return NextResponse.json({
      success: true,
      timestamp: new Date().toISOString(),
      elapsedSeconds: parseFloat(elapsed),
      summary: { totalSent, totalFailed },
      results,
    });
  } catch (error: any) {
    console.error('[CRON-2] Fatal error:', error);
    return NextResponse.json({ error: 'AutoSender cron failed', details: error.message }, { status: 500 });
  }
}

export const POST = GET;
