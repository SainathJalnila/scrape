import { chromium, Browser, BrowserContext } from 'playwright';
import { detectTechStack } from './tech-detector.service';
import * as fs from 'fs';
import * as path from 'path';

export interface WebsiteAnalysisResult {
  websiteStatus: 'ACTIVE' | 'INACTIVE';
  hasSSL: boolean;
  hasTitle: boolean;
  hasMeta: boolean;
  seoScore: number;
  loadTime: number;
  titleText?: string;
  metaDescription?: string;
  h1Present: boolean;
  imagesWithoutAlt: number;
  language?: string;
  techStack?: string;
  screenshotPath?: string;
  screenshotDesktop?: string;
  screenshotTablet?: string;
  screenshotMobile?: string;
}

// Browser pool for concurrency control
let browserInstance: Browser | null = null;
let browserRefCount = 0;
const MAX_CONCURRENCY = 4;
let activeCount = 0;

async function getBrowser(): Promise<Browser> {
  if (!browserInstance || !browserInstance.isConnected()) {
    browserInstance = await chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--disable-gpu',
      ],
    });
  }
  browserRefCount++;
  return browserInstance;
}

async function releaseBrowser() {
  browserRefCount--;
  if (browserRefCount <= 0 && browserInstance) {
    try { await browserInstance.close(); } catch {}
    browserInstance = null;
    browserRefCount = 0;
  }
}

async function withConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  while (activeCount >= MAX_CONCURRENCY) {
    await new Promise((r) => setTimeout(r, 200));
  }
  activeCount++;
  try {
    return await fn();
  } finally {
    activeCount--;
  }
}

export async function analyzeWebsite(url: string, businessId?: number): Promise<WebsiteAnalysisResult> {
  if (!url || url.trim() === '') {
    return buildInactiveResult();
  }

  // Normalize URL
  let normalizedUrl = url.trim();
  if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
    normalizedUrl = 'https://' + normalizedUrl;
  }
  
  return withConcurrencyLimit(async () => {
    const browser = await getBrowser();
    let context: BrowserContext | null = null;

    try {
      context = await browser.newContext({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
          '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        ignoreHTTPSErrors: true,
        viewport: { width: 1280, height: 720 },
      });

      const page = await context.newPage();

      // Set timeouts
      page.setDefaultTimeout(15000);
      page.setDefaultNavigationTimeout(15000);

      const startTime = Date.now();
      let loadTime = 0;

      try {
        await page.goto(normalizedUrl, {
          waitUntil: 'domcontentloaded',
          timeout: 15000,
        });
        loadTime = (Date.now() - startTime) / 1000;
      } catch {
        await context.close();
        await releaseBrowser();
        return buildInactiveResult();
      }

      // Extract SEO signals
      const [titleText, metaDesc, h1Count, imagesWithoutAlt, language, html] = await Promise.all([
        page.title().catch(() => ''),
        page.$eval('meta[name="description"]', (el) => (el as HTMLMetaElement).content).catch(() => ''),
        page.$$eval('h1', (els) => els.length).catch(() => 0),
        page.$$eval('img:not([alt]), img[alt=""]', (els) => els.length).catch(() => 0),
        page.$eval('html', (el) => el.lang || '').catch(() => 
          page.$eval('meta[property="og:locale"]', (el) => (el as HTMLMetaElement).content).catch(() => 
            page.$eval('meta[http-equiv="content-language"]', (el) => (el as HTMLMetaElement).content).catch(() => '')
          )
        ),
        page.content().catch(() => ''),
      ]);

      const techStack = detectTechStack(html).join(', ');

      const hasSSL = normalizedUrl.startsWith('https://');
      const hasTitle = !!titleText && titleText.length > 0;
      const hasMeta = !!metaDesc && metaDesc.length > 0;
      const h1Present = h1Count > 0;

      // Compute SEO score
      let seoScore = 100;
      if (!hasTitle) seoScore -= 20;
      if (!hasMeta) seoScore -= 20;
      if (!h1Present) seoScore -= 10;
      if (loadTime > 3) seoScore -= 20;
      if (!hasSSL) seoScore -= 10;
      if (imagesWithoutAlt > 0) seoScore -= Math.min(10, imagesWithoutAlt * 2);
      seoScore = Math.max(0, seoScore);

      // Multidimensional Responsiveness Protocol
      const screenshotDir = path.join(process.cwd(), 'public', 'analysis-screenshots');
      if (!fs.existsSync(screenshotDir)) fs.mkdirSync(screenshotDir, { recursive: true });
      
      const views = [
        { name: 'desktop', width: 1920, height: 1080 },
        { name: 'tablet', width: 1024, height: 768 },
        { name: 'mobile', width: 375, height: 812 }
      ];

      const captures: Record<string, string> = {};
      
      for (const view of views) {
        await page.setViewportSize({ width: view.width, height: view.height });
        // Wait a bit for layout to settle
        await page.waitForTimeout(500).catch(() => {});
        
        const fileName = `${businessId || Date.now()}_${view.name}.png`;
        const filePath = path.join(screenshotDir, fileName);
        await page.screenshot({ path: filePath, fullPage: false }).catch(() => {});
        captures[view.name] = `/analysis-screenshots/${fileName}`;
      }

      const primaryPath = captures['desktop'];
      
      await context.close();
      await releaseBrowser();

      return {
        websiteStatus: 'ACTIVE',
        hasSSL,
        hasTitle,
        hasMeta,
        seoScore,
        loadTime: parseFloat(loadTime.toFixed(2)),
        titleText,
        metaDescription: metaDesc,
        h1Present,
        imagesWithoutAlt,
        language,
        techStack,
        screenshotPath: primaryPath,
        screenshotDesktop: captures['desktop'],
        screenshotTablet: captures['tablet'],
        screenshotMobile: captures['mobile']
      };
    } catch {
      if (context) await context.close().catch(() => {});
      await releaseBrowser();
      return buildInactiveResult();
    }
  });
}

function buildInactiveResult(): WebsiteAnalysisResult {
  return {
    websiteStatus: 'INACTIVE',
    hasSSL: false,
    hasTitle: false,
    hasMeta: false,
    seoScore: 0,
    loadTime: 0,
    h1Present: false,
    imagesWithoutAlt: 0,
  };
}
