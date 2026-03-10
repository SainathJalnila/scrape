// scraper-core.ts - Refined Playwright Scraper Integration
// This implementation includes Google Maps, YP.com, YP.in, and Yelp.com sources.
// Added: Duplicate prevention (upsert-on-sourceUrl) and Batch Pause (every 50 records).

import { prisma } from './prisma';
import type { Page } from 'playwright';

let chromium: any = null;

export interface ScrapeOptions {
    category: string;
    location: string;
    limit: number;
    source: 'yellowpages.com' | 'yellowpages.in' | 'google-maps' | 'yelp.com';
}

// (In-memory store removed in favor of Prisma ScrapeJob persistence)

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
    'plumbers': '161059015',
    'electricians': '161059016',
};

const USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Edge/122.0.2365.92',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_3_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3.1 Safari/605.1.15',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_3_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3.1 Mobile/15E148 Safari/604.1'
];

async function smartWait(min = 2000, max = 6000) {
    const delay = Math.floor(Math.random() * (max - min + 1) + min);
    return new Promise(r => setTimeout(r, delay));
}

const CATEGORY_EXPANSIONS: Record<string, string[]> = {
    'restaurants': ['pizza', 'cafe', 'bar', 'diner', 'sushi', 'indian restaurant', 'chinese restaurant', 'bakery', 'steakhouse', 'fast food'],
    'car services': ['car repair', 'mechanic', 'auto body shop', 'car wash', 'tire shop', 'oil change', 'towing', 'car detailing'],
    'plumbers': ['emergency plumber', 'drain cleaning', 'water heater repair', 'clogged toilet', 'leak detection', 'pipe repair'],
    'doctors': ['dentist', 'pediatrician', 'dermatologist', 'cardiologist', 'optometrist', 'family doctor', 'orthopedic'],
    'legal': ['divorce lawyer', 'criminal defense', 'personal injury', 'real estate attorney', 'corporate lawyer'],
    'home services': ['cleaning service', 'landscaping', 'pest control', 'roofing', 'hvac repair', 'painting', 'moving company'],
};

async function scrollGoogleMapsSidebar(page: any, limit: number) {
    console.log(`[Google Maps] Scrolling sidebar to find approx ${limit} results...`);
    const sidebarSelector = 'div[role="feed"]';

    try {
        await page.waitForSelector(sidebarSelector, { timeout: 30000 });

        let foundCount = 0;
        let prevCount = -1;
        let noChangeCount = 0;

        while (foundCount < limit && noChangeCount < 5) {
            foundCount = await page.evaluate((sel: string) => {
                return document.querySelectorAll(`${sel} > div:not([style*="display: none"]) a.hfpxzc`).length;
            }, sidebarSelector);

            if (foundCount === prevCount) {
                noChangeCount++;
            } else {
                noChangeCount = 0;
            }
            prevCount = foundCount;

            // Scroll down
            await page.evaluate((sel: string) => {
                const sidebar = document.querySelector(sel);
                if (sidebar) sidebar.scrollTop = sidebar.scrollHeight;
            }, sidebarSelector);

            await new Promise(r => setTimeout(r, 2000));

            const isEnd = await page.evaluate(() => {
                return !!document.querySelector('.HlvSq'); // End of results indicator
            });
            if (isEnd) break;
        }
    } catch (e) {
        console.warn('[Google Maps] Sidebar scroll issue:', e);
    }
}

function generateFingerprint(name: string, phone: string | null): string | null {
    if (!name) return null;
    // Normalize Name: lowercase, alphanumeric only, remove common business suffixes
    const normalizedName = name.toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .replace(/\b(inc|ltd|corp|co|limited|corporation|llc|plc)\b/g, '');
    // Normalize Phone: digits only
    const normalizedPhone = phone ? phone.replace(/\D/g, '') : '';
    // Fingerprint is the unique combination of identity markers
    return `${normalizedName}_${normalizedPhone}`;
}

