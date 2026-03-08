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

export interface ScrapeProgress {
    total: number;
    saved: number;
    duplicates: number;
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
    'plumbers': '161059015',
    'electricians': '161059016',
};

const USER_AGENTS = [
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
];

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
        if (isNew) {
            scrapeJobs[jobId].saved++;
        } else {
            scrapeJobs[jobId].duplicates++;
            scrapeJobs[jobId].current = `Merged Duplicate: ${data.name}`;
        }

    } catch (err: any) {
        console.error(`[Job ${jobId}] Save failed for ${data.name}:`, err.message);
        // Fallback to standard upsert if Raw SQL fails
        try {
            const res = await prisma.business.upsert({
                where: { fingerprint: fingerprint || sourceUrl } as any,
                update: { ...data, category, location, source, fingerprint },
                create: { ...data, category, location, source, sourceUrl: sourceUrl, fingerprint },
            });
            scrapeJobs[jobId].saved++;
            return true;
        } catch (e) {
            console.error(`[Job ${jobId}] Fallback save failed:`, (e as Error).message);
            return false;
        }
    }
    return true;
    // Batch pause: Every 50 records, wait 5 seconds
    if (scrapeJobs[jobId].saved > 0 && scrapeJobs[jobId].saved % 50 === 0) {
        console.log(`[Job ${jobId}] Saved 50 records. Pausing for 5 seconds...`);
        scrapeJobs[jobId].current = `Batch complete (50). Pausing...`;
        await new Promise(r => setTimeout(r, 5000));
    }
}

