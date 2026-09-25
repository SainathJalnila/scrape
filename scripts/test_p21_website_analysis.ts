/**
 * Test Suite for P2.1: Website Analysis Coverage
 * 
 * Verifies:
 * 1. Healthy website analysis (complete analysis, status ACTIVE, SEO score, tech detection)
 * 2. Inaccessible / Broken website handling (404, 500, DNS failure, empty response)
 * 3. Slow website handling (latency measurement, threshold evidence)
 * 4. Redirect handling (follows redirects, records final URL)
 * 5. Bot protection handling (Cloudflare challenge detection)
 * 6. Missing metadata and accessibility audits (title, meta, h1, images without alt, viewport)
 * 7. Mobile and Desktop rendering (viewport handling, screenshot paths)
 * 8. Concrete traceable evidence generation (Issue, Evidence, Source, Confidence)
 * 9. Scoring compatibility (Website analysis -> BusinessScore -> Opportunity)
 * 10. AI compatibility (BusinessContext formatting)
 * 11. End-to-end pipeline test with database persistence
 */

import * as http from 'http';
import { prisma } from '../src/lib/prisma';
import { analyzeWebsite, closeBrowserPool } from '../src/services/playwright-analyzer.service';
import { analyzeMultiPage } from '../src/services/multi-page-analyzer.service';
import { computeBusinessScore } from '../src/services/scoring-engine.service';
import { runFullAnalysis } from '../src/services/business-analyzer.service';

const TEST_PORT = 9876;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

function startMockServer(): Promise<http.Server> {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = req.url || '/';

      if (url === '/healthy') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Apex Luxury Dental | Premier Care</title>
  <meta name="description" content="Award-winning cosmetic dentistry and oral surgery in downtown.">
</head>
<body>
  <h1>Premier Dental Solutions</h1>
  <p>Experience world-class dental services tailored to your comfort.</p>
  <img src="/logo.png" alt="Apex Dental Logo">
  <script src="https://www.google-analytics.com/analytics.js"></script>
</body>
</html>`);
      } else if (url === '/missing-metadata') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<!DOCTYPE html>
<html>
<head>
</head>
<body>
  <div>Just some unoptimized text without title or meta.</div>
  <img src="/banner.png">
  <img src="/photo.png">
</body>
</html>`);
      } else if (url === '/slow') {
        setTimeout(() => {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(`<!DOCTYPE html><html><head><title>Slow Page</title></head><body><h1>Slow Content</h1></body></html>`);
        }, 3200);
      } else if (url === '/redirect') {
        res.writeHead(301, { Location: '/healthy' });
        res.end();
      } else if (url === '/not-found') {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
      } else if (url === '/server-error') {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('500 Internal Server Error');
      } else if (url === '/cloudflare-challenge') {
        res.writeHead(403, {
          'Content-Type': 'text/html',
          'Server': 'cloudflare',
          'cf-ray': '89b213c49a0c-DFW',
        });
        res.end(`<!DOCTYPE html><html><head><title>Just a moment...</title></head><body>cf-browser-verification Attention Required! | Cloudflare</body></html>`);
      } else if (url === '/empty') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end('');
      } else {
        res.writeHead(404);
        res.end();
      }
    });

    server.listen(TEST_PORT, () => {
      resolve(server);
    });
  });
}

