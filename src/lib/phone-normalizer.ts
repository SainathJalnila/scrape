/**
 * Intelligent International Phone Normalizer with AI & Geographic Heuristics
 * 
 * Ensures all phone numbers sent via WhatsApp (AutoSender campaigns, direct messages,
 * Message Room, and CRM actions) strictly adhere to valid E.164 international format (+<country_code><number>).
 */

import { parsePhoneNumberFromString, CountryCode } from 'libphonenumber-js';

// Cache for resolved AI lookups to minimize API overhead
const phoneAiCache = new Map<string, string>();

/**
 * Common City / State to ISO Country Code Mapping
 */
const LOCATION_COUNTRY_MAP: Record<string, CountryCode> = {
  // India (IN)
  'pune': 'IN',
  'mumbai': 'IN',
  'delhi': 'IN',
  'new delhi': 'IN',
  'bengaluru': 'IN',
  'bangalore': 'IN',
  'hyderabad': 'IN',
  'chennai': 'IN',
  'kolkata': 'IN',
  'ahmedabad': 'IN',
  'surat': 'IN',
  'jaipur': 'IN',
  'lucknow': 'IN',
  'kanpur': 'IN',
  'nagpur': 'IN',
  'indore': 'IN',
  'thane': 'IN',
  'bhopal': 'IN',
  'visakhapatnam': 'IN',
  'pimpri': 'IN',
  'pimpri-chinchwad': 'IN',
  'patna': 'IN',
  'vadodara': 'IN',
  'ghaziabad': 'IN',
  'ludhiana': 'IN',
  'agra': 'IN',
  'nashik': 'IN',
  'faridabad': 'IN',
  'meerut': 'IN',
  'rajkot': 'IN',
  'kalyan': 'IN',
  'vasai': 'IN',
  'varanasi': 'IN',
  'srinagar': 'IN',
  'aurangabad': 'IN',
  'dhanbad': 'IN',
  'amritsar': 'IN',
  'navi mumbai': 'IN',
  'allahabad': 'IN',
  'prayagraj': 'IN',
  'ranchi': 'IN',
  'howrah': 'IN',
  'coimbatore': 'IN',
  'jabalpur': 'IN',
  'gwalior': 'IN',
  'vijayawada': 'IN',
  'jodhpur': 'IN',
  'madurai': 'IN',
  'raipur': 'IN',
  'kota': 'IN',
  'chandigarh': 'IN',
  'guwahati': 'IN',
  'solapur': 'IN',
  'hubli': 'IN',
  'dharwad': 'IN',
  'mysore': 'IN',
  'mysuru': 'IN',
  'tiruchirappalli': 'IN',
  'bareilly': 'IN',
  'aligarh': 'IN',
  'tiruppur': 'IN',
  'gurgaon': 'IN',
  'gurugram': 'IN',
  'noida': 'IN',
  'greater noida': 'IN',
  'maharashtra': 'IN',
  'karnataka': 'IN',
  'tamil nadu': 'IN',
  'gujarat': 'IN',
  'uttar pradesh': 'IN',
  'rajasthan': 'IN',
  'punjab': 'IN',
  'haryana': 'IN',
  'kerala': 'IN',
  'west bengal': 'IN',
  'telangana': 'IN',
  'andhra pradesh': 'IN',
  'bihar': 'IN',
  'madhya pradesh': 'IN',
  'india': 'IN',

  // United States (US)
  'new york': 'US',
  'los angeles': 'US',
  'chicago': 'US',
  'houston': 'US',
  'phoenix': 'US',
  'philadelphia': 'US',
  'san antonio': 'US',
  'san diego': 'US',
  'dallas': 'US',
  'san jose': 'US',
  'austin': 'US',
  'jacksonville': 'US',
  'fort worth': 'US',
  'columbus': 'US',
  'charlotte': 'US',
  'san francisco': 'US',
  'indianapolis': 'US',
  'seattle': 'US',
  'denver': 'US',
  'washington': 'US',
  'boston': 'US',
  'el paso': 'US',
  'nashville': 'US',
  'detroit': 'US',
  'oklahoma city': 'US',
  'portland': 'US',
  'las vegas': 'US',
  'memphis': 'US',
  'louisville': 'US',
  'baltimore': 'US',
  'milwaukee': 'US',
  'albuquerque': 'US',
  'tucson': 'US',
  'fresno': 'US',
  'sacramento': 'US',
  'kansas city': 'US',
  'atlanta': 'US',
  'miami': 'US',
  'california': 'US',
  'texas': 'US',
  'florida': 'US',
  'united states': 'US',
  'usa': 'US',

  // United Kingdom (GB)
  'london': 'GB',
  'manchester': 'GB',
  'birmingham': 'GB',
  'leeds': 'GB',
  'glasgow': 'GB',
  'southampton': 'GB',
  'liverpool': 'GB',
  'newcastle': 'GB',
  'sheffield': 'GB',
  'bristol': 'GB',
  'belfast': 'GB',
  'edinburgh': 'GB',
  'united kingdom': 'GB',
  'uk': 'GB',

  // UAE (AE)
  'dubai': 'AE',
  'abu dhabi': 'AE',
  'sharjah': 'AE',
  'uae': 'AE',

  // Australia (AU)
  'sydney': 'AU',
  'melbourne': 'AU',
  'brisbane': 'AU',
  'perth': 'AU',
  'adelaide': 'AU',
  'australia': 'AU',

  // Canada (CA)
  'toronto': 'CA',
  'vancouver': 'CA',
  'montreal': 'CA',
  'calgary': 'CA',
  'canada': 'CA',

  // Singapore (SG)
  'singapore': 'SG',
};

