import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    console.log("DEBUG: prisma keys:", Object.keys(prisma));
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { businessId, type, content, source, nextFollowUp } = body;

    if (!businessId || !type) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const event = await (prisma as any).timeline.create({
      data: {
        businessId: Number(businessId),
        userId: Number(session.id),
        type,
        content,
        source,
        nextFollowUp: nextFollowUp ? new Date(nextFollowUp) : null
      }
    });

    return NextResponse.json(event);
  } catch (error) {
    console.error("Timeline POST Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const businessId = searchParams.get("businessId");

    if (!businessId) {
      return NextResponse.json({ error: "Missing businessId" }, { status: 400 });
    }

    const isAdmin = session.role === 'SUPERADMIN';

    const events = await prisma.timeline.findMany({
      where: {
        businessId: Number(businessId),
        ...(isAdmin ? {} : { userId: Number(session.id) })
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    return NextResponse.json(events);
  } catch (error) {
    console.error("Timeline GET Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { id, type, content, nextFollowUp } = body;

    if (!id) {
      return NextResponse.json({ error: "Missing ID" }, { status: 400 });
    }

    const event = await (prisma as any).timeline.update({
      where: { 
        id: Number(id),
        userId: Number(session.id) 
      },
      data: {
        type,
        content,
        nextFollowUp: nextFollowUp ? new Date(nextFollowUp) : null
      }
    });

    return NextResponse.json(event);
  } catch (error) {
    console.error("Timeline PATCH Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Missing ID" }, { status: 400 });
    }

    await (prisma as any).timeline.delete({
      where: { 
        id: Number(id),
        userId: Number(session.id) 
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Timeline DELETE Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
