import axios from 'axios';
import * as cheerio from 'cheerio';
import {
  analyzeWebsite as playwrightAnalyze,
  WebsiteEvidenceItem,
  WebsiteAccessState,
  InaccessibleReason,
} from './playwright-analyzer.service';
import { extractImportantLinks } from './page-extractor.service';
import { detectTechStack } from './tech-detector.service';

export interface PageResult {
  url: string;
  seoScore: number;
  loadTime: number;
  title?: string;
  metaDesc?: string;
  h1Count?: number;
  source: 'CHEERIO' | 'PLAYWRIGHT';
  screenshotPath?: string;
  screenshotDesktop?: string;
  screenshotTablet?: string;
  screenshotMobile?: string;
  language?: string;
  techStack?: string;
  hasSSL?: boolean;
  hasTitle?: boolean;
  hasMeta?: boolean;
  imagesWithoutAlt?: number;
  hasViewport?: boolean;
  httpStatus?: number;
  accessState?: WebsiteAccessState;
  inaccessibleReason?: string;
  evidence?: WebsiteEvidenceItem[];
}

export interface MultiPageAnalysisResult {
  totalPagesAnalyzed: number;
  avgSEOScore: number;
  pages: PageResult[];
  language?: string;
  techStack?: string;
  screenshotDesktop?: string;
  screenshotTablet?: string;
  screenshotMobile?: string;
  accessState: WebsiteAccessState;
  primaryStatus: 'ACTIVE' | 'INACTIVE';
  hasSSL: boolean;
  hasTitle: boolean;
  hasMeta: boolean;
  h1Count: number;
  evidence: WebsiteEvidenceItem[];
  httpStatus?: number;
  inaccessibleReason?: string;
}

