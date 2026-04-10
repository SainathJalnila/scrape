import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { url } = await req.json();
    if (!url) return NextResponse.json({ error: 'URL required' }, { status: 400 });

    let targetUrl = url;
    if (!targetUrl.startsWith('http')) targetUrl = 'https://' + targetUrl;

    const res = await fetch(targetUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' },
      next: { revalidate: 3600 }
    });

    const html = await res.text();
    const domain = new URL(targetUrl).hostname;

    // ── Extraction Logic ───────────────────────────────────────────────────────
    
    // 1. Meta Tags
    const title = html.match(/<title>([\s\S]*?)<\/title>/i)?.[1].trim() || '';
    const description = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i)?.[1]
      || html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["']/i)?.[1] || '';
    const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([\s\S]*?)["']/i)?.[1] || '';
    
    // 2. Headings
    const h1s = (html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/gi) || []).map(h => h.replace(/<[^>]*>/g, '').trim());
    const h2s = (html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/gi) || []).map(h => h.replace(/<[^>]*>/g, '').trim());
    const h3s = (html.match(/<h3[^>]*>([\s\S]*?)<\/h3>/gi) || []).map(h => h.replace(/<[^>]*>/g, '').trim());

    // 3. Images & Alt text
    const imgs = html.match(/<img[^>]+>/gi) || [];
    const imgsWithAlt = imgs.filter(img => /alt=["'][^"']+["']/i.test(img));
    const imgsMissingAlt = imgs.length - imgsWithAlt.length;

    // 4. Content Analysis
    const textContent = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]*>/g, ' ');
    const wordCount = textContent.split(/\s+/).filter(w => w.length > 0).length;
    
    // Simple Keyword extraction (top words > 4 chars)
    const keywords = textContent.toLowerCase()
      .split(/[^\w]+/)
      .filter(w => w.length > 4)
      .reduce((acc: any, w) => { acc[w] = (acc[w] || 0) + 1; return acc; }, {});
    const topKeywords = Object.entries(keywords)
      .sort((a: any, b: any) => b[1] - a[1])
      .slice(0, 10)
      .map(([word, count]) => ({ word, count }));

    // 5. Links
    const allLinks = html.match(/href=["'](https?:\/\/[^"']+)["']/gi) || [];
    const internalLinks = allLinks.filter(l => l.includes(domain)).length;
    const externalLinks = allLinks.length - internalLinks;

    // 6. Heuristic Scores (Simulated based on findings)
    const seoScore = Math.min(100, (
      (title ? 20 : 0) + 
      (description ? 20 : 0) + 
      (h1s.length === 1 ? 20 : 10) + 
      (imgsMissingAlt === 0 ? 20 : 10) + 
      (wordCount > 300 ? 20 : 10)
    ));

    return NextResponse.json({
      domain,
      url: targetUrl,
      score: seoScore,
      meta: { title, description, canonical, titleLength: title.length, descLength: description.length },
      headings: { h1: h1s, h2Count: h2s.length, h3Count: h3s.length },
      content: { wordCount, topKeywords },
      images: { total: imgs.length, missingAlt: imgsMissingAlt },
      links: { total: allLinks.length, internal: internalLinks, external: externalLinks },
      // Simulated traffic data for UI demo (consistent for same domain)
      traffic: generateSimulatedTraffic(domain)
    });

  } catch (error) {
    return NextResponse.json({ error: 'Analysis failed' }, { status: 500 });
  }
}

function generateSimulatedTraffic(domain: string) {
  // Use domain string to seed a random-ish but consistent trend
  const seed = domain.split('').reduce((a, b) => a + b.charCodeAt(0), 0);
  const data = [];
  let base = 500 + (seed % 2000);
  for (let i = 0; i < 12; i++) {
    base += Math.sin(i + seed) * 300 + (i * 50);
    data.push({ 
      month: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][i],
      organic: Math.max(100, Math.round(base)),
      paid: Math.max(0, Math.round(base * 0.2 + Math.cos(i) * 100))
    });
  }
  return {
    overview: {
      authority: Math.round((seed % 60) + 10),
      organic: Math.round(base * 1.5),
      backlinks: Math.round((seed % 500) * 4),
      refDomains: Math.round(seed % 400 + 50)
    },
    trend: data
  };
}
