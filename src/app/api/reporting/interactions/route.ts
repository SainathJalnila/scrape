import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { startOfDay, startOfWeek, startOfMonth, subDays } from "date-fns";

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const filter = searchParams.get("filter") || "today"; // today, week, month, all

    let startDate: Date | undefined;
    const now = new Date();

    if (filter === "today") startDate = startOfDay(now);
    else if (filter === "week") startDate = startOfWeek(now);
    else if (filter === "month") startDate = startOfMonth(now);
    else if (filter === "7days") startDate = subDays(now, 7);
    else if (filter === "30days") startDate = subDays(now, 30);

    const where: any = {
      userId: Number(session.id)
    };

    if (startDate) {
      where.createdAt = {
        gte: startDate
      };
    }

    const [stats, recent, upcoming] = await Promise.all([
      prisma.timeline.groupBy({
        by: ['type'],
        where,
        _count: {
          id: true
        }
      }),
      prisma.timeline.findMany({
        where,
        include: {
           business: {
             select: {
               name: true,
               slug: true
             }
           }
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 10
      }),
      prisma.timeline.findMany({
        where: {
          userId: Number(session.id),
          nextFollowUp: {
            gte: new Date()
          }
        },
        include: {
          business: {
            select: {
              name: true,
              slug: true
            }
          }
        },
        orderBy: {
          nextFollowUp: 'asc'
        },
        take: 10
      })
    ]);

    const total = stats.reduce((acc, curr) => acc + curr._count.id, 0);

    return NextResponse.json({
      total,
      breakdown: stats.map(s => ({ type: s.type, count: s._count.id })),
      recent: recent.map(r => ({
        id: r.id,
        type: r.type,
        businessName: (r as any).business?.name,
        businessSlug: (r as any).business?.slug,
        createdAt: r.createdAt
      })),
      upcoming: upcoming.map(u => ({
        id: u.id,
        type: u.type,
        content: u.content,
        businessName: (u as any).business?.name,
        businessSlug: (u as any).business?.slug,
        nextFollowUp: u.nextFollowUp
      }))
    });
  } catch (error) {
    console.error("Reporting Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
