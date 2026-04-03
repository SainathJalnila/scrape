import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { AuthProvider } from '@/components/providers/auth-provider';
import { SidebarProvider } from '@/context/sidebar-context';
import { BusinessTableProvider } from '@/context/business-table-context';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Extractly | Enterprise Business Intelligence',
  description: 'Advanced data harvesting and business intelligence platform. Scrape, analyze, and export multi-source data with cinematic efficiency.',
  keywords: 'business intelligence, data scraper, lead generation, web scraping, extractly',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className} suppressHydrationWarning>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>
            <SidebarProvider>
              <BusinessTableProvider>
                {children}
              </BusinessTableProvider>
            </SidebarProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
