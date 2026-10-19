// scraper-core.ts – Upgraded Playwright Scraper
// Features: website filter, full review scraping, business slugs, reliability patches

import { prisma } from './prisma';
import { logger } from './logger';
import type { Page } from 'playwright';
import { enqueueAnalysis } from '../services/analysis-queue.service';
import * as path from 'path';

let chromium: any = null;

// ---- Types ----
interface ScrapeOptions {
    userId: number;             // Multi-tenancy: scope all data to this user
    category: string;
    location: string;
    limit: number;
    source: 'yellowpages.com' | 'yellowpages.in' | 'google-maps' | 'yelp.com';
    requireWebsite?: boolean;   // Feature 1: only save if website exists
    scrapeReviews?: boolean;    // Feature 2: also scrape full reviews per business
    autoAnalyze?: boolean;      // Feature 3: automatically run analysis after saving
    page?: number;              // Feature 4: optional pagination / batch page number
}

interface RawReview {
    reviewerName: string | null;
    reviewerImage: string | null;
    rating: number | null;
    reviewText: string | null;
    reviewDate: string | null;
    profileLink: string | null;
    images: string[];
}

// ---- YP.in Category IDs ----
const YP_IN_CATEGORY_IDS: Record<string, string> = {
    'restaurants': '161059018',
    'hotels': '161059012',
    'hospitals': '161059017',
    'doctors': '161059010',
    'schools': '161059004',
    'colleges': '161059005',
    'beauty parlours': '161059020',
    'cafes': '161059063',
    'gyms': '161059022',
    'banks': '161059001',
    'plumbers': '161059015',
    'electricians': '161059016',
};

const USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Edge/122.0.2365.92',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_3_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3.1 Safari/605.1.15',
];

const VIEWPORTS = [
    { width: 1920, height: 1080 },
    { width: 1440, height: 900 },
    { width: 1280, height: 720 },
    { width: 1024, height: 768 },
];

// PROXIES: Read from ENV
const PROXIES = process.env.PROXY_LIST
    ? process.env.PROXY_LIST.split(',').map(p => p.trim()).filter(Boolean)
    : [];

// ---- Helpers ----

async function smartWait(min = 5000, max = 10000) {
    const delay = Math.floor(Math.random() * (max - min + 1) + min);
    return new Promise(r => setTimeout(r, delay));
}

async function simulateHumanActivity(page: any) {
    try {
        const width = page.viewportSize()?.width || 1280;
        const height = page.viewportSize()?.height || 720;
        for (let i = 0; i < 3; i++) {
            await page.mouse.move(Math.random() * width, Math.random() * height, { steps: 10 });
            await new Promise(r => setTimeout(r, 100 + Math.random() * 400));
        }
    } catch (e) { }
}

async function smoothScroll(page: any) {
    await page.evaluate(async () => {
        await new Promise((resolve) => {
            let totalHeight = 0;
            const distance = 100;
            const timer = setInterval(() => {
                const scrollHeight = document.body.scrollHeight;
                window.scrollBy(0, distance);
                totalHeight += distance;
                if (totalHeight >= scrollHeight || totalHeight > 3000) {
                    clearInterval(timer);
                    resolve(true);
                }
            }, 150 + Math.random() * 100);
        });
    });
}

async function takeDiagnosticScreenshot(page: any, jobId: string, label: string) {
    try {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `${jobId}_${label}_${timestamp}.png`;
        const diagDir = path.join(process.cwd(), 'public', 'diagnostics');
        const fs = await import('fs-extra');
        await fs.ensureDir(diagDir);
        const filePath = path.join(diagDir, filename);
        await page.screenshot({ path: filePath, fullPage: false });
        console.log(`[Job ${jobId}] DIAGNOSTIC SAVED: /diagnostics/${filename}`);
        return `/diagnostics/${filename}`;
    } catch (e: any) {
        console.warn(`[Job ${jobId}] Failed to save diagnostic:`, e.message);
        return null;
    }
}

/**
 * Enhanced Status Monitor: Logs performance to console and updates the UI status.
 */
async function recordStep(jobId: string, step: string, startTime: number, extra = '') {
    const duration = ((Date.now() - startTime) / 1000).toFixed(1);
    const message = `[Protocol] ${step}: ${duration}s ${extra}`.trim();
    console.log(`[Job ${jobId}] ${message}`);
    
    // Check if this is a review analysis job by looking for stepStatus field
    const existingJob = await (prisma as any).scrapeJob.findUnique({
        where: { id: jobId }
    });
    
    // Use stepStatus field if it exists (review analysis job), otherwise use current
    const updateField = existingJob && existingJob.stepStatus ? 'stepStatus' : 'current';
    
    await (prisma as any).scrapeJob.update({
        where: { id: jobId },
        data: { [updateField]: message },
    }).catch(() => {});
    
    return Date.now(); // return new start time for chaining
}

/**
 * Generate a deterministic URL-safe slug for a business.
 * Format: {name-parts}-{city-first-word}-{4-char-hash}
 */
function generateSlug(name: string, location?: string | null): string {
    const slugify = (s: string) =>
        s.toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '')
            .trim()
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .substring(0, 40);

    const namePart = slugify(name || 'business');
    const locPart = location ? slugify(location.split(',')[0]).substring(0, 20) : '';
    const hash = Math.random().toString(36).substring(2, 6);
    return [namePart, locPart, hash].filter(Boolean).join('-');
}

