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
};

export default nextConfig;
