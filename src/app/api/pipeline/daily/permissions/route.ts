import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { getUserPermissions, PIPELINE_PERMISSIONS } from '@/lib/rbac';

export async function GET() {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({
        success: false,
        error: 'Unauthorized',
        permissions: [],
      }, { status: 401 });
    }

    const permissions = getUserPermissions(session);

    return NextResponse.json({
      success: true,
      user: {
        id: session.id,
        email: session.email,
        role: session.role || 'USER',
      },
      permissions,
      allPermissions: PIPELINE_PERMISSIONS,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { success: false, error: msg || 'Failed to get permissions' },
      { status: 500 }
    );
  }
}
