import { NextRequest, NextResponse } from 'next/server';

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';

// ─── helpers ─────────────────────────────────────────────────────────────────

function normalizeUrl(raw: string): string {
  let u = raw.trim();
  if (!u.startsWith('http')) u = 'https://' + u;
  try { return new URL(u).href.replace(/\/$/, ''); } catch { return u; }
}

function extractDomain(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
}

function uniq(arr: string[]): string[] {
  return [...new Set(arr.filter(Boolean))];
}

async function safeFetch(url: string, timeoutMs = 12000): Promise<{ ok: boolean; status: number; headers: Record<string, string>; text: string }> {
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
    res.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
    const text = await res.text().catch(() => '');
    return { ok: res.ok, status: res.status, headers, text };
  } catch {
    clearTimeout(timer);
    return { ok: false, status: 0, headers: {}, text: '' };
  }
}

// ─── detection engine ─────────────────────────────────────────────────────────

interface Detected {
  cms: string[];
  frontend: string[];
  backend: string[];
  database: string[];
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

function detectFromHeaders(headers: Record<string, string>, d: Detected) {
  const server = headers['server'] ?? '';
  const powered = headers['x-powered-by'] ?? '';
  const cfray = headers['cf-ray'] ?? '';
  const xGen = headers['x-generator'] ?? '';
  const shopify = headers['x-shopify-stage'] ?? '';
  const hsts = headers['strict-transport-security'] ?? '';
  const cookies = (headers['set-cookie'] ?? '').toLowerCase();

  if (server) {
    d.server = server;
    d.signalCount++;
    const sl = server.toLowerCase();
    if (sl.includes('nginx')) { d.hosting.push('Nginx'); d.signalCount++; }
    if (sl.includes('apache')) { d.hosting.push('Apache'); d.signalCount++; }
    if (sl.includes('cloudflare')) { d.cdn.push('Cloudflare'); d.signalCount++; }
    if (sl.includes('gunicorn')) { d.backend.push('Python/Gunicorn'); d.signalCount++; }
    if (sl.includes('litespeed')) { d.hosting.push('LiteSpeed'); d.signalCount++; }
    if (sl.includes('iis')) { d.hosting.push('IIS'); d.backend.push('ASP.NET'); d.signalCount++; }
    if (sl.includes('openresty')) { d.hosting.push('OpenResty'); d.signalCount++; }
  }

  if (powered) {
    d.signalCount++;
    const pl = powered.toLowerCase();
    if (pl.includes('php')) d.backend.push('PHP');
    if (pl.includes('asp.net')) d.backend.push('ASP.NET');
    if (pl.includes('express')) d.backend.push('Express.js');
    if (pl.includes('next')) d.backend.push('Next.js');
    if (pl.includes('ruby')) d.backend.push('Ruby');
    if (pl.includes('python')) d.backend.push('Python');
    d.signalCount++;
  }

  if (cfray || headers['cf-cache-status'] !== undefined) {
    d.cdn.push('Cloudflare'); d.signalCount++;
  }

  if (shopify) { d.cms.push('Shopify'); d.platform = 'Shopify'; d.signalCount++; }

  if (xGen) {
    d.signalCount++;
    const xl = xGen.toLowerCase();
    if (xl.includes('wordpress')) d.cms.push('WordPress');
    if (xl.includes('drupal')) d.cms.push('Drupal');
    if (xl.includes('joomla')) d.cms.push('Joomla');
    if (xl.includes('ghost')) d.cms.push('Ghost');
  }

  if (hsts) { d.hasHsts = true; d.signalCount++; }

  // Cookie-based CMS signals
  if (cookies.includes('wordpress_logged_in') || cookies.includes('wp_')) { d.cms.push('WordPress'); d.signalCount++; }
  if (cookies.includes('shopify_session') || cookies.includes('_shopify_')) { d.cms.push('Shopify'); d.signalCount++; }
  if (cookies.includes('wix_session') || cookies.includes('wix')) { d.cms.push('Wix'); d.signalCount++; }
  if (cookies.includes('squarespace')) { d.cms.push('Squarespace'); d.signalCount++; }
  if (cookies.includes('ghost')) { d.cms.push('Ghost'); d.signalCount++; }
}

function detectFromHtml(html: string, url: string, d: Detected) {
  const h = html; // full body

  // ── meta ────────────────────────────────────────────────────────────────────
  const titleMatch = h.match(/<title[^>]*>([^<]{1,200})<\/title>/i);
  if (titleMatch) d.metaTitle = titleMatch[1].trim();
  const descMatch = h.match(/<meta[^>]+name\s*=\s*["']description["'][^>]+content\s*=\s*["']([^"']{1,300})["']/i)
    ?? h.match(/<meta[^>]+content\s*=\s*["']([^"']{1,300})["'][^>]+name\s*=\s*["']description["']/i);
  if (descMatch) d.metaDescription = descMatch[1].trim();

  // ── footer / metadata ───────────────────────────────────────────────────────
  const footerText = h.match(/<footer[^>]*>([\s\S]{1,5000})<\/footer>/i)?.[1] || h;
  
  // Copyright match: © 2023 Company Name or Copyright 2024
  const copyMatch = footerText.match(/(?:©|copyright|&copy;)\s*(?:\d{4})?\s*([^<>\n\r]{2,100})/i);
  if (copyMatch) {
    d.copyright = copyMatch[0].replace(/<[^>]*>/g, '').trim();
    d.signalCount++;
  }

  // Developer/Credits match: Developed by, Designed by, Built by, Powered by, Made with heart by
  const devMatch = footerText.match(/(?:developed|designed|built|powered|maintained|made\s+with\s+.*?|crafted)\s+by\s+([^<>\n\r]{2,100})/i);
  if (devMatch) {
    // Remove HTML tags and emojis from the captured name to keep it clean
    d.developer = devMatch[0].replace(/<[^>]*>/g, '').trim();
    d.signalCount++;
  }

  // ── external links ──────────────────────────────────────────────────────────
  const domain = extractDomain(url);
  const hrefs = h.match(/href=["'](https?:\/\/[^"']+)["']/gi);
  if (hrefs) {
    const external = hrefs
      .map(m => m.match(/https?:\/\/[^"']+/)?.[0] || '')
      .filter(l => l && !l.includes(domain))
      .map(l => {
        try { return new URL(l).origin; } catch { return ''; }
      })
      .filter(l => l && !l.includes('google.com') && !l.includes('facebook.com') && !l.includes('twitter.com') && !l.includes('instagram.com') && !l.includes('linkedin.com'))
      .filter((v, i, a) => a.indexOf(v) === i); // unique

    d.links = external.slice(0, 15);
    if (d.links.length > 0) d.signalCount++;
  }

  // ── SEO signals ──────────────────────────────────────────────────────────────
  if (h.includes('application/ld+json')) { d.hasStructuredData = true; d.signalCount++; }
  if (h.includes('property="og:') || h.includes("property='og:")) { d.hasOpenGraph = true; d.signalCount++; }
  if (h.match(/<link[^>]+rel\s*=\s*["']canonical["']/i)) { d.hasCanonical = true; }

  // ── mobile ───────────────────────────────────────────────────────────────────
  if (h.match(/<meta[^>]+name\s*=\s*["']viewport["']/i)) { d.responsive = true; d.signalCount++; }
  if (h.match(/<link[^>]+rel\s*=\s*["']manifest["']/i)) { d.pwa = true; d.signalCount++; }
  if (h.includes('apple-itunes-app')) { d.appStore = true; d.signalCount++; }
  if (h.includes('google-play-app')) { d.playStore = true; d.signalCount++; }

  // ── performance hints ────────────────────────────────────────────────────────
  if (h.match(/<link[^>]+rel\s*=\s*["']preload["']/i)) { d.hasPreload = true; d.signalCount++; }
  if (h.includes('loading="lazy"')) { d.hasLazyLoading = true; }
  if (h.includes('<picture') || h.includes('srcset=')) { d.hasResponsiveImages = true; }
  if (h.match(/\bdefer\b|\basync\b/i)) { d.hasAsyncScripts = true; }

  // ── privacy / compliance ─────────────────────────────────────────────────────
  const hl = h.toLowerCase();
  if (hl.includes('cookie') && (hl.includes('accept') || hl.includes('consent') || hl.includes('gdpr'))) { d.hasCookieNotice = true; }
  if (hl.includes('gdpr') || hl.includes('data protection') || hl.includes('dsgvo')) { d.hasGdpr = true; }
  if (hl.includes('/privacy') || hl.includes('privacy-policy') || hl.includes('privacypolicy')) { d.hasPrivacyPolicy = true; }

  // ───────────────────────────────────────────────────────────────────────────
  // CMS / Platforms
  // ───────────────────────────────────────────────────────────────────────────
  if (h.includes('wp-content') || h.includes('wp-includes') || h.includes('wp-json') || h.includes('/wp-')) {
    d.cms.push('WordPress'); d.platform = 'WordPress'; d.backend.push('PHP'); d.signalCount += 2;
  }
  if (h.includes('cdn.shopify.com') || h.includes('myshopify') || h.includes('Shopify.theme') || h.includes('ShopifyAnalytics')) {
    if (!d.cms.includes('Shopify')) d.cms.push('Shopify');
    d.platform = 'Shopify'; d.signalCount += 2;
  }
  if (h.includes('static.parastorage.com') || h.includes('wixsite.com') || h.includes('wix.com/') || h.includes('_wix_')) {
    d.cms.push('Wix'); d.platform = 'Wix'; d.signalCount += 2;
  }
  if (h.includes('squarespace.com') || h.includes('static1.squarespace') || h.includes('Squarespace')) {
    d.cms.push('Squarespace'); d.platform = 'Squarespace'; d.signalCount += 2;
  }
  if (h.includes('webflow.com') || h.includes('data-wf-page') || h.includes('data-wf-site')) {
    d.cms.push('Webflow'); d.platform = 'Webflow'; d.signalCount += 2;
  }
  if (h.includes('data-drupal') || h.includes('Drupal.settings') || h.includes('/modules/drupal')) {
    d.cms.push('Drupal'); d.platform = 'Drupal'; d.backend.push('PHP'); d.signalCount += 2;
  }
  if (h.includes('Joomla!') || h.includes('/components/com_') || h.includes('/media/system/js/')) {
    d.cms.push('Joomla'); d.platform = 'Joomla'; d.backend.push('PHP'); d.signalCount += 2;
  }
  if (h.includes('ghost.org') || h.includes('content.ghost.io') || h.includes('ghost-theme')) {
    d.cms.push('Ghost'); d.platform = 'Ghost'; d.signalCount += 2;
  }
  if (h.includes('sites.google.com')) {
    d.cms.push('Google Sites'); d.platform = 'Google Sites'; d.signalCount++;
  }
  if (h.includes('hubspot.com') && (h.includes('/hs/') || h.includes('hs-scripts'))) {
    d.cms.push('HubSpot CMS'); d.signalCount++;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Frontend Frameworks
  // ───────────────────────────────────────────────────────────────────────────
  if (h.includes('__NEXT_DATA__') || h.includes('_next/static') || h.includes('next/dist/')) {
    d.frameworks.push('Next.js'); d.signalCount += 2;
  }
  if (h.includes('__nuxt') || h.includes('_nuxt/') || h.includes('nuxt.config')) {
    d.frameworks.push('Nuxt.js'); d.signalCount += 2;
  }
  if (h.includes('ng-version') || h.includes('angular.min.js') || h.includes('angular.js') || h.match(/ng-[a-z]+=["']/)) {
    d.frameworks.push('Angular'); d.signalCount += 2;
  }
  if (h.includes('data-reactroot') || h.includes('react.development.js') || h.includes('react.production.min.js') || h.includes('_reactRootContainer')) {
    d.frameworks.push('React'); d.signalCount += 2;
  }
  if (h.includes('__vue__') || h.includes('vue.min.js') || h.includes('vue.runtime') || h.includes('data-v-')) {
    d.frameworks.push('Vue.js'); d.signalCount += 2;
  }
  if (h.includes('ember.min.js') || h.includes('Ember.VERSION') || h.includes('ember-application')) {
    d.frameworks.push('Ember.js'); d.signalCount++;
  }
  if (h.includes('Svelte') || h.includes('__svelte') || h.includes('svelte-kit')) {
    d.frameworks.push('Svelte'); d.signalCount++;
  }
  if (h.includes('__GATSBY') || h.includes('gatsby-')) {
    d.frameworks.push('Gatsby'); d.signalCount++;
  }
  if (h.includes('astro-island') || h.includes('astro:') || h.includes('/astro/')) {
    d.frameworks.push('Astro'); d.signalCount++;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Libraries
  // ───────────────────────────────────────────────────────────────────────────
  if (h.includes('jquery.min.js') || h.includes('jquery.js') || h.includes('jQuery v') || h.includes('/jquery/')) {
    d.libraries.push('jQuery'); d.signalCount++;
  }
  if (h.includes('bootstrap.min.css') || h.includes('bootstrap.bundle') || h.includes('bootstrap.css')) {
    d.libraries.push('Bootstrap'); d.signalCount++;
  }
  if (h.includes('tailwindcss') || h.match(/class\s*=\s*["'][^"']*\b(tw-|sm:|md:|lg:|xl:)/)) {
    d.libraries.push('Tailwind CSS'); d.signalCount++;
  }
  if (h.includes('lodash.min.js') || h.includes('lodash.js')) {
    d.libraries.push('Lodash'); d.signalCount++;
  }
  if (h.includes('moment.min.js') || h.includes('moment.js')) {
    d.libraries.push('Moment.js');
  }
  if (h.includes('gsap') || h.includes('TweenMax') || h.includes('TweenLite')) {
    d.libraries.push('GSAP'); d.signalCount++;
  }
  if (h.includes('swiper') || h.includes('Swiper')) {
    d.libraries.push('Swiper');
  }
  if (h.includes('chart.js') || h.includes('chartjs')) {
    d.libraries.push('Chart.js');
  }
  if (h.includes('three.js') || h.includes('THREE.')) {
    d.libraries.push('Three.js');
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Analytics
  // ───────────────────────────────────────────────────────────────────────────
  if (h.includes('google-analytics.com/analytics.js') || h.includes('gtag/js?id=G-') || h.includes('gtag/js?id=UA-') || h.includes("ga('create'")) {
    d.analytics.push('Google Analytics'); d.signalCount++;
  }
  if (h.includes('googletagmanager.com/gtm.js') || h.includes('GTM-') || h.includes('googletagmanager.com/ns.html')) {
    d.analytics.push('Google Tag Manager'); d.signalCount++;
  }
  if (h.includes('static.hotjar.com') || h.includes('hotjar')) {
    d.analytics.push('Hotjar'); d.signalCount++;
  }
  if (h.includes('cdn.segment.com') || h.includes('segment.io')) {
    d.analytics.push('Segment'); d.signalCount++;
  }
  if (h.includes('mixpanel.com/lib') || h.includes('mixpanel')) {
    d.analytics.push('Mixpanel'); d.signalCount++;
  }
  if (h.includes('clarity.ms') || h.includes('sc-static.net/s/clarity') || h.includes('clarity.ms/tag/')) {
    d.analytics.push('Microsoft Clarity'); d.signalCount++;
  }
  if (h.includes('plausible.io') || h.includes('plausible')) {
    d.analytics.push('Plausible'); d.signalCount++;
  }
  if (h.includes('heap.io') || h.includes('heapanalytics')) {
    d.analytics.push('Heap'); d.signalCount++;
  }
  if (h.includes('fullstory.com') || h.includes('FS.identify')) {
    d.analytics.push('FullStory'); d.signalCount++;
  }
  if (h.includes('amplitude.com') || h.includes('amplitude.getInstance')) {
    d.analytics.push('Amplitude'); d.signalCount++;
  }
  if (h.includes('posthog.com') || h.includes('posthog-js')) {
    d.analytics.push('PostHog'); d.signalCount++;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Advertising
  // ───────────────────────────────────────────────────────────────────────────
  if (h.includes('googleadservices.com') || h.includes('googlesyndication.com') || h.includes('adwords') || h.includes('gtag/js?id=AW-')) {
    d.advertising.push('Google Ads'); d.signalCount++;
  }
  if (h.includes('connect.facebook.net') && h.includes('fbevents.js')) {
    d.advertising.push('Facebook Pixel'); d.signalCount++;
  }
  if (h.includes('ads.twitter.com') || h.includes('static.ads-twitter.com') || h.includes('t.co/i/adsct')) {
    d.advertising.push('Twitter/X Ads'); d.signalCount++;
  }
  if (h.includes('snap.licdn.com') || h.includes('linkedin') && h.includes('insight')) {
    d.advertising.push('LinkedIn Insight'); d.signalCount++;
  }
  if (h.includes('sc-static.net') || h.includes('snaptr(')) {
    d.advertising.push('Snapchat Pixel'); d.signalCount++;
  }
  if (h.includes('TikTok') || h.includes('tiktok.com/i18n/pixel')) {
    d.advertising.push('TikTok Pixel'); d.signalCount++;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Payment
  // ───────────────────────────────────────────────────────────────────────────
  if (h.includes('js.stripe.com')) { d.payment.push('Stripe'); d.signalCount++; }
  if (h.includes('js.braintreegateway.com') || h.includes('braintree')) { d.payment.push('Braintree'); d.signalCount++; }
  if (h.includes('paypal.com/sdk/js') || h.includes('paypalobjects.com')) { d.payment.push('PayPal'); d.signalCount++; }
  if (h.includes('checkout.razorpay.com')) { d.payment.push('Razorpay'); d.signalCount++; }
  if (h.includes('api.cashfree.com') || h.includes('cashfree')) { d.payment.push('Cashfree'); d.signalCount++; }
  if (h.includes('payu.in') || h.includes('payu.com')) { d.payment.push('PayU'); d.signalCount++; }
  if (h.includes('square.com') || h.includes('squareup.com/tools/')) { d.payment.push('Square'); d.signalCount++; }
  if (h.includes('klarna')) { d.payment.push('Klarna'); d.signalCount++; }

  // ───────────────────────────────────────────────────────────────────────────
  // eCommerce
  // ───────────────────────────────────────────────────────────────────────────
  if (h.includes('woocommerce') || h.includes('wc-ajax') || h.includes('woocommerce_session')) {
    d.ecommerce.push('WooCommerce'); d.signalCount++;
  }
  if (h.includes('bigcommerce.com') || h.includes('bigcommerce')) {
    d.ecommerce.push('BigCommerce'); d.signalCount++;
  }
  if (h.includes('magento') || h.includes('Mage.') || h.includes('mage/')) {
    d.ecommerce.push('Magento'); d.signalCount++;
  }
  if (h.includes('opencart') || h.includes('OpenCart')) {
    d.ecommerce.push('OpenCart'); d.signalCount++;
  }
  if (h.includes('prestashop') || h.includes('PrestaShop')) {
    d.ecommerce.push('PrestaShop'); d.signalCount++;
  }
  if (h.includes('ecwid') || h.includes('Ecwid')) {
    d.ecommerce.push('Ecwid'); d.signalCount++;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // CDN / Hosting
  // ───────────────────────────────────────────────────────────────────────────
  if (h.includes('cloudflare.com') || h.includes('cdnjs.cloudflare.com')) { d.cdn.push('Cloudflare'); d.signalCount++; }
  if (h.includes('fastly.net')) { d.cdn.push('Fastly'); d.signalCount++; }
  if (h.includes('akamaized.net') || h.includes('akamai')) { d.cdn.push('Akamai'); d.signalCount++; }
  if (h.includes('cloudfront.net')) { d.cdn.push('AWS CloudFront'); d.signalCount++; }
  if (h.includes('cdn.jsdelivr.net')) { d.cdn.push('jsDelivr'); }
  if (h.includes('unpkg.com')) { d.cdn.push('unpkg'); }
  if (h.includes('vercel') || url.includes('vercel.app')) { d.hosting.push('Vercel'); d.signalCount++; }
  if (h.includes('netlify') || url.includes('netlify.app')) { d.hosting.push('Netlify'); d.signalCount++; }
  if (h.includes('firebase') || h.includes('firebaseapp.com') || url.includes('web.app')) { d.hosting.push('Firebase'); d.signalCount++; }
  if (h.includes('amazonaws.com') || h.includes('s3.') || h.includes('elasticbeanstalk')) { d.hosting.push('AWS'); d.signalCount++; }
  if (h.includes('digitalocean') || h.includes('do-spaces')) { d.hosting.push('DigitalOcean'); d.signalCount++; }

  // ───────────────────────────────────────────────────────────────────────────
  // Security
  // ───────────────────────────────────────────────────────────────────────────
  if (h.includes('recaptcha/api.js') || h.includes('g-recaptcha') || h.includes('recaptcha.net')) {
    d.security.push('Google reCAPTCHA'); d.signalCount++;
  }
  if (h.includes('hcaptcha.com') || h.includes('h-captcha')) {
    d.security.push('hCaptcha'); d.signalCount++;
  }
  if (h.includes('turnstile') || h.includes('challenges.cloudflare.com')) {
    d.security.push('Cloudflare Turnstile'); d.signalCount++;
  }
  if (h.includes('sucuri') || h.includes('sitelock')) {
    d.security.push('Security Scanner'); d.signalCount++;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Email / Chat / CRM
  // ───────────────────────────────────────────────────────────────────────────
  if (h.includes('js.hs-scripts.com') || h.includes('js.hubspot.com') || h.includes('hbspt.')) {
    d.email.push('HubSpot'); d.signalCount++;
  }
  if (h.includes('go.crisp.chat') || h.includes('client.crisp.chat') || h.includes('js-cdn.music.com')) {
    d.email.push('Crisp'); d.signalCount++;
  }
  if (h.includes('cdn.jsdelivr.net/npm/@widgetbot')) {
    d.email.push('WidgetBot'); d.signalCount++;
  }
  if (h.includes('static.zdassets.com') || h.includes('zendesk')) {
    d.email.push('Zendesk'); d.signalCount++;
  }
  if (h.includes('widget.intercom.io') || h.includes('intercom')) {
    d.email.push('Intercom'); d.signalCount++;
  }
  if (h.includes('js.pusher.com') || h.includes('pusher-js')) {
    d.email.push('Pusher'); d.signalCount++;
  }
  if (h.includes('tawk.to') || h.includes('tawk_')) {
    d.email.push('Tawk.to'); d.signalCount++;
  }
  if (h.includes('drift.com') || h.includes('drift.js')) {
    d.email.push('Drift'); d.signalCount++;
  }
  if (h.includes('freshdesk') || h.includes('freshchat') || h.includes('freshworks')) {
    d.email.push('Freshdesk/Freshchat'); d.signalCount++;
  }
  if (h.includes('mc.us') || h.includes('mailchimp') || h.includes('list-manage.com')) {
    d.email.push('Mailchimp'); d.signalCount++;
  }
  if (h.includes('convertkit') || h.includes('ck.js')) {
    d.email.push('ConvertKit'); d.signalCount++;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Fonts
  // ───────────────────────────────────────────────────────────────────────────
  if (h.includes('fonts.googleapis.com') || h.includes('fonts.gstatic.com')) {
    d.fonts.push('Google Fonts'); d.signalCount++;
  }
  if (h.includes('use.typekit.net') || h.includes('typekit')) {
    d.fonts.push('Adobe Fonts'); d.signalCount++;
  }
  if (h.includes('fonts.bunny.net')) {
    d.fonts.push('Bunny Fonts'); d.signalCount++;
  }
  if (h.includes('use.fontawesome.com') || h.includes('fontawesome') || h.includes('font-awesome')) {
    d.fonts.push('Font Awesome'); d.signalCount++;
  }
  if (h.includes('kit.fontawesome.com')) {
    d.fonts.push('Font Awesome Kit'); d.signalCount++;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Backend / Database clues in HTML
  // ───────────────────────────────────────────────────────────────────────────
  if (h.includes('firebase') || h.includes('firestore')) { d.database.push('Firebase / Firestore'); d.signalCount++; }
  if (h.includes('supabase') || h.includes('supabase.io')) { d.database.push('Supabase'); d.signalCount++; }
  if (h.includes('mongodb') || h.includes('mongoose')) { d.database.push('MongoDB'); }
  if (h.includes('graphql') || h.includes('/graphql')) { d.backend.push('GraphQL'); d.signalCount++; }
  if (h.includes('laravel') || h.includes('__laravel')) { d.backend.push('Laravel'); d.signalCount++; }
  if (h.includes('rails') || h.includes('authenticity_token')) { d.backend.push('Ruby on Rails'); d.signalCount++; }
  if (h.includes('django') || h.includes('csrfmiddlewaretoken')) { d.backend.push('Django'); d.signalCount++; }
  if (h.includes('flask') || h.includes('jinja2')) { d.backend.push('Flask'); d.signalCount++; }
}

// ─── confidence ───────────────────────────────────────────────────────────────

function calcConfidence(signalCount: number, fetchFailed: boolean): number {
  if (fetchFailed || signalCount === 0) return 10;
  if (signalCount <= 3) return 40;
  if (signalCount <= 8) return 65;
  if (signalCount <= 15) return 80;
  return Math.min(95, 85 + Math.floor((signalCount - 16) / 3));
}

function calcGrade(d: Detected): 'A' | 'B' | 'C' {
  if (d.hasPreload && d.hasAsyncScripts && d.hasLazyLoading) return 'A';
  // blocking scripts with no async/defer is a bad sign
  if (!d.hasAsyncScripts && d.libraries.length > 3) return 'C';
  return 'B';
}

function buildSummary(d: Detected, domain: string): string {
  const parts: string[] = [`${domain} is`];
  if (d.platform) parts.push(`running on ${d.platform}`);
  if (d.frameworks.length) parts.push(`built with ${d.frameworks.slice(0, 2).join(' & ')}`);
  if (d.backend.length) parts.push(`powered by ${d.backend.slice(0, 2).join(' / ')}`);
  if (d.analytics.length) parts.push(`tracked via ${d.analytics.slice(0, 2).join(' and ')}`);
  if (d.cdn.length) parts.push(`served through ${d.cdn.slice(0, 2).join(' / ')}`);
  if (parts.length === 1) return `${domain}: limited signals detected — site may block automated access.`;
  return parts.join(', ') + '.';
}

// ─── POST handler ─────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const { url: rawUrl, businessName } = await req.json() as { url: string; businessName?: string };
    if (!rawUrl) return NextResponse.json({ error: 'url is required' }, { status: 400 });

    const url = normalizeUrl(rawUrl);
    const domain = extractDomain(url);
    const ssl = url.startsWith('https://');

    const d: Detected = {
      cms: [], frontend: [], backend: [], database: [], ecommerce: [],
      analytics: [], advertising: [], email: [], payment: [], security: [],
      social: [], tracking: [], frameworks: [], libraries: [], fonts: [],
      cdn: [], hosting: [], other: [],
      server: '',
      platform: '',
      hasSitemap: false, hasRobotsTxt: false,
      hasStructuredData: false, hasOpenGraph: false, hasCanonical: false,
      responsive: false, pwa: false, appStore: false, playStore: false,
      hasPreload: false, hasLazyLoading: false, hasResponsiveImages: false, hasAsyncScripts: false,
      hasHsts: false, hasCookieNotice: false, hasGdpr: false, hasPrivacyPolicy: false,
      metaTitle: '', metaDescription: '',
      copyright: '', developer: '', links: [],
      ssl, signalCount: 0,
    };

    // 1. Fetch main page
    const [mainResult, robotsResult, sitemapResult] = await Promise.all([
      safeFetch(url),
      safeFetch(`${url}/robots.txt`, 6000),
      safeFetch(`${url}/sitemap.xml`, 6000).then(r => ({ ok: r.ok && r.status === 200 })),
    ]);

    d.hasRobotsTxt = robotsResult.ok && robotsResult.status === 200;
    d.hasSitemap = sitemapResult.ok;

    const fetchFailed = !mainResult.ok && mainResult.status === 0;

    if (!fetchFailed) {
      detectFromHeaders(mainResult.headers, d);
      detectFromHtml(mainResult.text, url, d);
      d.signalCount++; // just for successful fetch
    }

    // 2. Deduplicate all arrays
    d.cms = uniq(d.cms);
    d.frontend = uniq(d.frontend);
    d.backend = uniq(d.backend);
    d.database = uniq(d.database);
    d.ecommerce = uniq(d.ecommerce);
    d.analytics = uniq(d.analytics);
    d.advertising = uniq(d.advertising);
    d.email = uniq(d.email);
    d.payment = uniq(d.payment);
    d.security = uniq(d.security);
    d.social = uniq(d.social);
    d.tracking = uniq(d.tracking);
    d.frameworks = uniq(d.frameworks);
    d.libraries = uniq(d.libraries);
    d.fonts = uniq(d.fonts);
    d.cdn = uniq(d.cdn);
    d.hosting = uniq(d.hosting);
    d.other = uniq(d.other);

    // 3. Derive platform if not set
    if (!d.platform) {
      if (d.cms.length) d.platform = d.cms[0];
      else if (d.frameworks.length) d.platform = d.frameworks[0];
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
    const summary = buildSummary(d, domain);

    const result = {
      url,
      domain,
      status: fetchFailed ? 'unreachable' : mainResult.status === 200 ? 'active' : `HTTP ${mainResult.status}`,
      ssl,
      platform: d.platform || null,
      cms: d.cms[0] || null,
      server: d.server || null,
      hosting: d.hosting[0] || null,
      cdn: d.cdn,
      categories: {
        frontend: d.frontend,
        backend: d.backend,
        database: d.database,
        cms: d.cms,
        ecommerce: d.ecommerce,
        analytics: d.analytics,
        advertising: d.advertising,
        email: d.email,
        payment: d.payment,
        security: d.security,
        social: d.social,
        tracking: d.tracking,
        frameworks: d.frameworks,
        libraries: d.libraries,
        fonts: d.fonts,
        other: d.other,
      },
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

    return NextResponse.json(result);
  } catch (err) {
    console.error('[tech-analysis]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