function generateFingerprint(name: string, phone: string | null, address?: string | null): string {
    if (!name) return `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const normalizedName = name.toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .replace(/\b(inc|ltd|corp|co|limited|corporation|llc|plc)\b/g, '');
    const normalizedPhone = phone ? phone.replace(/\D/g, '') : '';
    let normalizedAddress = '';
    if (!normalizedPhone && address) {
        normalizedAddress = address.toLowerCase()
            .replace(/[^a-z0-9]/g, '')
            .substring(0, 30);
    }
    return `${normalizedName}_${normalizedPhone}_${normalizedAddress}`;
}

const CATEGORY_EXPANSIONS: Record<string, string[]> = {
    'restaurants': ['pizza', 'cafe', 'bar', 'diner', 'sushi', 'indian restaurant', 'chinese restaurant', 'bakery', 'steakhouse', 'fast food'],
    'car services': ['car repair', 'mechanic', 'auto body shop', 'car wash', 'tire shop', 'oil change', 'towing', 'car detailing'],
    'plumbers': ['emergency plumber', 'drain cleaning', 'water heater repair', 'clogged toilet', 'leak detection', 'pipe repair'],
    'doctors': ['dentist', 'pediatrician', 'dermatologist', 'cardiologist', 'optometrist', 'family doctor', 'orthopedic'],
    'legal': ['divorce lawyer', 'criminal defense', 'personal injury', 'real estate attorney', 'corporate lawyer'],
    'home services': ['cleaning service', 'landscaping', 'pest control', 'roofing', 'hvac repair', 'painting', 'moving company'],
};

// ---- Image Scraping ----

/**
 * Scrape Google Maps business images from the photo gallery.
 * Returns up to 20 image URLs.
 */
async function scrapeGoogleMapsImages(page: any, jobId: string): Promise<string[]> {
    const images: string[] = [];
    try {
        await new Promise(r => setTimeout(r, 600));
        
        const extracted: string[] = await page.evaluate(() => {
            if (typeof (window as any).__name === 'undefined') {
                (window as any).__name = (fn: any) => fn;
            }
            const imgs: Set<string> = new Set();

            // 1. All images in the main panel that look like business photos
            document.querySelectorAll(
                'button[aria-label*="Photo"] img, .Uf0tqf img, .RZ66Rb img, img.V37fqd, img.YQ4gaf, .m6QErb img'
            ).forEach(img => {
                const src = (img as HTMLImageElement).src;
                if (src && src.startsWith('https://lh') && !src.includes('maps.gstatic')) {
                    imgs.add(src.replace(/=w\d+-h\d+/, '=w1000-h800').split('=')[0] + '=w1000-h800');
                } else if (src && src.startsWith('http')) {
                    imgs.add(src);
                }
            });

            // 2. Background images of divs in the media section
            document.querySelectorAll('div[style*="background-image"]').forEach(div => {
                const style = (div as HTMLElement).style.backgroundImage;
                const match = style.match(/url\(['"]?(.*?)['"]?\)/);
                if (match && match[1]) {
                    const src = match[1];
                    if (src.startsWith('https://lh') && !src.includes('maps.gstatic')) {
                        imgs.add(src.replace(/=w\d+-h\d+/, '=w1000-h800').split('=')[0] + '=w1000-h800');
                    } else if (src.startsWith('http')) {
                        imgs.add(src);
                    }
                }
            });

            // 3. Featured images in the header
            document.querySelectorAll('img[src*="googleusercontent"]').forEach(img => {
                 const src = (img as HTMLImageElement).src;
                 if (src && !src.includes('profile')) {
                     if (src.startsWith('https://lh') && !src.includes('maps.gstatic')) {
                         imgs.add(src.replace(/=w\d+-h\d+/, '=w1000-h800').split('=')[0] + '=w1000-h800');
                     } else if (src.startsWith('http')) {
                         imgs.add(src);
                     }
                 }
            });

            return Array.from(imgs).filter(s => s && s.startsWith('http')).slice(0, 15);
        }).catch(() => []);

        images.push(...extracted);
        if (images.length > 0) {
            console.log(`[Job ${jobId}] Scraped ${images.length} Google Maps images.`);
        }
    } catch (e: any) {
        console.warn(`[Job ${jobId}] Google Maps image scrape failed: ${e.message}`);
    }
    return images;
}

/**
 * Scrape Yelp business images from the detail page.
 */
async function scrapeYelpImages(page: any, jobId: string): Promise<string[]> {
    const images: string[] = [];
    try {
        const extracted: string[] = await page.evaluate(() => {
            const imgs: string[] = [];
            // Main photo mosaic
            document.querySelectorAll('img[src*="bphoto"], img[class*="photo"], div[data-testid] img').forEach(img => {
                const src = (img as HTMLImageElement).src;
                if (src && src.startsWith('http') && !src.includes('avatar') && !src.includes('icon')) {
                    // Yelp images: replace size suffix for full-size
                    imgs.push(src.replace(/\/[0-9]+s\.jpg/, '/ls.jpg').replace(/o\.jpg/, 'l.jpg'));
                }
            });
            return [...new Set(imgs)].slice(0, 20);
        }).catch(() => []);
        images.push(...extracted);
        console.log(`[Job ${jobId}] Scraped ${images.length} Yelp images.`);
    } catch (e: any) {
        console.warn(`[Job ${jobId}] Yelp image scrape failed: ${e.message}`);
    }
    return images;
}

/**
 * Scrape YellowPages business images from the detail page.
 */
async function scrapeYPImages(page: any, jobId: string): Promise<string[]> {
    const images: string[] = [];
    try {
        const extracted: string[] = await page.evaluate(() => {
            const imgs: string[] = [];
            document.querySelectorAll('.photo-gallery img, .media-thumbnail img, [class*="gallery"] img, img[src*="yellowpages"]').forEach(img => {
                const src = (img as HTMLImageElement).src || (img as HTMLImageElement).dataset.src;
                if (src && src.startsWith('http')) imgs.push(src);
            });
            return [...new Set(imgs)].slice(0, 20);
        }).catch(() => []);
        images.push(...extracted);
        console.log(`[Job ${jobId}] Scraped ${images.length} YP images.`);
    } catch (e: any) {
        console.warn(`[Job ${jobId}] YP image scrape failed: ${e.message}`);
    }
    return images;
}

// ---- Review Scraping ----

/**
 * Scrape Google Maps reviews from the currently open business detail page.
 * Returns up to 50 reviews (scrolling the review panel).
 */
async function scrapeGoogleMapsReviews(page: any, jobId: string): Promise<RawReview[]> {
    const reviews: RawReview[] = [];
    try {
        // Click the "Reviews" tab
        const reviewsTab = await page.$('button[jsaction*="reviews"], [data-tab-index="1"], button[aria-label*="Reviews"]');
        if (!reviewsTab) {
            console.log(`[Job ${jobId}] No reviews tab found, skipping review scrape.`);
            return reviews;
        }
        await reviewsTab.click();
        await new Promise(r => setTimeout(r, 2000));

        // Scroll the review panel to load more
        const reviewPanel = 'div[data-review-id], div.m6QErb[data-review-id], .DxyBCb';
        let prevCount = 0;
        let noChangeCount = 0;

        while (noChangeCount < 5) {
            const currentCount = await page.$$eval('[data-review-id]', (els: any[]) => els.length).catch(() => 0);
            if (currentCount >= 50) break;

            await page.evaluate(() => {
                const panel = document.querySelector('.DxyBCb, .lNXAuc, [class*="review"] [tabindex]');
                if (panel) panel.scrollTop = panel.scrollHeight;
                else window.scrollBy(0, 800);
            });

            await new Promise(r => setTimeout(r, 1800));
            const newCount = await page.$$eval('[data-review-id]', (els: any[]) => els.length).catch(() => 0);
            if (newCount <= prevCount) {
                noChangeCount++;
            } else {
                noChangeCount = 0;
                prevCount = newCount;
            }
        }

        // Extract review data
        const extracted: RawReview[] = await page.evaluate(() => {
            const cards = document.querySelectorAll('[data-review-id]');
            return Array.from(cards).map(card => {
                const nameEl = card.querySelector('.d4r55, [class*="author"]');
                const ratingEl = card.querySelector('[aria-label*="star"]');
                const textEl = card.querySelector('.wiI7pd, [class*="review-full-text"], [class*="reviewText"]');
                const dateEl = card.querySelector('.rsqaWe, [class*="date"]');
                const profileLinkEl = card.querySelector('a[href*="contrib"]') as HTMLAnchorElement | null;

                const ratingText = ratingEl?.getAttribute('aria-label') || '';
                const ratingMatch = ratingText.match(/(\d+(\.\d+)?)/);

                // Review photos attached to the review card
                const reviewImgs: string[] = [];
                card.querySelectorAll('img[src*="googleusercontent"], img[src^="https://lh"]').forEach(img => {
                    const src = (img as HTMLImageElement).src;
                    if (src) reviewImgs.push(src);
                });

                // Reviewer profile image
                const reviewerImgEl = card.querySelector('img.NBa79c, [src*="googleusercontent.com/a/"]');
                const reviewerImg = (reviewerImgEl as HTMLImageElement)?.src || null;

                return {
                    reviewerName: nameEl?.textContent?.trim() || null,
                    reviewerImage: reviewerImg,
                    rating: ratingMatch ? parseFloat(ratingMatch[1]) : null,
                    reviewText: textEl?.textContent?.trim() || null,
                    reviewDate: dateEl?.textContent?.trim() || null,
                    profileLink: profileLinkEl?.href || null,
                    images: reviewImgs,
                };
            });
        }).catch(() => []);

        reviews.push(...extracted);
        console.log(`[Job ${jobId}] Extracted ${reviews.length} Google Maps reviews.`);
    } catch (e: any) {
        console.warn(`[Job ${jobId}] Google Maps review scrape failed: ${e.message}`);
    }
    return reviews;
}

/** Scrape Yelp reviews from an already-open biz detail page. */
async function scrapeYelpReviews(page: any, jobId: string): Promise<RawReview[]> {
    const reviews: RawReview[] = [];
    try {
        await smoothScroll(page);
        await new Promise(r => setTimeout(r, 1500));

        const extracted: RawReview[] = await page.evaluate(() => {
            // Yelp uses JSON-LD or structured review cards
            const cards = document.querySelectorAll('[itemprop="review"], li[class*="review"]');
            if (cards.length > 0) {
                return Array.from(cards).map(card => {
                    const nameEl = card.querySelector('[itemprop="author"], .user-display-name');
                    const ratingEl = card.querySelector('[itemprop="ratingValue"]') ||
                        card.querySelector('[aria-label*="star"]');
                    const textEl = card.querySelector('[itemprop="reviewBody"], p[lang]');
                    const dateEl = card.querySelector('[itemprop="datePublished"]') ||
                        card.querySelector('span[class*="date"]');
                    const reviewerImgEl = card.querySelector('img[class*="photo-box"]'); // Common Yelp reviewer image selector

                    const ratingAttr = ratingEl?.getAttribute('content') ||
                        ratingEl?.getAttribute('aria-label')?.match(/(\d)/)?.[1] || null;
                    return {
                        reviewerName: nameEl?.textContent?.trim() || null,
                        reviewerImage: (reviewerImgEl as HTMLImageElement)?.src || null,
                        rating: ratingAttr ? parseFloat(ratingAttr) : null,
                        reviewText: textEl?.textContent?.trim() || null,
                        reviewDate: dateEl?.getAttribute('content') || dateEl?.textContent?.trim() || null,
                        profileLink: null,
                        images: [], // Yelp reviews typically don't have inline images easily scraped this way
                    };
                });
            }
            // Fallback: parse JSON-LD
            const scripts = document.querySelectorAll('script[type="application/ld+json"]');
            const allReviews: any[] = [];
            scripts.forEach(s => {
                try {
                    const data = JSON.parse(s.textContent || '{}');
                    if (data.review) allReviews.push(...(Array.isArray(data.review) ? data.review : [data.review]));
                } catch (_) { }
            });
            return allReviews.map(r => ({
                reviewerName: r.author?.name || null,
                reviewerImage: r.author?.image || null, // JSON-LD might have reviewer image
                rating: r.reviewRating?.ratingValue ? parseFloat(r.reviewRating.ratingValue) : null,
                reviewText: r.reviewBody || null,
                reviewDate: r.datePublished || null,
                profileLink: null,
                images: [],
            }));
        }).catch(() => []);

        reviews.push(...extracted);
        console.log(`[Job ${jobId}] Extracted ${reviews.length} Yelp reviews.`);
    } catch (e: any) {
        console.warn(`[Job ${jobId}] Yelp review scrape failed: ${e.message}`);
    }
    return reviews;
}

/** Scrape YP.com / YP.in reviews from an already-open biz detail page. */
async function scrapeYPReviews(page: any, jobId: string): Promise<RawReview[]> {
    const reviews: RawReview[] = [];
    try {
        await smoothScroll(page);
        await new Promise(r => setTimeout(r, 1000));

        const extracted: RawReview[] = await page.evaluate(() => {
            const cards = document.querySelectorAll('.review, [class*="review-item"], li[itemprop="review"]');
            return Array.from(cards).map(card => {
                const nameEl = card.querySelector('.review-user, [itemprop="author"], .reviewer-name');
                const ratingEl = card.querySelector('[class*="rating"], [aria-label*="star"]');
                const textEl = card.querySelector('.review-body, p[itemprop="reviewBody"], .review-content');
                const dateEl = card.querySelector('.review-date, [itemprop="datePublished"]');
                const reviewerImgEl = card.querySelector('.review-user-avatar img, .reviewer-image img'); // Common YP reviewer image selector

                const ratingText = ratingEl?.getAttribute('aria-label') ||
                    ratingEl?.getAttribute('class') || '';
                const ratingNum = ratingText.match(/(\d(\.\d)?)/)?.[1] || null;

                return {
                    reviewerName: nameEl?.textContent?.trim() || null,
                    reviewerImage: (reviewerImgEl as HTMLImageElement)?.src || null,
                    rating: ratingNum ? parseFloat(ratingNum) : null,
                    reviewText: textEl?.textContent?.trim() || null,
                    reviewDate: dateEl?.textContent?.trim() || null,
                    profileLink: null,
                    images: [],
                };
            });
        }).catch(() => []);

        reviews.push(...extracted);
        console.log(`[Job ${jobId}] Extracted ${reviews.length} YP reviews.`);
    } catch (e: any) {
        console.warn(`[Job ${jobId}] YP review scrape failed: ${e.message}`);
    }
    return reviews;
}

/** Save reviews to the BusinessReview table. Skips if businessId is null. */
async function saveReviewBatch(jobId: string, businessId: number, reviews: RawReview[], source: string) {
    if (!reviews.length) return;
    try {
        const data = reviews
            .filter(r => r.reviewerName || r.reviewText)
            .map(r => ({
                businessId,
                reviewerName: r.reviewerName,
                reviewerImage: r.reviewerImage,
                rating: r.rating,
                reviewText: r.reviewText?.substring(0, 2000) || null,
                reviewDate: r.reviewDate,
                profileLink: r.profileLink,
                images: r.images ?? [],
                source,
            }));

        if (data.length === 0) return;

        await (prisma as any).businessReview.createMany({
            data,
            skipDuplicates: false,
        });
        console.log(`[Job ${jobId}] Saved ${data.length} reviews for business #${businessId}.`);
    } catch (e: any) {
        console.warn(`[Job ${jobId}] Failed to save reviews for #${businessId}: ${e.message}`);
    }
}

