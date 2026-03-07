// scraper-core.ts - Refined Playwright Scraper Integration
// This implementation includes Google Maps, YP.com, and YP.in sources.

import { prisma } from './prisma';
import { chromium as pwChromium, Page } from 'playwright';
import { addExtra } from 'playwright-extra';
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const UserPreferencesPlugin = require('puppeteer-extra-plugin-user-preferences');

// Apply stealth plugin using explicit addExtra and dependency registration
const chromium = addExtra(pwChromium);
chromium.use(UserPreferencesPlugin());
chromium.use(StealthPlugin());

export interface ScrapeOptions {
    category: string;
    location: string;
    limit: number;
    source: 'yellowpages.com' | 'yellowpages.in' | 'google-maps';
}

export interface ScrapeProgress {
    total: number;
    saved: number;
    current: string;
    status: 'running' | 'done' | 'error';
    error?: string;
}

// In-memory progress store (keyed by jobId)
export const scrapeJobs: Record<string, ScrapeProgress> = {};

// YP.in Category IDs from YellowPagesDiscovery.js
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
    'lawyers': '161059009',
    'plumbers': '161059015',
    'electricians': '161059016',
};

const USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
];

async function scrollGoogleMapsSidebar(page: Page, limit: number) {
    console.log(`[Google Maps] Scrolling sidebar to find ${limit} results...`);
    const sidebarSelector = 'div[role="feed"]';

    try {
        await page.waitForSelector(sidebarSelector, { timeout: 15000 });

        let foundCount = 0;
        let prevCount = -1;
        let noChangeCount = 0;

        while (foundCount < limit && noChangeCount < 5) {
            foundCount = await page.evaluate((sel) => {
                return document.querySelectorAll(`${sel} > div`).length;
            }, sidebarSelector);

            if (foundCount === prevCount) {
                noChangeCount++;
            } else {
                noChangeCount = 0;
            }
            prevCount = foundCount;

            // Scroll down
            await page.evaluate((sel) => {
                const sidebar = document.querySelector(sel);
                if (sidebar) sidebar.scrollTop = sidebar.scrollHeight;
            }, sidebarSelector);

            await new Promise(r => setTimeout(r, 2000));

            // Handle "end of results" or "loading more" signs
            const isEnd = await page.evaluate(() => {
                return !!document.querySelector('.HlvSq'); // "You've reached the end of the list"
            });
            if (isEnd) break;
        }
    } catch (e) {
        console.warn('[Google Maps] Sidebar scroll issue:', e);
    }
}

