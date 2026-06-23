/**
 * POST /api/autosender/preview
 * Generates a preview AI message for a given business — for testing in the UI
 */

import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { generateAIMessage } from '@/services/autosender.service';
import { prisma } from '@/lib/prisma';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.id) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json();
    const { businessId, template } = body;

    let businessContext;

    if (businessId) {
      const business = await prisma.business.findFirst({
        where: { id: parseInt(businessId), userId: session.id },
      });
      if (!business) return NextResponse.json({ error: 'Business not found' }, { status: 404 });

      const config = await (prisma as any).autosenderConfig.findUnique({
        where: { userId: session.id },
      });

      businessContext = {
        name: business.name,
        category: business.category,
        city: business.city,
        website: business.website,
        rating: business.rating,
        reviewCount: business.reviewCount,
        businessType: (business as any).businessType || config?.businessType,
        demoUrl: (business as any).demoUrl || config?.demoUrl,
        seoScore: business.seoScore,
        opportunity: business.opportunity,
      };
    } else {
      // Use body data directly for live preview
      businessContext = {
        name: body.name || 'Sample Business',
        category: body.category,
        city: body.city,
        website: body.website,
        businessType: body.businessType,
        demoUrl: body.demoUrl,
      };
    }

    const message = await generateAIMessage(businessContext, template);
    return NextResponse.json({ success: true, message });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
