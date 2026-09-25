import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { getSandeshConnections, getSandeshContacts, getSandeshMessages } from '@/lib/sandesh';
import { normalizePhoneNumberSync, formatPhoneDisplay } from '@/lib/phone-normalizer';

export async function GET() {
  try {
    const session = await getSession();
    if (!session || !session.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const userId = Number(session.id);

    // 1. Fetch connections from Sandesh
    const connections = await getSandeshConnections();

    // 2. Fetch contacts from Sandesh
    const sandeshContacts = await getSandeshContacts({ limit: 100 });

    // 3. Fetch recent businesses with phone numbers from local DB
    const businesses = await prisma.business.findMany({
      where: {
        userId,
        phone: { not: null },
      },
      select: {
        id: true,
        name: true,
        phone: true,
        city: true,
        category: true,
        status: true,
        isHotLead: true,
        createdAt: true,
      },
      take: 60,
      orderBy: { id: 'desc' },
    });

    // 4. Fetch recent messages from Sandesh
    const recentMessages = await getSandeshMessages({ limit: 100 });

    // 5. Build conversation map by phone
    const conversationsMap = new Map<string, any>();

    // Add Sandesh contacts first
    for (const sc of sandeshContacts) {
      const cleanPhone = sc.phoneNumber.replace(/[^\d+]/g, '');
      const lastMsg = recentMessages.find(m => m.contactId === sc.id);

      conversationsMap.set(cleanPhone, {
        id: `sandesh-${sc.id}`,
        contactId: sc.id,
        name: sc.displayName || `${sc.firstName || ''} ${sc.lastName || ''}`.trim() || cleanPhone,
        phone: sc.phoneNumber,
        cleanPhone,
        source: 'SANDESH',
        companyName: sc.companyName || null,
        lastMessage: lastMsg?.content || null,
        lastMessageAt: lastMsg?.createdAt || sc.createdAt || null,
        lastDirection: lastMsg?.direction || 'OUTBOUND',
        status: sc.status || 'ACTIVE',
        businessId: null,
      });
    }

    // Merge/Add local businesses
    for (const biz of businesses) {
      if (!biz.phone) continue;
      const cleanPhone = normalizePhoneNumberSync(biz.phone, { city: biz.city, location: biz.city });
      const displayPhone = formatPhoneDisplay(cleanPhone);
      
      // Look for matching contact in map (e.g. matching last 10 digits)
      let existingKey: string | null = null;
      for (const key of conversationsMap.keys()) {
        if (key === cleanPhone || (key.length >= 10 && cleanPhone.endsWith(key.slice(-10)))) {
          existingKey = key;
          break;
        }
      }

      if (existingKey) {
        const existing = conversationsMap.get(existingKey);
        existing.businessId = biz.id;
        existing.name = biz.name || existing.name;
        existing.category = biz.category;
        existing.city = biz.city;
        existing.leadStatus = biz.status;
        existing.isHotLead = biz.isHotLead;
      } else {
        conversationsMap.set(cleanPhone, {
          id: `biz-${biz.id}`,
          contactId: null,
          name: biz.name,
          phone: displayPhone || biz.phone,
          cleanPhone,
          source: 'EXTRACTLY_LEAD',
          category: biz.category,
          city: biz.city,
          leadStatus: biz.status,
          isHotLead: biz.isHotLead,
          lastMessage: null,
          lastMessageAt: biz.createdAt || null,
          lastDirection: null,
          status: 'LEAD',
          businessId: biz.id,
        });
      }
    }

    const conversations = Array.from(conversationsMap.values());

    return NextResponse.json({
      success: true,
      connections,
      conversations,
      activeConnection: connections.find(c => c.status === 'CONNECTED') || connections[0] || null,
    });
  } catch (error: any) {
    console.error('[API] Error loading conversations:', error);
    return NextResponse.json({ error: error.message || 'Failed to load conversations' }, { status: 500 });
  }
}
