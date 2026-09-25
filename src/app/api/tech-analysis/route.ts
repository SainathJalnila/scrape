import { NextRequest, NextResponse } from 'next/server';
import { analyzeWebsiteTech } from '@/services/tech-detector.service';

export async function POST(req: NextRequest) {
  try {
    const { url: rawUrl, businessName } = (await req.json()) as {
      url: string;
      businessName?: string;
    };

    if (!rawUrl) {
      return NextResponse.json({ error: 'url is required' }, { status: 400 });
    }

    const result = await analyzeWebsiteTech(rawUrl, businessName);
    return NextResponse.json(result);
  } catch (err) {
    console.error('[tech-analysis]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
