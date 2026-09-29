import { NextRequest, NextResponse } from 'next/server';
import { dailyPipelineService } from '@/services/daily-pipeline.service';

export async function GET(req: NextRequest) {
  try {
    const tenantId = req.nextUrl.searchParams.get('tenantId') || undefined;
    const limit = parseInt(req.nextUrl.searchParams.get('limit') || '20', 10);

    const runs = await dailyPipelineService.getRuns(tenantId, limit);

    return NextResponse.json({
      success: true,
      data: runs,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          message: err?.message || 'Failed to list daily pipeline runs',
        },
      },
      { status: 500 }
    );
  }
}
