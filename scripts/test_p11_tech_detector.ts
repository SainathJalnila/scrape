/**
 * Regression Test Suite for P1.1: Technology Detection Consolidation
 * 
 * Verifies canonical technology detection service across:
 * - WordPress (+ Elementor + PHP)
 * - Shopify (+ Checkout + Session)
 * - Wix (+ Parastorage CDN + Image)
 * - React (+ React-DOM)
 * - Next.js (+ Static / Hydration)
 * - Webflow
 * - Analytics (Google Analytics, GTM)
 * - Meta Pixel (connect.facebook.net / fbevents)
 * - Payment Gateways (Stripe, PayPal, Razorpay)
 * - Headers inspection (server, x-powered-by, x-generator, cookies)
 * - Fallback to 'Static HTML/Other'
 */

import {
  detectTechStack,
  detectTechnologies,
  normalizeUrl,
  extractDomain,
} from '../src/services/tech-detector.service';

interface TestCase {
  name: string;
  html: string;
  headers?: Record<string, string>;
  expectedTechs: string[];
  expectedPlatform?: string;
  expectedCategoryChecks?: {
    category: keyof ReturnType<typeof detectTechnologies>['categories'];
    tech: string;
  }[];
}

const testCases: TestCase[] = [
  {
    name: 'WordPress with Elementor and PHP',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <link rel="stylesheet" href="/wp-content/themes/mytheme/style.css" />
          <script src="/wp-includes/js/jquery/jquery.min.js"></script>
          <link rel="stylesheet" href="/wp-content/plugins/elementor/assets/css/frontend.min.css" />
        </head>
        <body>
          <form action="/contact.php" method="POST">
            <input type="text" name="name" />
          </form>
        </body>
      </html>
    `,
    headers: {
      'x-generator': 'WordPress 6.4.2',
      'set-cookie': 'wordpress_logged_in_xyz=1; path=/',
    },
    expectedTechs: ['WordPress', 'Elementor', 'PHP', 'jQuery'],
    expectedPlatform: 'WordPress',
    expectedCategoryChecks: [
      { category: 'cms', tech: 'WordPress' },
      { category: 'libraries', tech: 'Elementor' },
      { category: 'backend', tech: 'PHP' },
    ],
  },
  {
    name: 'Shopify with Checkout and Analytics',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <script src="https://cdn.shopify.com/s/files/1/0000/shop.js"></script>
          <script>var Shopify = { theme: { name: 'Dawn' } };</script>
        </head>
        <body>
          <a href="/checkout" class="shopify-checkout">Checkout</a>
        </body>
      </html>
    `,
    headers: {
      'x-shopify-stage': 'production',
      'set-cookie': '_shopify_s=abc; path=/',
    },
    expectedTechs: ['Shopify'],
    expectedPlatform: 'Shopify',
    expectedCategoryChecks: [
      { category: 'cms', tech: 'Shopify' },
    ],
  },
  {
    name: 'Wix with Parastorage and Wix-Image',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <script src="https://static.parastorage.com/services/wix-bolt/1.0/bolt.js"></script>
        </head>
        <body>
          <img class="wix-image" src="https://static.wixstatic.com/media/abc.jpg" />
        </body>
      </html>
    `,
    headers: {
      'set-cookie': 'wixSession=xyz; path=/',
    },
    expectedTechs: ['Wix'],
    expectedPlatform: 'Wix',
    expectedCategoryChecks: [
      { category: 'cms', tech: 'Wix' },
    ],
  },
  {
    name: 'React and Next.js SPA',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <script id="__NEXT_DATA__" type="application/json">{"props":{}}</script>
          <script src="/_next/static/chunks/main.js"></script>
          <script src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
        </head>
        <body>
          <div id="__next" data-reactroot="">Hello</div>
        </body>
      </html>
    `,
    headers: {
      'x-powered-by': 'Next.js',
    },
    expectedTechs: ['Next.js', 'React'],
    expectedCategoryChecks: [
      { category: 'frameworks', tech: 'Next.js' },
      { category: 'frameworks', tech: 'React' },
    ],
  },
  {
    name: 'Webflow Landing Page',
    html: `
      <!DOCTYPE html>
      <html data-wf-page="640f000" data-wf-site="640f001">
        <head>
          <script src="https://assets.website-files.com/webflow.js"></script>
        </head>
        <body>
          <h1>Welcome</h1>
        </body>
      </html>
    `,
    expectedTechs: ['Webflow'],
    expectedPlatform: 'Webflow',
    expectedCategoryChecks: [
      { category: 'cms', tech: 'Webflow' },
    ],
  },
  {
    name: 'Analytics and Meta Pixel',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <!-- Google Analytics -->
          <script async src="https://www.googletagmanager.com/gtag/js?id=G-XYZ12345"></script>
          <!-- Google Tag Manager -->
          <script src="https://www.googletagmanager.com/gtm.js?id=GTM-TEST123"></script>
          <!-- Meta Pixel Code -->
          <script>
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '1234567890');
          </script>
        </head>
        <body></body>
      </html>
    `,
    expectedTechs: ['Google Analytics', 'Google Tag Manager', 'Meta Pixel'],
    expectedCategoryChecks: [
      { category: 'analytics', tech: 'Google Analytics' },
      { category: 'analytics', tech: 'Google Tag Manager' },
      { category: 'advertising', tech: 'Meta Pixel' },
    ],
  },
  {
    name: 'Payment Gateways (Stripe, PayPal, Razorpay)',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <script src="https://js.stripe.com/v3/"></script>
          <script src="https://www.paypal.com/sdk/js?client-id=test"></script>
          <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
        </head>
        <body></body>
      </html>
    `,
    expectedTechs: ['Stripe', 'PayPal', 'Razorpay'],
    expectedCategoryChecks: [
      { category: 'payment', tech: 'Stripe' },
      { category: 'payment', tech: 'PayPal' },
      { category: 'payment', tech: 'Razorpay' },
    ],
  },
  {
    name: 'Tailwind CSS, Bootstrap, and Cloudflare CDN',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/bootstrap.min.css" />
        </head>
        <body class="tw-bg-zinc-900 sm:flex md:items-center">
          <div class="container">Tailwind & Bootstrap</div>
        </body>
      </html>
    `,
    headers: {
      server: 'cloudflare',
      'cf-ray': '890123456789-BOM',
    },
    expectedTechs: ['Tailwind CSS', 'Bootstrap', 'Cloudflare'],
    expectedCategoryChecks: [
      { category: 'libraries', tech: 'Tailwind CSS' },
      { category: 'libraries', tech: 'Bootstrap' },
      { category: 'cdn', tech: 'Cloudflare' },
    ],
  },
  {
    name: 'Static / Minimal Site Fallback',
    html: `
      <!DOCTYPE html>
      <html>
        <head><title>Minimal</title></head>
        <body><p>Hello world without frameworks</p></body>
      </html>
    `,
    expectedTechs: ['Static HTML/Other'],
  },
];

async function runRegressionSuite() {
  console.log('====================================================');
  console.log('P1.1 Technology Detection Regression Test Suite');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  for (const tc of testCases) {
    console.log(`Testing: [${tc.name}]`);

    // 1. Test canonical detectTechStack (string[] output)
    const stackResult = detectTechStack(tc.html, tc.headers);
    let tcPassed = true;

    for (const expected of tc.expectedTechs) {
      if (!stackResult.includes(expected)) {
        console.error(`  ❌ detectTechStack missing: "${expected}". Found: [${stackResult.join(', ')}]`);
        tcPassed = false;
      }
    }

    // 2. Test rich detectTechnologies (categories & platform)
    const richResult = detectTechnologies(tc.html, { headers: tc.headers });

    if (tc.expectedPlatform && richResult.platform !== tc.expectedPlatform) {
      console.error(`  ❌ Expected platform "${tc.expectedPlatform}", got "${richResult.platform}"`);
      tcPassed = false;
    }

    if (tc.expectedCategoryChecks) {
      for (const check of tc.expectedCategoryChecks) {
        const catArr = richResult.categories[check.category] as string[];
        if (!catArr || !catArr.includes(check.tech)) {
          console.error(`  ❌ Category "${check.category}" missing tech "${check.tech}". Found: [${catArr?.join(', ') || ''}]`);
          tcPassed = false;
        }
      }
    }

    if (tcPassed) {
      console.log(`  ✅ Passed (${stackResult.join(', ')})`);
      passed++;
    } else {
      failed++;
    }
  }

  // Helper function verification
  console.log('\nTesting Helper Functions:');
  const urlCheck1 = normalizeUrl('example.com/test/');
  const domainCheck1 = extractDomain('https://www.extractly.com/pricing');
  if (urlCheck1 === 'https://example.com/test' && domainCheck1 === 'extractly.com') {
    console.log('  ✅ normalizeUrl and extractDomain working as expected');
    passed++;
  } else {
    console.error(`  ❌ URL helper failure: url=${urlCheck1}, domain=${domainCheck1}`);
    failed++;
  }

  console.log('\n----------------------------------------------------');
  console.log(`Summary: ${passed} Passed, ${failed} Failed`);
  console.log('----------------------------------------------------');

  if (failed > 0) {
    process.exit(1);
  }
}

runRegressionSuite().catch((err) => {
  console.error('Test suite failed with unexpected error:', err);
  process.exit(1);
});