// ---- Google Maps Sidebar Scroll ----

async function scrollGoogleMapsSidebar(page: any, limit: number, jobId: string) {
    console.log(`[Google Maps] Scrolling sidebar to find approx ${limit} results...`);
    const sidebarSelector = 'div[role="feed"], [role="main"] [role="region"], div[aria-label*="Results"]';
    const noResultsSelector = '.D6kYec, .fontBodyMedium .v7v7GY';
    const singleResultSelector = 'h1.DUwDvf';

    try {
        await Promise.race([
            page.waitForSelector(sidebarSelector, { timeout: 15000 }),
            page.waitForSelector(noResultsSelector, { timeout: 15000 }),
            page.waitForSelector(singleResultSelector, { timeout: 15000 }),
        ]).catch(() => { }); // Catch to prevent unhandled promise rejection if one selector times out

        // If it's already a detail page and not a list, nothing to scroll
        if (await page.$(singleResultSelector) && !(await page.$(sidebarSelector))) {
            console.log(`[Job ${jobId}] Detected single result detail page, no sidebar to scroll.`);
            return;
        }

        const feedEl = await page.evaluate((sel: string) => {
            const sels = sel.split(',').map(s => s.trim());
            for (const s of sels) {
                const el = document.querySelector(s);
                if (el) return s; // Return the selector that matched
            }
            return null; // No matching selector found
        }, sidebarSelector);

        if (!feedEl) {
            console.log(`[Job ${jobId}] Sidebar feed not found, using window scroll fallback.`);
        }

        let noChangeCount = 0;
        let lastCount = 0;
        while (noChangeCount < 10) { // Increased noChangeCount for more robust scrolling
            const currentCount = await page.$$eval('a.hfpxzc, a[href*="/maps/place/"]', (els: any[]) => els.length);
            if (currentCount >= limit) break;

            if (currentCount === lastCount) {
                noChangeCount++;
            } else {
                noChangeCount = 0;
            }
            lastCount = currentCount;

            await page.evaluate((selector: string | null) => {
                const el = selector ? document.querySelector(selector) : null;
                if (el) el.scrollTop = el.scrollHeight;
                else window.scrollBy(0, 1000); // Fallback to window scroll if feed element not found
            }, feedEl);

            await new Promise(r => setTimeout(r, 1500)); // Wait for content to load
        }
    } catch (e) {
        console.warn('[Google Maps] Sidebar scroll issue:', e);
    }
}

// ---- Database Helpers ----