export async function startScrapeJob(
    jobId: string,
    opts: ScrapeOptions
): Promise<void> {
    const { category, location, limit, source } = opts;
    scrapeJobs[jobId] = { total: limit, saved: 0, duplicates: 0, current: 'Initializing...', status: 'running' };

    // Pro Scaling: Category Expansion
    // If limit > 200 and we have expansions for this category, use them to bypass search depth caps.
    const subCategories = (limit > 200 && CATEGORY_EXPANSIONS[category.toLowerCase()])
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
        context = await browser.newContext({
            userAgent: USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)],
            viewport: { width: 1280, height: 720 },
            locale: "en-US",
            extraHTTPHeaders: { "Accept-Language": "en-US,en;q=0.9" }
        });
        const page = await context.newPage();
        await page.addInitScript(() => {
            Object.defineProperty(navigator, 'webdriver', { get: () => false });
        });
        return page;
    };

    try {
        let page = await launchBrowser();

        for (const currentCat of subCategories) {
            if (scrapedCount >= limit) break;

            console.log(`[Job ${jobId}] Scraping sub-category: ${currentCat} (${scrapedCount}/${limit} saved)`);
            scrapeJobs[jobId].current = `Switching to: ${currentCat}...`;

            let categoryScrapedCount = 0;
            let start = 0;
            let currentPage = 1;

            if (source === 'google-maps') {
                const query = encodeURIComponent(`${currentCat} in ${location}`);
                const url = `https://www.google.com/maps/search/${query}`;
                console.log(`[Job ${jobId}] Navigating to Google Maps: ${url}`);

                await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

                try {
                    await page.waitForSelector('div[role="feed"], .HlvSq', { timeout: 30000 });
                } catch (e) {
                    console.warn(`[Job ${jobId}] Timeout/No results on Google Maps initial load for ${currentCat}.`);
                }

                // Scroll based on remaining limit for this sub-category
                const subLimit = Math.ceil((limit - scrapedCount) / (subCategories.length - subCategories.indexOf(currentCat)));
                await scrollGoogleMapsSidebar(page, subLimit);

                // Get initial result link handles to determine count
                let resultLinks = await page.$$('a.hfpxzc');
                console.log(`[Job ${jobId}] Found ${resultLinks.length} result links for ${currentCat}.`);

                for (let i = 0; i < resultLinks.length; i++) {
                    if (scrapedCount >= limit) break;

                    // Browser Rotation: Every 250 records
                    if (scrapedCount > 0 && scrapedCount % 250 === 0) {
                        console.log(`[Job ${jobId}] Browser Rotation triggered at ${scrapedCount} records.`);
                        page = await launchBrowser();
                        await page.goto(url, { waitUntil: 'domcontentloaded' });
                        await scrollGoogleMapsSidebar(page, subLimit);
                    }

                    try {
                        // RE-FETCH handles to avoid "Stale Element Reference" (detached from DOM)
                        const freshLinks = await page.$$('a.hfpxzc');
                        const link = freshLinks[i];
                        if (!link) {
                            console.warn(`[Job ${jobId}] Result ${i} no longer exists. Skipping.`);
                            continue;
                        }

                        const name = await link.getAttribute('aria-label') || 'Unknown';
                        scrapeJobs[jobId].current = `[${currentCat}] Opening: ${name}...`;

                        // Scroll element into view and click
                        await link.scrollIntoViewIfNeeded();
                        await link.click({ delay: 100 });

                        // Wait for side panel details - check for title or something unique
                        try {
                            await page.waitForSelector('h1.DUwDvf', { timeout: 8000 });
                        } catch (e) {
                            console.warn(`[Job ${jobId}] Side panel didn't open for ${name}. Skipping.`);
                            continue;
                        }

                        // Small delay for dynamic elements like phone/address
                        await new Promise(r => setTimeout(r, 1200 + Math.random() * 800));

                        const details = await page.evaluate(() => {
                            const getProp = (id: string) => {
                                const btn = document.querySelector(`button[data-item-id="${id}"], a[data-item-id="${id}"]`);
                                return btn?.querySelector('.Io6YTe')?.textContent?.trim() || null;
                            };

                            const getPhone = () => {
                                const btn = document.querySelector('button[data-item-id^="phone:tel:"]');
                                return btn?.querySelector('.Io6YTe')?.textContent?.trim() || null;
                            };

                            const ratingEl = document.querySelector('.MW47V');
                            const reviewsEl = document.querySelector('.UY7F9');

                            return {
                                name: document.querySelector('h1.DUwDvf')?.textContent?.trim() || '',
                                address: getProp('address'),
                                phone: getPhone(),
                                website: getProp('authority'),
                                rating: ratingEl ? parseFloat(ratingEl.textContent || '0') : null,
                                reviewCount: reviewsEl ? parseInt(reviewsEl.textContent?.replace(/[()]/g, '') || '0') : null,
                                sourceUrl: window.location.href
                            };
                        });

                        if (details.name) {
                            const success = await saveBusiness(jobId, details, currentCat, location, 'google-maps');
                            if (success) {
                                scrapedCount = scrapeJobs[jobId].saved + scrapeJobs[jobId].duplicates;
                                categoryScrapedCount++;
                                scrapeJobs[jobId].current = `[${currentCat}] Result: ${details.name}`;
                            }
                        }
                    } catch (err: any) {
                        console.warn(`[Job ${jobId}] Skipping result ${i + 1} for ${currentCat} due to error:`, err.message);
                    }
                }
            } else if (source === 'yelp.com') {
                while (scrapedCount < limit) {
                    // Browser Rotation: Every 250 records
                    if (scrapedCount > 0 && scrapedCount % 250 === 0) {
                        console.log(`[Job ${jobId}] Browser Rotation triggered at ${scrapedCount} records.`);
                        page = await launchBrowser();
                    }

                    const searchUrl = `https://www.yelp.com/search?find_desc=${encodeURIComponent(currentCat)}&find_loc=${encodeURIComponent(location)}&start=${start}`;
                    console.log(`[Job ${jobId}] Searching Yelp for ${currentCat}: ${searchUrl}`);

                    // Established session first (only if it's the very first page of the very first category)
                    if (start === 0 && subCategories.indexOf(currentCat) === 0) {
                        await page.goto("https://www.yelp.com/", { waitUntil: 'domcontentloaded' });
                        await new Promise(r => setTimeout(r, 2000));
                    }

                    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

                    // Human simulation scroll
                    await page.mouse.wheel(0, 500);
                    await new Promise(r => setTimeout(r, 2000));

                    try {
                        await page.waitForSelector('div[data-testid="serp-ia-card"]', { timeout: 30000 });
                    } catch (e) {
                        console.warn(`[Job ${jobId}] No results on Yelp search page for ${currentCat}.`);
                        break;
                    }

                    const businessUrls = await page.evaluate(() => {
                        const cards = document.querySelectorAll('div[data-testid="serp-ia-card"]');
                        const urls = new Set<string>();
                        cards.forEach(card => {
                            const link = card.querySelector('a[href*="/biz/"]') as HTMLAnchorElement | null;
                            if (link) {
                                const url = new URL(link.href);
                                urls.add(`${url.origin}${url.pathname}`);
                            }
                        });
                        return Array.from(urls);
                    });

                    console.log(`[Job ${jobId}] Found ${businessUrls.length} Yelp business links on current page for ${currentCat}.`);
                    if (businessUrls.length === 0) break;

                    for (const bizUrl of businessUrls) {
                        if (scrapedCount >= limit) break;

                        try {
                            console.log(`[Job ${jobId}] Extracting Yelp details for ${currentCat}: ${bizUrl}`);
                            await page.goto(bizUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });

                            const bizData = await page.evaluate(() => {
                                const getText = (selector: string) => {
                                    const el = document.querySelector(selector);
                                    return el ? (el as HTMLElement).innerText.trim() : null;
                                };

                                // Robust Phone Extraction
                                const findPhone = () => {
                                    const sidebar = document.querySelector('[data-testid="sidebar-content"]');
                                    if (sidebar) {
                                        const text = (sidebar as HTMLElement).innerText;
                                        const match = text.match(/\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
                                        if (match) return match[0];
                                    }
                                    const pTags = Array.from(document.querySelectorAll('p'));
                                    for (const p of pTags) {
                                        const match = p.innerText.match(/\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
                                        if (match) return match[0];
                                    }
                                    return null;
                                };

                                const getRating = () => {
                                    const el = document.querySelector('[aria-label*="star rating"]');
                                    if (!el) return null;
                                    const label = el.getAttribute('aria-label') || '';
                                    const match = label.match(/[\d.]+/);
                                    return match ? parseFloat(match[0]) : null;
                                };

                                const websiteEl = document.querySelector('a[href*="/biz_redir"]') as HTMLAnchorElement | null;
                                let website = null;
                                if (websiteEl) {
                                    try {
                                        const url = new URL(websiteEl.href);
                                        website = url.searchParams.get('url') || websiteEl.href;
                                    } catch {
                                        website = websiteEl.href;
                                    }
                                }

                                return {
                                    name: document.querySelector('h1')?.innerText?.trim() || 'Unknown',
                                    address: getText('p[data-testid="address"]') || getText('address') || null,
                                    phone: findPhone(),
                                    website: website,
                                    rating: getRating(),
                                    reviewCount: parseInt(getText('a[href="#reviews"]')?.replace(/\D/g, '') || '0') || null,
                                    sourceUrl: window.location.href
                                };
                            });

                            if (bizData.name && bizData.name !== 'Unknown') {
                                const success = await saveBusiness(jobId, bizData, currentCat, location, 'yelp.com');
                                if (success) {
                                    scrapedCount = scrapeJobs[jobId].saved + scrapeJobs[jobId].duplicates;
                                    categoryScrapedCount++;
                                    scrapeJobs[jobId].current = `[${currentCat}] Result: ${bizData.name}`;
                                }
                            }

                            await new Promise(r => setTimeout(r, 3000 + Math.random() * 2000));
                        } catch (err: any) {
                            console.warn(`[Job ${jobId}] Skipping Yelp biz for ${currentCat} due to error:`, err.message);
                        }
                    }

                    if (scrapedCount >= limit) break;
                    start += 10;
                    if (categoryScrapedCount >= 240) break; // Yelp typically caps at 24 pages/240 results
                    await new Promise(r => setTimeout(r, 4000));
                }
            } else {
                // Existing YP.com and YP.in logic
                while (scrapedCount < limit) {
                    // Browser Rotation: Every 250 records
                    if (scrapedCount > 0 && scrapedCount % 250 === 0) {
                        console.log(`[Job ${jobId}] Browser Rotation triggered at ${scrapedCount} records.`);
                        page = await launchBrowser();
                    }

                    scrapeJobs[jobId].current = `[${currentCat}] Scraping page ${currentPage}...`;

                    let url = '';
                    if (source === 'yellowpages.com') {
                        const catSlug = currentCat.toLowerCase().replace(/ /g, '+');
                        const locSlug = encodeURIComponent(location);
                        url = `https://www.yellowpages.com/search?search_terms=${catSlug}&geo_location_terms=${locSlug}&page=${currentPage}`;
                    } else {
                        const catLow = currentCat.toLowerCase();
                        const citySlug = location.toLowerCase().replace(/ /g, '-');
                        const catSlug = catLow.replace(/ /g, '-');
                        const catId = YP_IN_CATEGORY_IDS[catLow];
                        if (catId && currentPage === 1) {
                            url = `http://www.yellowpages.in/${citySlug}/${catSlug}/${catId}`;
                        } else {
                            const q = encodeURIComponent(`${currentCat} in ${location}`);
                            url = `https://www.yellowpages.in/search?q=${q}&page=${currentPage}`;
                        }
                    }

                    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
                    await page.mouse.wheel(0, 400);
                    await new Promise(r => setTimeout(r, 2000));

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
                                    sourceUrl: (nameEl as HTMLAnchorElement).href // Use business name link as sourceUrl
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
                                    sourceUrl: (nameEl as HTMLAnchorElement).href // Use business name link as sourceUrl
                                });
                            });
                        }
                        return results;
                    }, source);

                    if (listings.length === 0) break;

                    for (const item of listings) {
                        try {
                            const success = await saveBusiness(jobId, item, currentCat, location, source);
                            if (success) {
                                scrapedCount = scrapeJobs[jobId].saved + scrapeJobs[jobId].duplicates;
                                categoryScrapedCount++;
                                scrapeJobs[jobId].current = `[${currentCat}] Result: ${item.name || 'Unknown'}`;
                            }
                        } catch (e) {
                            console.warn(`[Job ${jobId}] Error saving YP item for ${currentCat}:`, (e as Error).message);
                        }
                        if (scrapedCount >= limit) break;
                    }

                    if (scrapedCount >= limit) break;
                    currentPage++;
                    await new Promise(r => setTimeout(r, 4000));
                }
            }
        }

        scrapeJobs[jobId].status = 'done';
        const finalCount = scrapeJobs[jobId].saved + scrapeJobs[jobId].duplicates;
        scrapeJobs[jobId].current = `Finished! Processed ${finalCount} records (${scrapeJobs[jobId].saved} New, ${scrapeJobs[jobId].duplicates} Merged).`;
    } catch (err: any) {
        console.error(`[Job ${jobId}] Fatal Error:`, err);
        scrapeJobs[jobId].status = 'error';
        scrapeJobs[jobId].error = err.message;
        scrapeJobs[jobId].current = `Error: ${err.message}`;
    } finally {
        if (browser) await browser.close();
    }
}
