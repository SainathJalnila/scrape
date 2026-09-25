import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getSandeshConnections } from '@/lib/sandesh';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const connections = await getSandeshConnections();
    const activeConnection = connections.find(c => c.status === 'CONNECTED') || connections[0] || null;

    return NextResponse.json({
      success: true,
      connections,
      activeConnection,
      isConnected: !!activeConnection && activeConnection.status === 'CONNECTED',
    });
  } catch (error: any) {
    console.error('[API] Error fetching Sandesh connections:', error);
    return NextResponse.json({ error: error.message || 'Failed to fetch connections' }, { status: 500 });
  }
}