async function saveBusinessBatch(
    jobId: string,
    batch: any[],
    category: string,
    location: string,
    source: string,
    userId: number,
    opts: Pick<ScrapeOptions, 'requireWebsite' | 'autoAnalyze'> = {}
): Promise<Array<{ id: number; isNew: boolean }>> {
    if (batch.length === 0) return [];

    const saved: Array<{ id: number; isNew: boolean }> = [];

    try {
        const businessesToSave = batch.map(data => ({
            ...data,
            userId,
            slug: data.slug || generateSlug(data.name, data.location || location),
            fingerprint: generateFingerprint(data.name, data.phone, data.address),
            category: data.category || category,
            businessType: category || null,
            location: data.location || location,
            source,
            jobId,
            sourceUrl: (data.sourceUrl || `generated-${Date.now()}-${Math.random()}`).substring(0, 190),
        }));

        let newCount = 0;

        for (const biz of businessesToSave) {
            // Feature 1 – Website Filter: skip if requireWebsite is set and website is missing
            if (opts.requireWebsite && !biz.website) {
                console.log(`[Job ${jobId}] Skipped (no website): "${biz.name}"`);
                continue;
            }

            try {
                const existingRecord = await prisma.business.findFirst({
                    where: { 
                        sourceUrl: biz.sourceUrl,
                        userId: userId
                    },
                    select: { id: true },
                });
                const isNew = !existingRecord;

                // Generate a unique slug if it might collide
                let slug = biz.slug;
                if (isNew) {
                    const slugExists = await prisma.business.findFirst({ 
                        where: { 
                            slug,
                            userId: userId
                        } 
                    });
                    if (slugExists) {
                        slug = generateSlug(biz.name, location);  // regenerate with fresh hash
                    }
                }

                const result = await (prisma as any).business.upsert({
                    where: { 
                        userId_sourceUrl: {
                            userId: userId,
                            sourceUrl: biz.sourceUrl
                        }
                    },
                    update: {
                        rating: biz.rating,
                        reviewCount: biz.reviewCount,
                        website: biz.website || undefined,
                        fingerprint: biz.fingerprint,
                        jobId: biz.jobId,
                        ...(biz.images?.length ? { images: biz.images } : {}),
                    },
                    create: { ...biz, slug },
                    select: { id: true },
                });

                if (isNew) {
                    newCount++;
                    saved.push({ id: result.id, isNew: true });
                } else {
                    saved.push({ id: existingRecord!.id, isNew: false });
                }

                // Global check: Trigger auto-analysis if active (for both NEW and UPDATED businesses)
                if (opts.autoAnalyze) {
                    const bizId = isNew ? result.id : existingRecord!.id;
                    enqueueAnalysis(bizId).then(async (enqueuedId) => {
                        if (!enqueuedId) {
                            const { runFullAnalysis } = await import('../services/business-analyzer.service');
                            runFullAnalysis(bizId).catch(() => {});
                        }
                    }).catch(async () => {
                        // Fallback to direct call if queue fails (e.g. Redis down)
                        const { runFullAnalysis } = await import('../services/business-analyzer.service');
                        runFullAnalysis(bizId).catch(() => {});
                    });
                }

            } catch (upsertErr: any) {
                if (upsertErr.code === 'P2002') {
                    try {
                        const existing = await prisma.business.findFirst({
                            where: {
                                fingerprint: biz.fingerprint,
                                userId: userId
                            },
                            select: { id: true },
                        });
                        await prisma.business.updateMany({
                            where: {
                                fingerprint: biz.fingerprint,
                                userId: userId
                            },
                            data: {
                                rating: biz.rating,
                                reviewCount: biz.reviewCount,
                                website: biz.website || undefined,
                                jobId: biz.jobId,
                            },
                        });
                        if (existing) saved.push({ id: existing.id, isNew: false });
                    } catch (_) { }
                } else {
                    console.warn(`[Job ${jobId}] Upsert failed for "${biz.name}": ${upsertErr.message}`);
                }
            }
        }

        // Increment saved count for all processed businesses in this batch
        await (prisma as any).scrapeJob.update({
            where: { id: jobId },
            data: { saved: { increment: businessesToSave.length } },
        });
        console.log(`[Job ${jobId}] Batch saved: ${newCount} new, ${batch.length - newCount} updated/skipped.`);
        return saved;
    } catch (err: any) {
        console.error(`[Job ${jobId}] Batch save failed: ${err.message}`);
        return [];
    }
}

async function saveBusiness(
    jobId: string,
    data: any,
    category: string,
    location: string,
    source: string,
    userId: number,
    opts: Pick<ScrapeOptions, 'requireWebsite' | 'autoAnalyze'> = {}
) {
    return saveBusinessBatch(jobId, [data], category, location, source, userId, opts);
}

// ---- Browser Launch ----

