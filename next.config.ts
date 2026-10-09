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
    'is-plain-object',
    '@prisma/client',
    '@prisma/adapter-pg',
    'pg'
  ],
  output: 'standalone',
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
    cpus: 1,
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.googleusercontent.com' },
      { protocol: 'https', hostname: '*.googleapis.com' },
      { protocol: 'https', hostname: '*.yelpcdn.com' },
      { protocol: 'https', hostname: 'external-content.duckduckgo.com' },
      { protocol: 'https', hostname: 'www.yellowpages.com' },
      { protocol: 'https', hostname: '*.ypncdn.com' },
      { protocol: 'https', hostname: '*.yp.com' },
    ],
  },
};

export default nextConfig;
