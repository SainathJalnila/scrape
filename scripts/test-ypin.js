const { chromium } = require('playwright-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');

async function testYPIN() {
    const browser = await (require('playwright-extra').chromium).launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    const url = 'https://www.yellowpages.in/search?q=Plumbers in Mumbai';
    console.log(`Testing YP.in: ${url}`);

    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.screenshot({ path: 'ypin_debug.png' });

    const listings = await page.evaluate(() => {
        const results = [];
        document.querySelectorAll('div.eachPopular').forEach(el => {
            const nameEl = el.querySelector('a.eachPopularTitle');
            results.push({
                name: nameEl?.textContent?.trim()
            });
        });
        return results;
    });

    console.log(`Found ${listings.length} listings:`);
    console.log(JSON.stringify(listings.slice(0, 3), null, 2));

    await browser.close();
}

testYPIN().catch(console.error);
