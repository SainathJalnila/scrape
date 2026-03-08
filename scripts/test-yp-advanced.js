const { chromium } = require('playwright-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');

async function testYPAdvanced() {
    const browser = await (require('playwright-extra').chromium).launch({ headless: true });
    const context = await browser.newContext({
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        viewport: { width: 1280, height: 720 },
        extraHTTPHeaders: {
            'Accept-Language': 'en-US,en;q=0.9',
            'Referer': 'https://www.google.com/'
        }
    });
    const page = await context.newPage();

    const url = 'https://www.yellowpages.com/search?search_terms=Plumbers&geo_location_terms=Los+Angeles%2C+CA';
    console.log(`Testing YP Advanced: ${url}`);

    try {
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.screenshot({ path: 'yp_advanced_debug.png' });

        const title = await page.title();
        console.log(`Page Title: ${title}`);

        const hasContent = await page.evaluate(() => document.querySelectorAll('.result').length > 0);
        console.log(`Results found: ${hasContent}`);
    } catch (e) {
        console.error(`Navigation failed: ${e.message}`);
    }

    await browser.close();
}

testYPAdvanced().catch(console.error);