export async function analyzeMultiPage(baseUrl: string, businessId?: number): Promise<MultiPageAnalysisResult> {
  if (!baseUrl || baseUrl.trim() === '') {
    return buildEmptyMultiPageResult(baseUrl, 'INVALID_URL', 'URL is empty');
  }

  const rawUrl = baseUrl.trim();

  // Check for unsupported or malformed protocols (e.g. ftp://, ht!tp://, file://)
  if (rawUrl.includes('://') && !rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
    return buildEmptyMultiPageResult(rawUrl, 'INVALID_URL', `Unsupported or invalid protocol in URL: "${baseUrl}"`);
  }

  let normalizedBase = rawUrl;
  if (!normalizedBase.startsWith('http://') && !normalizedBase.startsWith('https://')) {
    normalizedBase = 'https://' + normalizedBase;
  }

  // Validate URL structure
  try {
    new URL(normalizedBase);
  } catch {
    return buildEmptyMultiPageResult(normalizedBase, 'INVALID_URL', `Malformed URL structure: "${baseUrl}"`);
  }

  const results: PageResult[] = [];

  try {
    // STEP 1: Fast Homepage Analysis (Cheerio + Axios)
    const homeResult = await analyzeSinglePage(normalizedBase, 'CHEERIO');
    results.push(homeResult);

    // STEP 2: Fallback / Enrichment with Playwright if needed
    // Playwright is preferred for visual screenshots, JS rendering deficits, or anti-bot evaluation
    const needsPlaywright =
      homeResult.seoScore < 50 ||
      homeResult.loadTime > 3 ||
      !homeResult.title ||
      !homeResult.metaDesc ||
      homeResult.inaccessibleReason === 'CLOUDFLARE_BLOCKED' ||
      homeResult.inaccessibleReason === 'HTTP_403' ||
      (!!businessId && !homeResult.screenshotDesktop);

    if (needsPlaywright) {
      try {
        const pwResult = await playwrightAnalyze(normalizedBase, businessId);
        if (pwResult.websiteStatus === 'ACTIVE') {
          const homeIdx = results.findIndex((r) => r.url === normalizedBase);
          if (homeIdx !== -1) {
            results[homeIdx] = {
              url: normalizedBase,
              seoScore: pwResult.seoScore,
              loadTime: pwResult.loadTime,
              title: pwResult.titleText,
              metaDesc: pwResult.metaDescription,
              h1Count: pwResult.h1Present ? 1 : 0,
              source: 'PLAYWRIGHT',
              screenshotPath: pwResult.screenshotPath,
              screenshotDesktop: pwResult.screenshotDesktop,
              screenshotTablet: pwResult.screenshotTablet,
              screenshotMobile: pwResult.screenshotMobile,
              language: pwResult.language,
              techStack: pwResult.techStack,
              hasSSL: pwResult.hasSSL,
              hasTitle: pwResult.hasTitle,
              hasMeta: pwResult.hasMeta,
              imagesWithoutAlt: pwResult.imagesWithoutAlt,
              httpStatus: pwResult.httpStatus,
              accessState: pwResult.accessState,
              evidence: pwResult.evidence,
            };
          }
        } else if (pwResult.accessState === 'WEBSITE_INACCESSIBLE') {
          // Playwright confirmed website is inaccessible
          const homeIdx = results.findIndex((r) => r.url === normalizedBase);
          if (homeIdx !== -1) {
            results[homeIdx].accessState = 'WEBSITE_INACCESSIBLE';
            results[homeIdx].inaccessibleReason = pwResult.inaccessibleReason;
            results[homeIdx].seoScore = 0;
            if (pwResult.evidence.length > 0) {
              results[homeIdx].evidence = pwResult.evidence;
            }
          }
        }
      } catch (pwErr) {
        console.warn(`[analyzeMultiPage] Playwright fallback failed gracefully for ${normalizedBase}:`, pwErr);
      }
    }

    // STEP 3: Multi-Page Discovery (Internal Links) only if homepage is accessible
    const activeHome = results[0];
    if (activeHome && activeHome.accessState !== 'WEBSITE_INACCESSIBLE') {
      try {
        const fetchRes = await fetchPageWithAxios(normalizedBase);
        if (fetchRes.ok && fetchRes.data) {
          const importantLinks = extractImportantLinks(fetchRes.data, normalizedBase);
          const subPages = importantLinks.slice(0, 3).map((l) => l.url);

          // STEP 4: Analyze Sub-pages (Cheerio only for speed, isolated try/catch)
          for (const subUrl of subPages) {
            if (results.length >= 5) break;
            try {
              const subResult = await analyzeSinglePage(subUrl, 'CHEERIO');
              results.push(subResult);
            } catch (subErr) {
              console.warn(`[analyzeMultiPage] Subpage ${subUrl} failed gracefully:`, subErr);
            }
          }
        }
      } catch (crawlErr) {
        console.warn(`[analyzeMultiPage] Subpage discovery skipped for ${normalizedBase}:`, crawlErr);
      }
    }
  } catch (err) {
    console.error(`[analyzeMultiPage] Unexpected error for ${baseUrl}:`, err);
  }

  const home = results[0];
  const isAccessible = home && home.accessState !== 'WEBSITE_INACCESSIBLE' && (home.httpStatus ?? 200) < 400;
  const primaryStatus: 'ACTIVE' | 'INACTIVE' = isAccessible ? 'ACTIVE' : 'INACTIVE';

  const validPages = results.filter((r) => r.accessState !== 'WEBSITE_INACCESSIBLE' && r.seoScore > 0);
  let avgSEOScore = home?.seoScore || 0;
  if (validPages.length === 1) {
    avgSEOScore = validPages[0].seoScore;
  } else if (validPages.length > 1) {
    const subpagesAvg = validPages.slice(1).reduce((acc, r) => acc + r.seoScore, 0) / (validPages.length - 1);
    avgSEOScore = Math.round(validPages[0].seoScore * 0.6 + subpagesAvg * 0.4);
  }

  return {
    totalPagesAnalyzed: results.length,
    avgSEOScore,
    pages: results,
    language: home?.language,
    techStack: home?.techStack,
    screenshotDesktop: home?.screenshotDesktop || home?.screenshotPath,
    screenshotTablet: home?.screenshotTablet,
    screenshotMobile: home?.screenshotMobile,
    accessState: home?.accessState || (isAccessible ? 'ANALYSIS_SUCCEEDED' : 'WEBSITE_INACCESSIBLE'),
    primaryStatus,
    hasSSL: home?.hasSSL ?? normalizedBase.startsWith('https://'),
    hasTitle: home?.hasTitle ?? false,
    hasMeta: home?.hasMeta ?? false,
    h1Count: home?.h1Count ?? 0,
    evidence: home?.evidence || [],
    httpStatus: home?.httpStatus,
    inaccessibleReason: home?.inaccessibleReason,
  };
}