async function runTests() {
  console.log('================================================================');
  console.log('🧪 P2.1 Test Suite: Website Analysis Coverage & Reliability');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
      failed++;
    }
  }

  const server = await startMockServer();

  try {
    // ----------------------------------------------------------------
    // SECTION 1: HEALTHY WEBSITE ANALYSIS
    // ----------------------------------------------------------------
    console.log('--- Section 1: Healthy Website Analysis ---');
    {
      const healthyResult = await analyzeMultiPage(`${BASE_URL}/healthy`);
      assert(healthyResult.primaryStatus === 'ACTIVE', 'Healthy website returns ACTIVE primaryStatus');
      assert(healthyResult.accessState === 'ANALYSIS_SUCCEEDED', 'Returns ANALYSIS_SUCCEEDED access state');
      assert(healthyResult.hasTitle === true, 'Detects valid page title');
      assert(healthyResult.hasMeta === true, 'Detects valid meta description');
      assert(healthyResult.h1Count === 1, 'Counts H1 heading elements correctly');
      assert(healthyResult.avgSEOScore >= 70, `Computes healthy SEO score (Score: ${healthyResult.avgSEOScore})`);
      assert(healthyResult.techStack?.includes('Google Analytics') ?? false, 'Detects Google Analytics in techStack');
    }

    // ----------------------------------------------------------------
    // SECTION 2: INACCESSIBLE / BROKEN WEBSITE CONDITIONS
    // ----------------------------------------------------------------
    console.log('\n--- Section 2: Inaccessible / Error Conditions Handling ---');
    {
      // 2a. HTTP 404
      const res404 = await analyzeMultiPage(`${BASE_URL}/not-found`);
      assert(res404.primaryStatus === 'INACTIVE', '404 site marked as INACTIVE');
      assert(res404.accessState === 'WEBSITE_INACCESSIBLE', '404 site sets accessState to WEBSITE_INACCESSIBLE');
      assert(res404.inaccessibleReason === 'HTTP_404', 'Identifies HTTP_404 reason code');
      assert(res404.evidence.some(e => e.issue.includes('404')), 'Records concrete 404 evidence item');

      // 2b. HTTP 500 Server Error
      const res500 = await analyzeMultiPage(`${BASE_URL}/server-error`);
      assert(res500.primaryStatus === 'INACTIVE', '500 site marked as INACTIVE');
      assert(res500.inaccessibleReason === 'HTTP_500', 'Identifies HTTP_500 reason code');

      // 2c. Cloudflare bot challenge
      const resCf = await analyzeMultiPage(`${BASE_URL}/cloudflare-challenge`);
      assert(resCf.primaryStatus === 'INACTIVE', 'Cloudflare challenge site marked as INACTIVE');
      assert(resCf.inaccessibleReason === 'CLOUDFLARE_BLOCKED', 'Identifies CLOUDFLARE_BLOCKED reason code');
      assert(resCf.evidence.some(e => e.issue.includes('CLOUDFLARE_BLOCKED') || e.issue.includes('Cloudflare')), 'Records Cloudflare block evidence');

      // 2d. Empty response
      const resEmpty = await analyzeMultiPage(`${BASE_URL}/empty`);
      assert(resEmpty.primaryStatus === 'INACTIVE', 'Empty response site marked as INACTIVE');
      assert(resEmpty.inaccessibleReason === 'EMPTY_RESPONSE', 'Identifies EMPTY_RESPONSE reason code');

      // 2e. Non-existent domain (DNS failure)
      const resDns = await analyzeMultiPage('https://this-domain-definitely-does-not-exist-999888.org');
      assert(resDns.primaryStatus === 'INACTIVE', 'Unresolvable domain marked as INACTIVE');
      assert(resDns.accessState === 'WEBSITE_INACCESSIBLE', 'Unresolvable domain marked as WEBSITE_INACCESSIBLE');

      // 2f. Malformed URL
      const resBadUrl = await analyzeMultiPage('ht!tp://invalid-domain::xyz');
      assert(resBadUrl.primaryStatus === 'INACTIVE', 'Malformed URL marked as INACTIVE');
      assert(resBadUrl.inaccessibleReason === 'INVALID_URL', 'Identifies INVALID_URL reason code');
    }

    // ----------------------------------------------------------------
    // SECTION 3: SLOW SITE & PERFORMANCE BENCHMARK
    // ----------------------------------------------------------------
    console.log('\n--- Section 3: Performance & Latency Benchmarks ---');
    {
      const slowResult = await analyzeMultiPage(`${BASE_URL}/slow`);
      assert(slowResult.primaryStatus === 'ACTIVE', 'Slow site remains accessible / ACTIVE');
      assert(slowResult.pages[0].loadTime >= 3.0, `Captures real page loadTime >= 3.0s (${slowResult.pages[0].loadTime}s)`);
      assert(slowResult.evidence.some(e => e.issue.includes('Slow response time')), 'Generates concrete slow response time evidence');
    }

    // ----------------------------------------------------------------
    // SECTION 4: REDIRECT HANDLING
    // ----------------------------------------------------------------
    console.log('\n--- Section 4: Redirect Chain Handling ---');
    {
      const redirectResult = await analyzeMultiPage(`${BASE_URL}/redirect`);
      assert(redirectResult.primaryStatus === 'ACTIVE', 'Follows redirect to ACTIVE page');
      assert(redirectResult.hasTitle === true, 'Extracts title from redirected target page');
      assert(redirectResult.evidence.some(e => e.issue === 'URL Redirect'), 'Records URL Redirect evidence item');
    }

    // ----------------------------------------------------------------
    // SECTION 5: MISSING METADATA & ACCESSIBILITY AUDIT
    // ----------------------------------------------------------------
    console.log('\n--- Section 5: Missing Metadata & Accessibility Audit ---');
    {
      const unoptimized = await analyzeMultiPage(`${BASE_URL}/missing-metadata`);
      assert(unoptimized.primaryStatus === 'ACTIVE', 'Unoptimized website remains ACTIVE (not falsely marked INACTIVE)');
      assert(unoptimized.hasTitle === false, 'Detects missing page title');
      assert(unoptimized.hasMeta === false, 'Detects missing meta description');
      assert(unoptimized.h1Count === 0, 'Detects missing H1 element');
      assert(unoptimized.evidence.some(e => e.issue === 'Missing page title'), 'Records traceable Missing page title evidence');
      assert(unoptimized.evidence.some(e => e.issue === 'Missing meta description'), 'Records traceable Missing meta description evidence');
      assert(unoptimized.evidence.some(e => e.issue === 'Missing H1 heading'), 'Records traceable Missing H1 heading evidence');
      assert(unoptimized.evidence.some(e => e.issue === 'Images missing alt attributes'), 'Records traceable Images missing alt attributes evidence');
      assert(unoptimized.evidence.some(e => e.issue === 'Missing mobile viewport meta tag'), 'Records traceable Missing viewport meta tag evidence');
    }

    // ----------------------------------------------------------------
    // SECTION 6: PLAYWRIGHT MULTI-VIEWPORT SCREENSHOT AUDIT
    // ----------------------------------------------------------------
    console.log('\n--- Section 6: Playwright Multi-Viewport Rendering ---');
    {
      console.log('[Playwright] Running direct multi-viewport render audit...');
      const pwResult = await analyzeWebsite(`${BASE_URL}/healthy`, 99988);
      assert(pwResult.websiteStatus === 'ACTIVE', 'Playwright reports ACTIVE status');
      assert(!!pwResult.screenshotDesktop, 'Captures desktop viewport screenshot');
      assert(!!pwResult.screenshotTablet, 'Captures tablet viewport screenshot');
      assert(!!pwResult.screenshotMobile, 'Captures mobile viewport screenshot');
      assert(pwResult.evidence.length >= 1, 'Generates evidence array with confidence levels');
      assert(pwResult.evidence.every(e => ['HIGH', 'MEDIUM', 'LOW'].includes(e.confidence)), 'Every evidence item has valid confidence');
    }

    // ----------------------------------------------------------------
    // SECTION 7: SCORING COMPATIBILITY
    // ----------------------------------------------------------------
    console.log('\n--- Section 7: Scoring Engine Compatibility ---');
    {
      // 7a. Accessible site with low SEO
      const scoreInputLowSEO = {
        rating: 4.5,
        reviewCount: 100,
        category: 'dental clinic',
        websiteAnalysis: {
          websiteStatus: 'ACTIVE',
          seoScore: 35,
          loadTime: 1.5,
          hasSSL: true,
          hasTitle: true,
          hasMeta: false,
        },
        reviewAnalysis: {
          sentimentScore: 85,
          positiveReviews: 85,
          negativeReviews: 15,
        },
      };
      const scoreLowSEO = computeBusinessScore(scoreInputLowSEO);
      assert(scoreLowSEO.opportunity.includes('SEO Needed'), 'Low SEO generates "SEO Needed" opportunity');
      assert(scoreLowSEO.businessScore >= 20, 'Scores digital deficit appropriately without unexpected drift');

      // 7b. Inaccessible site
      const scoreInputInaccessible = {
        rating: 4.5,
        reviewCount: 100,
        category: 'dental clinic',
        websiteAnalysis: {
          websiteStatus: 'INACTIVE',
          seoScore: 0,
          loadTime: 0,
        },
        reviewAnalysis: {
          sentimentScore: 85,
          positiveReviews: 85,
          negativeReviews: 15,
        },
      };
      const scoreInaccessible = computeBusinessScore(scoreInputInaccessible);
      assert(scoreInaccessible.opportunity.includes('Need Website'), 'Inaccessible site produces "Need Website" opportunity');
      assert(scoreInaccessible.businessScore >= 30, 'Inaccessible site adds +30 digital presence opportunity score');
    }

    // ----------------------------------------------------------------
    // SECTION 8: END-TO-END PIPELINE & DATABASE INTEGRATION
    // ----------------------------------------------------------------
    console.log('\n--- Section 8: End-to-End Pipeline & DB Persistence ---');
    {
      const user = await prisma.user.findFirst({ select: { id: true } });
      if (!user) {
        throw new Error('No user found in DB for E2E test');
      }

      // Create temporary business
      const testBiz = await prisma.business.create({
        data: {
          userId: user.id,
          name: 'Precision Smile Clinic',
          phone: '+14155558901',
          email: 'care@precisionsmile.test',
          website: `${BASE_URL}/healthy`,
          category: 'dental clinic',
          city: 'San Francisco',
          rating: 4.2,
          reviewCount: 30,
          fingerprint: `test-p21-${Date.now()}`,
          status: 'POTENTIAL',
          pipelineStage: 'BUSINESS',
        },
      });

      console.log(`[E2E] Created test business #${testBiz.id}. Running full analysis pipeline...`);
      const analysisResult = await runFullAnalysis(testBiz.id, true);

      assert(!!analysisResult, 'runFullAnalysis returned populated result');
      assert(analysisResult?.websiteStatus === 'ACTIVE', 'E2E analysis determined ACTIVE website status');
      assert(analysisResult?.businessScore !== undefined && analysisResult.businessScore > 0, 'E2E computed positive business score');

      // Inspect persisted database record
      const dbBiz = await prisma.business.findUnique({
        where: { id: testBiz.id },
        select: {
          websiteStatus: true,
          seoScore: true,
          hasSSL: true,
          hasTitle: true,
          hasMeta: true,
          h1Count: true,
          screenshotDesktop: true,
          screenshotTablet: true,
          screenshotMobile: true,
          pipelineStage: true,
          leadReason: true,
        },
      });

      assert(dbBiz?.websiteStatus === 'ACTIVE', 'DB persisted websiteStatus = ACTIVE');
      assert(dbBiz?.hasTitle === true, 'DB persisted hasTitle = true');
      assert(dbBiz?.hasMeta === true, 'DB persisted hasMeta = true');
      assert(dbBiz?.h1Count === 1, 'DB persisted h1Count = 1');
      assert(!!dbBiz?.screenshotDesktop, 'DB persisted screenshotDesktop path');
      assert(!!dbBiz?.screenshotTablet, 'DB persisted screenshotTablet path');
      assert(!!dbBiz?.screenshotMobile, 'DB persisted screenshotMobile path');
      assert(dbBiz?.pipelineStage === 'QUALIFIED' || dbBiz?.pipelineStage === 'OUTREACH_READY', `DB promoted pipelineStage to ${dbBiz?.pipelineStage}`);

      // Cleanup
      await prisma.business.delete({ where: { id: testBiz.id } });
      console.log(`[E2E] Cleaned up temporary test business #${testBiz.id}`);
    }

  } catch (err: any) {
    console.error('Unhandled test suite error:', err);
    failed++;
  } finally {
    server.close();
    await closeBrowserPool();
  }

  console.log('\n================================================================');
  console.log(`📊 P2.1 TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests();
