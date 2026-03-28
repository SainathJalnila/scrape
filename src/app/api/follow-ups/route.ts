import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';

export async function GET() {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    // We prioritize targets that have an explicit nextFollowUp date across any status.
    // Also include neglected Leads that have no date but require attention.
    const pendingLeads = await prisma.business.findMany({
      where: {
        userId: Number(session.id),
        OR: [
          { timelines: { some: { nextFollowUp: { not: null } } } },
          { status: 'LEAD', leadStatus: { in: ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION'] } }
        ]
      },
      include: {
        timelines: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          select: {
            createdAt: true,
            type: true,
            content: true,
            nextFollowUp: true
          }
        }
      },
      orderBy: [
        { leadConvertedAt: 'asc' }
      ]
    });

    // Custom sort to prioritize HIGH > MEDIUM > LOW correctly
    const priorityWeight: Record<string, number> = { 'HIGH': 3, 'MEDIUM': 2, 'LOW': 1 };
    
    pendingLeads.sort((a, b) => {
        // Evaluate nextFollowUp presence and date
        const aLastAction = a.timelines && a.timelines.length > 0 ? a.timelines[0] : null;
        const bLastAction = b.timelines && b.timelines.length > 0 ? b.timelines[0] : null;
        
        const aNextFollowUp = aLastAction?.nextFollowUp ? new Date(aLastAction.nextFollowUp).getTime() : Infinity;
        const bNextFollowUp = bLastAction?.nextFollowUp ? new Date(bLastAction.nextFollowUp).getTime() : Infinity;
        
        // If both have nextFollowUp dates, sort by soonest/overdue first
        if (aNextFollowUp !== Infinity && bNextFollowUp !== Infinity) {
            return aNextFollowUp - bNextFollowUp;
        }
        
        // If only one has a scheduled follow up, prioritize the one WITH the schedule
        if (aNextFollowUp !== Infinity && bNextFollowUp === Infinity) return -1;
        if (aNextFollowUp === Infinity && bNextFollowUp !== Infinity) return 1;

        // If neither have a scheduled follow-up date, fallback to standard priority matrices
        const weightA = priorityWeight[a.priority || 'LOW'] || 1;
        const weightB = priorityWeight[b.priority || 'LOW'] || 1;
        
        if (weightA !== weightB) {
            return weightB - weightA; // Higher weight first
        }
        
        // If same priority, older ones first
        const timeA = a.leadConvertedAt ? new Date(a.leadConvertedAt).getTime() : 0;
        const timeB = b.leadConvertedAt ? new Date(b.leadConvertedAt).getTime() : 0;
        return timeA - timeB;
    });

    return NextResponse.json(pendingLeads);
  } catch (error) {
    console.error('Follow-ups fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch follow-ups' }, { status: 500 });
  }
}
