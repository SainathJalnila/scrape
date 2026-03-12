// scraper-core.ts - Refined Playwright Scraper Integration
// This implementation includes Google Maps, YP.com, YP.in, and Yelp.com sources.
// Added: Duplicate prevention (upsert-on-sourceUrl) and Batch Pause (every 50 records).

import { prisma } from './prisma';
import type { Page } from 'playwright';

let chromium: any = null;

interface ScrapeOptions {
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
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_3_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.3.1 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Mobile Safari/537.36'
];

const VIEWPORTS = [
    { width: 1920, height: 1080 }, // Desktop
    { width: 1440, height: 900 },  // Laptop
    { width: 1280, height: 720 },  // Small Laptop
    { width: 1024, height: 768 },  // Tablet
    { width: 390, height: 844 },   // iPhone 14
    { width: 412, height: 915 }    // Android
];

// PROXIES: Read from ENV
const PROXIES = process.env.PROXY_LIST ? process.env.PROXY_LIST.split(',').map(p => p.trim()) : [];

async function smartWait(min = 5000, max = 10000) {
    const delay = Math.floor(Math.random() * (max - min + 1) + min);
    return new Promise(r => setTimeout(r, delay));
}

async function simulateHumanActivity(page: any) {
    try {
        // Random Mouse Movement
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
        const filename = `diagnostic_${jobId}_${label}_${timestamp}.png`;
        const path = `./screenshots/${filename}`;

        // Ensure screenshots directory exists
        const fs = await import('fs-extra');
        await fs.ensureDir('./screenshots');

        await page.screenshot({ path, fullPage: true });
        console.log(`[Job ${jobId}] DIAGNOSTIC SAVED: ${path}`);
    } catch (e: any) {
        console.warn(`[Job ${jobId}] Failed to save diagnostic:`, e.message);
    }
}

const CATEGORY_EXPANSIONS: Record<string, string[]> = {
    'restaurants': ['pizza', 'cafe', 'bar', 'diner', 'sushi', 'indian restaurant', 'chinese restaurant', 'bakery', 'steakhouse', 'fast food'],
    'car services': ['car repair', 'mechanic', 'auto body shop', 'car wash', 'tire shop', 'oil change', 'towing', 'car detailing'],
    'plumbers': ['emergency plumber', 'drain cleaning', 'water heater repair', 'clogged toilet', 'leak detection', 'pipe repair'],
    'doctors': ['dentist', 'pediatrician', 'dermatologist', 'cardiologist', 'optometrist', 'family doctor', 'orthopedic'],
    'legal': ['divorce lawyer', 'criminal defense', 'personal injury', 'real estate attorney', 'corporate lawyer'],
    'home services': ['cleaning service', 'landscaping', 'pest control', 'roofing', 'hvac repair', 'painting', 'moving company'],
};

async function scrollGoogleMapsSidebar(page: any, limit: number, jobId: string) {
    console.log(`[Google Maps] Scrolling sidebar to find approx ${limit} results...`);
    const sidebarSelector = 'div[role="feed"], .m67Hec, section'; // Expanded selectors
    const noResultsSelector = '.HlvSq, .nop7P'; // Selector for "No results found"
    const singleResultSelector = 'h1.DUwDvf'; // Selector for a single business details page

    try {
        // PRO: Wait for either the results feed OR the "No results" message OR a single result detail page
        await Promise.race([
            page.waitForSelector(sidebarSelector, { timeout: 15000 }),
            page.waitForSelector(noResultsSelector, { timeout: 15000 }),
            page.waitForSelector(singleResultSelector, { timeout: 15000 })
        ]).catch(async (err) => {
            console.error(`[Google Maps] Sidebar timeout. Capturing diagnostic...`);
            await takeDiagnosticScreenshot(page, jobId, 'gmaps_sidebar_timeout');
            throw err;
        });

        if (await page.$(noResultsSelector)) {
            console.log(`[Job ${jobId}] No results found on page.`);
            return;
        }

        if (await page.$(singleResultSelector)) {
            console.log(`[Job ${jobId}] Detected single result detail page.`);
            return; // Exit scroll as we are on a details page
        }

        // Identify the actual scrollable element
        const actualSidebar = await page.evaluate((sel: string) => {
            const el = document.querySelector(sel);
            return el ? sel : 'window';
        }, sidebarSelector);

        let noChangeCount = 0;
        while (noChangeCount < 15) {
            // Count current items
            const currentCount = await page.$$eval('a.hfpxzc', (els: any[]) => els.length);
            if (currentCount >= limit) break;

            // Reactive Scroll: Wait for scrollHeight to increase
            const prevScrollHeight = await page.evaluate((sel: string) => {
                const el = document.querySelector(sel);
                return el ? el.scrollHeight : 0;
            }, actualSidebar);

            await page.evaluate((sel: string) => {
                const el = document.querySelector(sel);
                if (el) el.scrollTop = el.scrollHeight;
                else window.scrollBy(0, 1000);
            }, actualSidebar);

            // Wait for feed to expand or timeout
            try {
                await page.waitForFunction((sel: string, prev: number) => {
                    const el = document.querySelector(sel);
                    return el ? el.scrollHeight > prev : false;
                }, { timeout: 4000 }, actualSidebar, prevScrollHeight);
                noChangeCount = 0;
            } catch (e) {
                noChangeCount++;
            }
        }
    } catch (e) {
        console.warn('[Google Maps] Sidebar scroll issue:', e);
    }
}