export async function startScrapeJob(
    jobId: string,
    opts: ScrapeOptions
): Promise<void> {
    const { category, location, limit, source } = opts;
    scrapeJobs[jobId] = { total: limit, saved: 0, current: 'Initializing...', status: 'running' };

    let browser = null;
    try {
        console.log(`[Job ${jobId}] Starting ${source} scrape for ${category} in ${location}`);

        browser = await chromium.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });

        const context = await browser.newContext({
            userAgent: USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)],
            viewport: { width: 1280, height: 720 },
            locale: "en-US",
            extraHTTPHeaders: { "Accept-Language": "en-US,en;q=0.9" }
        });

        const page = await context.newPage();

        // Patch webdriver detection
        await page.addInitScript(() => {
            Object.defineProperty(navigator, 'webdriver', { get: () => false });
        });

        let scrapedCount = 0;
        let currentPage = 1;

        if (source === 'google-maps') {
            const query = encodeURIComponent(`${category} in ${location}`);
            const url = `https://www.google.com/maps/search/${query}`;
            console.log(`[Job ${jobId}] Navigating to Google Maps: ${url}`);

            await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

            // Wait for either the search results or a "no results" indicator
            try {
                await page.waitForSelector('div[role="feed"], .HlvSq', { timeout: 30000 });
            } catch (e) {
                console.warn(`[Job ${jobId}] Timeout waiting for Google Maps results view.`);
            }

            await scrollGoogleMapsSidebar(page, limit);

            const listings = await page.evaluate(() => {
                const results: any[] = [];
                const cards = document.querySelectorAll('div[role="feed"] > div');

                cards.forEach(card => {
                    const nameEl = card.querySelector('.qBF1Pd');
                    if (!nameEl) return;

                    const ratingEl = card.querySelector('.MW47V');
                    const reviewsEl = card.querySelector('.UY7F9');

                    // Specific logic for address/phone often requires clicking, 
                    // but we can try to find them in the text chunks or secondary links.
                    const textChunks = Array.from(card.querySelectorAll('.W4Pne, .Wvk9id')).map(el => el.textContent);
                    const websiteEl = card.querySelector('a[aria-label*="website"]') as HTMLAnchorElement | null;

                    results.push({
                        name: nameEl.textContent?.trim() || '',
                        address: textChunks.join(', ').trim(),
                        rating: ratingEl ? parseFloat(ratingEl.textContent || '0') : null,
                        reviewCount: reviewsEl ? parseInt(reviewsEl.textContent?.replace(/[()]/g, '') || '0') : null,
                        website: websiteEl ? websiteEl.href : null,
                        sourceUrl: window.location.href
                    });
                });
                return results;
            });

            // Save to DB
            for (const item of listings.slice(0, limit)) {
                try {
                    await prisma.business.create({
                        data: {
                            ...item,
                            category,
                            location,
                            source: 'google-maps',
                        }
                    });
                    scrapedCount++;
                    scrapeJobs[jobId].saved = scrapedCount;
                    scrapeJobs[jobId].current = `Saved: ${item.name}`;
                } catch (e) { }
            }
        } else {
            // Existing YP.com and YP.in logic
            while (scrapedCount < limit) {
                scrapeJobs[jobId].current = `Scraping page ${currentPage}...`;

                let url = '';
                if (source === 'yellowpages.com') {
                    const catSlug = category.toLowerCase().replace(/ /g, '+');
                    const locSlug = encodeURIComponent(location);
                    url = `https://www.yellowpages.com/search?search_terms=${catSlug}&geo_location_terms=${locSlug}&page=${currentPage}`;
                } else {
                    const catLow = category.toLowerCase();
                    const citySlug = location.toLowerCase().replace(/ /g, '-');
                    const catSlug = catLow.replace(/ /g, '-');
                    const catId = YP_IN_CATEGORY_IDS[catLow];
                    if (catId && currentPage === 1) {
                        url = `http://www.yellowpages.in/${citySlug}/${catSlug}/${catId}`;
                    } else {
                        const q = encodeURIComponent(`${category} in ${location}`);
                        url = `https://www.yellowpages.in/search?q=${q}&page=${currentPage}`;
                    }
                }

                await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

                // Human Simulation
                await page.mouse.move(Math.random() * 600, Math.random() * 600);
                await page.mouse.wheel(0, 400 + Math.random() * 300);
                await new Promise(r => setTimeout(r, 2000));

                const listings = await page.evaluate((src) => {
                    const results: any[] = [];
                    const RATING_MAP: Record<string, number> = {
                        'one': 1, 'one-half': 1.5, 'two': 2, 'two-half': 2.5,
                        'three': 3, 'three-half': 3.5, 'four': 4, 'four-half': 4.5, 'five': 5
                    };

                    if (src === 'yellowpages.com') {
                        document.querySelectorAll('.result').forEach(el => {
                            const nameEl = el.querySelector('a.business-name');
                            if (!nameEl) return;
                            const phoneEl = el.querySelector('.phones.phone.primary') || el.querySelector('.phone');
                            const streetEl = el.querySelector('.street-address');
                            const cityEl = el.querySelector('.locality');
                            const ratingEl = el.querySelector('[class*="rating"] div') || el.querySelector('.result-rating');
                            const reviewsEl = el.querySelector('.count');
                            const websiteEl = el.querySelector('a.track-visit-website') as HTMLAnchorElement | null;

                            let rating = null;
                            if (ratingEl) {
                                const classAttr = ratingEl.getAttribute('class') || '';
                                for (const [key, val] of Object.entries(RATING_MAP)) {
                                    if (classAttr.includes(key)) { rating = val; break; }
                                }
                            }

                            results.push({
                                name: nameEl.textContent?.trim() || '',
                                phone: phoneEl?.textContent?.trim() || null,
                                address: [streetEl?.textContent?.trim(), cityEl?.textContent?.trim()].filter(Boolean).join(', '),
                                locality: cityEl?.textContent?.trim(),
                                rating,
                                reviewCount: parseInt(reviewsEl?.textContent?.replace(/[()]/g, '') || '0') || null,
                                website: websiteEl ? websiteEl.href : null,
                                sourceUrl: window.location.href
                            });
                        });
                    } else {
                        document.querySelectorAll('div.eachPopular').forEach(el => {
                            const nameEl = el.querySelector('a.eachPopularTitle');
                            if (!nameEl) return;
                            const phoneEl = el.querySelector('a.businessContact');
                            const addressEl = el.querySelector('.eachPopularAddress') || el.querySelector('div.eachPopularRight');
                            const websiteEl = el.querySelector('a[href^="http"]') as HTMLAnchorElement | null;

                            results.push({
                                name: nameEl.textContent?.trim() || '',
                                phone: phoneEl?.textContent?.trim() || null,
                                address: addressEl?.textContent?.trim() || '',
                                website: websiteEl ? websiteEl.href : null,
                                sourceUrl: window.location.href
                            });
                        });
                    }
                    return results;
                }, source);

                if (listings.length === 0) break;

                for (const item of listings.slice(0, limit - scrapedCount)) {
                    try {
                        let finalCity = null, finalState = null, finalZip = null;
                        if ((item as any).locality) {
                            const parts = (item as any).locality.split(',').map((s: string) => s.trim());
                            finalCity = parts[0];
                            if (parts[1]) {
                                const stateZip = parts[1].split(/\s+/);
                                finalState = stateZip[0];
                                finalZip = stateZip[1];
                            }
                        }
                        await prisma.business.create({
                            data: {
                                ...item,
                                city: finalCity, state: finalState, zip: finalZip,
                                category, location, source
                            }
                        });
                        scrapedCount++;
                        scrapeJobs[jobId].saved = scrapedCount;
                    } catch (e) { }
                }

                if (scrapedCount >= limit) break;
                currentPage++;
                await new Promise(r => setTimeout(r, 4000));
            }
        }

        scrapeJobs[jobId].status = 'done';
        scrapeJobs[jobId].current = `Successfully saved ${scrapedCount} records.`;
    } catch (err: any) {
        console.error(`[Job ${jobId}] Fatal Error:`, err);
        scrapeJobs[jobId].status = 'error';
        scrapeJobs[jobId].error = err.message;
        scrapeJobs[jobId].current = `Error: ${err.message}`;
    } finally {
        if (browser) await browser.close();
    }
}
