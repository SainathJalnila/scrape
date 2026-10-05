/**
 * Role-Based Access Control (RBAC) Module for Extractly Daily Pipeline
 *
 * Defines permissions, role mappings, and authorization assertions for:
 * - pipeline.view
 * - pipeline.run
 * - pipeline.cancel
 * - pipeline_config.view
 * - pipeline_config.update
 * - pipeline.history.view
 * - pipeline.logs.view
 */

import { NextResponse } from 'next/server';

export const PIPELINE_PERMISSIONS = {
  PIPELINE_VIEW: 'pipeline.view',
  PIPELINE_RUN: 'pipeline.run',
  PIPELINE_CANCEL: 'pipeline.cancel',
  PIPELINE_CONFIG_VIEW: 'pipeline_config.view',
  PIPELINE_CONFIG_UPDATE: 'pipeline_config.update',
  PIPELINE_HISTORY_VIEW: 'pipeline.history.view',
  PIPELINE_LOGS_VIEW: 'pipeline.logs.view',
  WHATSAPP_AVAILABILITY_VIEW: 'whatsapp.availability.view',
  WHATSAPP_AVAILABILITY_CHECK: 'whatsapp.availability.check',
} as const;

export type PipelinePermission = typeof PIPELINE_PERMISSIONS[keyof typeof PIPELINE_PERMISSIONS];

export interface SessionUser {
  id: number;
  email: string;
  role?: string;
  tenantId?: string;
  permissions?: string[];
}

/**
 * Returns all granted permissions for a given user session.
 * - SUPERADMIN has all permissions unconditionally.
 * - Standard USER has default access to view, run, configure, and inspect pipeline,
 *   unless specific permission overrides are applied.
 */
export function getUserPermissions(user?: SessionUser | null): PipelinePermission[] {
  if (!user) return [];

  const role = (user.role || 'USER').toUpperCase();

  if (role === 'SUPERADMIN' || role === 'ADMIN') {
    return Object.values(PIPELINE_PERMISSIONS);
  }

  // If user has custom permissions array in session/metadata
  if (Array.isArray(user.permissions) && user.permissions.length > 0) {
    return user.permissions as PipelinePermission[];
  }

  // Default permissions for standard user
  return [
    PIPELINE_PERMISSIONS.PIPELINE_VIEW,
    PIPELINE_PERMISSIONS.PIPELINE_RUN,
    PIPELINE_PERMISSIONS.PIPELINE_CANCEL,
    PIPELINE_PERMISSIONS.PIPELINE_CONFIG_VIEW,
    PIPELINE_PERMISSIONS.PIPELINE_CONFIG_UPDATE,
    PIPELINE_PERMISSIONS.PIPELINE_HISTORY_VIEW,
    PIPELINE_PERMISSIONS.PIPELINE_LOGS_VIEW,
    PIPELINE_PERMISSIONS.WHATSAPP_AVAILABILITY_VIEW,
    PIPELINE_PERMISSIONS.WHATSAPP_AVAILABILITY_CHECK,
  ];
}

/**
 * Checks whether the user has a specific permission.
 */
export function hasPermission(user: SessionUser | null | undefined, permission: PipelinePermission): boolean {
  if (!user) return false;
  const userPerms = getUserPermissions(user);
  return userPerms.includes(permission);
}

/**
 * Enforces permission in Next.js API route handlers.
 * Returns null if allowed, or a 403 Forbidden NextResponse if denied.
 */
export function assertPermission(user: SessionUser | null | undefined, permission: PipelinePermission): NextResponse | null {
  if (!user || !user.id) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required to access this resource.',
        },
      },
      { status: 401 }
    );
  }

  if (!hasPermission(user, permission)) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Permission denied: Missing required permission '${permission}'.`,
          requiredPermission: permission,
        },
      },
      { status: 403 }
    );
  }

  return null;
}

/**
 * Validates tenant / workspace isolation.
 * Prevents User from Workspace A from accessing or mutating Workspace B records.
 */
export function assertWorkspaceAccess(
  user: SessionUser | null | undefined,
  targetUserId?: number | null,
  targetTenantId?: string | null
): NextResponse | null {
  if (!user || !user.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  // Superadmins can inspect any workspace
  if (user.role === 'SUPERADMIN') {
    return null;
  }

  // If a target user ID is specified, it must match current session user
  if (targetUserId && targetUserId !== user.id) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN_WORKSPACE',
          message: 'Access denied: Cannot access resources belonging to another user or workspace.',
        },
      },
      { status: 403 }
    );
  }

  // If tenantId is specified, verify it matches
  if (targetTenantId && user.tenantId && targetTenantId !== user.tenantId && targetTenantId !== 'default') {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN_WORKSPACE',
          message: 'Access denied: Cross-tenant workspace access prohibited.',
        },
      },
      { status: 403 }
    );
  }

  return null;
}
