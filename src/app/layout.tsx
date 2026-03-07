import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'YP Scraper | Yellow Pages Business Intelligence',
  description: 'Scrape Yellow Pages for business data and save to a searchable database. Filter by category, location, city, and more.',
  keywords: 'yellow pages scraper, business data, lead generation, web scraping',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
