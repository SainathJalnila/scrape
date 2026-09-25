/**
 * Canonical Technology Detection Service for Extractly
 * 
 * Consolidates DOM pattern matching, response header analysis, and full-stack
 * technology classification into a single source of truth used across:
 * - Playwright Analyzer
 * - Cheerio / Multi-page Analyzer
 * - Scraper Pipeline & Business Detail
 * - Technology Scanner Dashboard & API (/api/tech-analysis)
 */

export interface TechDetectionCategories {
  frontend: string[];
  backend: string[];
  database: string[];
  cms: string[];
  ecommerce: string[];
  analytics: string[];
  advertising: string[];
  email: string[];
  payment: string[];
  security: string[];
  social: string[];
  tracking: string[];
  frameworks: string[];
  libraries: string[];
  fonts: string[];
  cdn: string[];
  hosting: string[];
  other: string[];
}

export interface TechDetectionData {
  categories: TechDetectionCategories;
  server: string;
  platform: string;
  hasSitemap: boolean;
  hasRobotsTxt: boolean;
  hasStructuredData: boolean;
  hasOpenGraph: boolean;
  hasCanonical: boolean;
  responsive: boolean;
  pwa: boolean;
  appStore: boolean;
  playStore: boolean;
  hasPreload: boolean;
  hasLazyLoading: boolean;
  hasResponsiveImages: boolean;
  hasAsyncScripts: boolean;
  hasHsts: boolean;
  hasCookieNotice: boolean;
  hasGdpr: boolean;
  hasPrivacyPolicy: boolean;
  metaTitle: string;
  metaDescription: string;
  copyright: string;
  developer: string;
  links: string[];
  ssl: boolean;
  signalCount: number;
}

export interface FullTechAnalysisResult {
  url: string;
  domain: string;
  status: string;
  ssl: boolean;
  platform: string | null;
  cms: string | null;
  server: string | null;
  hosting: string | null;
  cdn: string[];
  categories: TechDetectionCategories;
  seo: {
    title: string | null;
    description: string | null;
    hasStructuredData: boolean;
    hasOpenGraph: boolean;
    hasCanonical: boolean;
    hasSitemap: boolean;
    hasRobotsTxt: boolean;
    signals: string[];
  };
  mobile: {
    responsive: boolean;
    pwa: boolean;
    appStore: boolean;
    playStore: boolean;
  };
  performance: {
    grade: 'A' | 'B' | 'C';
    notes: string[];
  };
  compliance: {
    gdpr: boolean;
    cookieNotice: boolean;
    privacyPolicy: boolean;
    hsts: boolean;
  };
  metadata: {
    copyright: string | null;
    developer: string | null;
    externalLinks: string[];
  };
  summary: string;
  confidence: number;
  fetchFailed: boolean;
  signalCount: number;
}

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

function uniq(arr: string[]): string[] {
  return [...new Set(arr.filter(Boolean))];
}

export function normalizeUrl(raw: string): string {
  let u = raw.trim();
  if (!u.startsWith('http')) u = 'https://' + u;
  try {
    return new URL(u).href.replace(/\/$/, '');
  } catch {
    return u;
  }
}

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function createEmptyDetectionData(ssl = false): TechDetectionData {
  return {
    categories: {
      cms: [],
      frontend: [],
      backend: [],
      database: [],
      ecommerce: [],
      analytics: [],
      advertising: [],
      email: [],
      payment: [],
      security: [],
      social: [],
      tracking: [],
      frameworks: [],
      libraries: [],
      fonts: [],
      cdn: [],
      hosting: [],
      other: [],
    },
    server: '',
    platform: '',
    hasSitemap: false,
    hasRobotsTxt: false,
    hasStructuredData: false,
    hasOpenGraph: false,
    hasCanonical: false,
    responsive: false,
    pwa: false,
    appStore: false,
    playStore: false,
    hasPreload: false,
    hasLazyLoading: false,
    hasResponsiveImages: false,
    hasAsyncScripts: false,
    hasHsts: false,
    hasCookieNotice: false,
    hasGdpr: false,
    hasPrivacyPolicy: false,
    metaTitle: '',
    metaDescription: '',
    copyright: '',
    developer: '',
    links: [],
    ssl,
    signalCount: 0,
  };
}

/**
 * Detect technologies from HTTP response headers
 */
