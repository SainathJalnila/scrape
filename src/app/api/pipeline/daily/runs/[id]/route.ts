import { NextRequest, NextResponse } from 'next/server';
import { dailyPipelineService } from '@/services/daily-pipeline.service';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const run = await dailyPipelineService.getRunById(id);

    if (!run) {
      return NextResponse.json(
        {
          success: false,
          error: { message: `Pipeline run with ID ${id} not found` },
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: run,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: {
          message: err?.message || 'Failed to fetch daily pipeline run',
        },
      },
      { status: 500 }
    );
  }
}
