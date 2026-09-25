import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { detectTechStack } from './tech-detector.service';
import * as fs from 'fs';
import * as path from 'path';

export interface WebsiteEvidenceItem {
  issue: string;
  evidence: string;
  source: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  category: 'SEO' | 'PERFORMANCE' | 'SECURITY' | 'ACCESSIBILITY' | 'AVAILABILITY';
}

export type WebsiteAccessState =
  | 'ANALYSIS_SUCCEEDED'
  | 'ANALYSIS_PARTIAL'
  | 'WEBSITE_INACCESSIBLE'
  | 'ANALYSIS_FAILED';

export type InaccessibleReason =
  | 'INVALID_URL'
  | 'DNS_FAILURE'
  | 'CONNECTION_REFUSED'
  | 'TIMEOUT'
  | 'SSL_ERROR'
  | 'TOO_MANY_REDIRECTS'
  | 'HTTP_404'
  | 'HTTP_403'
  | 'HTTP_500'
  | 'CLOUDFLARE_BLOCKED'
  | 'EMPTY_RESPONSE'
  | 'UNKNOWN';

export interface WebsiteAnalysisResult {
  websiteStatus: 'ACTIVE' | 'INACTIVE';
  accessState: WebsiteAccessState;
  httpStatus?: number;
  redirectUrl?: string;
  inaccessibleReason?: string;
  hasSSL: boolean;
  hasTitle: boolean;
  hasMeta: boolean;
  h1Present: boolean;
  seoScore: number;
  loadTime: number;
  titleText?: string;
  metaDescription?: string;
  imagesWithoutAlt: number;
  language?: string;
  techStack?: string;
  screenshotPath?: string;
  screenshotDesktop?: string;
  screenshotTablet?: string;
  screenshotMobile?: string;
  evidence: WebsiteEvidenceItem[];
  error?: string;
}

// Browser pool for concurrency control and safe lifecycle
let browserInstance: Browser | null = null;
let launchPromise: Promise<Browser> | null = null;
let browserRefCount = 0;
const MAX_CONCURRENCY = 3;
let activeCount = 0;