export function detectFromHeaders(
  headers: Record<string, string>,
  d: TechDetectionData
): void {
  const normalizedHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    normalizedHeaders[k.toLowerCase()] = v;
  }

  const server = normalizedHeaders['server'] ?? '';
  const powered = normalizedHeaders['x-powered-by'] ?? '';
  const cfray = normalizedHeaders['cf-ray'] ?? '';
  const xGen = normalizedHeaders['x-generator'] ?? '';
  const shopify = normalizedHeaders['x-shopify-stage'] ?? '';
  const hsts = normalizedHeaders['strict-transport-security'] ?? '';
  const cookies = (normalizedHeaders['set-cookie'] ?? '').toLowerCase();

  if (server) {
    d.server = server;
    d.signalCount++;
    const sl = server.toLowerCase();
    if (sl.includes('nginx')) { d.categories.hosting.push('Nginx'); d.signalCount++; }
    if (sl.includes('apache')) { d.categories.hosting.push('Apache'); d.signalCount++; }
    if (sl.includes('cloudflare')) { d.categories.cdn.push('Cloudflare'); d.signalCount++; }
    if (sl.includes('gunicorn')) { d.categories.backend.push('Python/Gunicorn'); d.signalCount++; }
    if (sl.includes('litespeed')) { d.categories.hosting.push('LiteSpeed'); d.signalCount++; }
    if (sl.includes('iis')) { d.categories.hosting.push('IIS'); d.categories.backend.push('ASP.NET'); d.signalCount++; }
    if (sl.includes('openresty')) { d.categories.hosting.push('OpenResty'); d.signalCount++; }
  }

  if (powered) {
    d.signalCount++;
    const pl = powered.toLowerCase();
    if (pl.includes('php')) d.categories.backend.push('PHP');
    if (pl.includes('asp.net')) d.categories.backend.push('ASP.NET');
    if (pl.includes('express')) d.categories.backend.push('Express.js');
    if (pl.includes('next')) d.categories.backend.push('Next.js');
    if (pl.includes('ruby')) d.categories.backend.push('Ruby');
    if (pl.includes('python')) d.categories.backend.push('Python');
    d.signalCount++;
  }

  if (cfray || normalizedHeaders['cf-cache-status'] !== undefined) {
    d.categories.cdn.push('Cloudflare');
    d.signalCount++;
  }

  if (shopify) {
    d.categories.cms.push('Shopify');
    d.platform = 'Shopify';
    d.signalCount++;
  }

  if (xGen) {
    d.signalCount++;
    const xl = xGen.toLowerCase();
    if (xl.includes('wordpress')) d.categories.cms.push('WordPress');
    if (xl.includes('drupal')) d.categories.cms.push('Drupal');
    if (xl.includes('joomla')) d.categories.cms.push('Joomla');
    if (xl.includes('ghost')) d.categories.cms.push('Ghost');
  }

  if (hsts) {
    d.hasHsts = true;
    d.signalCount++;
  }

  // Cookie-based CMS signals
  if (cookies.includes('wordpress_logged_in') || cookies.includes('wp_')) {
    d.categories.cms.push('WordPress');
    d.signalCount++;
  }
  if (cookies.includes('shopify_session') || cookies.includes('_shopify_')) {
    d.categories.cms.push('Shopify');
    d.signalCount++;
  }
  if (cookies.includes('wix_session') || cookies.includes('wix')) {
    d.categories.cms.push('Wix');
    d.signalCount++;
  }
  if (cookies.includes('squarespace')) {
    d.categories.cms.push('Squarespace');
    d.signalCount++;
  }
  if (cookies.includes('ghost')) {
    d.categories.cms.push('Ghost');
    d.signalCount++;
  }
}

/**
 * Detect technologies and site metadata from HTML source
 */