async function analyzeSinglePage(url: string, source: 'CHEERIO' | 'PLAYWRIGHT'): Promise<PageResult> {
  const fetchRes = await fetchPageWithAxios(url);

  if (!fetchRes.ok) {
    const evidence: WebsiteEvidenceItem[] = [
      {
        issue: `Website Inaccessible (${fetchRes.reason || 'CONNECTION_FAILED'})`,
        evidence: fetchRes.error || `HTTP request returned status ${fetchRes.status}`,
        source: url,
        confidence: 'HIGH',
        category: 'AVAILABILITY',
      },
    ];

    return {
      url,
      seoScore: 0,
      loadTime: fetchRes.loadTime,
      source,
      httpStatus: fetchRes.status,
      accessState: 'WEBSITE_INACCESSIBLE',
      inaccessibleReason: fetchRes.reason,
      evidence,
      hasSSL: url.startsWith('https://'),
      hasTitle: false,
      hasMeta: false,
      h1Count: 0,
    };
  }

  const html = fetchRes.data;

  // Empty response check
  if (!html || html.trim().length < 50) {
    return {
      url,
      seoScore: 0,
      loadTime: fetchRes.loadTime,
      source,
      httpStatus: fetchRes.status,
      accessState: 'WEBSITE_INACCESSIBLE',
      inaccessibleReason: 'EMPTY_RESPONSE',
      evidence: [
        {
          issue: 'Empty response body',
          evidence: 'HTTP response contained 0 or fewer than 50 bytes of markup',
          source: url,
          confidence: 'HIGH',
          category: 'AVAILABILITY',
        },
      ],
      hasSSL: fetchRes.finalUrl.startsWith('https://'),
      hasTitle: false,
      hasMeta: false,
      h1Count: 0,
    };
  }

  const $ = cheerio.load(html);
  const title = $('title').text().trim();
  const metaDesc =
    $('meta[name="description"]').attr('content')?.trim() ||
    $('meta[property="og:description"]').attr('content')?.trim();
  const h1Count = $('h1').length;
  const imagesWithoutAlt = $('img:not([alt]), img[alt=""]').length;
  const viewportContent = $('meta[name="viewport"]').attr('content') || '';
  const hasViewport = !!viewportContent && viewportContent.includes('width');
  const hasSSL = fetchRes.finalUrl.startsWith('https://');

  const language =
    $('html').attr('lang') ||
    $('meta[property="og:locale"]').attr('content') ||
    $('meta[http-equiv="content-language"]').attr('content');

  let techStack = 'Static HTML/Other';
  try {
    techStack = detectTechStack(html).join(', ');
  } catch {
    techStack = 'Static HTML/Other';
  }

  // SEO Score Formula aligned with Playwright
  let seoScore = 100;
  if (!title) seoScore -= 20;
  if (!metaDesc) seoScore -= 20;
  if (h1Count === 0) seoScore -= 10;
  if (fetchRes.loadTime > 3) seoScore -= 20;
  if (!hasSSL) seoScore -= 10;
  if (imagesWithoutAlt > 0) seoScore -= Math.min(10, imagesWithoutAlt * 2);
  seoScore = Math.max(0, seoScore);

  // Collect concrete traceable evidence items
  const evidence: WebsiteEvidenceItem[] = [];

  if (!title) {
    evidence.push({
      issue: 'Missing page title',
      evidence: 'No <title> tag found in document head',
      source: fetchRes.finalUrl,
      confidence: 'HIGH',
      category: 'SEO',
    });
  }
  if (!metaDesc) {
    evidence.push({
      issue: 'Missing meta description',
      evidence: 'No <meta name="description"> or og:description tag found in document head',
      source: fetchRes.finalUrl,
      confidence: 'HIGH',
      category: 'SEO',
    });
  }
  if (h1Count === 0) {
    evidence.push({
      issue: 'Missing H1 heading',
      evidence: 'Document contains 0 <h1> heading elements',
      source: fetchRes.finalUrl,
      confidence: 'HIGH',
      category: 'SEO',
    });
  }
  if (fetchRes.loadTime > 3) {
    evidence.push({
      issue: 'Slow response time (>3s)',
      evidence: `Initial page load completed in ${fetchRes.loadTime}s (target threshold: <3.0s)`,
      source: fetchRes.finalUrl,
      confidence: 'HIGH',
      category: 'PERFORMANCE',
    });
  }
  if (!hasSSL) {
    evidence.push({
      issue: 'Missing or invalid SSL',
      evidence: 'Page loaded without secure HTTPS encryption',
      source: fetchRes.finalUrl,
      confidence: 'HIGH',
      category: 'SECURITY',
    });
  }
  if (imagesWithoutAlt > 0) {
    evidence.push({
      issue: 'Images missing alt attributes',
      evidence: `Found ${imagesWithoutAlt} image(s) lacking alt text attributes`,
      source: fetchRes.finalUrl,
      confidence: 'HIGH',
      category: 'ACCESSIBILITY',
    });
  }
  if (!hasViewport) {
    evidence.push({
      issue: 'Missing mobile viewport meta tag',
      evidence: 'No <meta name="viewport"> tag configured; mobile devices will render desktop layout',
      source: fetchRes.finalUrl,
      confidence: 'HIGH',
      category: 'ACCESSIBILITY',
    });
  }
  if (fetchRes.finalUrl !== url) {
    evidence.push({
      issue: 'URL Redirect',
      evidence: `Navigation redirected from ${url} to ${fetchRes.finalUrl}`,
      source: fetchRes.finalUrl,
      confidence: 'HIGH',
      category: 'AVAILABILITY',
    });
  }

  return {
    url,
    seoScore,
    loadTime: fetchRes.loadTime,
    title,
    metaDesc,
    h1Count,
    source,
    language,
    techStack,
    hasSSL,
    hasTitle: !!title,
    hasMeta: !!metaDesc,
    imagesWithoutAlt,
    hasViewport,
    httpStatus: fetchRes.status,
    accessState: 'ANALYSIS_SUCCEEDED',
    evidence,
  };
}