async function startScrapeJob(jobId: string, opts: ScrapeOptions): Promise<void> {
    const { userId, category, location, limit, source, requireWebsite = false, scrapeReviews = false } = opts;
    const scrapeStartTime = Date.now();

    logger.info('SCRAPE_STARTED', `Scraper job ${jobId} initiated for category "${category}" in "${location}"`, {
        jobId,
        userId,
        category,
        location,
        limit,
        source,
        requireWebsite,
        scrapeReviews,
    });

    await (prisma as any).scrapeJob.upsert({
        where: { id: jobId },
        update: { total: limit, saved: 0, current: 'Initializing (Redis: ACTIVE)...', status: 'running', userId },
        create: { id: jobId, total: limit, saved: 0, current: 'Initializing (Redis: ACTIVE)...', status: 'running', userId },
    });


    const subCategories = (limit >= 50 && CATEGORY_EXPANSIONS[category.toLowerCase()])
        ? [category, ...CATEGORY_EXPANSIONS[category.toLowerCase()]]
        : [category];

    let browser: any = null;
    let context: any = null;

    const launchBrowser = async () => {
        if (!chromium) {
            console.log('[Scraper] Lazy loading Playwright and Stealth plugins...');
            const { chromium: pwChromium } = await import('playwright');
            const { addExtra } = await import('playwright-extra');
            const StealthModule = await import('puppeteer-extra-plugin-stealth');
            const Stealth = StealthModule.default || StealthModule;
            const UserPrefsModule = await import('puppeteer-extra-plugin-user-preferences');
            const UserPreferences = UserPrefsModule.default || UserPrefsModule;
            chromium = addExtra(pwChromium);
            chromium.use(Stealth());
            chromium.use(UserPreferences());
        }

        if (browser) {
            try { await browser.close(); } catch {}
            browser = null;
        }

        const proxyUrl = PROXIES.length > 0 ? PROXIES[Math.floor(Math.random() * PROXIES.length)] : null;
        browser = await chromium.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled'],
            proxy: proxyUrl ? { server: proxyUrl } : undefined,
        });

        const currentUA = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
        const viewport = VIEWPORTS[Math.floor(Math.random() * VIEWPORTS.length)];

        context = await browser.newContext({
            userAgent: currentUA,
            viewport,
            deviceScaleFactor: 1,
            locale: 'en-US',
            timezoneId: 'America/New_York',
            permissions: ['geolocation'],
            geolocation: { longitude: -74.006, latitude: 40.7128 },
            colorScheme: Math.random() > 0.5 ? 'dark' : 'light',
            extraHTTPHeaders: {
                'Accept-Language': 'en-US,en;q=0.9',
                'Sec-Ch-Ua': '"Not A(Brand";v="99", "Google Chrome";v="121", "Chromium";v="121"',
                'Sec-Ch-Ua-Mobile': '?0',
                'Sec-Ch-Ua-Platform': '"Windows"',
            },
        });

        // Global init script for every page created in this browser context
        await context.addInitScript(() => {
            try {
                (window as any).__name = (fn: any) => fn;
                (globalThis as any).__name = (fn: any) => fn;
            } catch (_) {}
        });

        const page = await context.newPage();
        await page.addInitScript(() => {
            try {
                (window as any).__name = (fn: any) => fn;
                (globalThis as any).__name = (fn: any) => fn;
            } catch (_) {}
            Object.defineProperty(navigator, 'webdriver', { get: () => false });
            Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
            Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
            const orig = WebGLRenderingContext.prototype.getParameter;
            WebGLRenderingContext.prototype.getParameter = function (p: number) {
                if (p === 37445) return 'Google Inc. (NVIDIA)';
                if (p === 37446) return 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11 vs_5_0 ps_5_0, D3D11)';
                return orig.apply(this, arguments as any);
            };
        });
        return page;
    };

    try {
        let page = await launchBrowser();

        for (const currentCat of subCategories) {
            const currentJob = await prisma.scrapeJob.findUnique({ where: { id: jobId } });
            if (!currentJob || currentJob.saved >= limit) break;

            console.log(`[Job ${jobId}] Scraping: "${currentCat}" | Saved: ${currentJob.saved}/${limit} | WebsiteFilter: ${requireWebsite} | Reviews: ${scrapeReviews}`);
            await prisma.scrapeJob.update({
                where: { id: jobId },
                data: { current: `Switching to: ${currentCat}...` },
            });

            const requestedPage = Math.max(1, opts.page || 1);
            let start = (requestedPage - 1) * 10;
            let currentPage = requestedPage;

            // ================================================================
            // GOOGLE MAPS
            // ================================================================
            if (source === 'google-maps') {
                const jitter = Math.random() > 0.5 ? ' near ' : ' in ';
                const url = `https://www.google.com/maps/search/${currentCat.replace(/ /g, '+')}${jitter}${encodeURIComponent(location)}/`;

                let success = false;
                let tries = 0;
                while (!success && tries < 3) {
                    try {
                        const navStart = Date.now();
                        await recordStep(jobId, `Navigating to Maps (Try ${tries + 1})`, navStart);
                        
                        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
                        const selectorStart = await recordStep(jobId, `Page loaded. Analyzing results...`, navStart, `(Page Load: ${((Date.now() - navStart) / 1000).toFixed(1)}s)`);
                        
                        // Race between success selectors, no-results selectors, and block selectors
                        const result = await Promise.race([
                            page.waitForSelector('div[role="feed"], .HlvSq, h1.DUwDvf', { timeout: 30000 }).then(() => 'success'),
                            page.waitForSelector('.D6kYec, .fontBodyMedium .v7v7GY', { timeout: 30000 }).then(() => 'no_results'),
                            page.waitForSelector('iframe[src*="google.com/recaptcha"], .g-recaptcha, title:has-text("Robot")', { timeout: 30000 }).then(() => 'blocked'),
                        ]).catch(() => 'timeout');

                        if (result === 'success') {
                            await recordStep(jobId, `Tactical Hub Acquired`, selectorStart, `(Latency: STABLE)`);
                            success = true;
                        } else if (result === 'no_results') {
                            await recordStep(jobId, `Sector Empty`, selectorStart, `(No businesses found in this area)`);
                            success = true; // No results is technically a successful scrape of 0 items
                            break;
                        } else {
                            // blocked or timeout
                            const screenshot = await takeDiagnosticScreenshot(page, jobId, result);
                            const errorMsg = result === 'blocked' ? 'PROTOCOL_BLOCKED (Captcha)' : 'ENVIRONMENT_TIMEOUT';
                            await recordStep(jobId, `Detection Failed`, Date.now(), `[Error: ${errorMsg}] ${screenshot ? `View: ${screenshot}` : ''}`);
                            throw new Error(errorMsg);
                        }
                    } catch (e: any) {
                        tries++;
                        console.warn(`[Job ${jobId}] Navigation attempt ${tries} failed: ${e.message}. Rotating...`);
                        page = await launchBrowser();
                    }
                }
                if (!success) {
                    console.error(`[Job ${jobId}] Failed to load Google Maps for "${currentCat}". Skipping.`);
                    continue;
                }

                // Single-result page check
                const initialLinks = await page.$$('a.hfpxzc');
                if (initialLinks.length === 0) {
                    const isSingleResult = await page.$('h1.DUwDvf');
                    if (isSingleResult) {
                        console.log(`[Job ${jobId}] Processing direct Google Maps single result...`);
                        try {
                            const details = await page.evaluate(() => {
                                if (typeof (window as any).__name === 'undefined') {
                                    (window as any).__name = (fn: any) => fn;
                                }
                                const titleEl = document.querySelector('h1.DUwDvf, [role="main"] h1, h1');
                                const phoneEl = document.querySelector('button[data-tooltip="Copy phone number"], [data-item-id*="phone"]') as HTMLElement;
                                let phone = phoneEl?.innerText?.trim()?.replace(/\n/g, ' ') || null;
                                if (phone) {
                                    phone = phone.replace(/[\uE000-\uF8FF]/g, '').trim();
                                }
                                const ratingEl = document.querySelector('.ce_rL, span[aria-label*="stars"]');
                                const reviewsEl = document.querySelector('.UY7F9, [aria-label*="reviews"]');

                                let address: string | null = null;
                                for (const k of ['address', 'oloc']) {
                                    const el = document.querySelector(`[data-item-id="${k}"]`);
                                    if (el) {
                                        address = (el as HTMLElement).innerText.trim();
                                        break;
                                    }
                                }

                                const webEl = document.querySelector('[data-item-id="authority"]');
                                const website = webEl ? (webEl as HTMLElement).innerText.trim() : null;

                                return {
                                    name: titleEl?.textContent?.trim() || 'Unknown',
                                    address,
                                    phone,
                                    website,
                                    rating: ratingEl ? parseFloat(ratingEl.textContent || '0') : null,
                                    reviewCount: reviewsEl ? parseInt(reviewsEl.textContent?.replace(/[()]/g, '') || '0') : null,
                                    sourceUrl: window.location.href,
                                };
                            });
                            if (details.name && details.name !== 'Unknown') {
                                const saved = await saveBusiness(jobId, details, currentCat, location, 'google-maps', userId, { requireWebsite, autoAnalyze: opts.autoAnalyze });
                                if (scrapeReviews && saved.length > 0) {
                                    const reviews = await scrapeGoogleMapsReviews(page, jobId);
                                    if (reviews.length > 0) await saveReviewBatch(jobId, saved[0].id, reviews, 'google-maps');
                                }
                            }
                        } catch (e) {
                            console.error(`[Job ${jobId}] Failed to scrape direct Google Maps result:`, e);
                        }
                        continue;
                    }
                }

                // Multi-result: collect URLs, navigate to each using isolated worker tabs
                const processedUrls = new Set<string>();
                let noProgressCount = 0;
                const pageNumber = Math.max(1, opts.page || 1);
                const startIndex = (pageNumber - 1) * limit;
                if (pageNumber > 1) {
                    console.log(`[Job ${jobId}] Google Maps page ${pageNumber}: scrolling down to offset ${startIndex}...`);
                    await scrollGoogleMapsSidebar(page, pageNumber * limit, jobId);
                }

                while (true) {
                    const status = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                    if (!status || status.saved >= limit || status.status === 'cancelled') break;

                    const itemSelector = 'a.hfpxzc, a[href*="/maps/place/"]';
                    const isOnResults = await page.$(itemSelector).catch(() => null);
                    if (!isOnResults) {
                        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => { });
                        await page.waitForSelector(itemSelector, { timeout: 15000 }).catch(() => { });
                    }

                    const allUrls: { href: string; name: string }[] = await page.evaluate((sel: string) => {
                        if (typeof (window as any).__name === 'undefined') {
                            (window as any).__name = (fn: any) => fn;
                        }
                        const links = document.querySelectorAll(sel);
                        return Array.from(links).map(link => ({
                            href: (link as HTMLAnchorElement).href,
                            name: link.getAttribute('aria-label') || (link as HTMLElement).innerText || 'Unknown',
                        })).filter(item => item.href && item.href.includes('google.com/maps'));
                    }, itemSelector);

                    let candidateUrls = allUrls.filter(item => !processedUrls.has(item.href));
                    if (pageNumber > 1 && processedUrls.size === 0 && candidateUrls.length > startIndex) {
                        candidateUrls = candidateUrls.slice(startIndex);
                    }
                    const newUrls = candidateUrls;

                    if (newUrls.length === 0) {
                        const prevCount = allUrls.length;
                        console.log(`[Job ${jobId}] All ${prevCount} visible results collected. Scrolling for more...`);
                        await scrollGoogleMapsSidebar(page, processedUrls.size + 20, jobId);
                        await new Promise(r => setTimeout(r, 1500));
                        const newCount = await page.$$eval('a.hfpxzc, a[href*="/maps/place/"]', (els: any[]) => els.length);
                        if (newCount <= prevCount) {
                            noProgressCount++;
                            if (noProgressCount >= 3) {
                                console.log(`[Job ${jobId}] Scroll exhausted. No more Google Maps results.`);
                                break;
                            }
                        } else {
                            noProgressCount = 0;
                        }
                        continue;
                    }

                    noProgressCount = 0;

                    for (const item of newUrls) {
                        const s = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                        if (!s || s.saved >= limit || s.status === 'cancelled') break;

                        processedUrls.add(item.href);

                        let detailPage: any = null;
                        try {
                            const detailStart = Date.now();
                            await recordStep(jobId, `Visiting: ${item.name}`, detailStart);

                            detailPage = await context.newPage();
                            await detailPage.addInitScript(() => {
                                try {
                                    (window as any).__name = (fn: any) => fn;
                                    (globalThis as any).__name = (fn: any) => fn;
                                } catch (_) {}
                            });

                            await detailPage.goto(item.href, { waitUntil: 'domcontentloaded', timeout: 30000 });
                            const detailSelectorStart = await recordStep(jobId, `Loading Node Details: ${item.name}`, detailStart, `(Link Load: ${((Date.now() - detailStart) / 1000).toFixed(1)}s)`);

                            const titleVisible = await detailPage.waitForSelector('h1.DUwDvf, [role="main"] h1', { timeout: 12000 })
                                .catch(() => null);
                            
                            if (!titleVisible) {
                                await recordStep(jobId, `Node Missing Data`, detailSelectorStart, `(Check Google maps layouts)`);
                                console.warn(`[Job ${jobId}] ✗ Title not found for "${item.name}", skipping.`);
                                await detailPage.close().catch(() => {});
                                detailPage = null;
                                continue;
                            }
                            
                            await recordStep(jobId, `Node Data Captured`, detailSelectorStart, `(Latency: OPTIMAL)`);
                            await new Promise(r => setTimeout(r, 600));

                            const details = await detailPage.evaluate(() => {
                                if (typeof (window as any).__name === 'undefined') {
                                    (window as any).__name = (fn: any) => fn;
                                }

                                const titleEl = document.querySelector('h1.DUwDvf, [role="main"] h1, h1');
                                const phoneEl =
                                    document.querySelector('button[data-item-id^="phone:tel:"]') as HTMLElement ||
                                    document.querySelector('[data-tooltip="Copy phone number"]') as HTMLElement;
                                let phone = phoneEl?.innerText?.trim()?.replace(/\n/g, ' ') || null;
                                if (phone) {
                                    phone = phone.replace(/[\uE000-\uF8FF]/g, '').trim();
                                }
                                const ratingEl = document.querySelector('div.F7nice span[aria-hidden="true"], .MW47V, .ce_rL');
                                const rating = ratingEl ? parseFloat(ratingEl.textContent || '0') : null;
                                const reviewEl = document.querySelector('.UY7F9, button[jsaction*="review"] span');
                                const reviewCount = reviewEl ? parseInt(reviewEl.textContent?.replace(/\D/g, '') || '0') : null;

                                let address: string | null = null;
                                for (const k of ['address', 'oloc']) {
                                    const el = document.querySelector(`button[data-item-id="${k}"], a[data-item-id="${k}"], [data-item-id="${k}"]`);
                                    const text = el?.querySelector('.Io6YTe, .fontBodyMedium, .fontBodyLarge')?.textContent?.trim()
                                        || (el as HTMLElement)?.innerText?.trim();
                                    if (text) {
                                        address = text;
                                        break;
                                    }
                                }

                                let website: string | null = null;
                                const webEl = document.querySelector('button[data-item-id="authority"], a[data-item-id="authority"], [data-item-id="authority"]');
                                const webText = webEl?.querySelector('.Io6YTe, .fontBodyMedium, .fontBodyLarge')?.textContent?.trim()
                                    || (webEl as HTMLElement)?.innerText?.trim();
                                const categoryEl = document.querySelector('button[jsaction*="category"], .DkEaL, .fontBodyMedium button');
                                const category = categoryEl?.textContent?.trim() || null;

                                return {
                                    name: titleEl?.textContent?.trim() || '',
                                    category,
                                    address,
                                    phone,
                                    website,
                                    rating,
                                    reviewCount,
                                    sourceUrl: window.location.href.split('?')[0],
                                };
                            });

                            const bizImages = await scrapeGoogleMapsImages(detailPage, jobId);

                            if (!details.name || details.name.toLowerCase() === 'results') {
                                details.name = item.name;
                            }

                            if (details.name && details.name.toLowerCase() !== 'results' && details.name !== 'Unknown') {
                                console.log(`[Job ${jobId}] ✓ Extracted: "${details.name}" | Phone: ${details.phone || 'N/A'} | Images: ${bizImages.length}`);
                                // Save immediately to database
                                await saveBusinessBatch(jobId, [{ ...details, images: bizImages }], currentCat, location, 'google-maps', userId, { requireWebsite, autoAnalyze: opts.autoAnalyze });
                            } else {
                                console.warn(`[Job ${jobId}] ✗ Skipped (no valid name): ${item.href}`);
                            }

                            if (scrapeReviews && details.name && details.name !== 'Unknown') {
                                const savedRec = await prisma.business.findFirst({
                                    where: { sourceUrl: details.sourceUrl, userId }
                                });
                                if (savedRec) {
                                    const reviews = await scrapeGoogleMapsReviews(detailPage, jobId);
                                    if (reviews.length > 0) await saveReviewBatch(jobId, savedRec.id, reviews, 'google-maps');
                                }
                            }
                        } catch (err: any) {
                            console.error(`[Job ${jobId}] ✗ Error visiting "${item.name}": ${err.message}`);
                        } finally {
                            if (detailPage) {
                                await detailPage.close().catch(() => {});
                                detailPage = null;
                            }
                        }
                    }
                }

            // ================================================================
            // YELP
            // ================================================================
            } else if (source === 'yelp.com') {
                while (true) {
                    const status = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                    if (!status || status.saved >= limit || status.status === 'cancelled') {
                        if (status?.status === 'cancelled') console.log(`[Job ${jobId}] Stop requested (Yelp).`);
                        break;
                    }

                    const searchUrl = `https://www.yelp.com/search?find_desc=${encodeURIComponent(currentCat)}&find_loc=${encodeURIComponent(location)}&start=${start}`;
                    const yelpStart = Date.now();
                    await recordStep(jobId, `Navigating Yelp (start=${start})`, yelpStart);
                    
                    const response = await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

                    if (response?.status() === 429 || response?.status() === 403) {
                        await recordStep(jobId, `Yelp Security Protocol Triggered`, yelpStart, `[Status: ${response.status()}]`);
                        console.warn(`[Job ${jobId}] Yelp Blocked (${response.status()}). Rotating...`);
                        await takeDiagnosticScreenshot(page, jobId, `yelp_block_${response.status()}`);
                        await smartWait(30000, 60000);
                        page = await launchBrowser();
                        continue;
                    }

                    const yelpSelectorStart = await recordStep(jobId, `Yelp Node List loaded. Awaiting cards...`, yelpStart, `(Page Load: ${((Date.now() - yelpStart) / 1000).toFixed(1)}s)`);

                    try {
                        await page.waitForSelector('div[data-testid="serp-ia-card"]', { timeout: 30000 });
                        await recordStep(jobId, `Yelp Cards Acquired`, yelpSelectorStart, `(Latency: STABLE)`);
                    } catch (e) {
                        await recordStep(jobId, `Yelp Loop Exhausted`, yelpSelectorStart, `(Reason: Empty results or Timeout)`);
                        console.warn(`[Job ${jobId}] Yelp: No results cards found, ending Yelp loop.`);
                        break;
                    }

                    const businessUrls: string[] = await page.evaluate(() => {
                        const cards = document.querySelectorAll('div[data-testid="serp-ia-card"]');
                        const urls = new Set<string>();
                        cards.forEach(card => {
                            const link = card.querySelector('a[href*="/biz/"]') as HTMLAnchorElement | null;
                            if (link) {
                                const u = new URL(link.href);
                                urls.add(`${u.origin}${u.pathname}`);
                            }
                        });
                        return Array.from(urls);
                    });

                    if (businessUrls.length === 0) {
                        await takeDiagnosticScreenshot(page, jobId, 'yelp_no_results');
                        break;
                    }

                    for (const bizUrl of businessUrls) {
                        const s = await prisma.scrapeJob.findUnique({ where: { id: jobId } });
                        if (!s || s.saved >= limit || s.status === 'cancelled') break;

                        try {
                            await page.goto(bizUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
                            await new Promise(r => setTimeout(r, 1500));

                            const bizData = await page.evaluate(() => {
                                const getText = (selector: string) => {
                                    const el = document.querySelector(selector);
                                    return el ? (el as HTMLElement).innerText.trim() : null;
                                };
                                const findPhone = () => {
                                    const sidebar = document.querySelector('[data-testid="sidebar-content"]');
                                    if (sidebar) {
                                        const text = (sidebar as HTMLElement).innerText;
                                        const match = text.match(/\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
                                        if (match) return match[0];
                                    }
                                    return null;
                                };
                                const websiteEl = document.querySelector('a[href*="/biz_redir"]') as HTMLAnchorElement | null;
                                const ratingEl = document.querySelector('[class*="stars-"] span[aria-label]');
                                const ratingLabel = ratingEl?.getAttribute('aria-label') || '';
                                const ratingMatch = ratingLabel.match(/(\d(\.\d)?)/);

                                return {
                                    name: document.querySelector('h1')?.innerText?.trim() || 'Unknown',
                                    address: getText('p[data-testid="address"]') || getText('address') || null,
                                    phone: findPhone(),
                                    website: websiteEl ? websiteEl.href : null,
                                    rating: ratingMatch ? parseFloat(ratingMatch[1]) : null,
                                    reviewCount: null,
                                    sourceUrl: window.location.href,
                                };
                            });

                            if (bizData.name && bizData.name !== 'Unknown') {
                                // Scrape Yelp business images
                                const yelpImages = await scrapeYelpImages(page, jobId);
                                console.log(`[Job ${jobId}] ✓ Yelp: "${bizData.name}" | Images: ${yelpImages.length}`);
                                const saved = await saveBusiness(jobId, { ...bizData, images: yelpImages }, currentCat, location, 'yelp.com', userId, { requireWebsite, autoAnalyze: opts.autoAnalyze });

                                if (scrapeReviews && saved.length > 0 && saved[0].isNew) {
                                    const reviews = await scrapeYelpReviews(page, jobId);
                                    if (reviews.length > 0) await saveReviewBatch(jobId, saved[0].id, reviews, 'yelp.com');
                                }
                            } else {
                                console.warn(`[Job ${jobId}] ✗ Yelp: Skipped "${bizUrl}" (no name).`);
                            }

                            await simulateHumanActivity(page);
                            await smoothScroll(page);
                            await smartWait(4000, 8000);
                        } catch (err: any) {
                            console.error(`[Job ${jobId}] ✗ Yelp error: ${err.message}`);
                        }
                    }
                    start += 10;
                }

            // ================================================================
            // YELLOW PAGES (.com / .in)
            // ================================================================
            } else {
                while (true) {
                    const status = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                    if (!status || status.saved >= limit || status.status === 'cancelled') {
                        if (status?.status === 'cancelled') console.log(`[Job ${jobId}] Stop requested (YP).`);
                        break;
                    }

                    let url = '';
                    if (source === 'yellowpages.com') {
                        const q = currentCat.replace(/ /g, '+');
                        url = `https://www.yellowpages.com/search?search_terms=${q}&geo_location_terms=${encodeURIComponent(location)}&page=${currentPage}`;
                    } else {
                        const q = encodeURIComponent(`${currentCat} in ${location}`);
                        url = `https://www.yellowpages.in/search?q=${q}&page=${currentPage}`;
                    }

                    console.log(`[Job ${jobId}] Scraping YP page ${currentPage}: ${url}`);

                    let response;
                    let tries = 0;
                    while (tries < 3) {
                        try {
                            response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
                            break;
                        } catch (e: any) {
                            tries++;
                            console.warn(`[Job ${jobId}] YP nav failed (Try ${tries}): ${e.message}. Rotating...`);
                            page = await launchBrowser();
                        }
                    }

                    if (!response) {
                        console.error(`[Job ${jobId}] Could not load YP page after retries. Skipping.`);
                        break;
                    }

                    const statusCode = response?.status();
                    if (statusCode === 429 || statusCode === 403) {
                        console.error(`[Job ${jobId}] Rate limited (${statusCode}). Cooling down 60s...`);
                        await (prisma as any).scrapeJob.update({
                            where: { id: jobId },
                            data: { current: `Rate Limited (${statusCode}). Rotating identity...` },
                        });
                        await smartWait(60000, 90000);
                        page = await launchBrowser();
                        continue;
                    }

                    const title = await page.title();
                    if (title.includes('Robot') || title.includes('CAPTCHA') || title.includes('Blocked')) {
                        console.error(`[Job ${jobId}] Bot detection triggered ("${title}"). Rotating...`);
                        page = await launchBrowser();
                        await smartWait(5000, 10000);
                        continue;
                    }

                    await simulateHumanActivity(page);
                    await smoothScroll(page);
                    await smartWait(4000, 8000);

                    const listings = await page.evaluate((src: string) => {
                        const results: any[] = [];
                        const RATING_MAP: Record<string, number> = {
                            'one': 1, 'one-half': 1.5, 'two': 2, 'two-half': 2.5,
                            'three': 3, 'three-half': 3.5, 'four': 4, 'four-half': 4.5, 'five': 5,
                        };

                        if (src === 'yellowpages.com') {
                            // Try multiple container selectors — YP.com changes these periodically
                            const containerSelectors = [
                                // 2024/2025 selectors
                                '.srp-listing-blk',
                                '.srp-listing',
                                // Older fallbacks
                                '.result',
                                '.listing',
                                '.listings article',
                                'article.result',
                                '[class*="listing--"]',
                                '[class*="srp-listing"]',
                                'div[class*="organic"]',
                                // JSON-LD fallback handled separately
                            ];

                            let cards: NodeListOf<Element> | Element[] | null = null;
                            let usedSelector = '';
                            for (const sel of containerSelectors) {
                                const found = document.querySelectorAll(sel);
                                if (found.length > 0) {
                                    cards = found;
                                    usedSelector = sel;
                                    break;
                                }
                            }

                            if (!cards || cards.length === 0) {
                                // Last resort: try JSON-LD structured data
                                const scripts = document.querySelectorAll('script[type="application/ld+json"]');
                                scripts.forEach(s => {
                                    try {
                                        const data = JSON.parse(s.textContent || '{}');
                                        const items = Array.isArray(data) ? data : (data['@graph'] || [data]);
                                        items.forEach((item: any) => {
                                            if (item['@type'] === 'LocalBusiness' || item['@type'] === 'Restaurant') {
                                                results.push({
                                                    name: item.name || '',
                                                    phone: item.telephone || null,
                                                    address: item.address?.streetAddress
                                                        ? `${item.address.streetAddress}, ${item.address.addressLocality}`
                                                        : null,
                                                    rating: item.aggregateRating?.ratingValue ? parseFloat(item.aggregateRating.ratingValue) : null,
                                                    reviewCount: item.aggregateRating?.reviewCount ? parseInt(item.aggregateRating.reviewCount) : null,
                                                    website: item.url || null,
                                                    sourceUrl: item.url || window.location.href,
                                                });
                                            }
                                        });
                                    } catch (_) {}
                                });
                                return results;
                            }

                            Array.from(cards).forEach(el => {
                                // Name — try multiple selectors
                                const nameSelectors = [
                                    'a.listing-name',
                                    'a.business-name',
                                    '.business-name a',
                                    'h2 a',
                                    'h3 a',
                                    '[class*="business-name"] a',
                                    '[class*="listing-name"]',
                                    'a[class*="name"]',
                                ];
                                let nameEl: Element | null = null;
                                for (const s of nameSelectors) {
                                    nameEl = el.querySelector(s);
                                    if (nameEl) break;
                                }
                                if (!nameEl) return;

                                // Phone
                                const phoneSelectors = [
                                    '.phones.phone.primary',
                                    '.phone',
                                    '[class*="phone"]',
                                    'a[href^="tel:"]',
                                    '[data-phone]',
                                ];
                                let phoneEl: Element | null = null;
                                for (const s of phoneSelectors) {
                                    phoneEl = el.querySelector(s);
                                    if (phoneEl) break;
                                }
                                let phone = phoneEl?.textContent?.trim() || null;
                                // Also try href tel:
                                if (!phone) {
                                    const telLink = el.querySelector('a[href^="tel:"]') as HTMLAnchorElement | null;
                                    if (telLink) phone = telLink.href.replace('tel:', '');
                                }

                                // Address
                                const addrSelectors = [
                                    '.street-address',
                                    '.adr',
                                    '[class*="address"]',
                                    '.locality',
                                    'address',
                                ];
                                let addrEl: Element | null = null;
                                for (const s of addrSelectors) {
                                    addrEl = el.querySelector(s);
                                    if (addrEl) break;
                                }
                                const streetEl = el.querySelector('.street-address, [class*="street"]');
                                const cityEl = el.querySelector('.locality, [class*="locality"], [class*="city"]');
                                let address = '';
                                if (streetEl || cityEl) {
                                    address = [streetEl?.textContent?.trim(), cityEl?.textContent?.trim()].filter(Boolean).join(', ');
                                } else {
                                    address = addrEl?.textContent?.trim() || '';
                                }

                                // Rating
                                const ratingSelectors = [
                                    '[class*="rating"] div',
                                    '.result-rating',
                                    '[class*="stars"]',
                                    '[aria-label*="stars"]',
                                    '[aria-label*="star"]',
                                ];
                                let ratingEl: Element | null = null;
                                for (const s of ratingSelectors) {
                                    ratingEl = el.querySelector(s);
                                    if (ratingEl) break;
                                }
                                let rating: number | null = null;
                                if (ratingEl) {
                                    const classAttr = ratingEl.getAttribute('class') || '';
                                    const ariaLabel = ratingEl.getAttribute('aria-label') || '';
                                    // Try word-based class map
                                    for (const [key, val] of Object.entries(RATING_MAP)) {
                                        if (classAttr.includes(key)) { rating = val; break; }
                                    }
                                    // Try aria-label parse: "4.5 out of 5 stars" or "4 stars"
                                    if (!rating) {
                                        const m = ariaLabel.match(/(\d+(\.\d+)?)/);
                                        if (m) rating = parseFloat(m[1]);
                                    }
                                    // Try data-rating attr
                                    if (!rating) {
                                        const dr = ratingEl.getAttribute('data-rating');
                                        if (dr) rating = parseFloat(dr);
                                    }
                                }

                                // Review count
                                const reviewsEl = el.querySelector('.count, [class*="review-count"], [class*="count"]');
                                const reviewCount = reviewsEl
                                    ? parseInt(reviewsEl.textContent?.replace(/[^\d]/g, '') || '0') || null
                                    : null;

                                // Website
                                const websiteSelectors = [
                                    'a.track-visit-website',
                                    'a[class*="visit-website"]',
                                    'a[class*="website"]',
                                    'a[target="_blank"][rel*="nofollow"]',
                                    'a[data-analytics*="website"]',
                                ];
                                let websiteEl: HTMLAnchorElement | null = null;
                                for (const s of websiteSelectors) {
                                    websiteEl = el.querySelector(s) as HTMLAnchorElement | null;
                                    if (websiteEl) break;
                                }

                                results.push({
                                    name: nameEl.textContent?.trim() || '',
                                    phone,
                                    address,
                                    rating,
                                    reviewCount,
                                    website: websiteEl ? websiteEl.href : null,
                                    sourceUrl: (nameEl as HTMLAnchorElement).href || window.location.href,
                                });
                            });
                        } else {
                            // YP.in — updated selectors with fallbacks
                            const ypInSelectors = [
                                'div.eachPopular',
                                '.company-list li',
                                '[class*="company-item"]',
                                '[class*="biz-item"]',
                                '.listing-item',
                            ];
                            let ypCards: NodeListOf<Element> | null = null;
                            for (const sel of ypInSelectors) {
                                const found = document.querySelectorAll(sel);
                                if (found.length > 0) { ypCards = found; break; }
                            }
                            if (!ypCards) return results;

                            Array.from(ypCards).forEach(el => {
                                const nameEl = el.querySelector('a.eachPopularTitle, a[class*="title"], h2 a, h3 a, a.business-name');
                                if (!nameEl) return;
                                const phoneEl = el.querySelector('a.businessContact, a[href^="tel:"], [class*="phone"]');
                                const addressEl = el.querySelector('.eachPopularAddress, [class*="address"], address');
                                const websiteEl = el.querySelector('a[href^="http"]:not([href*="yellowpages"])') as HTMLAnchorElement | null;

                                results.push({
                                    name: nameEl.textContent?.trim() || '',
                                    phone: phoneEl?.textContent?.trim() || null,
                                    address: addressEl?.textContent?.trim() || '',
                                    website: websiteEl ? websiteEl.href : null,
                                    sourceUrl: (nameEl as HTMLAnchorElement).href,
                                });
                            });
                        }
                        return results;
                    }, source);

                    if (listings.length === 0) {
                        console.warn(`[Job ${jobId}] No listings on page ${currentPage}. Ending.`);
                        await takeDiagnosticScreenshot(page, jobId, `yp_no_results_p${currentPage}`);
                        break;
                    }

                    for (const listing of listings) {
                        const s = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                        if (!s || s.saved >= limit || s.status === 'cancelled') break;

                        // Visit the YP detail page only when review/image scraping is requested
                        let ypImages: string[] = [];
                        let alreadySaved = false;
                        if (listing.sourceUrl && scrapeReviews) {
                            try {
                                await page.goto(listing.sourceUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
                                await new Promise(r => setTimeout(r, 1500));
                                ypImages = await scrapeYPImages(page, jobId);
                                const detailSaved = await saveBusiness(jobId, { ...listing, images: ypImages }, currentCat, location, source, userId, { requireWebsite, autoAnalyze: opts.autoAnalyze });
                                if (detailSaved.length > 0 && detailSaved[0].isNew) {
                                    const reviews = await scrapeYPReviews(page, jobId);
                                    if (reviews.length > 0) await saveReviewBatch(jobId, detailSaved[0].id, reviews, source);
                                }
                                alreadySaved = true;
                                // Navigate back to listing page
                                await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => { });
                            } catch (e: any) {
                                console.warn(`[Job ${jobId}] YP detail scrape nav failed: ${e.message}`);
                            }
                        }

                        console.log(`[Job ${jobId}] ✓ YP: "${listing.name}" | Images: ${ypImages.length}`);
                        if (!alreadySaved) {
                            await saveBusiness(jobId, { ...listing, images: ypImages }, currentCat, location, source, userId, { requireWebsite, autoAnalyze: opts.autoAnalyze });
                        }
                    }

                    currentPage++;
                    await new Promise(r => setTimeout(r, 2000 + Math.random() * 2000));
                }
            }
        } // end subCategories loop

        const finalJob = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
        const savedCount = finalJob?.saved || 0;
        const statusMsg = savedCount >= limit
            ? `Finished! Target ${limit} reached. ${requireWebsite ? '(Website filter active)' : ''}`
            : `Finished! Saved ${savedCount} results. ${savedCount === 0 ? '(Check proxies/selectors)' : ''}`;

        const durationMs = Date.now() - scrapeStartTime;
        logger.info('SCRAPE_COMPLETED', `Scraper job ${jobId} completed in ${durationMs}ms. Saved: ${savedCount}, Target: ${limit}`, {
            jobId,
            userId,
            durationMs,
            saved: savedCount,
            duplicates: finalJob?.duplicates || 0,
            total: limit,
        });

        await (prisma as any).scrapeJob.update({
            where: { id: jobId },
            data: { status: 'done', current: statusMsg },
        });
    } catch (err: any) {
        const durationMs = Date.now() - scrapeStartTime;
        logger.error('SCRAPE_FAILED', `Scraper job ${jobId} failed after ${durationMs}ms: ${err.message}`, err, {
            jobId,
            userId,
            durationMs,
        });

        const finalJob = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
        const savedCount = finalJob?.saved || 0;
        await (prisma as any).scrapeJob.update({
            where: { id: jobId },
            data: {
                status: 'done',
                error: err.message,
                current: savedCount >= limit
                    ? `Finished! Target ${limit} reached.`
                    : `Finished with error. Saved ${savedCount} results.`,
            },
        });

    } finally {
        await (prisma as any).scrapeJob.update({
            where: { id: jobId },
            data: { updatedAt: new Date() },
        }).catch(() => { });
        if (context) {
            try { await context.close(); } catch {}
            context = null;
        }
        if (browser) {
            try { await browser.close(); } catch {}
            browser = null;
        }
    }
}

export type { ScrapeOptions };
export { startScrapeJob };
