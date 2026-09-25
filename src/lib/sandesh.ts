/**
 * Sandesh Public WhatsApp API Service Client
 */

const SANDESH_BASE_URL = process.env.SANDESH_API_URL || 'https://whatsapp-backend.supremelinx.in/api/v1';
const SANDESH_API_KEY = process.env.SANDESH_API_KEY || 'snd_live_4a823bab4a09b14219b0ba2270786c72cf23d54bdbce503a';

interface SandeshResponse<T> {
  statusCode: number;
  success: boolean;
  message: string;
  data: T;
  error?: string;
}

export interface SandeshConnection {
  id: string;
  name?: string;
  phoneNumber?: string;
  status: 'CONNECTED' | 'DISCONNECTED' | 'PAIRING' | 'CONNECTING' | string;
  lastConnectedAt?: string;
}

export interface SandeshContact {
  id: string;
  phoneNumber: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  email?: string;
  companyName?: string;
  status?: string;
  createdAt?: string;
}

export interface SandeshMessage {
  id: string;
  connectionId: string;
  contactId: string;
  content: string;
  direction?: 'OUTBOUND' | 'INBOUND' | string;
  status?: 'PENDING' | 'QUEUED' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | string;
  createdAt: string;
  contact?: SandeshContact;
}

async function sandeshFetch<T>(endpoint: string, options: RequestInit = {}): Promise<SandeshResponse<T>> {
  const url = `${SANDESH_BASE_URL.replace(/\/$/, '')}${endpoint}`;
  const headers = {
    'Authorization': `Bearer ${SANDESH_API_KEY}`,
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    const body = await res.json();
    return body;
  } catch (error: any) {
    console.error(`[Sandesh API] Request failed for ${endpoint}:`, error);
    return {
      statusCode: 500,
      success: false,
      message: error.message || 'Network request failed',
      data: null as any,
      error: 'NETWORK_ERROR',
    };
  }
}

/**
 * List active WhatsApp connections
 */
export async function getSandeshConnections(): Promise<SandeshConnection[]> {
  const res = await sandeshFetch<SandeshConnection[]>('/connections');
  if (res.success && Array.isArray(res.data)) {
    return res.data;
  }
  return [];
}

/**
 * List contacts with search/filter
 */
export async function getSandeshContacts(query?: { search?: string; page?: number; limit?: number }) {
  const params = new URLSearchParams();
  if (query?.search) params.set('search', query.search);
  if (query?.page) params.set('page', String(query.page));
  if (query?.limit) params.set('limit', String(query.limit || 50));

  const endpoint = `/contacts${params.toString() ? `?${params.toString()}` : ''}`;
  const res = await sandeshFetch<{ items: SandeshContact[]; pagination?: any }>(endpoint);
  return res.data?.items || [];
}

/**
 * Find or create a contact by phone number
 */
export async function findOrCreateSandeshContact(payload: {
  phoneNumber: string;
  firstName?: string;
  lastName?: string;
  companyName?: string;
  email?: string;
}): Promise<SandeshContact | null> {
  // 1. Clean phone number
  const cleanPhone = payload.phoneNumber.replace(/[^\d+]/g, '');
  if (!cleanPhone) return null;

  // 2. Search existing
  try {
    const existingContacts = await getSandeshContacts({ search: cleanPhone });
    const match = existingContacts.find(c => 
      c.phoneNumber.replace(/[^\d+]/g, '') === cleanPhone ||
      cleanPhone.endsWith(c.phoneNumber.replace(/[^\d+]/g, '').slice(-10))
    );
    if (match) return match;
  } catch (e) {
    console.warn('[Sandesh API] Search contact warning:', e);
  }

  // 3. Create if not found
  const createRes = await sandeshFetch<SandeshContact>('/contacts', {
    method: 'POST',
    body: JSON.stringify({
      phoneNumber: cleanPhone.startsWith('+') ? cleanPhone : `+${cleanPhone}`,
      firstName: payload.firstName || 'Lead',
      lastName: payload.lastName || '',
      email: payload.email || undefined,
    }),
  });

  if (createRes.success && createRes.data) {
    return createRes.data;
  }

  // If duplicate error returned, retry search
  if (createRes.statusCode === 409) {
    const retry = await getSandeshContacts({ search: cleanPhone });
    return retry[0] || null;
  }

  console.error('[Sandesh API] Failed to create contact:', createRes.message);
  return null;
}

/**
 * Get messages audit history
 */
export async function getSandeshMessages(query?: { page?: number; limit?: number }) {
  const params = new URLSearchParams();
  if (query?.page) params.set('page', String(query.page));
  if (query?.limit) params.set('limit', String(query.limit || 50));

  const endpoint = `/messages${params.toString() ? `?${params.toString()}` : ''}`;
  const res = await sandeshFetch<{ items: SandeshMessage[]; total?: number }>(endpoint);
  return res.data?.items || [];
}

/**
 * Send a WhatsApp message
 */
export async function sendSandeshMessage(payload: {
  connectionId: string;
  contactId: string;
  content: string;
  variables?: Record<string, string>;
  idempotencyKey?: string;
}) {
  const headers: Record<string, string> = {};
  if (payload.idempotencyKey) {
    headers['Idempotency-Key'] = payload.idempotencyKey;
  }

  return await sandeshFetch<any>('/messages', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      connectionId: payload.connectionId,
      contactId: payload.contactId,
      content: payload.content,
      variables: payload.variables || {},
    }),
  });
}
