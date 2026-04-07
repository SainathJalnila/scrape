import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function POST(request: NextRequest) {
  try {
    const { businessId, leadStatus } = await request.json();

    if (!businessId || !leadStatus) {
      return NextResponse.json(
        { error: 'businessId and leadStatus are required' },
        { status: 400 }
      );
    }

    // Validate leadStatus value
    const validStatuses = ['NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'NEGOTIATION', 'LOST', 'WON'];
    if (!validStatuses.includes(leadStatus)) {
      return NextResponse.json(
        { error: 'Invalid leadStatus value' },
        { status: 400 }
      );
    }

    // Update the business lead status
    const updatedBusiness = await prisma.business.update({
      where: { id: businessId },
      data: { 
        leadStatus: leadStatus as any, // Type assertion for enum
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      business: updatedBusiness,
    });
  } catch (error) {
    console.error('Error updating lead status:', error);
    return NextResponse.json(
      { error: 'Failed to update lead status' },
      { status: 500 }
    );
  }
}
