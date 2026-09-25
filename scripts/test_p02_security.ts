import 'dotenv/config';
import { prisma } from '../src/lib/prisma';
import { encrypt, AUTH_COOKIE_NAME } from '../src/lib/auth-utils';
import axios from 'axios';

const BASE_URL = 'http://localhost:3001';

async function runTests() {
  console.log('=== STARTING P0.2 SECURITY & FUNCTIONAL TESTS ===\n');
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, details?: any) {
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName}`, details || '');
      failed++;
    }
  }

  // Set up test data
  // Ensure User 1 exists (SUPERADMIN)
  // Ensure User 2 exists (USER)
  const user1 = await prisma.user.findUnique({ where: { id: 1 } });
  const user2 = await prisma.user.findUnique({ where: { id: 2 } });
  if (!user1 || !user2) {
    throw new Error('Users 1 and 2 must exist for test');
  }

  // Ensure business 130 belongs to user 1
  await prisma.business.update({
    where: { id: 130 },
    data: { userId: 1, leadStatus: 'NEW' }
  });

  // Assign business 134 to user 2
  await prisma.business.update({
    where: { id: 134 },
    data: { userId: 2, leadStatus: 'NEW' }
  });

  // Generate tokens
  const user1Token = await encrypt({ id: 1, email: user1.email, role: user1.role });
  const user2Token = await encrypt({ id: 2, email: user2.email, role: user2.role });
  const invalidToken = 'eyJhbGciOiJIUzI1NiJ9.invalid.payload';

  console.log('--- 1. AUTHENTICATION TESTS ---');

  // 1.1 No authentication
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 134,
      leadStatus: 'CONTACTED'
    }, { validateStatus: () => true });
    assert(res.status === 401 && res.data?.error === 'Unauthorized', '1.1 No authentication returns 401 Unauthorized', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '1.1 No authentication returns 401', err.message);
  }

  // 1.2 Invalid authentication cookie
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 134,
      leadStatus: 'CONTACTED'
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${invalidToken}` },
      validateStatus: () => true
    });
    assert(res.status === 401 && res.data?.error === 'Unauthorized', '1.2 Invalid cookie token returns 401 Unauthorized', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '1.2 Invalid cookie token returns 401', err.message);
  }

  // 1.3 Invalid Bearer token
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 134,
      leadStatus: 'CONTACTED'
    }, {
      headers: { Authorization: `Bearer ${invalidToken}` },
      validateStatus: () => true
    });
    assert(res.status === 401 && res.data?.error === 'Unauthorized', '1.3 Invalid Bearer token returns 401 Unauthorized', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '1.3 Invalid Bearer token returns 401', err.message);
  }

  // 1.4 Valid authentication
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 134,
      leadStatus: 'CONTACTED'
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${user2Token}` },
      validateStatus: () => true
    });
    assert(res.status === 200 && res.data?.success === true, '1.4 Valid authentication via cookie succeeds with 200', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '1.4 Valid authentication succeeds', err.message);
  }

  // 1.5 Valid authentication via Bearer token
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 134,
      leadStatus: 'QUALIFIED'
    }, {
      headers: { Authorization: `Bearer ${user2Token}` },
      validateStatus: () => true
    });
    assert(res.status === 200 && res.data?.success === true, '1.5 Valid authentication via Bearer header succeeds with 200', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '1.5 Valid authentication via Bearer header', err.message);
  }

  console.log('\n--- 2. AUTHORIZATION & TENANT BOUNDARY TESTS ---');

  // 2.1 Authorized user updates own business
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 134,
      leadStatus: 'PROPOSAL'
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${user2Token}` },
      validateStatus: () => true
    });
    assert(res.status === 200 && res.data?.business?.leadStatus === 'PROPOSAL', '2.1 Authorized user can update own business', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '2.1 Authorized user updates own business', err.message);
  }

  // 2.2 Unauthorized user attempts update on another user's business (IDOR Prevention)
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 130, // Owned by user 1
      leadStatus: 'LOST'
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${user2Token}` }, // User 2 is not owner and not admin
      validateStatus: () => true
    });
    assert(res.status === 403 && res.data?.error === 'Forbidden', '2.2 Unauthorized user updating other user\'s business returns 403 Forbidden (IDOR blocked)', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '2.2 IDOR Prevention test', err.message);
  }

  // 2.3 Cross-tenant check: Verify DB was NOT modified by unauthorized attempt
  const biz130AfterAttempt = await prisma.business.findUnique({ where: { id: 130 } });
  assert(biz130AfterAttempt?.leadStatus === 'NEW', '2.3 Database record remains untouched after unauthorized attempt', { leadStatus: biz130AfterAttempt?.leadStatus });

  // 2.4 Admin user can update any business (established role model)
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 134, // Owned by user 2
      leadStatus: 'NEGOTIATION'
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${user1Token}` }, // User 1 is SUPERADMIN
      validateStatus: () => true
    });
    assert(res.status === 200 && res.data?.business?.leadStatus === 'NEGOTIATION', '2.4 Admin user (SUPERADMIN) authorized to update business', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '2.4 Admin user update', err.message);
  }

  console.log('\n--- 3. INPUT VALIDATION TESTS ---');

  // 3.1 Missing businessId
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      leadStatus: 'LOST'
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${user2Token}` },
      validateStatus: () => true
    });
    assert(res.status === 400 && res.data?.error?.includes('required'), '3.1 Missing businessId returns 400', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '3.1 Missing businessId', err.message);
  }

  // 3.2 Invalid businessId (non-numeric string)
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 'invalid_id',
      leadStatus: 'LOST'
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${user2Token}` },
      validateStatus: () => true
    });
    assert(res.status === 400 && res.data?.error === 'Invalid businessId', '3.2 Invalid businessId (string) returns 400', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '3.2 Invalid businessId (string)', err.message);
  }

  // 3.3 Invalid businessId (negative number)
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: -10,
      leadStatus: 'LOST'
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${user2Token}` },
      validateStatus: () => true
    });
    assert(res.status === 400 && res.data?.error === 'Invalid businessId', '3.3 Invalid businessId (negative) returns 400', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '3.3 Invalid businessId (negative)', err.message);
  }

  // 3.4 Missing leadStatus
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 134
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${user2Token}` },
      validateStatus: () => true
    });
    assert(res.status === 400 && res.data?.error?.includes('required'), '3.4 Missing leadStatus returns 400', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '3.4 Missing leadStatus', err.message);
  }

  // 3.5 Invalid leadStatus value (arbitrary string injection)
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 134,
      leadStatus: 'ARBITRARY_STATUS_HACK'
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${user2Token}` },
      validateStatus: () => true
    });
    assert(res.status === 400 && res.data?.error === 'Invalid leadStatus value', '3.5 Invalid leadStatus value returns 400', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '3.5 Invalid leadStatus value', err.message);
  }

  // 3.6 Malformed JSON
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, 'malformed-json{{', {
      headers: {
        Cookie: `${AUTH_COOKIE_NAME}=${user2Token}`,
        'Content-Type': 'application/json'
      },
      validateStatus: () => true
    });
    assert(res.status === 400, '3.6 Malformed JSON body returns 400', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '3.6 Malformed JSON body', err.message);
  }

  // 3.7 Mass assignment check (extra fields ignored)
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 134,
      leadStatus: 'WON',
      userId: 999, // Attempt to reassign ownership
      rating: 5.0  // Attempt to alter rating
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${user2Token}` },
      validateStatus: () => true
    });
    const biz134 = await prisma.business.findUnique({ where: { id: 134 } });
    assert(res.status === 200 && biz134?.userId === 2 && biz134?.leadStatus === 'WON', '3.7 Mass assignment ignored, only leadStatus updated', { status: res.status, userId: biz134?.userId, leadStatus: biz134?.leadStatus });
  } catch (err: any) {
    assert(false, '3.7 Mass assignment check', err.message);
  }

  console.log('\n--- 4. RESOURCE LOOKUP TESTS ---');

  // 4.1 Business not found (non-existent ID)
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 99999999,
      leadStatus: 'LOST'
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${user2Token}` },
      validateStatus: () => true
    });
    assert(res.status === 404 && res.data?.error === 'Business not found', '4.1 Non-existent business returns 404 Business not found', { status: res.status, data: res.data });
  } catch (err: any) {
    assert(false, '4.1 Non-existent business', err.message);
  }

  console.log('\n--- 5. FUNCTIONAL COMPATIBILITY TESTS ---');

  // 5.1 Update to LOST (used by lead-targeting and business-actions)
  try {
    const res = await axios.post<any>(`${BASE_URL}/api/businesses/update-status`, {
      businessId: 134,
      leadStatus: 'LOST'
    }, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${user2Token}` },
      validateStatus: () => true
    });
    assert(
      res.status === 200 && 
      res.data?.success === true && 
      res.data?.business?.id === 134 && 
      res.data?.business?.leadStatus === 'LOST',
      '5.1 Update to LOST returns { success: true, business: ... } compatible with frontend',
      { status: res.status, success: res.data?.success, leadStatus: res.data?.business?.leadStatus }
    );
  } catch (err: any) {
    assert(false, '5.1 Update to LOST frontend compatibility', err.message);
  }

  // 5.2 Verify DB status changed
  const biz134Final = await prisma.business.findUnique({ where: { id: 134 } });
  assert(biz134Final?.leadStatus === 'LOST', '5.2 Database status correctly persisted as LOST', { leadStatus: biz134Final?.leadStatus });

  console.log(`\n=== RESULTS: ${passed} PASSED, ${failed} FAILED ===\n`);
  if (failed > 0) {
    process.exit(1);
  }
}

runTests()
  .catch((err) => {
    console.error('Test execution error:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