async function getBrowser(): Promise<Browser> {
  if (browserInstance && browserInstance.isConnected()) {
    browserRefCount++;
    return browserInstance;
  }

  if (!launchPromise) {
    launchPromise = (async () => {
      try {
        console.log('[Playwright] 🌐 Launching Chromium browser instance...');
        const browser = await chromium.launch({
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

        browser.on('disconnected', () => {
          console.log('[Playwright] 🔌 Browser disconnected or closed');
          browserInstance = null;
          launchPromise = null;
          browserRefCount = 0;
        });

        browserInstance = browser;
        return browser;
      } catch (err) {
        browserInstance = null;
        launchPromise = null;
        browserRefCount = 0;
        throw err;
      } finally {
        launchPromise = null;
      }
    })();
  }

  const browser = await launchPromise;
  browserRefCount++;
  return browser;
}

async function releaseBrowser(): Promise<void> {
  browserRefCount = Math.max(0, browserRefCount - 1);
  if (browserRefCount === 0 && browserInstance) {
    const toClose = browserInstance;
    browserInstance = null;
    launchPromise = null;
    try {
      if (toClose.isConnected()) {
        console.log('[Playwright] 🧹 Closing idle Chromium browser instance...');
        await toClose.close();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[Playwright] ⚠️ Error closing browser:', msg);
    }
  }
}

export async function closeBrowserPool(): Promise<void> {
  if (browserInstance) {
    const toClose = browserInstance;
    browserInstance = null;
    launchPromise = null;
    browserRefCount = 0;
    try {
      if (toClose.isConnected()) {
        await toClose.close();
      }
    } catch {}
  }
}

async function withConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  while (activeCount >= MAX_CONCURRENCY) {
    await new Promise((r) => setTimeout(r, 100));
  }
  activeCount++;
  try {
    return await fn();
  } finally {
    activeCount = Math.max(0, activeCount - 1);
  }
}

export async function analyzeWebsite(url: string, businessId?: number): Promise<WebsiteAnalysisResult> {
  if (!url || url.trim() === '') {
    return buildInactiveResult('INVALID_URL', 'URL is empty', '');
  }

  // Normalize URL
  let normalizedUrl = url.trim();
  if (!normalizedUrl.startsWith('http://') && !normalizedUrl.startsWith('https://')) {
    normalizedUrl = 'https://' + normalizedUrl;
  }

  // Validate URL structure
  try {
    new URL(normalizedUrl);
  } catch {
    return buildInactiveResult('INVALID_URL', `Malformed URL structure: "${url}"`, url);
  }

  return withConcurrencyLimit(async () => {
    let browser: Browser | null = null;
    let context: BrowserContext | null = null;
    let page: Page | null = null;

    try {
      browser = await getBrowser();
      context = await browser.newContext({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
          '(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Extractly-BT/1.0',
        ignoreHTTPSErrors: true,
        viewport: { width: 1280, height: 720 },
      });

      page = await context.newPage();
      page.setDefaultTimeout(15000);
      page.setDefaultNavigationTimeout(15000);

      const startTime = Date.now();
      let loadTime = 0;
      let httpStatus = 200;
      let finalUrl = normalizedUrl;
      let securityDetails: { issuer?: string; protocol?: string; validTo?: number; validFrom?: number } | null = null;

      try {
        const response = await page.goto(normalizedUrl, {
          waitUntil: 'domcontentloaded',
          timeout: 15000,
        });
        loadTime = parseFloat(((Date.now() - startTime) / 1000).toFixed(2));

        if (response) {
          httpStatus = response.status();
          finalUrl = response.url();
          try {
            securityDetails = await response.securityDetails();
          } catch {}
        }
      } catch (navErr: unknown) {
        const errObj = navErr instanceof Error ? navErr : new Error(String(navErr));
        const msg = errObj.message;
        let reason: InaccessibleReason = 'UNKNOWN';

        if (msg.includes('Timeout') || msg.includes('timed out')) {
          reason = 'TIMEOUT';
        } else if (msg.includes('ERR_NAME_NOT_RESOLVED') || msg.includes('ENOTFOUND')) {
          reason = 'DNS_FAILURE';
        } else if (msg.includes('ERR_CONNECTION_REFUSED')) {
          reason = 'CONNECTION_REFUSED';
        } else if (msg.includes('ERR_CERT_') || msg.includes('ERR_SSL_')) {
          reason = 'SSL_ERROR';
        } else if (msg.includes('ERR_TOO_MANY_REDIRECTS')) {
          reason = 'TOO_MANY_REDIRECTS';
        }

        return buildInactiveResult(reason, msg, normalizedUrl);
      }

      const activePage = page;
      if (!activePage) {
        return buildInactiveResult('UNKNOWN', 'Browser page instance was closed prematurely', normalizedUrl);
      }

      // Check HTTP Status Codes & Inaccessible conditions
      if (httpStatus === 404) {
        return buildInactiveResult('HTTP_404', `HTTP 404 Not Found: page does not exist at "${normalizedUrl}"`, normalizedUrl, httpStatus);
      }

      // Check for Cloudflare / bot protection challenges
      const htmlContent = await activePage.content().catch(() => '');
      const isCloudflare =
        htmlContent.includes('cf-browser-verification') ||
        htmlContent.includes('Attention Required! | Cloudflare') ||
        htmlContent.includes('Just a moment...') ||
        htmlContent.includes('Checking your browser');

      if (isCloudflare) {
        return buildInactiveResult('CLOUDFLARE_BLOCKED', 'Cloudflare bot protection challenge intercepted navigation', normalizedUrl, httpStatus);
      }

      if (httpStatus === 403) {
        return buildInactiveResult('HTTP_403', `HTTP 403 Forbidden: server denied access to "${normalizedUrl}"`, normalizedUrl, httpStatus);
      }

      if (httpStatus >= 500) {
        return buildInactiveResult('HTTP_500', `HTTP ${httpStatus} Server Error returned by host`, normalizedUrl, httpStatus);
      }

      // Empty response check
      if (!htmlContent || htmlContent.trim().length < 50) {
        return buildInactiveResult('EMPTY_RESPONSE', 'Empty response body returned by host', normalizedUrl, httpStatus);
      }

      // Extract SEO & Accessibility signals safely with independent fallbacks
      const [titleText, metaDesc, h1Count, imagesWithoutAlt, language, viewportContent] = await Promise.all([
        activePage.title().catch(() => ''),
        activePage.$eval('meta[name="description"]', (el) => (el as HTMLMetaElement).content).catch(() => 
          activePage.$eval('meta[property="og:description"]', (el) => (el as HTMLMetaElement).content).catch(() => '')
        ),
        activePage.$$eval('h1', (els) => els.length).catch(() => 0),
        activePage.$$eval('img:not([alt]), img[alt=""]', (els) => els.length).catch(() => 0),
        activePage.$eval('html', (el) => el.lang || '').catch(() => 
          activePage.$eval('meta[property="og:locale"]', (el) => (el as HTMLMetaElement).content).catch(() => 
            activePage.$eval('meta[http-equiv="content-language"]', (el) => (el as HTMLMetaElement).content).catch(() => '')
          )
        ),
        activePage.$eval('meta[name="viewport"]', (el) => (el as HTMLMetaElement).content).catch(() => ''),
      ]);

      let techStack = 'Static HTML/Other';
      try {
        techStack = detectTechStack(htmlContent).join(', ');
      } catch {
        techStack = 'Static HTML/Other';
      }

      const isHttps = finalUrl.startsWith('https://');
      let hasSSL = isHttps;
      let sslIssue: string | null = null;
      if (isHttps && securityDetails) {
        const nowSec = Date.now() / 1000;
        if (securityDetails.validTo && securityDetails.validTo < nowSec) {
          hasSSL = false;
          sslIssue = 'SSL certificate has expired';
        }
      } else if (!isHttps) {
        sslIssue = 'Page served over unencrypted HTTP (no SSL/HTTPS encryption)';
      }

      const hasTitle = !!titleText && titleText.trim().length > 0;
      const hasMeta = !!metaDesc && metaDesc.trim().length > 0;
      const h1Present = h1Count > 0;
      const hasViewport = !!viewportContent && viewportContent.includes('width');

      // Compute SEO score
      let seoScore = 100;
      if (!hasTitle) seoScore -= 20;
      if (!hasMeta) seoScore -= 20;
      if (!h1Present) seoScore -= 10;
      if (loadTime > 3) seoScore -= 20;
      if (!hasSSL) seoScore -= 10;
      if (imagesWithoutAlt > 0) seoScore -= Math.min(10, imagesWithoutAlt * 2);
      seoScore = Math.max(0, seoScore);

      // Collect concrete traceable evidence items
      const evidence: WebsiteEvidenceItem[] = [];

      if (!hasTitle) {
        evidence.push({
          issue: 'Missing page title',
          evidence: 'No <title> tag found in document head',
          source: finalUrl,
          confidence: 'HIGH',
          category: 'SEO',
        });
      }
      if (!hasMeta) {
        evidence.push({
          issue: 'Missing meta description',
          evidence: 'No <meta name="description"> or og:description tag found in document head',
          source: finalUrl,
          confidence: 'HIGH',
          category: 'SEO',
        });
      }
      if (!h1Present) {
        evidence.push({
          issue: 'Missing H1 heading',
          evidence: 'Document contains 0 <h1> heading elements',
          source: finalUrl,
          confidence: 'HIGH',
          category: 'SEO',
        });
      }
      if (loadTime > 3) {
        evidence.push({
          issue: 'Slow response time (>3s)',
          evidence: `Initial page load completed in ${loadTime}s (target threshold: <3.0s)`,
          source: finalUrl,
          confidence: 'HIGH',
          category: 'PERFORMANCE',
        });
      }
      if (!hasSSL) {
        evidence.push({
          issue: 'Missing or invalid SSL',
          evidence: sslIssue || 'Page loaded without secure HTTPS encryption',
          source: finalUrl,
          confidence: 'HIGH',
          category: 'SECURITY',
        });
      }
      if (imagesWithoutAlt > 0) {
        evidence.push({
          issue: 'Images missing alt attributes',
          evidence: `Found ${imagesWithoutAlt} image(s) lacking alt text attributes`,
          source: finalUrl,
          confidence: 'HIGH',
          category: 'ACCESSIBILITY',
        });
      }
      if (!hasViewport) {
        evidence.push({
          issue: 'Missing mobile viewport meta tag',
          evidence: 'No <meta name="viewport"> tag configured; mobile devices will render desktop layout',
          source: finalUrl,
          confidence: 'HIGH',
          category: 'ACCESSIBILITY',
        });
      }
      if (finalUrl !== normalizedUrl) {
        evidence.push({
          issue: 'URL Redirect',
          evidence: `Navigation redirected from ${normalizedUrl} to ${finalUrl}`,
          source: finalUrl,
          confidence: 'HIGH',
          category: 'AVAILABILITY',
        });
      }

      // Multidimensional Responsiveness Protocol (isolated per viewport)
      const screenshotDir = path.join(process.cwd(), 'public', 'analysis-screenshots');
      if (!fs.existsSync(screenshotDir)) fs.mkdirSync(screenshotDir, { recursive: true });

      const views = [
        { name: 'desktop', width: 1920, height: 1080 },
        { name: 'tablet', width: 1024, height: 768 },
        { name: 'mobile', width: 375, height: 812 },
      ];

      const captures: Record<string, string> = {};
      let screenshotFailed = false;

      for (const view of views) {
        try {
          await page.setViewportSize({ width: view.width, height: view.height });
          await new Promise((r) => setTimeout(r, 200));

          const fileName = `${businessId || Date.now()}_${view.name}.png`;
          const filePath = path.join(screenshotDir, fileName);
          await page.screenshot({ path: filePath, fullPage: false, timeout: 5000 });
          captures[view.name] = `/analysis-screenshots/${fileName}`;
        } catch {
          screenshotFailed = true;
          // Continue gracefully for remaining viewports
        }
      }

      const accessState: WebsiteAccessState = screenshotFailed ? 'ANALYSIS_PARTIAL' : 'ANALYSIS_SUCCEEDED';

      return {
        websiteStatus: 'ACTIVE',
        accessState,
        httpStatus,
        redirectUrl: finalUrl !== normalizedUrl ? finalUrl : undefined,
        hasSSL,
        hasTitle,
        hasMeta,
        h1Present,
        seoScore,
        loadTime,
        titleText,
        metaDescription: metaDesc,
        imagesWithoutAlt,
        language,
        techStack,
        screenshotPath: captures['desktop'],
        screenshotDesktop: captures['desktop'],
        screenshotTablet: captures['tablet'],
        screenshotMobile: captures['mobile'],
        evidence,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[Playwright] Analysis failed for ${normalizedUrl}:`, msg);
      return buildInactiveResult('UNKNOWN', msg, normalizedUrl);
    } finally {
      if (page) {
        try {
          if (!page.isClosed()) await page.close();
        } catch {}
      }
      if (context) {
        try {
          await context.close();
        } catch {}
      }
      if (browser) {
        await releaseBrowser();
      }
    }
  });
}

function buildInactiveResult(
  reason: InaccessibleReason = 'UNKNOWN',
  errorMessage = '',
  url = '',
  httpStatus?: number
): WebsiteAnalysisResult {
  const evidence: WebsiteEvidenceItem[] = [];
  if (reason !== 'UNKNOWN' && url) {
    evidence.push({
      issue: `Website Inaccessible (${reason})`,
      evidence: errorMessage || `Failed to establish connection to website (Status: ${httpStatus || 'N/A'})`,
      source: url,
      confidence: 'HIGH',
      category: 'AVAILABILITY',
    });
  }

  return {
    websiteStatus: 'INACTIVE',
    accessState: 'WEBSITE_INACCESSIBLE',
    inaccessibleReason: reason,
    httpStatus,
    hasSSL: false,
    hasTitle: false,
    hasMeta: false,
    seoScore: 0,
    loadTime: 0,
    h1Present: false,
    imagesWithoutAlt: 0,
    evidence,
    error: errorMessage,
  };
}