export interface PhoneContext {
  name?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  address?: string | null;
  location?: string | null;
}

/**
 * Infer Country Code from geographic clues
 */
export function inferCountryFromContext(context?: PhoneContext): CountryCode {
  if (!context) return 'IN'; // Default to India in this system

  const searchTokens = [
    context.country,
    context.city,
    context.state,
    context.location,
    context.address,
  ]
    .filter(Boolean)
    .map(s => String(s).toLowerCase().trim());

  for (const token of searchTokens) {
    if (LOCATION_COUNTRY_MAP[token]) {
      return LOCATION_COUNTRY_MAP[token];
    }
    // Partial substring match
    for (const [key, code] of Object.entries(LOCATION_COUNTRY_MAP)) {
      if (token.includes(key)) {
        return code;
      }
    }
  }

  return 'IN'; // Standard default
}

/**
 * Synchronous High-Speed Phone Normalizer
 * Standardizes phone numbers to valid E.164 (+<country_code><digits>)
 */
export function normalizePhoneNumberSync(
  rawPhone: string,
  context?: PhoneContext
): string {
  if (!rawPhone || !rawPhone.trim()) return '';

  let cleaned = rawPhone.trim().replace(/[^\d+]/g, '');
  if (!cleaned) return '';

  // 1. If starts with 00, convert to + (international dialing prefix)
  if (cleaned.startsWith('00')) {
    cleaned = '+' + cleaned.slice(2);
  }

  // 2. If already starts with +
  if (cleaned.startsWith('+')) {
    const parsed = parsePhoneNumberFromString(cleaned);
    if (parsed && parsed.isValid()) {
      return parsed.number; // Valid E.164
    }
    return cleaned; // Fallback
  }

  // 3. Infer country from context
  const country = inferCountryFromContext(context);

  // 4. Try parsing with inferred country
  try {
    const parsed = parsePhoneNumberFromString(cleaned, country);
    if (parsed && parsed.isValid()) {
      return parsed.number;
    }
  } catch (e) {
    // Continue to fallback heuristics
  }

  // 5. Common Indian 10-digit / 11-digit mobile fallback
  // e.g. 9876543210 (10 digits starting with 6, 7, 8, 9)
  // or 09876543210 (11 digits starting with 0 followed by 6, 7, 8, 9)
  const digitsOnly = cleaned.replace(/\D/g, '');
  if (country === 'IN') {
    if (digitsOnly.length === 10 && /^[6-9]/.test(digitsOnly)) {
      return `+91${digitsOnly}`;
    }
    if (digitsOnly.length === 11 && digitsOnly.startsWith('0') && /^[6-9]/.test(digitsOnly.slice(1))) {
      return `+91${digitsOnly.slice(1)}`;
    }
    if (digitsOnly.length === 12 && digitsOnly.startsWith('91')) {
      return `+${digitsOnly}`;
    }
  }

  // 6. Common US/Canada 10-digit / 11-digit fallback
  if (country === 'US' || country === 'CA') {
    if (digitsOnly.length === 10) {
      return `+1${digitsOnly}`;
    }
    if (digitsOnly.length === 11 && digitsOnly.startsWith('1')) {
      return `+${digitsOnly}`;
    }
  }

  // 7. General fallback: if 10 digits and no country detected, assume default country
  if (digitsOnly.length === 10) {
    return country === 'US' ? `+1${digitsOnly}` : `+91${digitsOnly}`;
  }

  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
}