export function detectFromHtml(
  html: string,
  url: string,
  d: TechDetectionData
): void {
  const h = html;
  const lowHtml = html.toLowerCase();

  // ── Meta tags ─────────────────────────────────────────────────────────────
  const titleMatch = h.match(/<title[^>]*>([^<]{1,200})<\/title>/i);
  if (titleMatch) d.metaTitle = titleMatch[1].trim();
  const descMatch =
    h.match(/<meta[^>]+name\s*=\s*["']description["'][^>]+content\s*=\s*["']([^"']{1,300})["']/i) ??
    h.match(/<meta[^>]+content\s*=\s*["']([^"']{1,300})["'][^>]+name\s*=\s*["']description["']/i);
  if (descMatch) d.metaDescription = descMatch[1].trim();

  // ── Footer / metadata ──────────────────────────────────────────────────────
  const footerText = h.match(/<footer[^>]*>([\s\S]{1,5000})<\/footer>/i)?.[1] || h;

  const copyMatch = footerText.match(/(?:©|copyright|&copy;)\s*(?:\d{4})?\s*([^<>\n\r]{2,100})/i);
  if (copyMatch) {
    d.copyright = copyMatch[0].replace(/<[^>]*>/g, '').trim();
    d.signalCount++;
  }

  const devMatch = footerText.match(
    /(?:developed|designed|built|powered|maintained|made\s+with\s+.*?|crafted)\s+by\s+([^<>\n\r]{2,100})/i
  );
  if (devMatch) {
    d.developer = devMatch[0].replace(/<[^>]*>/g, '').trim();
    d.signalCount++;
  }

  // ── External links ─────────────────────────────────────────────────────────
  if (url) {
    const domain = extractDomain(url);
    const hrefs = h.match(/href=["'](https?:\/\/[^"']+)["']/gi);
    if (hrefs) {
      const external = hrefs
        .map((m) => m.match(/https?:\/\/[^"']+/)?.[0] || '')
        .filter((l) => l && !l.includes(domain))
        .map((l) => {
          try {
            return new URL(l).origin;
          } catch {
            return '';
          }
        })
        .filter(
          (l) =>
            l &&
            !l.includes('google.com') &&
            !l.includes('facebook.com') &&
            !l.includes('twitter.com') &&
            !l.includes('instagram.com') &&
            !l.includes('linkedin.com')
        )
        .filter((v, i, a) => a.indexOf(v) === i);

      d.links = external.slice(0, 15);
      if (d.links.length > 0) d.signalCount++;
    }
  }

  // ── SEO signals ────────────────────────────────────────────────────────────
  if (h.includes('application/ld+json')) { d.hasStructuredData = true; d.signalCount++; }
  if (h.includes('property="og:') || h.includes("property='og:")) { d.hasOpenGraph = true; d.signalCount++; }
  if (h.match(/<link[^>]+rel\s*=\s*["']canonical["']/i)) { d.hasCanonical = true; }

  // ── Mobile signals ─────────────────────────────────────────────────────────
  if (h.match(/<meta[^>]+name\s*=\s*["']viewport["']/i)) { d.responsive = true; d.signalCount++; }
  if (h.match(/<link[^>]+rel\s*=\s*["']manifest["']/i)) { d.pwa = true; d.signalCount++; }
  if (h.includes('apple-itunes-app')) { d.appStore = true; d.signalCount++; }
  if (h.includes('google-play-app')) { d.playStore = true; d.signalCount++; }

  // ── Performance signals ────────────────────────────────────────────────────
  if (h.match(/<link[^>]+rel\s*=\s*["']preload["']/i)) { d.hasPreload = true; d.signalCount++; }
  if (h.includes('loading="lazy"')) { d.hasLazyLoading = true; }
  if (h.includes('<picture') || h.includes('srcset=')) { d.hasResponsiveImages = true; }
  if (h.match(/\bdefer\b|\basync\b/i)) { d.hasAsyncScripts = true; }

  // ── Privacy / Compliance ───────────────────────────────────────────────────
  if (lowHtml.includes('cookie') && (lowHtml.includes('accept') || lowHtml.includes('consent') || lowHtml.includes('gdpr'))) {
    d.hasCookieNotice = true;
  }
  if (lowHtml.includes('gdpr') || lowHtml.includes('data protection') || lowHtml.includes('dsgvo')) {
    d.hasGdpr = true;
  }
  if (lowHtml.includes('/privacy') || lowHtml.includes('privacy-policy') || lowHtml.includes('privacypolicy')) {
    d.hasPrivacyPolicy = true;
  }

  // ── CMS / Platforms ────────────────────────────────────────────────────────
  if (
    lowHtml.includes('wp-content') ||
    lowHtml.includes('wp-includes') ||
    lowHtml.includes('wp-json') ||
    lowHtml.includes('/wp-')
  ) {
    d.categories.cms.push('WordPress');
    d.platform = 'WordPress';
    d.categories.backend.push('PHP');
    d.signalCount += 2;
  }
  if (
    lowHtml.includes('cdn.shopify.com') ||
    lowHtml.includes('myshopify') ||
    lowHtml.includes('shopify.theme') ||
    lowHtml.includes('shopifyanalytics') ||
    lowHtml.includes('shopify-checkout')
  ) {
    if (!d.categories.cms.includes('Shopify')) d.categories.cms.push('Shopify');
    d.platform = 'Shopify';
    d.signalCount += 2;
  }
  if (
    lowHtml.includes('static.parastorage.com') ||
    lowHtml.includes('wixsite.com') ||
    lowHtml.includes('wix.com/') ||
    lowHtml.includes('wix.com') ||
    lowHtml.includes('_wix_') ||
    lowHtml.includes('wix-image')
  ) {
    d.categories.cms.push('Wix');
    d.platform = 'Wix';
    d.signalCount += 2;
  }
  if (
    lowHtml.includes('squarespace.com') ||
    lowHtml.includes('static1.squarespace') ||
    h.includes('Squarespace')
  ) {
    d.categories.cms.push('Squarespace');
    d.platform = 'Squarespace';
    d.signalCount += 2;
  }
  if (
    lowHtml.includes('webflow.com') ||
    lowHtml.includes('data-wf-page') ||
    lowHtml.includes('data-wf-site')
  ) {
    d.categories.cms.push('Webflow');
    d.platform = 'Webflow';
    d.signalCount += 2;
  }
  if (
    lowHtml.includes('data-drupal') ||
    h.includes('Drupal.settings') ||
    lowHtml.includes('/modules/drupal') ||
    lowHtml.includes('drupal.org') ||
    lowHtml.includes('drupal.min.js')
  ) {
    d.categories.cms.push('Drupal');
    d.platform = 'Drupal';
    d.categories.backend.push('PHP');
    d.signalCount += 2;
  }
  if (
    h.includes('Joomla!') ||
    lowHtml.includes('joomla.org') ||
    lowHtml.includes('/components/com_') ||
    lowHtml.includes('/media/system/js/')
  ) {
    d.categories.cms.push('Joomla');
    d.platform = 'Joomla';
    d.categories.backend.push('PHP');
    d.signalCount += 2;
  }
  if (
    lowHtml.includes('ghost.org') ||
    lowHtml.includes('content.ghost.io') ||
    lowHtml.includes('ghost-theme')
  ) {
    d.categories.cms.push('Ghost');
    d.platform = 'Ghost';
    d.signalCount += 2;
  }
  if (lowHtml.includes('sites.google.com')) {
    d.categories.cms.push('Google Sites');
    d.platform = 'Google Sites';
    d.signalCount++;
  }
  if (lowHtml.includes('hubspot.com') && (lowHtml.includes('/hs/') || lowHtml.includes('hs-scripts'))) {
    d.categories.cms.push('HubSpot CMS');
    d.signalCount++;
  }

  // ── Frontend Frameworks ────────────────────────────────────────────────────
  if (
    h.includes('__NEXT_DATA__') ||
    lowHtml.includes('_next/static') ||
    lowHtml.includes('next/static') ||
    lowHtml.includes('__next') ||
    lowHtml.includes('next/dist/')
  ) {
    d.categories.frameworks.push('Next.js');
    d.signalCount += 2;
  }
  if (lowHtml.includes('__nuxt') || lowHtml.includes('_nuxt/') || lowHtml.includes('nuxt.config')) {
    d.categories.frameworks.push('Nuxt.js');
    d.signalCount += 2;
  }
  if (
    lowHtml.includes('ng-version') ||
    lowHtml.includes('angular.min.js') ||
    lowHtml.includes('angular.js') ||
    lowHtml.match(/ng-[a-z]+=["']/)
  ) {
    d.categories.frameworks.push('Angular');
    d.signalCount += 2;
  }
  if (
    h.includes('data-reactroot') ||
    lowHtml.includes('react.development.js') ||
    lowHtml.includes('react.production.min.js') ||
    lowHtml.includes('react.production') ||
    lowHtml.includes('react-dom') ||
    h.includes('_reactRootContainer')
  ) {
    d.categories.frameworks.push('React');
    d.signalCount += 2;
  }
  if (
    h.includes('__vue__') ||
    lowHtml.includes('vue.min.js') ||
    lowHtml.includes('vue.runtime') ||
    lowHtml.includes('vue.js') ||
    lowHtml.includes('vue@') ||
    h.includes('data-v-')
  ) {
    d.categories.frameworks.push('Vue.js');
    d.signalCount += 2;
  }
  if (lowHtml.includes('ember.min.js') || h.includes('Ember.VERSION') || lowHtml.includes('ember-application')) {
    d.categories.frameworks.push('Ember.js');
    d.signalCount++;
  }
  if (h.includes('Svelte') || lowHtml.includes('__svelte') || lowHtml.includes('svelte-kit')) {
    d.categories.frameworks.push('Svelte');
    d.signalCount++;
  }
  if (h.includes('__GATSBY') || lowHtml.includes('gatsby-') || lowHtml.includes('gatsby')) {
    d.categories.frameworks.push('Gatsby');
    d.signalCount++;
  }
  if (lowHtml.includes('astro-island') || lowHtml.includes('astro:') || lowHtml.includes('/astro/')) {
    d.categories.frameworks.push('Astro');
    d.signalCount++;
  }

  // ── Libraries ──────────────────────────────────────────────────────────────
  if (lowHtml.includes('elementor')) {
    d.categories.libraries.push('Elementor');
    d.signalCount++;
  }
  if (
    lowHtml.includes('jquery.min.js') ||
    lowHtml.includes('jquery.js') ||
    h.includes('jQuery v') ||
    lowHtml.includes('/jquery/')
  ) {
    d.categories.libraries.push('jQuery');
    d.signalCount++;
  }
  if (
    lowHtml.includes('bootstrap.min.css') ||
    lowHtml.includes('bootstrap.bundle') ||
    lowHtml.includes('bootstrap.css')
  ) {
    d.categories.libraries.push('Bootstrap');
    d.signalCount++;
  }
  if (
    lowHtml.includes('tailwindcss') ||
    lowHtml.includes('tailwind.min.css') ||
    h.match(/class\s*=\s*["'][^"']*\b(tw-|sm:|md:|lg:|xl:)/)
  ) {
    d.categories.libraries.push('Tailwind CSS');
    d.signalCount++;
  }
  if (lowHtml.includes('lodash.min.js') || lowHtml.includes('lodash.js')) {
    d.categories.libraries.push('Lodash');
    d.signalCount++;
  }
  if (lowHtml.includes('moment.min.js') || lowHtml.includes('moment.js')) {
    d.categories.libraries.push('Moment.js');
  }
  if (lowHtml.includes('gsap') || h.includes('TweenMax') || h.includes('TweenLite')) {
    d.categories.libraries.push('GSAP');
    d.signalCount++;
  }
  if (lowHtml.includes('swiper') || h.includes('Swiper')) {
    d.categories.libraries.push('Swiper');
  }
  if (lowHtml.includes('chart.js') || lowHtml.includes('chartjs')) {
    d.categories.libraries.push('Chart.js');
  }
  if (lowHtml.includes('three.js') || h.includes('THREE.')) {
    d.categories.libraries.push('Three.js');
  }

  // ── Analytics ──────────────────────────────────────────────────────────────
  if (
    lowHtml.includes('google-analytics.com/analytics.js') ||
    lowHtml.includes('gtag/js?id=g-') ||
    lowHtml.includes('gtag/js?id=ua-') ||
    lowHtml.includes("ga('create'")
  ) {
    d.categories.analytics.push('Google Analytics');
    d.signalCount++;
  }
  if (
    lowHtml.includes('googletagmanager.com/gtm.js') ||
    h.includes('GTM-') ||
    lowHtml.includes('googletagmanager.com/ns.html')
  ) {
    d.categories.analytics.push('Google Tag Manager');
    d.signalCount++;
  }
  if (lowHtml.includes('static.hotjar.com') || lowHtml.includes('hotjar')) {
    d.categories.analytics.push('Hotjar');
    d.signalCount++;
  }
  if (lowHtml.includes('cdn.segment.com') || lowHtml.includes('segment.io')) {
    d.categories.analytics.push('Segment');
    d.signalCount++;
  }
  if (lowHtml.includes('mixpanel.com/lib') || lowHtml.includes('mixpanel')) {
    d.categories.analytics.push('Mixpanel');
    d.signalCount++;
  }
  if (
    lowHtml.includes('clarity.ms') ||
    lowHtml.includes('sc-static.net/s/clarity') ||
    lowHtml.includes('clarity.ms/tag/')
  ) {
    d.categories.analytics.push('Microsoft Clarity');
    d.signalCount++;
  }
  if (lowHtml.includes('plausible.io') || lowHtml.includes('plausible')) {
    d.categories.analytics.push('Plausible');
    d.signalCount++;
  }
  if (lowHtml.includes('heap.io') || lowHtml.includes('heapanalytics')) {
    d.categories.analytics.push('Heap');
    d.signalCount++;
  }
  if (lowHtml.includes('fullstory.com') || h.includes('FS.identify')) {
    d.categories.analytics.push('FullStory');
    d.signalCount++;
  }
  if (lowHtml.includes('amplitude.com') || h.includes('amplitude.getInstance')) {
    d.categories.analytics.push('Amplitude');
    d.signalCount++;
  }
  if (lowHtml.includes('posthog.com') || lowHtml.includes('posthog-js')) {
    d.categories.analytics.push('PostHog');
    d.signalCount++;
  }

  // ── Advertising ────────────────────────────────────────────────────────────
  if (
    lowHtml.includes('googleadservices.com') ||
    lowHtml.includes('googlesyndication.com') ||
    lowHtml.includes('adwords') ||
    lowHtml.includes('gtag/js?id=aw-')
  ) {
    d.categories.advertising.push('Google Ads');
    d.signalCount++;
  }
  if (lowHtml.includes('connect.facebook.net') && lowHtml.includes('fbevents.js')) {
    d.categories.advertising.push('Meta Pixel');
    d.signalCount++;
  }
  if (
    lowHtml.includes('ads.twitter.com') ||
    lowHtml.includes('static.ads-twitter.com') ||
    lowHtml.includes('t.co/i/adsct')
  ) {
    d.categories.advertising.push('Twitter/X Ads');
    d.signalCount++;
  }
  if (lowHtml.includes('snap.licdn.com') || (lowHtml.includes('linkedin') && lowHtml.includes('insight'))) {
    d.categories.advertising.push('LinkedIn Insight');
    d.signalCount++;
  }
  if (lowHtml.includes('sc-static.net') || lowHtml.includes('snaptr(')) {
    d.categories.advertising.push('Snapchat Pixel');
    d.signalCount++;
  }
  if (h.includes('TikTok') || lowHtml.includes('tiktok.com/i18n/pixel')) {
    d.categories.advertising.push('TikTok Pixel');
    d.signalCount++;
  }

  // ── Payment ────────────────────────────────────────────────────────────────
  if (lowHtml.includes('js.stripe.com')) { d.categories.payment.push('Stripe'); d.signalCount++; }
  if (lowHtml.includes('js.braintreegateway.com') || lowHtml.includes('braintree')) {
    d.categories.payment.push('Braintree');
    d.signalCount++;
  }
  if (lowHtml.includes('paypal.com/sdk/js') || lowHtml.includes('paypalobjects.com')) {
    d.categories.payment.push('PayPal');
    d.signalCount++;
  }
  if (lowHtml.includes('checkout.razorpay.com')) { d.categories.payment.push('Razorpay'); d.signalCount++; }
  if (lowHtml.includes('api.cashfree.com') || lowHtml.includes('cashfree')) {
    d.categories.payment.push('Cashfree');
    d.signalCount++;
  }
  if (lowHtml.includes('payu.in') || lowHtml.includes('payu.com')) { d.categories.payment.push('PayU'); d.signalCount++; }
  if (lowHtml.includes('square.com') || lowHtml.includes('squareup.com/tools/')) {
    d.categories.payment.push('Square');
    d.signalCount++;
  }
  if (lowHtml.includes('klarna')) { d.categories.payment.push('Klarna'); d.signalCount++; }

  // ── eCommerce ──────────────────────────────────────────────────────────────
  if (
    lowHtml.includes('woocommerce') ||
    lowHtml.includes('wc-ajax') ||
    lowHtml.includes('woocommerce_session')
  ) {
    d.categories.ecommerce.push('WooCommerce');
    d.signalCount++;
  }
  if (lowHtml.includes('bigcommerce.com') || lowHtml.includes('bigcommerce')) {
    d.categories.ecommerce.push('BigCommerce');
    d.signalCount++;
  }
  if (lowHtml.includes('magento') || h.includes('Mage.') || lowHtml.includes('mage/')) {
    d.categories.ecommerce.push('Magento');
    d.signalCount++;
  }
  if (lowHtml.includes('opencart')) { d.categories.ecommerce.push('OpenCart'); d.signalCount++; }
  if (lowHtml.includes('prestashop')) { d.categories.ecommerce.push('PrestaShop'); d.signalCount++; }
  if (lowHtml.includes('ecwid')) { d.categories.ecommerce.push('Ecwid'); d.signalCount++; }

  // ── CDN / Hosting ──────────────────────────────────────────────────────────
  if (lowHtml.includes('cloudflare.com') || lowHtml.includes('cdnjs.cloudflare.com')) {
    d.categories.cdn.push('Cloudflare');
    d.signalCount++;
  }
  if (lowHtml.includes('fastly.net')) { d.categories.cdn.push('Fastly'); d.signalCount++; }
  if (lowHtml.includes('akamaized.net') || lowHtml.includes('akamai')) {
    d.categories.cdn.push('Akamai');
    d.signalCount++;
  }
  if (lowHtml.includes('cloudfront.net')) { d.categories.cdn.push('AWS CloudFront'); d.signalCount++; }
  if (lowHtml.includes('cdn.jsdelivr.net')) { d.categories.cdn.push('jsDelivr'); }
  if (lowHtml.includes('unpkg.com')) { d.categories.cdn.push('unpkg'); }
  if (lowHtml.includes('vercel') || (url && url.includes('vercel.app'))) {
    d.categories.hosting.push('Vercel');
    d.signalCount++;
  }
  if (lowHtml.includes('netlify') || (url && url.includes('netlify.app'))) {
    d.categories.hosting.push('Netlify');
    d.signalCount++;
  }
  if (lowHtml.includes('firebase') || lowHtml.includes('firebaseapp.com') || (url && url.includes('web.app'))) {
    d.categories.hosting.push('Firebase');
    d.signalCount++;
  }
  if (lowHtml.includes('amazonaws.com') || lowHtml.includes('s3.') || lowHtml.includes('elasticbeanstalk')) {
    d.categories.hosting.push('AWS');
    d.signalCount++;
  }
  if (lowHtml.includes('digitalocean') || lowHtml.includes('do-spaces')) {
    d.categories.hosting.push('DigitalOcean');
    d.signalCount++;
  }

  // ── Security ───────────────────────────────────────────────────────────────
  if (
    lowHtml.includes('recaptcha/api.js') ||
    lowHtml.includes('g-recaptcha') ||
    lowHtml.includes('recaptcha.net')
  ) {
    d.categories.security.push('Google reCAPTCHA');
    d.signalCount++;
  }
  if (lowHtml.includes('hcaptcha.com') || lowHtml.includes('h-captcha')) {
    d.categories.security.push('hCaptcha');
    d.signalCount++;
  }
  if (lowHtml.includes('turnstile') || lowHtml.includes('challenges.cloudflare.com')) {
    d.categories.security.push('Cloudflare Turnstile');
    d.signalCount++;
  }
  if (lowHtml.includes('sucuri') || lowHtml.includes('sitelock')) {
    d.categories.security.push('Security Scanner');
    d.signalCount++;
  }

  // ── Email / Chat / CRM ─────────────────────────────────────────────────────
  if (lowHtml.includes('js.hs-scripts.com') || lowHtml.includes('js.hubspot.com') || lowHtml.includes('hbspt.')) {
    d.categories.email.push('HubSpot');
    d.signalCount++;
  }
  if (lowHtml.includes('go.crisp.chat') || lowHtml.includes('client.crisp.chat') || lowHtml.includes('js-cdn.music.com')) {
    d.categories.email.push('Crisp');
    d.signalCount++;
  }
  if (lowHtml.includes('cdn.jsdelivr.net/npm/@widgetbot')) {
    d.categories.email.push('WidgetBot');
    d.signalCount++;
  }
  if (lowHtml.includes('static.zdassets.com') || lowHtml.includes('zendesk')) {
    d.categories.email.push('Zendesk');
    d.signalCount++;
  }
  if (lowHtml.includes('widget.intercom.io') || lowHtml.includes('intercom')) {
    d.categories.email.push('Intercom');
    d.signalCount++;
  }
  if (lowHtml.includes('js.pusher.com') || lowHtml.includes('pusher-js')) {
    d.categories.email.push('Pusher');
    d.signalCount++;
  }
  if (lowHtml.includes('tawk.to') || lowHtml.includes('tawk_')) {
    d.categories.email.push('Tawk.to');
    d.signalCount++;
  }
  if (lowHtml.includes('drift.com') || lowHtml.includes('drift.js')) {
    d.categories.email.push('Drift');
    d.signalCount++;
  }
  if (lowHtml.includes('freshdesk') || lowHtml.includes('freshchat') || lowHtml.includes('freshworks')) {
    d.categories.email.push('Freshdesk/Freshchat');
    d.signalCount++;
  }
  if (lowHtml.includes('mc.us') || lowHtml.includes('mailchimp') || lowHtml.includes('list-manage.com')) {
    d.categories.email.push('Mailchimp');
    d.signalCount++;
  }
  if (lowHtml.includes('convertkit') || lowHtml.includes('ck.js')) {
    d.categories.email.push('ConvertKit');
    d.signalCount++;
  }

  // ── Fonts ──────────────────────────────────────────────────────────────────
  if (lowHtml.includes('fonts.googleapis.com') || lowHtml.includes('fonts.gstatic.com')) {
    d.categories.fonts.push('Google Fonts');
    d.signalCount++;
  }
  if (lowHtml.includes('use.typekit.net') || lowHtml.includes('typekit')) {
    d.categories.fonts.push('Adobe Fonts');
    d.signalCount++;
  }
  if (lowHtml.includes('fonts.bunny.net')) {
    d.categories.fonts.push('Bunny Fonts');
    d.signalCount++;
  }
  if (
    lowHtml.includes('use.fontawesome.com') ||
    lowHtml.includes('fontawesome') ||
    lowHtml.includes('font-awesome')
  ) {
    d.categories.fonts.push('Font Awesome');
    d.signalCount++;
  }
  if (lowHtml.includes('kit.fontawesome.com')) {
    d.categories.fonts.push('Font Awesome Kit');
    d.signalCount++;
  }

  // ── Backend / Database ─────────────────────────────────────────────────────
  if (lowHtml.includes('firebase') || lowHtml.includes('firestore')) {
    d.categories.database.push('Firebase / Firestore');
    d.signalCount++;
  }
  if (lowHtml.includes('supabase') || lowHtml.includes('supabase.io')) {
    d.categories.database.push('Supabase');
    d.signalCount++;
  }
  if (lowHtml.includes('mongodb') || lowHtml.includes('mongoose')) {
    d.categories.database.push('MongoDB');
  }
  if (lowHtml.includes('graphql') || lowHtml.includes('/graphql')) {
    d.categories.backend.push('GraphQL');
    d.signalCount++;
  }
  if (lowHtml.includes('laravel') || lowHtml.includes('__laravel')) {
    d.categories.backend.push('Laravel');
    d.signalCount++;
  }
  if (lowHtml.includes('rails') || lowHtml.includes('authenticity_token')) {
    d.categories.backend.push('Ruby on Rails');
    d.signalCount++;
  }
  if (lowHtml.includes('django') || lowHtml.includes('csrfmiddlewaretoken')) {
    d.categories.backend.push('Django');
    d.signalCount++;
  }
  if (lowHtml.includes('flask') || lowHtml.includes('jinja2')) {
    d.categories.backend.push('Flask');
    d.signalCount++;
  }
  if (lowHtml.includes('.php')) {
    d.categories.backend.push('PHP');
  }
}

/**
 * Deduplicate all category arrays in detection data
 */
function deduplicateCategories(d: TechDetectionData): void {
  d.categories.cms = uniq(d.categories.cms);
  d.categories.frontend = uniq(d.categories.frontend);
  d.categories.backend = uniq(d.categories.backend);
  d.categories.database = uniq(d.categories.database);
  d.categories.ecommerce = uniq(d.categories.ecommerce);
  d.categories.analytics = uniq(d.categories.analytics);
  d.categories.advertising = uniq(d.categories.advertising);
  d.categories.email = uniq(d.categories.email);
  d.categories.payment = uniq(d.categories.payment);
  d.categories.security = uniq(d.categories.security);
  d.categories.social = uniq(d.categories.social);
  d.categories.tracking = uniq(d.categories.tracking);
  d.categories.frameworks = uniq(d.categories.frameworks);
  d.categories.libraries = uniq(d.categories.libraries);
  d.categories.fonts = uniq(d.categories.fonts);
  d.categories.cdn = uniq(d.categories.cdn);
  d.categories.hosting = uniq(d.categories.hosting);
  d.categories.other = uniq(d.categories.other);

  if (!d.platform) {
    if (d.categories.cms.length > 0) {
      d.platform = d.categories.cms[0];
    } else if (d.categories.frameworks.length > 0) {
      d.platform = d.categories.frameworks[0];
    }
  }
}

/**
 * Collect all detected tech names across all categories into a deduplicated list
 */
function extractAllTechnologies(categories: TechDetectionCategories): string[] {
  const all: string[] = [
    ...categories.cms,
    ...categories.frameworks,
    ...categories.libraries,
    ...categories.frontend,
    ...categories.backend,
    ...categories.ecommerce,
    ...categories.analytics,
    ...categories.advertising,
    ...categories.payment,
    ...categories.database,
    ...categories.security,
    ...categories.email,
    ...categories.cdn,
    ...categories.hosting,
    ...categories.fonts,
    ...categories.social,
    ...categories.tracking,
    ...categories.other,
  ];
  return uniq(all);
}

/**
 * Canonical Technology Detector Core:
 * Takes HTML and optional headers/URL, runs all detection rules,
 * and returns the categorized result plus a flattened list of technologies.
 */
export function detectTechnologies(
  html: string,
  options?: { headers?: Record<string, string>; url?: string }
): {
  technologies: string[];
  categories: TechDetectionCategories;
  platform: string | null;
  signalCount: number;
  data: TechDetectionData;
} {
  const d = createEmptyDetectionData(options?.url?.startsWith('https://') ?? false);

  if (options?.headers) {
    detectFromHeaders(options.headers, d);
  }

  if (html) {
    detectFromHtml(html, options?.url ?? '', d);
  }

  deduplicateCategories(d);
  const technologies = extractAllTechnologies(d.categories);

  return {
    technologies,
    categories: d.categories,
    platform: d.platform || null,
    signalCount: d.signalCount,
    data: d,
  };
}

/**
 * Backward-compatible canonical function:
 * Preserves the exact signature expected by PlaywrightAnalyzer and other services:
 * detectTechStack(html: string): string[]
 * 
 * Returns an array of detected technology names (e.g. ['WordPress', 'Elementor', 'Tailwind CSS']),
 * falling back to ['Static HTML/Other'] when no technologies are found.
 */
export function detectTechStack(
  html: string,
  headers?: Record<string, string>
): string[] {
  const { technologies } = detectTechnologies(html, { headers });
  return technologies.length > 0 ? technologies : ['Static HTML/Other'];
}

// ─── Website Fetching & Comprehensive Audit Helpers ──────────────────────────

async function safeFetch(
  url: string,
  timeoutMs = 12000
): Promise<{ ok: boolean; status: number; headers: Record<string, string>; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
      redirect: 'follow',
    });
    clearTimeout(timer);
    const headers: Record<string, string> = {};
    res.headers.forEach((v, k) => {
      headers[k.toLowerCase()] = v;
    });
    const text = await res.text().catch(() => '');
    return { ok: res.ok, status: res.status, headers, text };
  } catch {
    clearTimeout(timer);
    return { ok: false, status: 0, headers: {}, text: '' };
  }
}

function calcConfidence(signalCount: number, fetchFailed: boolean): number {
  if (fetchFailed || signalCount === 0) return 10;
  if (signalCount <= 3) return 40;
  if (signalCount <= 8) return 65;
  if (signalCount <= 15) return 80;
  return Math.min(95, 85 + Math.floor((signalCount - 16) / 3));
}

function calcGrade(d: TechDetectionData): 'A' | 'B' | 'C' {
  if (d.hasPreload && d.hasAsyncScripts && d.hasLazyLoading) return 'A';
  if (!d.hasAsyncScripts && d.categories.libraries.length > 3) return 'C';
  return 'B';
}

function buildSummary(d: TechDetectionData, domain: string, businessName?: string): string {
  const subject = businessName || domain;
  const parts: string[] = [`${subject} is`];
  if (d.platform) parts.push(`running on ${d.platform}`);
  if (d.categories.frameworks.length) parts.push(`built with ${d.categories.frameworks.slice(0, 2).join(' & ')}`);
  if (d.categories.backend.length) parts.push(`powered by ${d.categories.backend.slice(0, 2).join(' / ')}`);
  if (d.categories.analytics.length) parts.push(`tracked via ${d.categories.analytics.slice(0, 2).join(' and ')}`);
  if (d.categories.cdn.length) parts.push(`served through ${d.categories.cdn.slice(0, 2).join(' / ')}`);
  if (parts.length === 1) return `${subject}: limited signals detected — site may block automated access.`;
  return parts.join(', ') + '.';
}

/**
 * Full-stack website audit:
 * Performs live HTTP fetch, robots.txt, sitemap inspection, and comprehensive
 * header + DOM pattern detection.
 */
export async function analyzeWebsiteTech(
  rawUrl: string,
  businessName?: string
): Promise<FullTechAnalysisResult> {
  const url = normalizeUrl(rawUrl);
  const domain = extractDomain(url);
  const ssl = url.startsWith('https://');

  const [mainResult, robotsResult, sitemapResult] = await Promise.all([
    safeFetch(url),
    safeFetch(`${url}/robots.txt`, 6000),
    safeFetch(`${url}/sitemap.xml`, 6000).then((r) => ({ ok: r.ok && r.status === 200 })),
  ]);

  const fetchFailed = !mainResult.ok && mainResult.status === 0;

  const detection = detectTechnologies(mainResult.text, {
    headers: mainResult.headers,
    url,
  });

  const d = detection.data;
  d.hasRobotsTxt = robotsResult.ok && robotsResult.status === 200;
  d.hasSitemap = sitemapResult.ok;
  d.ssl = ssl;

  if (!fetchFailed) {
    d.signalCount++; // fetch success
  }

  const seoSignals: string[] = [];
  if (d.hasStructuredData) seoSignals.push('Structured Data');
  if (d.hasOpenGraph) seoSignals.push('Open Graph');
  if (d.hasCanonical) seoSignals.push('Canonical URL');
  if (d.hasSitemap) seoSignals.push('XML Sitemap');
  if (d.hasRobotsTxt) seoSignals.push('Robots.txt');

  const perfNotes: string[] = [];
  if (d.hasPreload) perfNotes.push('Uses resource preloading');
  if (d.hasAsyncScripts) perfNotes.push('Async/defer scripts');
  if (d.hasLazyLoading) perfNotes.push('Lazy loaded images');
  if (d.hasResponsiveImages) perfNotes.push('Responsive images (srcset/picture)');
  if (!d.hasAsyncScripts) perfNotes.push('Blocking scripts detected');

  const confidence = calcConfidence(d.signalCount, fetchFailed);
  const grade = calcGrade(d);
  const summary = buildSummary(d, domain, businessName);

  return {
    url,
    domain,
    status: fetchFailed ? 'unreachable' : mainResult.status === 200 ? 'active' : `HTTP ${mainResult.status}`,
    ssl,
    platform: d.platform || null,
    cms: d.categories.cms[0] || null,
    server: d.server || null,
    hosting: d.categories.hosting[0] || null,
    cdn: d.categories.cdn,
    categories: d.categories,
    seo: {
      title: d.metaTitle || null,
      description: d.metaDescription || null,
      hasStructuredData: d.hasStructuredData,
      hasOpenGraph: d.hasOpenGraph,
      hasCanonical: d.hasCanonical,
      hasSitemap: d.hasSitemap,
      hasRobotsTxt: d.hasRobotsTxt,
      signals: seoSignals,
    },
    mobile: {
      responsive: d.responsive,
      pwa: d.pwa,
      appStore: d.appStore,
      playStore: d.playStore,
    },
    performance: {
      grade,
      notes: perfNotes,
    },
    compliance: {
      gdpr: d.hasGdpr,
      cookieNotice: d.hasCookieNotice,
      privacyPolicy: d.hasPrivacyPolicy,
      hsts: d.hasHsts,
    },
    metadata: {
      copyright: d.copyright || null,
      developer: d.developer || null,
      externalLinks: d.links,
    },
    summary,
    confidence,
    fetchFailed,
    signalCount: d.signalCount,
  };
}