async function fetchPageWithAxios(url: string): Promise<{
  ok: boolean;
  status: number;
  finalUrl: string;
  data: string;
  loadTime: number;
  error?: string;
  reason?: InaccessibleReason;
}> {
  const startTime = Date.now();
  try {
    const response = await axios.get(url, {
      timeout: 8000,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Extractly-BT/1.0',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      validateStatus: () => true, // Don't throw on HTTP status codes
    });

    const loadTime = parseFloat(((Date.now() - startTime) / 1000).toFixed(2));
    const finalUrl = (response as any)?.request?.res?.responseUrl || url;
    const data = typeof response.data === 'string' ? response.data : JSON.stringify(response.data || '');
    const status = response.status;

    // Check Cloudflare / anti-bot challenge
    const serverHeader = (response.headers?.['server'] || '').toString().toLowerCase();
    const isCloudflare =
      serverHeader.includes('cloudflare') ||
      data.includes('cf-browser-verification') ||
      data.includes('Attention Required! | Cloudflare') ||
      data.includes('Just a moment...') ||
      data.includes('Checking your browser');

    if (isCloudflare && (status === 403 || status === 503)) {
      return {
        ok: false,
        status,
        finalUrl,
        data,
        loadTime,
        error: 'Cloudflare bot protection challenge intercepted request',
        reason: 'CLOUDFLARE_BLOCKED',
      };
    }

    if (status === 404) {
      return {
        ok: false,
        status,
        finalUrl,
        data,
        loadTime,
        error: `HTTP 404 Not Found at ${url}`,
        reason: 'HTTP_404',
      };
    }

    if (status === 403) {
      return {
        ok: false,
        status,
        finalUrl,
        data,
        loadTime,
        error: `HTTP 403 Forbidden at ${url}`,
        reason: 'HTTP_403',
      };
    }

    if (status >= 500) {
      return {
        ok: false,
        status,
        finalUrl,
        data,
        loadTime,
        error: `HTTP ${status} Server Error returned by host`,
        reason: 'HTTP_500',
      };
    }

    return {
      ok: status >= 200 && status < 400,
      status,
      finalUrl,
      data,
      loadTime,
    };
  } catch (err: unknown) {
    const loadTime = parseFloat(((Date.now() - startTime) / 1000).toFixed(2));
    const errObj = err as { code?: string; message?: string };
    const msg = errObj?.message || String(err);
    let reason: InaccessibleReason = 'UNKNOWN';

    if (errObj?.code === 'ECONNABORTED' || msg.includes('timeout')) {
      reason = 'TIMEOUT';
    } else if (errObj?.code === 'ENOTFOUND') {
      reason = 'DNS_FAILURE';
    } else if (errObj?.code === 'ECONNREFUSED') {
      reason = 'CONNECTION_REFUSED';
    } else if (errObj?.code?.includes('CERT') || msg.includes('SSL') || msg.includes('certificate')) {
      reason = 'SSL_ERROR';
    }

    return {
      ok: false,
      status: 0,
      finalUrl: url,
      data: '',
      loadTime,
      error: msg,
      reason,
    };
  }
}

function buildEmptyMultiPageResult(
  url: string,
  reason: InaccessibleReason,
  errorMessage: string
): MultiPageAnalysisResult {
  const evidence: WebsiteEvidenceItem[] = [
    {
      issue: `Website Inaccessible (${reason})`,
      evidence: errorMessage,
      source: url,
      confidence: 'HIGH',
      category: 'AVAILABILITY',
    },
  ];

  return {
    totalPagesAnalyzed: 0,
    avgSEOScore: 0,
    pages: [],
    accessState: 'WEBSITE_INACCESSIBLE',
    primaryStatus: 'INACTIVE',
    hasSSL: false,
    hasTitle: false,
    hasMeta: false,
    h1Count: 0,
    evidence,
    inaccessibleReason: reason,
  };
}
