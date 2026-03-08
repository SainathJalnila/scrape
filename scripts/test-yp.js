const { chromium } = require('playwright-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const chromiumLib = require('playwright').chromium;

const stealth = StealthPlugin();

async function testYP() {
    const browser = await (require('playwright-extra').chromium).launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    const url = 'https://www.yellowpages.com/search?search_terms=Plumbers&geo_location_terms=Los+Angeles%2C+CA';
    console.log(`Testing YP: ${url}`);

    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.screenshot({ path: 'yp_debug.png' });

    const listings = await page.evaluate(() => {
        const results = [];
        document.querySelectorAll('.result').forEach(el => {
            const nameEl = el.querySelector('a.business-name');
            const phoneEl = el.querySelector('.phones.phone.primary') || el.querySelector('.phone');
            const streetEl = el.querySelector('.street-address');
            results.push({
                name: nameEl?.textContent?.trim(),
                phone: phoneEl?.textContent?.trim(),
                street: streetEl?.textContent?.trim()
            });
        });
        return results;
    });

    console.log(`Found ${listings.length} listings:`);
    console.log(JSON.stringify(listings.slice(0, 3), null, 2));

    await browser.close();
}

testYP().catch(console.error);