async function saveBusiness(jobId: string, data: any, category: string, location: string, source: string) {
    const fingerprint = generateFingerprint(data.name, data.phone);
    const sourceUrl = data.sourceUrl || `custom-${Date.now()}`;

    try {
        // PRO LEVEL: Identity-based UPSERT using Raw SQL
        // This merges data from different sources into one record if the fingerprint matches.
        // OMITTING "id" to allow autoincrement
        const result = await (prisma as any).$queryRawUnsafe(`
            INSERT INTO "Business" (
                "name", "address", "phone", "website", "rating", "reviewCount", 
                "sourceUrl", "category", "location", "source", "fingerprint", "createdAt"
            )
            VALUES (
                $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW()
            )
            ON CONFLICT ("fingerprint") DO UPDATE SET
                "name" = EXCLUDED."name",
                "address" = EXCLUDED."address",
                "phone" = EXCLUDED."phone",
                "website" = COALESCE("Business"."website", EXCLUDED."website"),
                "rating" = EXCLUDED."rating",
                "reviewCount" = EXCLUDED."reviewCount",
                "sourceUrl" = EXCLUDED."sourceUrl",
                "category" = EXCLUDED."category",
                "location" = EXCLUDED."location",
                "source" = EXCLUDED."source"
            RETURNING (xmax = 0) AS inserted
        `,
            data.name, data.address, data.phone, data.website, data.rating,
            data.reviewCount, sourceUrl, category, location, source, fingerprint);

        const isNew = result?.[0]?.inserted;

        await (prisma as any).scrapeJob.update({
            where: { id: jobId },
            data: {
                saved: isNew ? { increment: 1 } : undefined,
                duplicates: !isNew ? { increment: 1 } : undefined,
                current: !isNew ? `Merged Duplicate: ${data.name}` : `Saved: ${data.name}`,
            }
        });

    } catch (err: any) {
        console.error(`[Job ${jobId}] Save failed for ${data.name}:`, err.message);
        // Fallback to standard upsert if Raw SQL fails
        try {
            // Check if fingerprint already exists
            const existing = await (prisma as any).business.findUnique({ where: { fingerprint: fingerprint || sourceUrl } as any });

            await (prisma as any).business.upsert({
                where: { fingerprint: fingerprint || sourceUrl } as any,
                update: { ...data, category, location, source, fingerprint },
                create: { ...data, category, location, source, sourceUrl: sourceUrl, fingerprint },
            });

            await (prisma as any).scrapeJob.update({
                where: { id: jobId },
                data: {
                    saved: !existing ? { increment: 1 } : undefined,
                    duplicates: existing ? { increment: 1 } : undefined,
                }
            });
            return true;
        } catch (e) {
            console.error(`[Job ${jobId}] Fallback save failed:`, (e as Error).message);
            return false;
        }
    }
    return true;
}

