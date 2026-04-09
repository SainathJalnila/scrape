import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const limit = searchParams.get("limit") || "20";
    const order = searchParams.get("order") || "desc";
    const userId = searchParams.get("userId");

    // Build the where clause
    const whereClause: any = {
      userId: userId ? Number(userId) : Number(session.id),
    };

    // Fetch latest timeline events with business information
    const timelines = await (prisma as any).timeline.findMany({
      where: whereClause,
      include: {
        business: {
          select: {
            name: true,
            category: true,
            location: true,
          }
        }
      },
      orderBy: {
        createdAt: order === 'desc' ? 'desc' : 'asc'
      },
      take: Number(limit),
    });

    // Format the response to include business name
    const formattedTimelines = timelines.map((timeline: any) => ({
      id: timeline.id,
      businessId: timeline.businessId,
      businessName: timeline.business?.name || 'Unknown Business',
      type: timeline.type,
      content: timeline.content,
      source: timeline.source,
      nextFollowUp: timeline.nextFollowUp,
      createdAt: timeline.createdAt,
      updatedAt: timeline.updatedAt,
    }));

    return NextResponse.json({ 
      timelines: formattedTimelines,
      total: formattedTimelines.length
    });
  } catch (error) {
    console.error("Timeline Latest GET Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
