import axios from 'axios';
import * as cheerio from 'cheerio';
import { analyzeWebsite as playwrightAnalyze, WebsiteAnalysisResult } from './playwright-analyzer.service';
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
  language?: string;
  techStack?: string;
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
}

export async function analyzeMultiPage(baseUrl: string, businessId?: number): Promise<MultiPageAnalysisResult> {
  const normalizedBase = baseUrl.startsWith('http') ? baseUrl : `https://${baseUrl}`;
  const pagesToAnalyze: string[] = [normalizedBase];
  const results: PageResult[] = [];

  try {
    // STEP 1: Fast Homepage Analysis (Cheerio)
    const homeResult = await analyzeSinglePage(normalizedBase, 'CHEERIO');
    results.push(homeResult);

    // STEP 2: Fallback to Playwright IF needed
    const needsPlaywright = 
      homeResult.seoScore < 40 || 
      homeResult.loadTime > 4 || 
      (!homeResult.title && !homeResult.metaDesc);

    if (needsPlaywright) {
      const pwResult = await playwrightAnalyze(normalizedBase, businessId);
      if (pwResult.websiteStatus === 'ACTIVE') {
        const homeIdx = results.findIndex(r => r.url === normalizedBase);
        results[homeIdx] = {
          url: normalizedBase,
          seoScore: pwResult.seoScore,
          loadTime: pwResult.loadTime,
          title: pwResult.titleText,
          metaDesc: pwResult.metaDescription,
          h1Count: pwResult.h1Present ? 1 : 0, // Simplified for now
          source: 'PLAYWRIGHT',
          screenshotPath: pwResult.screenshotPath
        };
      }
    }

    // STEP 3: Multi-Page Discovery (Internal Links)
    const importantLinks = extractImportantLinks(await fetchHtml(normalizedBase), normalizedBase);
    const subPages = importantLinks.slice(0, 3).map(l => l.url);
    
    // STEP 4: Analyze Sub-pages (Cheerio only for speed)
    for (const subUrl of subPages) {
      if (results.length >= 5) break; 
      const subResult = await analyzeSinglePage(subUrl, 'CHEERIO');
      results.push(subResult);
    }

  } catch (err) {
    console.error(`[analyzeMultiPage] Error for ${baseUrl}:`, err);
  }

  const avgSEOScore = Math.round(
    results.length > 0 
      ? (results[0].seoScore * 0.6) + ((results.slice(1).reduce((acc, r) => acc + r.seoScore, 0) / (results.length - 1 || 1)) * 0.4)
      : 0
  );

  return {
    totalPagesAnalyzed: results.length,
    avgSEOScore,
    pages: results,
    language: results[0]?.language,
  };
}

async function analyzeSinglePage(url: string, source: 'CHEERIO' | 'PLAYWRIGHT'): Promise<PageResult> {
  const startTime = Date.now();
  let html = '';
  try {
    html = await fetchHtml(url);
  } catch {
    return { url, seoScore: 0, loadTime: 0, source };
  }
  const loadTime = (Date.now() - startTime) / 1000;
  
  const $ = cheerio.load(html);
  const title = $('title').text().trim();
  const metaDesc = $('meta[name="description"]').attr('content')?.trim();
  const h1Count = $('h1').length;
  const language = $('html').attr('lang') || $('meta[property="og:locale"]').attr('content') || $('meta[http-equiv="content-language"]').attr('content');

  // SEO Score Formula
  let seoScore = 100;
  if (!title) seoScore -= 20;
  if (!metaDesc) seoScore -= 20;
  if (h1Count === 0) seoScore -= 10;
  if (loadTime > 3) seoScore -= 20;
  seoScore = Math.max(0, seoScore);

  return {
    url,
    seoScore,
    loadTime: parseFloat(loadTime.toFixed(2)),
    title,
    metaDesc,
    h1Count,
    source,
    language
  };
}

async function fetchHtml(url: string): Promise<string> {
  const response = await axios.get(url, { 
    timeout: 8000, 
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Extractly-BT/1.0' } 
  });
  return typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
}