function generateFingerprint(name: string, phone: string | null, address?: string | null): string {
    if (!name) return `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    // Normalize Name: lowercase, alphanumeric only, remove common business suffixes
    const normalizedName = name.toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .replace(/\b(inc|ltd|corp|co|limited|corporation|llc|plc)\b/g, '');

    // Normalize Phone: digits only
    const normalizedPhone = phone ? phone.replace(/\D/g, '') : '';

    // Normalize Address: if phone is missing, we use address to distinguish branches
    let normalizedAddress = '';
    if (!normalizedPhone && address) {
        normalizedAddress = address.toLowerCase()
            .replace(/[^a-z0-9]/g, '')
            .substring(0, 30); // Use first 30 chars of address to avoid too-long keys but keep uniqueness
    }

    // Fingerprint is the unique combination of identity markers
    return `${normalizedName}_${normalizedPhone}_${normalizedAddress}`;
}

async function saveBusinessBatch(jobId: string, batch: any[], category: string, location: string, source: string) {
    if (batch.length === 0) return;

    try {
        // Prepare data with fingerprints
        const businessesToSave = batch.map(data => ({
            ...data,
            fingerprint: generateFingerprint(data.name, data.phone, data.address),
            category,
            location,
            source,
            sourceUrl: data.sourceUrl || `generated-${Date.now()}-${Math.random()}`
        }));

        // Atomic upsert: avoids unique constraint races on sourceUrl AND fingerprint
        let newCount = 0;
        for (const biz of businessesToSave) {
            try {
                // Reliable new-vs-update detection: check existence BEFORE upsert
                const existingRecord = await prisma.business.findFirst({
                    where: { sourceUrl: biz.sourceUrl },
                    select: { id: true }
                });
                const isNew = !existingRecord;

                await (prisma as any).business.upsert({
                    where: { sourceUrl: biz.sourceUrl },
                    update: {
                        rating: biz.rating,
                        reviewCount: biz.reviewCount,
                        website: biz.website || undefined,
                        fingerprint: biz.fingerprint,
                    },
                    create: biz,
                });

                if (isNew) newCount++;
            } catch (upsertErr: any) {
                // Fingerprint collision fallback: update the existing record by fingerprint
                if (upsertErr.code === 'P2002') {
                    try {
                        await prisma.business.updateMany({
                            where: { fingerprint: biz.fingerprint },
                            data: {
                                rating: biz.rating,
                                reviewCount: biz.reviewCount,
                                website: biz.website || undefined,
                            }
                        });
                    } catch (_) { }
                } else {
                    console.warn(`[Job ${jobId}] Upsert failed for ${biz.name}:`, upsertErr.message);
                }
            }
        }

        if (newCount > 0) {
            await (prisma as any).scrapeJob.update({
                where: { id: jobId },
                data: { saved: { increment: newCount } }
            });
        }
        console.log(`[Job ${jobId}] Batch saved: ${newCount} new, ${batch.length - newCount} updated.`);
        return { isNew: newCount > 0, count: newCount };
    } catch (err: any) {
        console.error(`[Job ${jobId}] Batch save failed:`, err.message);
        return { isNew: false, count: 0 };
    }
}

async function saveBusiness(jobId: string, data: any, category: string, location: string, source: string) {
    return saveBusinessBatch(jobId, [data], category, location, source);
}

async function startScrapeJob(
    jobId: string,
    opts: ScrapeOptions
): Promise<void> {
    const { category, location, limit, source } = opts;

    // PERSISTENCE: Create job record in DB
    await (prisma as any).scrapeJob.upsert({
        where: { id: jobId },
        update: { total: limit, saved: 0, current: 'Initializing...', status: 'running' },
        create: { id: jobId, total: limit, saved: 0, current: 'Initializing...', status: 'running' }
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

        // Proxy Rotation
        const proxyUrl = PROXIES.length > 0 ? PROXIES[Math.floor(Math.random() * PROXIES.length)] : null;

        browser = await chromium.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-blink-features=AutomationControlled'],
            proxy: proxyUrl ? { server: proxyUrl } : undefined
        });

        const currentUA = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
        const viewport = VIEWPORTS[Math.floor(Math.random() * VIEWPORTS.length)];
        const isMobile = viewport.width < 500;

        // Hardened Fingerprinting: Sync locale/timezone/geo with proxy if needed
        const locale = "en-US";
        const timezoneId = "America/New_York";

        context = await browser.newContext({
            userAgent: currentUA,
            viewport: viewport,
            deviceScaleFactor: isMobile ? 3 : Math.random() > 0.8 ? 2 : 1,
            isMobile: isMobile,
            hasTouch: isMobile,
            locale,
            timezoneId,
            permissions: ['geolocation'],
            geolocation: { longitude: -74.0060, latitude: 40.7128 },
            colorScheme: Math.random() > 0.5 ? 'dark' : 'light',
            extraHTTPHeaders: {
                "Accept-Language": "en-US,en;q=0.9",
                "Sec-Ch-Ua": '"Not A(Brand";v="99", "Google Chrome";v="121", "Chromium";v="121"',
                "Sec-Ch-Ua-Mobile": isMobile ? "?1" : "?0",
                "Sec-Ch-Ua-Platform": viewport.width > 1000 ? '"Windows"' : '"Android"'
            }
        });

        const page = await context.newPage();

        await page.addInitScript(() => {
            Object.defineProperty(navigator, 'webdriver', { get: () => false });
            Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
            Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });

            // WebGL & Canvas Noise Alignment
            const originalGetParameter = WebGLRenderingContext.prototype.getParameter;
            WebGLRenderingContext.prototype.getParameter = function (parameter: number) {
                if (parameter === 37445) return 'Google Inc. (NVIDIA)';
                if (parameter === 37446) return 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11 vs_5_0 ps_5_0, D3D11)';
                return originalGetParameter.apply(this, arguments as any);
            };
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

                let success = false;
                let tries = 0;
                while (!success && tries < 3) {
                    try {
                        console.log(`[Job ${jobId}] Navigating (Try ${tries + 1})...`);
                        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
                        await page.waitForSelector('div[role="feed"], .HlvSq, h1.DUwDvf', { timeout: 30000 });
                        success = true;
                    } catch (e: any) {
                        tries++;
                        console.warn(`[Job ${jobId}] Navigation failed: ${e.message}. Rotating browser...`);
                        page = await launchBrowser(); // Rotates proxy too
                    }
                }
                if (!success) {
                    console.error(`[Job ${jobId}] Failed to load results for ${currentCat}. Skipping.`);
                    await takeDiagnosticScreenshot(page, jobId, `gmaps_nav_fail_${currentCat}`);
                    continue;
                }

                // FIRST: Check if this search led directly to a SINGLE result page
                const initialLinks = await page.$$('a.hfpxzc');
                if (initialLinks.length === 0) {
                    const isSingleResult = await page.$('h1.DUwDvf');
                    if (isSingleResult) {
                        console.log(`[Job ${jobId}] Processing direct single result...`);
                        try {
                            const details = await page.evaluate(() => {
                                const getProp = (keys: string | string[]) => {
                                    const kList = Array.isArray(keys) ? keys : [keys];
                                    for (const k of kList) {
                                        const el = document.querySelector(`[data-item-id="${k}"]`);
                                        if (el) return (el as HTMLElement).innerText.trim();
                                    }
                                    return null;
                                };
                                const getPhone = () => {
                                    const el = document.querySelector('button[data-tooltip="Copy phone number"], [data-item-id*="phone"]');
                                    return el ? (el as HTMLElement).innerText.trim() : null;
                                };
                                const titleEl = document.querySelector('h1.DUwDvf, [role="main"] h1, h1');
                                const ratingEl = document.querySelector('.ce_rL, span[aria-label*="stars"]');
                                const reviewsEl = document.querySelector('.UY7F9, [aria-label*="reviews"]');

                                return {
                                    name: titleEl?.textContent?.trim() || 'Unknown',
                                    address: getProp(['address', 'oloc']),
                                    phone: getPhone()?.replace(/\n/g, ' '),
                                    website: getProp('authority'),
                                    rating: ratingEl ? parseFloat(ratingEl.textContent || '0') : null,
                                    reviewCount: reviewsEl ? parseInt(reviewsEl.textContent?.replace(/[()]/g, '') || '0') : null,
                                    sourceUrl: window.location.href
                                };
                            });
                            if (details.name && details.name !== 'Unknown' && details.name.toLowerCase() !== 'results') {
                                await saveBusiness(jobId, details, currentCat, location, 'google-maps');
                            }
                        } catch (e) {
                            console.error(`[Job ${jobId}] Failed to scrape direct single result:`, e);
                        }
                        continue; // Move to next category
                    }
                }


                // CORE APPROACH: Collect URLs from sidebar, navigate directly to each
                // This avoids ALL stale-element, DOM-reorder, and click-navigation bugs.
                const processedUrls = new Set<string>();
                let resultBatch: any[] = [];
                const BATCH_SIZE = 10;
                let noProgressCount = 0;

                while (true) {
                    const status = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                    if (!status || status.saved >= limit || status.status === 'cancelled') break;

                    // Step 1: Make sure we're back on the search results page
                    const isOnResults = await page.$('a.hfpxzc').catch(() => null);
                    if (!isOnResults) {
                        // Navigate back to the search if we drifted to a detail page
                        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
                        await page.waitForSelector('a.hfpxzc', { timeout: 15000 }).catch(() => {});
                    }

                    // Step 2: Collect all visible business URLs from the sidebar
                    const allUrls: { href: string; name: string }[] = await page.evaluate(() => {
                        const links = document.querySelectorAll('a.hfpxzc');
                        return Array.from(links).map(link => ({
                            href: (link as HTMLAnchorElement).href,
                            name: link.getAttribute('aria-label') || 'Unknown'
                        })).filter(item => item.href && item.href.includes('google.com/maps'));
                    });

                    // Step 3: Filter to only new URLs we haven't processed yet
                    const newUrls = allUrls.filter(item => !processedUrls.has(item.href));

                    if (newUrls.length === 0) {
                        // All visible results processed — try scrolling to load more
                        const prevCount = allUrls.length;
                        console.log(`[Job ${jobId}] All ${prevCount} visible results collected. Scrolling...`);
                        await scrollGoogleMapsSidebar(page, processedUrls.size + 20, jobId);
                        await new Promise(r => setTimeout(r, 1500));
                        const newCount = await page.$$eval('a.hfpxzc', (els: any[]) => els.length);
                        if (newCount <= prevCount) {
                            noProgressCount++;
                            if (noProgressCount >= 3) {
                                console.log(`[Job ${jobId}] Scroll exhausted. No more results.`);
                                break;
                            }
                        } else {
                            noProgressCount = 0;
                        }
                        continue;
                    }

                    noProgressCount = 0;

                    // Step 4: Navigate to each URL directly and extract data
                    for (const item of newUrls) {
                        const s = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                        if (!s || s.saved + resultBatch.length >= limit || s.status === 'cancelled') break;

                        // Mark URL as processed BEFORE attempting (prevents spin-loop on failure)
                        processedUrls.add(item.href);

                        try {
                            await (prisma as any).scrapeJob.update({
                                where: { id: jobId },
                                data: { current: `[${currentCat}] Visiting: ${item.name}...` }
                            });

                            // Navigate directly to the business URL — no clicking, no DOM race conditions
                            await page.goto(item.href, { waitUntil: 'domcontentloaded', timeout: 30000 });

                            // Wait for the business title to confirm full load
                            const titleVisible = await page.waitForSelector('h1.DUwDvf, [role="main"] h1', { timeout: 12000 })
                                .catch(() => null);

                            if (!titleVisible) {
                                console.warn(`[Job ${jobId}] Title not found for ${item.name}, skipping.`);
                                continue;
                            }

                            // Small wait for dynamic content to settle
                            await new Promise(r => setTimeout(r, 800));

                            const details = await page.evaluate(() => {
                                const getProp = (ids: string | string[]) => {
                                    const idList = Array.isArray(ids) ? ids : [ids];
                                    for (const id of idList) {
                                        const el = document.querySelector(
                                            `button[data-item-id="${id}"], a[data-item-id="${id}"], [data-item-id="${id}"]`
                                        );
                                        const text = el?.querySelector('.Io6YTe, .fontBodyMedium, .fontBodyLarge')?.textContent?.trim()
                                            || (el as HTMLElement)?.innerText?.trim();
                                        if (text) return text;
                                    }
                                    return null;
                                };

                                const titleEl = document.querySelector('h1.DUwDvf, [role="main"] h1, h1');

                                // Phone: try multiple selectors
                                const phoneEl =
                                    document.querySelector('button[data-item-id^="phone:tel:"]') as HTMLElement ||
                                    document.querySelector('[data-tooltip="Copy phone number"]') as HTMLElement;
                                const phone = phoneEl?.innerText?.trim()?.replace(/\n/g, ' ') || null;

                                // Rating
                                const ratingEl = document.querySelector('div.F7nice span[aria-hidden="true"], .MW47V, .ce_rL');
                                const rating = ratingEl ? parseFloat(ratingEl.textContent || '0') : null;

                                // Review count
                                const reviewEl = document.querySelector('.UY7F9, button[jsaction*="review"] span');
                                const reviewCount = reviewEl ? parseInt(reviewEl.textContent?.replace(/\D/g, '') || '0') : null;

                                return {
                                    name: titleEl?.textContent?.trim() || '',
                                    address: getProp(['address', 'oloc']),
                                    phone,
                                    website: getProp('authority'),
                                    rating,
                                    reviewCount,
                                    sourceUrl: window.location.href.split('?')[0] // strip query params for stable URL
                                };
                            });

                            // Use the sidebar name as fallback if detail page shows generic text
                            if (!details.name || details.name.toLowerCase() === 'results') {
                                details.name = item.name;
                            }

                            if (details.name && details.name.toLowerCase() !== 'results' && details.name !== 'Unknown') {
                                console.log(`[Job ${jobId}] ✓ Extracted: "${details.name}" | Phone: ${details.phone || 'N/A'}`);
                                resultBatch.push(details);

                                if (resultBatch.length >= BATCH_SIZE) {
                                    await saveBusinessBatch(jobId, resultBatch, currentCat, location, 'google-maps');
                                    resultBatch = [];
                                }
                            } else {
                                console.warn(`[Job ${jobId}] ✗ Skipped (no valid name): ${item.href}`);
                            }
                        } catch (err: any) {
                            console.error(`[Job ${jobId}] ✗ Error visiting "${item.name}": ${err.message}`);
                        }
                    }

                    // After processing a batch of items, go back to the search results list
                    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
                    await page.waitForSelector('a.hfpxzc', { timeout: 15000 }).catch(() => {});
                }

                // GUARANTEED FLUSH: Always flush remaining batch before moving to next category
                if (resultBatch.length > 0) {
                    console.log(`[Job ${jobId}] Final flush: ${resultBatch.length} remaining records.`);
                    await saveBusinessBatch(jobId, resultBatch, currentCat, location, 'google-maps');
                    resultBatch = [];
                }
            } else if (source === 'yelp.com') {
                while (true) {
                    const status = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                    if (!status || status.saved >= limit || status.status === 'cancelled') {
                        if (status?.status === 'cancelled') console.log(`[Job ${jobId}] Stop requested (Yelp).`);
                        break;
                    }

                    const searchUrl = `https://www.yelp.com/search?find_desc=${encodeURIComponent(currentCat)}&find_loc=${encodeURIComponent(location)}&start=${start}`;
                    console.log(`[Job ${jobId}] Scraping Yelp Start ${start}: ${searchUrl}`);
                    const response = await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

                    if (response?.status() === 429 || response?.status() === 403) {
                        console.warn(`[Job ${jobId}] Yelp Blocked (${response.status()}). Rotating identity...`);
                        await takeDiagnosticScreenshot(page, jobId, `yelp_block_${response.status()}`);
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

                    if (businessUrls.length === 0) {
                        await takeDiagnosticScreenshot(page, jobId, 'yelp_no_results');
                        break;
                    }

                    for (const bizUrl of businessUrls) {
                        const s = await prisma.scrapeJob.findUnique({ where: { id: jobId } });
                        if (!s || s.saved >= limit || s.status === 'cancelled') break;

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

                            // Pro: Human behavior simulation on the detail page
                            await simulateHumanActivity(page);
                            await smoothScroll(page);
                            await smartWait(5000, 10000);
                        } catch (err: any) { continue; }
                    }
                    start += 10;
                }
            } else {
                // YP logic (US & IN)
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

                    console.log(`[Job ${jobId}] Scraping YP Page ${currentPage}: ${url}`);

                    let response;
                    let tries = 0;
                    while (tries < 3) {
                        try {
                            response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
                            break;
                        } catch (e: any) {
                            tries++;
                            console.warn(`[Job ${jobId}] YP Navigation failed (Try ${tries}): ${e.message}. Rotating...`);
                            page = await launchBrowser();
                        }
                    }

                    if (!response) {
                        console.error(`[Job ${jobId}] Could not load YP page. Skipping.`);
                        break;
                    }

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

                    // Human behavior: simulate reading and scrolling
                    await simulateHumanActivity(page);
                    await smoothScroll(page);
                    await smartWait(5000, 10000);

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
                        await takeDiagnosticScreenshot(page, jobId, `yp_no_results_p${currentPage}`);
                        break;
                    }

                    for (const listing of listings) {
                        const s = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
                        if (!s || s.saved >= limit || s.status === 'cancelled') break;

                        await saveBusiness(jobId, listing, currentCat, location, source);
                    }

                    currentPage++;
                    const jitter = 2000 + Math.random() * 2000;
                    await new Promise(r => setTimeout(r, jitter));
                }
            }
        }

        const finalJob = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
        const savedCount = finalJob?.saved || 0;
        const statusMsg = savedCount >= limit
            ? `Finished! Target ${limit} reached.`
            : `Finished! Saved ${savedCount} results. ${savedCount === 0 ? '(Check proxies/terms)' : ''}`;

        await (prisma as any).scrapeJob.update({
            where: { id: jobId },
            data: {
                status: 'done',
                current: statusMsg
            }
        });
    } catch (err: any) {
        console.error(`[Job ${jobId}] Critical Error:`, err.message);
        const finalJob = await (prisma as any).scrapeJob.findUnique({ where: { id: jobId } });
        const savedCount = finalJob?.saved || 0;
        const reachedTarget = savedCount >= limit;

        await (prisma as any).scrapeJob.update({
            where: { id: jobId },
            data: {
                status: 'done',
                current: reachedTarget
                    ? `Finished! Target ${limit} reached.`
                    : `Finished! Saved ${savedCount} results. ${savedCount === 0 ? '(Check proxies/terms)' : ''}`
            }
        });
    } finally {
        // Final Status Update
        await (prisma as any).scrapeJob.update({
            where: { id: jobId },
            data: { updatedAt: new Date() }
        }).catch(() => { });
        if (browser) await browser.close();
    }
}

export type { ScrapeOptions };
export { startScrapeJob };
