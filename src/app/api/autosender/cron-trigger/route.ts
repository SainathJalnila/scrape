import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { startScrapeJob } from '@/lib/scraper-core';
import { runFullAnalysis } from '@/services/business-analyzer.service';
import { generateAIMessage, sendWhatsAppMessage } from '@/services/autosender.service';
import { randomUUID } from 'crypto';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Fetch config
    const config = await (prisma as any).autosenderConfig.findUnique({
      where: { userId: session.id },
    });

    if (!config) {
      return NextResponse.json({ error: 'No autosender config found. Please configure first.' }, { status: 400 });
    }

    if (!config.isActive) {
      return NextResponse.json({ error: 'AutoSender is disabled. Enable it in settings first.' }, { status: 400 });
    }

    const jobId = randomUUID();

    // 1. Create a running job record immediately
    await (prisma as any).scrapeJob.create({
      data: {
        id: jobId,
        userId: session.id,
        total: 5,
        saved: 0,
        current: 'Initializing background pipeline...',
        status: 'running',
      },
    });

    // 2. Start execution in background (do not await)
    runAutomationInBackground(session.id, config, jobId).catch((err) => {
      console.error(`[Trigger] Background run crashed:`, err);
    });

    return NextResponse.json({ success: true, jobId, message: 'Automation campaign started in the background.' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

async function runAutomationInBackground(userId: number, config: any, jobId: string) {
  try {
    const targetType = config.businessType || 'restaurant';
    const targetLocation = config.location || 'Pune';

    // A. Start Scraper
    await startScrapeJob(jobId, {
      userId: userId,
      category: targetType,
      location: targetLocation,
      limit: 5,
      source: 'google-maps',
      requireWebsite: config.onlyWithWebsite ?? true,
      scrapeReviews: false,
      autoAnalyze: false, // Handle analysis step-by-step next
    });

    // Check cancellation
    let job = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
    if (!job || job.status === 'cancelled') {
      console.log(`[Background Cron] Job ${jobId} cancelled after scraping.`);
      return;
    }

    // B. Fetch Scraped Businesses
    const scraped = await prisma.business.findMany({
      where: { jobId, userId },
    });

    if (scraped.length === 0) {
      await (prisma as any).scrapeJob.update({
        where: { id: jobId },
        data: { status: 'done', current: 'Finished. No new businesses found to analyze/message.' },
      });
      return;
    }

    // C. Analysis Phase
    await (prisma as any).scrapeJob.update({
      where: { id: jobId },
      data: { current: `Analyzing ${scraped.length} businesses...` },
    });

    for (let i = 0; i < scraped.length; i++) {
      job = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
      if (!job || job.status === 'cancelled') {
        console.log(`[Background Cron] Job ${jobId} cancelled during analysis.`);
        return;
      }

      const business = scraped[i];
      await (prisma as any).scrapeJob.update({
        where: { id: jobId },
        data: { current: `Analyzing (${i + 1}/${scraped.length}): ${business.name}` },
      });

      try {
        await runFullAnalysis(business.id, true);
      } catch (err: any) {
        console.error(`[Background Cron] Analysis failed for ${business.name}:`, err.message);
      }
    }

    // D. WhatsApp Sending Phase (Filtered by Rating & Targeting Criteria)
    const sendWhere: any = {
      id: { in: scraped.map((b) => b.id) },
      messageSent: false,
      phone: { not: null },
    };

    if (config.minRating !== null && config.minRating !== undefined) {
      sendWhere.rating = { ...(sendWhere.rating || {}), gte: Number(config.minRating) };
    }
    if (config.maxRating !== null && config.maxRating !== undefined) {
      sendWhere.rating = { ...(sendWhere.rating || {}), lte: Number(config.maxRating) };
    }
    if (config.minReviews !== null && config.minReviews !== undefined) {
      sendWhere.reviewCount = { gte: Number(config.minReviews) };
    }
    if (config.onlyWithWebsite) {
      sendWhere.website = { not: null };
    }
    if (config.onlyHotLeads) {
      sendWhere.isHotLead = true;
    }

    let toMessage = await prisma.business.findMany({
      where: sendWhere,
    });

    if (toMessage.length === 0) {
      const fallbackWhere: any = {
        userId,
        messageSent: false,
        phone: { not: null },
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
      toMessage = await prisma.business.findMany({
        where: fallbackWhere,
        take: 5,
      });
    }

    if (toMessage.length === 0) {
      await (prisma as any).scrapeJob.update({
        where: { id: jobId },
        data: { status: 'done', current: 'Finished. All scraped and existing businesses in your criteria have already received messages.' },
      });
      return;
    }

    await (prisma as any).scrapeJob.update({
      where: { id: jobId },
      data: { current: `Sending outreach messages to ${toMessage.length} leads...` },
    });

    for (let i = 0; i < toMessage.length; i++) {
      job = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
      if (!job || job.status === 'cancelled') {
        console.log(`[Background Cron] Job ${jobId} cancelled during message dispatch.`);
        return;
      }

      const business = toMessage[i];
      await (prisma as any).scrapeJob.update({
        where: { id: jobId },
        data: { current: `Sending outreach (${i + 1}/${toMessage.length}): ${business.name}` },
      });

      try {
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

        const result = await sendWhatsAppMessage(
          business.phone || '',
          aiMessage,
          config.channelId,
          config.apiToken || '',
          {
            name: business.name,
            city: business.city,
            state: business.state,
            country: (business as any).country,
            address: business.address,
            location: config.location,
          }
        );

        await (prisma as any).autosenderLog.create({
          data: {
            businessId: business.id,
            userId,
            phone: business.phone,
            message: aiMessage,
            status: result.success ? 'SENT' : 'FAILED',
            error: result.error || null,
          },
        });

        if (result.success) {
          await prisma.business.update({
            where: { id: business.id },
            data: { messageSent: true, lastMessageAt: new Date() },
          });

          await (prisma as any).timeline.create({
            data: {
              businessId: business.id,
              userId,
              type: 'WHATSAPP',
              content: `AutoSender: ${aiMessage.substring(0, 150)}...`,
              source: 'AUTOSENDER',
            },
          });
        }

        // Rate limit delay
        await new Promise((r) => setTimeout(r, 2000));
      } catch (err: any) {
        console.error(`[Background Cron] Send failed for ${business.name}:`, err.message);
      }
    }

    // Complete job
    await (prisma as any).scrapeJob.update({
      where: { id: jobId },
      data: { status: 'done', current: `Automation campaign completed! Processed ${toMessage.length} messages.` },
    });
  } catch (err: any) {
    console.error(`[Background Cron] Fatal error in job ${jobId}:`, err);
    await (prisma as any).scrapeJob.update({
      where: { id: jobId },
      data: { status: 'error', error: err.message, current: `Failed with error: ${err.message}` },
    }).catch(() => {});
  }
}