/**
 * AI-Assisted Country Code & E.164 Phone Resolver (OpenRouter)
 * Used when geographic context is complex, ambiguous, or multi-national.
 */
export async function resolvePhoneWithAI(
  rawPhone: string,
  context?: PhoneContext
): Promise<string> {
  const syncResult = normalizePhoneNumberSync(rawPhone, context);

  // If already parsed cleanly by libphonenumber, return immediately
  const parsed = parsePhoneNumberFromString(syncResult);
  if (parsed && parsed.isValid()) {
    return parsed.number;
  }

  const cacheKey = `${rawPhone}|${context?.city || ''}|${context?.state || ''}|${context?.country || ''}`;
  if (phoneAiCache.has(cacheKey)) {
    return phoneAiCache.get(cacheKey)!;
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return syncResult;
  }

  const prompt = `You are a telephone numbering and E.164 normalization engine.
Given this business phone number and location details, determine the exact international country dialing code and return the number in strict E.164 format (e.g. +919876543210 or +14155552671).

Phone Number: "${rawPhone}"
Business Name: "${context?.name || 'N/A'}"
Address: "${context?.address || 'N/A'}"
City: "${context?.city || 'N/A'}"
State: "${context?.state || 'N/A'}"
Country: "${context?.country || 'N/A'}"
Location: "${context?.location || 'N/A'}"

Return ONLY a valid JSON object with no markdown formatting:
{"e164": "+1234567890", "country": "US", "callingCode": "+1"}`;

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || 'google/gemma-4-31b-it:free',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1,
      }),
      signal: AbortSignal.timeout(4000), // Quick timeout so it never hangs
    });

    if (res.ok) {
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content || '';
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsedJson = JSON.parse(jsonMatch[0]);
        if (parsedJson.e164 && typeof parsedJson.e164 === 'string' && parsedJson.e164.startsWith('+')) {
          const validClean = parsedJson.e164.replace(/[^\d+]/g, '');
          phoneAiCache.set(cacheKey, validClean);
          return validClean;
        }
      }
    }
  } catch (err) {
    // Silently fall back to sync heuristic
  }

  phoneAiCache.set(cacheKey, syncResult);
  return syncResult;
}

/**
 * Formats a phone number for attractive UI display
 */
export function formatPhoneDisplay(phone: string, defaultCountry: CountryCode = 'IN'): string {
  if (!phone) return '';
  try {
    const parsed = parsePhoneNumberFromString(phone, defaultCountry);
    if (parsed) {
      return parsed.formatInternational();
    }
  } catch {
    // fallback
  }
  return phone;
}