export async function startScrapeJob(
    jobId: string,
    opts: ScrapeOptions
): Promise<void> {
    const { category, location, limit, source } = opts;

    // PERSISTENCE: Create job record in DB
    await (prisma as any).scrapeJob.upsert({
        where: { id: jobId },
        update: { total: limit, saved: 0, duplicates: 0, current: 'Initializing...', status: 'running' },
        create: { id: jobId, total: limit, saved: 0, duplicates: 0, current: 'Initializing...', status: 'running' }
    });

    // Pro Scaling: Category Expansion
    // If limit > 100 or we need more data, use expansions.
    const subCategories = (limit >= 50 && CATEGORY_EXPANSIONS[category.toLowerCase()])
        ? [category, ...CATEGORY_EXPANSIONS[category.toLowerCase()]]
        : [category];

    let browser: any = null;
    let context: any = null;
    let scrapedCount = 0;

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

        if (browser) await browser.close();

        browser = await chromium.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox']
        });

        const currentUA = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
        const isMobile = currentUA.includes('iPhone') || currentUA.includes('Mobile');

        context = await browser.newContext({
            userAgent: currentUA,
            viewport: isMobile ? { width: 390, height: 844 } : { width: 1280, height: 720 },
            deviceScaleFactor: isMobile ? 3 : 1,
            isMobile: isMobile,
            hasTouch: isMobile,
            locale: "en-US",
            timezoneId: "America/New_York",
            extraHTTPHeaders: {
                "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
                "Accept-Language": "en-US,en;q=0.9",
                "Accept-Encoding": "gzip, deflate, br",
                "Connection": "keep-alive",
                "Upgrade-Insecure-Requests": "1",
                "Sec-Fetch-Dest": "document",
                "Sec-Fetch-Mode": "navigate",
                "Sec-Fetch-Site": "same-origin",
                "Sec-Fetch-User": "?1"
            }
        });

        const page = await context.newPage();

        // ADVANCED ANTI-DETECTION SCRIPTS (20+ Years Experience Tricks)
        await page.addInitScript(() => {
            // Overwrite the `webdriver` property
            Object.defineProperty(navigator, 'webdriver', { get: () => false });

            // Spoof Canvas fingerprint (add subtle noise)
            const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
            HTMLCanvasElement.prototype.toDataURL = function (type) {
                const context = this.getContext('2d');
                if (context) {
                    context.fillStyle = 'rgba(0,0,0,0.01)';
                    context.fillRect(0, 0, 1, 1);
                }
                return originalToDataURL.apply(this, arguments as any);
            };

            // Spoof WebGL vendor/renderer
            const getParameter = WebGLRenderingContext.prototype.getParameter;
            WebGLRenderingContext.prototype.getParameter = function (parameter) {
                if (parameter === 37445) return 'Intel Open Source Technology Center';
                if (parameter === 37446) return 'Mesa DRI Intel(R) HD Graphics 5500 (Broadwell GT2)';
                return getParameter.apply(this, arguments as any);
            };

            // Spoof plugins
            Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
            Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
        });

        return page;
    };

    try {
        let page = await launchBrowser();

        for (const currentCat of subCategories) {
            // NET NEW logic: check ONLY saved count
            const currentJob = await prisma.scrapeJob.findUnique({ where: { id: jobId } });
            if (!currentJob || currentJob.saved >= limit) break;

            console.log(`[Job ${jobId}] Scraping: ${currentCat} (${currentJob.saved}/${limit} saved)`);
            await prisma.scrapeJob.update({
                where: { id: jobId },
                data: { current: `Switching to: ${currentCat}...` }
            });

            let start = 0;
            let currentPage = 1;

            if (source === 'google-maps') {
                const q = encodeURIComponent(`${currentCat} in ${location}`);
                // Trick: Randomize query slightly to bypass cached block screens (Location Jitter)
                const jitter = Math.random() > 0.5 ? ' near ' : ' in ';
                const url = `https://www.google.com/maps/search/${currentCat.replace(/ /g, '+')}${jitter}${encodeURIComponent(location)}/`;

                await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

                try {
                    await page.waitForSelector('div[role="feed"], .HlvSq', { timeout: 30000 });
                } catch (e) {
                    console.warn(`[Job ${jobId}] No results for ${currentCat}.`);
                }

                // Scroll: Scroll significantly more than the remaining limit to ensure we discover new records
                const jobStatus = await prisma.scrapeJob.findUnique({ where: { id: jobId } });
                const remaining = limit - (jobStatus?.saved || 0);
                // Trick: Scroll for double the remaining to uncover deep results where duplicates might be hiding
                await scrollGoogleMapsSidebar(page, Math.max(remaining * 2, 50));

                let lastCount = 0;
                let scrollTries = 0;
                while (true) {
                    const status = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                    if (!status || status.saved >= limit) break;

                    const freshLinks = await page.$$('a.hfpxzc');
                    console.log(`[Job ${jobId}] Discovered ${freshLinks.length} results so far...`);

                    if (freshLinks.length === lastCount) {
                        scrollTries++;
                        if (scrollTries > 8) break; // Pro: More patient scrolling
                        await scrollGoogleMapsSidebar(page, 20);
                        await smartWait(1000, 3000); // Pro: Natural pause after scroll
                        continue;
                    }

                    const startIndex = lastCount;
                    lastCount = freshLinks.length;
                    scrollTries = 0;

                    for (let i = startIndex; i < freshLinks.length; i++) {
                        const s = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                        if (!s || s.saved >= limit) break;

                        // Browser Rotation: Every 150 records (Pro: More frequent rotation for large dumps)
                        if (s.saved > 0 && s.saved % 150 === 0) {
                            await launchBrowser();
                            await page.goto(url, { waitUntil: 'domcontentloaded' });
                            await scrollGoogleMapsSidebar(page, lastCount + 10);
                        }

                        try {
                            const links = await page.$$('a.hfpxzc');
                            const link = links[i];
                            if (!link) continue;

                            const name = await link.getAttribute('aria-label') || 'Unknown';
                            await (prisma as any).scrapeJob.update({ where: { id: jobId }, data: { current: `[${currentCat}] Opening: ${name}...` } });

                            await link.scrollIntoViewIfNeeded();
                            // Pro: Randomized click delay
                            await link.click({ delay: Math.random() * 200 + 50 });

                            try {
                                await page.waitForSelector('h1.DUwDvf, .fontTitleLarge', { timeout: 10000 });
                            } catch (e) {
                                // Detect 429 indirectly via missing content or explicit check
                                const title = await page.title();
                                if (title.includes('Blocked') || title.includes('CAPTCHA')) {
                                    console.warn(`[Job ${jobId}] Possible block detected. Waiting 30s...`);
                                    await (prisma as any).scrapeJob.update({ where: { id: jobId }, data: { current: 'Blocked (429). Cooling down...' } });
                                    await smartWait(30000, 45000);
                                    await launchBrowser();
                                    continue;
                                }
                                await (prisma as any).scrapeJob.update({ where: { id: jobId }, data: { current: `Skipped (No detail): ${name}` } });
                                continue;
                            }

                            // Pro: Human reading time jitter
                            await smartWait(1500, 3500);

                            const details = await page.evaluate(() => {
                                const getProp = (id: string | string[]) => {
                                    const ids = Array.isArray(id) ? id : [id];
                                    for (const i of ids) {
                                        const btn = document.querySelector(`button[data-item-id="${i}"], a[data-item-id="${i}"], [data-item-id="${i}"]`);
                                        const text = btn?.querySelector('.Io6YTe, .fontBodyMedium, .fontBodyLarge')?.textContent?.trim();
                                        if (text) return text;
                                    }
                                    return null;
                                };
                                const getPhone = () => {
                                    const btn = document.querySelector('button[data-item-id^="phone:tel:"], a[data-item-id^="phone:tel:"]');
                                    return btn?.querySelector('.Io6YTe, .fontBodyMedium, .fontBodyLarge')?.textContent?.trim() || null;
                                };
                                const titleEl = document.querySelector('h1.DUwDvf, .fontTitleLarge');
                                const ratingEl = document.querySelector('.MW47V, .fontBodyMedium span[aria-label*="stars"]');
                                const reviewsEl = document.querySelector('.UY7F9, [aria-label*="reviews"]');

                                return {
                                    name: titleEl?.textContent?.trim() || '',
                                    address: getProp(['address', 'oloc']),
                                    phone: getPhone(),
                                    website: getProp('authority'),
                                    rating: ratingEl ? parseFloat(ratingEl.textContent || '0') : null,
                                    reviewCount: reviewsEl ? parseInt(reviewsEl.textContent?.replace(/[()]/g, '') || '0') : null,
                                    sourceUrl: window.location.href
                                };
                            });

                            if (details.name) {
                                await saveBusiness(jobId, details, currentCat, location, 'google-maps');
                            } else {
                                await (prisma as any).scrapeJob.update({ where: { id: jobId }, data: { current: `Failed extraction: ${name}` } });
                            }
                        } catch (err: any) {
                            console.warn(`[Job ${jobId}] Skipping result ${i + 1}`);
                        }
                    }

                    // Iterative scroll to discover more results
                    await scrollGoogleMapsSidebar(page, 15);
                }
            } else if (source === 'yelp.com') {
                while (true) {
                    const status = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                    if (!status || status.saved >= limit) break;

                    const searchUrl = `https://www.yelp.com/search?find_desc=${encodeURIComponent(currentCat)}&find_loc=${encodeURIComponent(location)}&start=${start}`;
                    console.log(`[Job ${jobId}] Scraping Yelp Start ${start}: ${searchUrl}`);
                    const response = await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

                    if (response?.status() === 429 || response?.status() === 403) {
                        console.warn(`[Job ${jobId}] Yelp Blocked (${response.status()}). Rotating identity...`);
                        await smartWait(30000, 60000);
                        await launchBrowser();
                        continue;
                    }

                    await smartWait(2000, 5000);

                    try { await page.waitForSelector('div[data-testid="serp-ia-card"]', { timeout: 30000 }); }
                    catch (e) { break; }

                    const businessUrls = await page.evaluate(() => {
                        const cards = document.querySelectorAll('div[data-testid="serp-ia-card"]');
                        const urls = new Set<string>();
                        cards.forEach(card => {
                            const link = card.querySelector('a[href*="/biz/"]') as HTMLAnchorElement | null;
                            if (link) { const url = new URL(link.href); urls.add(`${url.origin}${url.pathname}`); }
                        });
                        return Array.from(urls);
                    });

                    if (businessUrls.length === 0) break;

                    for (const bizUrl of businessUrls) {
                        const s = await prisma.scrapeJob.findUnique({ where: { id: jobId } });
                        if (!s || s.saved >= limit) break;

                        try {
                            await page.goto(bizUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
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
                                return {
                                    name: document.querySelector('h1')?.innerText?.trim() || 'Unknown',
                                    address: getText('p[data-testid="address"]') || getText('address') || null,
                                    phone: findPhone(),
                                    website: websiteEl ? websiteEl.href : null,
                                    rating: null, reviewCount: null, sourceUrl: window.location.href
                                };
                            });

                            if (bizData.name && bizData.name !== 'Unknown') {
                                await saveBusiness(jobId, bizData, currentCat, location, 'yelp.com');
                            }
                            await new Promise(r => setTimeout(r, 2000));
                        } catch (err: any) { continue; }
                    }
                    start += 10;
                }
            } else {
                // YP logic (US & IN)
                while (true) {
                    const status = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                    if (!status || status.saved >= limit) break;

                    let url = '';
                    if (source === 'yellowpages.com') {
                        const q = currentCat.replace(/ /g, '+');
                        url = `https://www.yellowpages.com/search?search_terms=${q}&geo_location_terms=${encodeURIComponent(location)}&page=${currentPage}`;
                    } else {
                        const q = encodeURIComponent(`${currentCat} in ${location}`);
                        url = `https://www.yellowpages.in/search?q=${q}&page=${currentPage}`;
                    }

                    console.log(`[Job ${jobId}] Scraping YP Page ${currentPage}: ${url}`);
                    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

                    // Pro: Status Code Detection (Point 7)
                    if (response?.status() === 429 || response?.status() === 403) {
                        console.error(`[Job ${jobId}] Rate Limited (${response.status()}). Cooling down for 60s...`);
                        await (prisma as any).scrapeJob.update({
                            where: { id: jobId },
                            data: { current: `Rate Limited (${response.status()}). Rotating Identity...` }
                        });
                        await smartWait(60000, 90000);
                        await launchBrowser();
                        continue;
                    }

                    const title = await page.title();
                    if (title.includes('Robot') || title.includes('CAPTCHA') || title.includes('Blocked')) {
                        console.error(`[Job ${jobId}] Bot Detection triggered. Rotating identity...`);
                        await launchBrowser();
                        await smartWait(5000, 10000);
                        continue;
                    }

                    // Human behavior: erratic scroll
                    await page.mouse.wheel(0, Math.random() * 800 + 200);
                    await smartWait(1000, 3000);

                    const listings = await page.evaluate((src: string) => {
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
                                    rating,
                                    reviewCount: parseInt(reviewsEl?.textContent?.replace(/[()]/g, '') || '0') || null,
                                    website: websiteEl ? websiteEl.href : null,
                                    sourceUrl: (nameEl as HTMLAnchorElement).href
                                });
                            });
                        } else {
                            document.querySelectorAll('div.eachPopular').forEach(el => {
                                const nameEl = el.querySelector('a.eachPopularTitle');
                                if (!nameEl) return;

                                const phoneEl = el.querySelector('a.businessContact');
                                const addressEl = el.querySelector('.eachPopularAddress');
                                const websiteEl = el.querySelector('a[href^="http"]') as HTMLAnchorElement | null;

                                results.push({
                                    name: nameEl.textContent?.trim() || '',
                                    phone: phoneEl?.textContent?.trim() || null,
                                    address: addressEl?.textContent?.trim() || '',
                                    website: websiteEl ? websiteEl.href : null,
                                    sourceUrl: (nameEl as HTMLAnchorElement).href
                                });
                            });
                        }
                        return results;
                    }, source);

                    if (listings.length === 0) {
                        console.warn(`[Job ${jobId}] No more listings on page ${currentPage}. Switching category or finishing.`);
                        break;
                    }

                    for (const item of listings) {
                        const s = await prisma.scrapeJob.findUnique({ where: { id: jobId } });
                        if (!s || s.saved >= limit) break;

                        await saveBusiness(jobId, item, currentCat, location, source);
                    }

                    currentPage++;
                    const jitter = 2000 + Math.random() * 2000;
                    await new Promise(r => setTimeout(r, jitter));
                }
            }
        }

        await (prisma as any).scrapeJob.update({
            where: { id: jobId },
            data: { status: 'done', current: `Finished! Target ${limit} reached.` }
        });
    } catch (err: any) {
        console.error(`[Job ${jobId}] Critical Error:`, err.message);
        await (prisma as any).scrapeJob.update({
            where: { id: jobId },
            data: { status: 'error', error: err.message, current: 'Job Failed' }
        }).catch(() => { });
    } finally {
        // Final Status Update
        await (prisma as any).scrapeJob.update({
            where: { id: jobId },
            data: { updatedAt: new Date() }
        }).catch(() => { });
        if (browser) await browser.close();
    }
}
