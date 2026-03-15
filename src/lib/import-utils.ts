/**
 * Data normalization and utility functions for business data imports.
 */

/**
 * Normalizes phone numbers by removing all non-numeric characters.
 */
export function normalizePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  return digits.length > 0 ? digits : null;
}

/**
 * Validates and normalizes website URLs.
 */
export function normalizeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  let normalized = url.trim().toLowerCase();
  
  // Basic correction for common mistakes
  if (!normalized.startsWith('http')) {
    normalized = 'https://' + normalized;
  }
  
  try {
    const parsed = new URL(normalized);
    // Ensure it has a hostname and it's not just a relative path
    if (parsed.hostname.includes('.')) {
      return normalized;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Generates a unique fingerprint for a business based on name, phone, and address.
 * Matches logic used in scraper-core.ts to ensure consistency.
 */
export function generateFingerprint(name: string, phone: string | null, address?: string | null): string {
  if (!name) return `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  const normalizedName = name.toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/\b(inc|ltd|corp|co|limited|corporation|llc|plc)\b/g, '');
    
  const normalizedPhone = phone ? phone.replace(/\D/g, '') : '';
  
  let normalizedAddress = '';
  if (!normalizedPhone && address) {
    normalizedAddress = address.toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .substring(0, 30);
  }
  
  return `${normalizedName}_${normalizedPhone}_${normalizedAddress}`;
}

/**
 * Generates a URL-safe slug for a business.
 */
export function generateSlug(name: string, location?: string | null): string {
  const slugify = (s: string) =>
    s.toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .substring(0, 40);

  const namePart = slugify(name || 'business');
  const locPart = location ? slugify(location.split(',')[0]).substring(0, 20) : '';
  const hash = Math.random().toString(36).substring(2, 6);
  return [namePart, locPart, hash].filter(Boolean).join('-');
}

/**
 * Trims and cleans up text fields.
 */
export function cleanText(text: any): string | null {
  if (text === null || text === undefined) return null;
  const cleaned = String(text).trim();
  return cleaned.length > 0 ? cleaned : null;
}
