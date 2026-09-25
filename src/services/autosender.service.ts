/**
 * AutoSender Service
 * Handles: 
 *  1. AI message generation via OpenRouter (google/gemma-4-31b-it:free)
 *  2. WhatsApp message delivery via MessageAutoSender API
 */

const AUTOSENDER_BASE = process.env.AUTOSENDER_API_URL || 'https://app.messageautosender.com/api/v1';
const AUTOSENDER_TOKEN = process.env.AUTOSENDER_API_TOKEN || '76857ba01d2fb1c921a7f324d4083be454d2abb3b2913f6e7e';
const AUTOSENDER_CHANNEL = process.env.AUTOSENDER_CHANNEL_ID || '48303';

const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY || '';
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'google/gemma-4-31b-it:free';

export interface BusinessContext {
  name: string;
  category?: string | null;
  city?: string | null;
  website?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
  businessType?: string | null;
  demoUrl?: string | null;
  seoScore?: number | null;
  opportunity?: string | null;
}

// ─────────────────────────────────────────────
//  AI Message Generator (OpenRouter)
// ─────────────────────────────────────────────
export async function generateAIMessage(
  business: BusinessContext,
  template?: string | null
): Promise<string> {
  const demoLink = business.demoUrl || 'https://extractly.ai/demo';

  const systemPrompt = `You are an expert B2B sales copywriter specializing in AI solutions for businesses.
Your task is to write a short, personalized WhatsApp message (under 200 words) that:
1. Addresses the business owner by name or business name
2. Identifies a specific pain point or opportunity for their type of business
3. Pitches our AI solutions product in ONE sentence
4. Includes a clear CTA with the demo link
5. Sounds human, warm, and conversational — NOT salesy or robotic
6. Ends with: "Reply YES to learn more or STOP to opt out."

Keep it concise — WhatsApp messages should be brief and scannable.`;

  const userPrompt = template
    ? `Use this template as a guide (personalize for the business below):\n${template}\n\nBusiness Details:\n- Name: ${business.name}\n- Category: ${business.category || 'Unknown'}\n- Type: ${business.businessType || business.category || 'business'}\n- City: ${business.city || 'your city'}\n- Website: ${business.website || 'None'}\n- Rating: ${business.rating || 'N/A'} (${business.reviewCount || 0} reviews)\n- SEO Score: ${business.seoScore || 'N/A'}/100\n- Demo Link: ${demoLink}`
    : `Write a personalized WhatsApp sales message for this business:
- Business Name: ${business.name}
- Industry/Category: ${business.category || business.businessType || 'local business'}
- Business Type: ${business.businessType || 'business'}
- City: ${business.city || 'their city'}
- Website: ${business.website || 'None (they may need one!)'}
- Google Rating: ${business.rating || 'N/A'} stars with ${business.reviewCount || 0} reviews
- SEO Score: ${business.seoScore || 'N/A'}/100 (if low, mention we can help)
- Known Opportunity: ${business.opportunity || 'Improve their digital presence with AI'}
- Our Demo Link: ${demoLink}

The message should be 3-4 short paragraphs max. Mention a specific pain point relevant to their industry.`;

  try {
    const apiKey = process.env.OPENROUTER_API_KEY || OPENROUTER_KEY;
    const model = process.env.OPENROUTER_MODEL || OPENROUTER_MODEL;

    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://extractly.ai',
        'X-Title': 'Extractly AI AutoSender',
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: 400,
        temperature: 0.85,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`OpenRouter error ${res.status}: ${err}`);
    }

    const json = await res.json();
    const message = json.choices?.[0]?.message?.content?.trim();
    if (!message) throw new Error('Empty response from OpenRouter');
    return message;
  } catch (err) {
    console.error('[AutoSender] AI generation failed, using fallback template:', err);
    // Fallback template if AI fails
    return `Hi ${business.name}! 👋

We noticed your business ${business.city ? `in ${business.city}` : ''} could benefit from AI-powered tools to grow faster and save time.

We help businesses like yours automate customer outreach, improve their online presence, and convert more leads using AI.

Check out our demo here: ${demoLink}

Reply YES to learn more or STOP to opt out.`;
  }
}

import { findOrCreateSandeshContact, getSandeshConnections, sendSandeshMessage } from '@/lib/sandesh';

export interface SendMessageResult {
  success: boolean;
  messageId?: string;
  error?: string;
  warning?: string;
}

import { resolvePhoneWithAI, PhoneContext } from '@/lib/phone-normalizer';

export async function sendWhatsAppMessage(
  phone: string,
  message: string,
  channelId?: string,
  apiToken?: string,
  context?: PhoneContext
): Promise<SendMessageResult> {
  const cleanPhone = await resolvePhoneWithAI(phone, context);
  if (!cleanPhone) {
    return { success: false, error: 'Invalid phone number' };
  }

  try {
    // 1. Resolve or create contact in Sandesh Public API with proper country code
    const contact = await findOrCreateSandeshContact({
      phoneNumber: cleanPhone,
      firstName: context?.name || 'Lead',
    });

    if (!contact) {
      return { success: false, error: 'Could not resolve contact in Sandesh WhatsApp API' };
    }

    // 2. Resolve active WhatsApp connection in Sandesh
    const connections = await getSandeshConnections();
    const activeConnection = connections.find(c => c.status === 'CONNECTED') || connections[0];

    if (!activeConnection) {
      return { 
        success: false, 
        warning: 'NO_ACTIVE_CONNECTION',
        error: 'No active WhatsApp connection found in Sandesh. Please scan the QR code in your Sandesh dashboard to connect WhatsApp.' 
      };
    }

    // 3. Dispatch via Sandesh Public API
    const idempotencyKey = `auto-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    const sendRes = await sendSandeshMessage({
      connectionId: activeConnection.id,
      contactId: contact.id,
      content: message,
      idempotencyKey,
    });

    if (sendRes.success) {
      return { success: true, messageId: sendRes.data?.id || 'sent' };
    } else {
      return { success: false, error: sendRes.message || 'WhatsApp sending failed on Sandesh platform' };
    }
  } catch (err: any) {
    console.error('[AutoSender] Sandesh dispatch error:', err);
    return { success: false, error: err.message || 'Failed to dispatch via Sandesh API' };
  }
}

// ─────────────────────────────────────────────
//  Fetch MessageAutoSender account token via login
// ─────────────────────────────────────────────
export async function getAutosenderToken(username: string, password: string): Promise<string | null> {
  try {
    const res = await fetch(`${AUTOSENDER_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    return data.token || data.access_token || null;
  } catch {
    return null;
  }
}
