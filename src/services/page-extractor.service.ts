import * as cheerio from 'cheerio';

export interface InternalLink {
  url: string;
  type: 'contact' | 'about' | 'services' | 'products' | 'general';
}

export function extractImportantLinks(html: string, baseUrl: string): InternalLink[] {
  const $ = cheerio.load(html);
  const links: InternalLink[] = [];
  const seen = new Set<string>();
  
  // Normalize base URL
  let base: URL;
  try {
    base = new URL(baseUrl.startsWith('http') ? baseUrl : `https://${baseUrl}`);
  } catch {
    return [];
  }

  $('a[href]').each((_, el) => {
    try {
      const href = $(el).attr('href');
      if (!href) return;

      const fullUrl = new URL(href, base.href);
      
      // Only internal links
      if (fullUrl.hostname !== base.hostname) return;
      
      const normalizedUrl = fullUrl.origin + fullUrl.pathname;
      if (seen.has(normalizedUrl)) return;
      
      const path = fullUrl.pathname.toLowerCase();
      
      // Filter out blog, login, random tags
      if (path.includes('/blog') || path.includes('/login') || path.includes('/tag')) return;

      let type: InternalLink['type'] = 'general';
      if (path.includes('contact')) type = 'contact';
      else if (path.includes('about')) type = 'about';
      else if (path.includes('service')) type = 'services';
      else if (path.includes('product')) type = 'products';

      if (type !== 'general' && links.length < 5) {
        links.push({ url: normalizedUrl, type });
        seen.add(normalizedUrl);
      }
    } catch {}
  });

  return links;
}
