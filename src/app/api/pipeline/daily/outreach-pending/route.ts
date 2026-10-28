import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { assertPermission, PIPELINE_PERMISSIONS, assertWorkspaceAccess } from '@/lib/rbac';
import { dailyPipelineService } from '@/services/daily-pipeline.service';

/**
 * GET /api/pipeline/daily/outreach-pending
 * Returns pending qualified leads that are awaiting outreach.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.PIPELINE_VIEW);
    if (permError) return permError;

    const userId = session!.id;
    const requestedTenantId = req.nextUrl.searchParams.get('tenantId');
    const tenantId = requestedTenantId || session?.tenantId || process.env.SANDESH_TENANT_ID || 'c8ebf977-60ed-48ed-b1bc-d4bbf4965db7';

    const wsError = assertWorkspaceAccess(session, null, tenantId);
    if (wsError) return wsError;

    const limitParam = parseInt(req.nextUrl.searchParams.get('limit') || '50', 10);
    const limit = Math.max(1, Math.min(200, isNaN(limitParam) ? 50 : limitParam));

    // Find businesses that are qualified and have not been sent outreach yet
    const whereClause: any = {
      userId,
      OR: [
        { pipelineStage: 'QUALIFIED' },
        { pipelineStage: 'OUTREACH_READY' },
        { leadStatus: 'QUALIFIED' },
      ],
      status: { not: 'CUSTOMER' },
      messageSent: false,
      lastMessageAt: null,
      leadStatus: { notIn: ['WON', 'LOST', 'CONTACTED', 'REPLIED'] },
      lifecycleStatus: { notIn: ['CUSTOMER', 'LOST', 'SENT', 'DELIVERED', 'READ', 'REPLIED'] },
    };

    const [totalPending, leads] = await Promise.all([
      prisma.business.count({ where: whereClause }),
      prisma.business.findMany({
        where: whereClause,
        orderBy: [
          { isHotLead: 'desc' },
          { businessScore: 'desc' },
          { createdAt: 'desc' },
        ],
        take: limit,
        select: {
          id: true,
          name: true,
          phone: true,
          city: true,
          location: true,
          category: true,
          businessType: true,
          rating: true,
          reviewCount: true,
          businessScore: true,
          isHotLead: true,
          whatsappStatus: true,
          pipelineStage: true,
          leadStatus: true,
          website: true,
          createdAt: true,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        totalPending,
        limit,
        leads,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to fetch pending qualified leads' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/pipeline/daily/outreach-pending
 * Triggers automated WhatsApp outreach directly on pending qualified leads (bypassing scraping).
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    const permError = assertPermission(session, PIPELINE_PERMISSIONS.PIPELINE_RUN);
    if (permError) return permError;

    const userId = session!.id;

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // Empty body is allowed (triggers on all top pending leads)
    }

    const {
      leadIds,
      limit,
      target,
      tenantId,
      campaignId,
      force = true,
      sync = false,
    } = body;

    const resolvedTenantId = tenantId || session?.tenantId || process.env.SANDESH_TENANT_ID || 'c8ebf977-60ed-48ed-b1bc-d4bbf4965db7';
    const wsError = assertWorkspaceAccess(session, null, resolvedTenantId);
    if (wsError) return wsError;

    const explicitLeadIds = Array.isArray(leadIds) && leadIds.length > 0
      ? leadIds.map((id: any) => parseInt(id, 10)).filter((id: number) => !isNaN(id))
      : undefined;

    const resolvedLimit = explicitLeadIds
      ? explicitLeadIds.length
      : (limit ? parseInt(limit, 10) : (target ? parseInt(target, 10) : undefined));

    const executionPromise = dailyPipelineService.executeDailyPipeline({
      userId,
      tenantId: resolvedTenantId,
      campaignId,
      skipScraping: true,
      leadIds: explicitLeadIds,
      dailySendLimit: resolvedLimit,
      dailyQualifiedLeadTarget: resolvedLimit,
      allowPartialOutreach: true,
      force: Boolean(force),
    });

    if (sync === true) {
      const result = await executionPromise;
      return NextResponse.json({
        success: result.success,
        data: result,
      });
    }

    // Execute in background
    executionPromise.catch((err) => {
      console.error('[Outreach Pending Trigger] Background execution error:', err);
    });

    return NextResponse.json({
      success: true,
      message: explicitLeadIds
        ? `Outreach started in background for ${explicitLeadIds.length} selected leads.`
        : 'Outreach started in background for pending qualified leads (scraping bypassed).',
      data: {
        status: 'RUNNING',
        tenantId: resolvedTenantId,
        target: resolvedLimit,
        leadCount: explicitLeadIds?.length,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to trigger outreach on pending leads' },
      { status: 500 }
    );
  }
}
