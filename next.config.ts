import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    'puppeteer-extra',
    'puppeteer-extra-plugin-stealth',
    'puppeteer',
    'playwright',
    'playwright-core',
    'playwright-extra',
    'puppeteer-extra-plugin-user-preferences',
    'puppeteer-extra-plugin',
    'merge-deep',
    'clone-deep',
    'is-plain-object'
  ],
  output: 'standalone',
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '**.googleusercontent.com' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: '**.yelp.com' },
      { protocol: 'https', hostname: 's3-media*.fl.yelp.com' },
      { protocol: 'https', hostname: '**.yellowpages.com' },
      { protocol: 'https', hostname: '**.yp.com' },
    ],
  },
};

export default nextConfig;
