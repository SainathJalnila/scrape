import { NextRequest, NextResponse } from 'next/server';
import { dailyPipelineService } from '@/services/daily-pipeline.service';
import { getSession } from '@/lib/auth';
import { assertPermission, PIPELINE_PERMISSIONS, assertWorkspaceAccess } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.PIPELINE_HISTORY_VIEW);
    if (permError) return permError;

    const tenantId = req.nextUrl.searchParams.get('tenantId') || session?.tenantId || undefined;
    const wsError = assertWorkspaceAccess(session, null, tenantId);
    if (wsError) return wsError;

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
