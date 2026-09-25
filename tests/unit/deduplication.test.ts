import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateFingerprint, generateSlug } from '../../src/lib/import-utils';
import { normalizePhoneNumberSync } from '../../src/lib/phone-normalizer';

describe('Unit: Deduplication & Normalization Logic', () => {
  it('identifies same business with matching normalized name and digits', () => {
    // Exact match after punctuation and symbol stripping
    const fp1 = generateFingerprint('Apex Dental Care!', '(415) 555-0199', '123 Market St');
    const fp2 = generateFingerprint('apex dental care', '415-555-0199', '123 Market St');

    assert.equal(
      fp1,
      fp2,
      'Businesses with case/punctuation variations and matching phone digits must produce identical fingerprints'
    );
  });

  it('generates consistent phone normalization for identical numbers formatted differently', () => {
    const phoneRaw1 = '+1 (415) 555-0199';
    const phoneRaw2 = '0014155550199';
    const phoneRaw3 = '4155550199';

    const normalized1 = normalizePhoneNumberSync(phoneRaw1);
    const normalized2 = normalizePhoneNumberSync(phoneRaw2);
    const normalized3 = normalizePhoneNumberSync(phoneRaw3, { city: 'san francisco' });

    assert.equal(normalized1, '+14155550199');
    assert.equal(normalized2, '+14155550199');
    assert.equal(normalized3, '+14155550199');
  });

  it('normalizes Indian geographic phone context correctly', () => {
    const phoneRaw = '9876543210';
    const normalized = normalizePhoneNumberSync(phoneRaw, { city: 'mumbai' });
    assert.equal(normalized, '+919876543210');
  });

  it('differentiates different businesses sharing the same phone number', () => {
    const fp1 = generateFingerprint('Dr. Smith Family Clinic', '+1 415 555 0199', '100 Main St');
    const fp2 = generateFingerprint('Green Valley Spa', '+1 415 555 0199', '100 Main St');

    assert.notEqual(
      fp1,
      fp2,
      'Distinct business names sharing a phone line must not produce conflicting collision fingerprints'
    );
  });

  it('differentiates completely different businesses', () => {
    const fp1 = generateFingerprint('Apex Dental', '+1 415 555 0199', '123 Market St');
    const fp2 = generateFingerprint('Beacon Law Partners', '+1 212 555 0188', '500 5th Ave');

    assert.notEqual(fp1, fp2);
  });

  it('handles missing phone by utilizing normalized address for deduplication', () => {
    const fp1 = generateFingerprint('Summit Fitness Gym', null, '450 Castro Street, Suite A');
    const fp2 = generateFingerprint('Summit Fitness Gym', '', '450 Castro Street, Suite A');

    assert.equal(fp1, fp2, 'Missing/empty phones must match when name and address are identical');
    assert.ok(fp1.includes('summitfitnessgym__450castrost'), 'Address should be included in fingerprint');
  });

  it('handles missing website without impacting fingerprint generation', () => {
    const fp = generateFingerprint('Local Barber Shop', '+1 650 555 0144', null);
    assert.equal(fp, 'localbarbershop_16505550144_');
  });

  it('generates URL-safe slugs with unique entropy', () => {
    const slug1 = generateSlug('Dr. John Smith, DDS', 'San Francisco, CA');
    const slug2 = generateSlug('Dr. John Smith, DDS', 'San Francisco, CA');

    assert.ok(slug1.includes('dr-john-smith-dds'));
    assert.ok(slug1.includes('san-francisco'));
    // Slugs should have distinct hash suffixes to prevent URL collision
    assert.notEqual(slug1, slug2);
  });
});
