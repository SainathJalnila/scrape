/**
 * In-App Local & Self-Hosted Cron Scheduler
 * Ensures background crons run automatically on local dev server and containerized deployments,
 * matching Vercel Cron schedules without external webhook requirements.
 *
 * Schedule (IST / UTC+5:30):
 *  - 10:00 AM IST: Daily Business Refresh
 *  - 10:30 AM IST: AutoSender AI WhatsApp Campaigns
 */

import { prisma } from './prisma';
import { dailyPipelineService } from '@/services/daily-pipeline.service';
import { followUpSchedulingService } from '@/services/follow-up-scheduling.service';

let isInitialized = false;
let isJobRunning = false;
let lastTriggeredMinute = -1;

export function initLocalCronScheduler() {
  if (isInitialized) return;
  isInitialized = true;

  const scheduleHour = parseInt(process.env.DAILY_PIPELINE_SCHEDULE_HOUR || '10', 10);
  const scheduleMinute = parseInt(process.env.DAILY_PIPELINE_SCHEDULE_MINUTE || '0', 10);

  console.log(`[Cron Scheduler] Initialized background scheduler (Active timezone: Asia/Kolkata, Schedule: ${scheduleHour}:${scheduleMinute.toString().padStart(2, '0')}).`);

  // Check every 30 seconds
  setInterval(async () => {
    try {
      const now = new Date();
      // Formatter in Asia/Kolkata timezone
      const istTimeStr = now.toLocaleTimeString('en-US', {
        timeZone: 'Asia/Kolkata',
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
      });
      const [hourStr, minuteStr] = istTimeStr.split(':');
      const hour = parseInt(hourStr, 10);
      const minute = parseInt(minuteStr, 10);

      // Prevent triggering multiple times in the same minute
      const currentMinuteToken = hour * 60 + minute;
      if (lastTriggeredMinute === currentMinuteToken) return;

      // Configurable daily outreach trigger (Default: 10:00 AM IST)
      if (hour === scheduleHour && minute === scheduleMinute) {
        lastTriggeredMinute = currentMinuteToken;
        console.log(`[Cron Scheduler] ${scheduleHour}:${scheduleMinute.toString().padStart(2, '0')} IST reached. Executing P5 Daily Outreach Pipeline...`);
        runDailyPipeline().catch((err) => {
          console.error('[Cron Scheduler] P5 Daily Outreach Pipeline error:', err);
        });
      }

      // Legacy Refresh kept for backward compatibility if configured
      if (hour === 10 && minute === 30) {
        lastTriggeredMinute = currentMinuteToken;
        console.log(`[Cron Scheduler] 10:30 AM IST reached. Executing maintenance check...`);
        runDailyRefresh().catch(console.error);
      }
      // P5.10.4: Process eligible scheduled actions and follow-ups
      followUpSchedulingService.processEligibleScheduledActions().catch((err) => {
        console.warn('[Cron Scheduler] P5.10.4 Follow-up worker error:', err.message);
      });
    } catch (err: any) {
      console.warn('[Cron Scheduler] Loop error:', err.message);
    }
  }, 30000);
}

export async function runDailyPipeline(options = {}) {
  if (isJobRunning) {
    console.log('[Cron Scheduler] Another pipeline run is already running, skipping.');
    return;
  }
  isJobRunning = true;
  try {
    const result = await dailyPipelineService.executeDailyPipeline(options);
    console.log('[Cron Scheduler] P5 Daily Outreach Pipeline completed:', result.status, result.summaryText);
    return result;
  } catch (err: any) {
    console.error('[Cron Scheduler] Daily pipeline trigger error:', err.message);
    throw err;
  } finally {
    isJobRunning = false;
  }
}


export async function runDailyRefresh() {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const businessesAddedToday = await prisma.business.count({
      where: {
        createdAt: { gte: today, lt: tomorrow },
      },
    });

    console.log(`[Cron Scheduler] Daily Refresh complete. Businesses added today: ${businessesAddedToday}`);
  } catch (err: any) {
    console.error('[Cron Scheduler] Daily Refresh error:', err.message);
  }
}

export async function runAutoSenderCampaign() {
  if (isJobRunning) {
    console.log('[Cron Scheduler] Another campaign is already running, skipping.');
    return;
  }
  isJobRunning = true;

  try {
    const secret = process.env.CRON_SECRET || 'cron_secret_extractly_2026';
    const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3001';

    const res = await fetch(`${baseUrl}/api/cron/autosender`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secret}`,
      },
    });

    const data = await res.json();
    console.log('[Cron Scheduler] AutoSender campaign finished:', data);
  } catch (err: any) {
    console.error('[Cron Scheduler] AutoSender campaign trigger error:', err.message);
  } finally {
    isJobRunning = false;
  }
}
