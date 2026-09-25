import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { businessId, leadStatus, leadValue, priority } = await req.json();

    if (!businessId) {
      return NextResponse.json({ error: "Missing businessId" }, { status: 400 });
    }

    // Fetch existing logic to conditionally add timeline entry
    const existingBusiness = await prisma.business.findUnique({
      where: { id: Number(businessId), userId: Number(session.id) },
      select: { status: true }
    });

    if (!existingBusiness) {
        return NextResponse.json({ error: "Business not found" }, { status: 404 });
    }

    const isAlreadyLead = existingBusiness.status === 'LEAD';

    // Use a transaction to update business and create timeline entry
    const result = await (prisma as any).$transaction(async (tx: any) => {
      const updatedBusiness = await tx.business.update({
        where: { id: Number(businessId), userId: Number(session.id) },
        data: {
          status: "LEAD",
          leadStatus: leadStatus || "NEW",
          pipelineStage: leadStatus === 'OUTREACH_READY' ? 'OUTREACH_READY' : leadStatus === 'QUALIFIED' ? 'QUALIFIED' : 'QUALIFIED',
          leadValue: leadValue ? Number(leadValue) : null,
          priority: priority || "MEDIUM",
          ...(!isAlreadyLead && { leadConvertedAt: new Date() }), // Only set conversion date if new
        },
      });

      await tx.timeline.create({
        data: {
          businessId: Number(businessId),
          userId: Number(session.id),
          type: "LEAD_CONVERSION",
          content: isAlreadyLead 
            ? `Updated Lead Status to: ${leadStatus || "NEW"}` 
            : `Converted to Lead with status: ${leadStatus || "NEW"}`,
          source: "SYSTEM",
        },
      });

      return updatedBusiness;
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Lead Conversion Error:", error);
    return NextResponse.json({ error: "Internal Server Error", details: error instanceof Error ? error.message : String(error) }, { status: 500 });
  }
}
