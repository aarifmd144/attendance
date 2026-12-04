/**
 * Comprehensive Automated Verification Suite for Isolated Extension Modules
 * Tests:
 * 1. Module 1: Food Ordering System
 *    - Store Session Status (initial: closed)
 *    - Restricted State: Attempting to place order when closed -> Expects 403 Forbidden
 *    - Food Owner opens session -> isStoreOpen = true
 *    - Employee places order when open -> 201 Created
 *    - Food Owner updates order status -> 200 OK
 *    - Food Owner closes session -> isStoreOpen = false
 *    - Attempting to place order again -> Expects 403 Forbidden
 * 2. Module 2: Group Chat Management System
 *    - Create Group (Creator becomes Group Admin)
 *    - Member Directory: Inspect members count and list
 *    - Group Info Management: Update Name and Description
 *    - Admin-only enforcement: Non-admin trying to remove a member -> 403 Forbidden
 *    - Admin-only enforcement: Non-admin trying to delete group -> 403 Forbidden
 *    - Group Admin removes member -> 200 OK
 *    - Group Admin deletes group -> 200 OK
 */

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'attendance-system-jwt-secret-key-2024-production-ready';
const BASE_URL = 'http://localhost:5000/api/v2/modules';

// Mock tokens for testing without relying on database password hashes
const adminToken = jwt.sign(
  { id: 'user_admin_test', email: 'admin@test.com', role: 'ADMIN' },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const foodOwnerToken = jwt.sign(
  { id: 'user_foodowner_test', email: 'foodowner@test.com', role: 'FOOD_OWNER' },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const employeeToken = jwt.sign(
  { id: 'user_emp1_test', email: 'employee1@test.com', role: 'EMPLOYEE' },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const employeeToken2 = jwt.sign(
  { id: 'user_emp2_test', email: 'employee2@test.com', role: 'EMPLOYEE' },
  JWT_SECRET,
  { expiresIn: '1h' }
);

async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  const fetchOptions = {
    method: options.method || 'GET',
    headers,
  };
  if (options.body) {
    fetchOptions.body = JSON.stringify(options.body);
  }

  const res = await fetch(url, fetchOptions);
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}

async function runTestSuite() {
  console.log('========================================================');
  console.log('🚀 TESTING ISOLATED FEATURE MODULES (V2 NAMESPACED API)');
  console.log('========================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition, testName) {
    total++;
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${testName}`);
    }
  }

  try {
    // ---------------------------------------------------------
    // TEST 1: Check Initial Store Status (Closed)
    // ---------------------------------------------------------
    console.log('📦 MODULE 1: FOOD ORDERING SYSTEM TESTS');
    const statusRes = await request('/food/session/status', {
      headers: { Authorization: `Bearer ${employeeToken}` },
    });
    assert(statusRes.status === 200, 'GET /food/session/status returns 200');
    assert(statusRes.data?.data?.isStoreOpen === false, 'Store initial state isStoreOpen === false');

    // ---------------------------------------------------------
    // TEST 2: Employee Orders when Store is Closed (Expect 403 Forbidden)
    // ---------------------------------------------------------
    const closedOrderRes = await request('/food/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${employeeToken}` },
      body: {
        items: [{ menuItemId: 'item_1', name: 'Masala Chai', price: 20, quantity: 2 }],
      },
    });
    assert(closedOrderRes.status === 403, 'Order attempt when store closed returns 403 Forbidden');
    assert(
      closedOrderRes.data?.message?.includes('Ordering is currently closed'),
      '403 Error message informs user that store is waiting for Food Owner'
    );

    // ---------------------------------------------------------
    // TEST 3: Food Owner Opens Store Session
    // ---------------------------------------------------------
    const openRes = await request('/food/session/open', {
      method: 'POST',
      headers: { Authorization: `Bearer ${foodOwnerToken}` },
      body: { notes: 'Morning Breakfast Session' },
    });
    assert(openRes.status === 200, 'Food Owner POST /food/session/open returns 200');
    assert(openRes.data?.data?.isStoreOpen === true, 'Store session is now OPEN (isStoreOpen === true)');

    // ---------------------------------------------------------
    // TEST 4: Employee Places Food Order when Store is Open (Expect 201 Created)
    // ---------------------------------------------------------
    const openOrderRes = await request('/food/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${employeeToken}` },
      body: {
        items: [
          { menuItemId: 'item_1', name: 'Masala Chai', price: 20, quantity: 2 },
          { menuItemId: 'item_3', name: 'Crispy Veg Samosa (2 pcs)', price: 35, quantity: 1 },
        ],
        notes: 'Extra hot tea please',
      },
    });
    assert(openOrderRes.status === 201, 'Employee POST /food/orders returns 201 Created when open');
    const placedOrder = openOrderRes.data?.data;
    assert(placedOrder?.totalAmount === 75, 'Total order amount correctly calculated (20*2 + 35 = 75)');
    assert(placedOrder?.status === 'PENDING', 'New order has status PENDING');

    // ---------------------------------------------------------
    // TEST 5: Food Owner Updates Order Status
    // ---------------------------------------------------------
    const updateOrderRes = await request(`/food/orders/${placedOrder.id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${foodOwnerToken}` },
      body: { status: 'ACCEPTED' },
    });
    assert(updateOrderRes.status === 200, 'Food Owner updates order status to ACCEPTED');

    // ---------------------------------------------------------
    // TEST 6: Food Owner Closes Store Session
    // ---------------------------------------------------------
    const closeRes = await request('/food/session/close', {
      method: 'POST',
      headers: { Authorization: `Bearer ${foodOwnerToken}` },
      body: { reason: 'Breakfast hours ended' },
    });
    assert(closeRes.status === 200, 'Food Owner POST /food/session/close returns 200');
    assert(closeRes.data?.data?.isStoreOpen === false, 'Store session is now CLOSED (isStoreOpen === false)');

    // ---------------------------------------------------------
    // TEST 7: Employee Orders after Session Closed (Expect 403 Forbidden)
    // ---------------------------------------------------------
    const postCloseOrderRes = await request('/food/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${employeeToken}` },
      body: {
        items: [{ menuItemId: 'item_1', name: 'Masala Chai', price: 20, quantity: 1 }],
      },
    });
    assert(postCloseOrderRes.status === 403, 'Order attempt after session close returns 403 Forbidden');

    // ---------------------------------------------------------
    // TEST 8: Group Chat - Create Group (Creator is Group Admin)
    // ---------------------------------------------------------
    console.log('\n💬 MODULE 2: GROUP CHAT MANAGEMENT SYSTEM TESTS');
    const createGroupRes = await request('/chat/groups', {
      method: 'POST',
      headers: { Authorization: `Bearer ${employeeToken}` }, // employeeToken is admin of this group
      body: {
        name: 'Product Design Squad',
        description: 'Sync channel for UI/UX prototypes and review',
        initialMemberIds: ['user_emp2_test'],
      },
    });
    assert(createGroupRes.status === 201, 'POST /chat/groups creates new group (201 Created)');
    const createdGroup = createGroupRes.data?.data;
    assert(createdGroup?.adminId === 'user_emp1_test', 'Creator is designated as Group Admin');
    assert(createdGroup?.members?.length === 2, 'Group has 2 members initialized');

    // ---------------------------------------------------------
    // TEST 9: Member Directory (Count and Full List)
    // ---------------------------------------------------------
    const membersRes = await request(`/chat/groups/${createdGroup.id}/members`, {
      headers: { Authorization: `Bearer ${employeeToken2}` },
    });
    assert(membersRes.status === 200, 'GET /chat/groups/:id/members returns 200');
    assert(membersRes.data?.data?.totalCount === 2, 'Member directory accurately reports totalCount = 2');
    assert(membersRes.data?.data?.members?.length === 2, 'Member directory provides full list of members');

    // ---------------------------------------------------------
    // TEST 10: Group Info Management (Update Name and Description)
    // ---------------------------------------------------------
    const updateInfoRes = await request(`/chat/groups/${createdGroup.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${employeeToken}` },
      body: {
        name: 'Product Design & Research Squad',
        description: 'Updated channel purpose: UI/UX & User Testing Sync',
      },
    });
    assert(updateInfoRes.status === 200, 'PATCH /chat/groups/:id updates group name & description');
    assert(
      updateInfoRes.data?.data?.name === 'Product Design & Research Squad',
      'Group name successfully updated'
    );

    // ---------------------------------------------------------
    // TEST 11: Admin-Only Controls: Non-Admin attempts Remove Member (Expect 403 Forbidden)
    // ---------------------------------------------------------
    const unauthorizedRemoveRes = await request(
      `/chat/groups/${createdGroup.id}/members/user_emp1_test`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${employeeToken2}` }, // Regular member, NOT group admin
      }
    );
    assert(
      unauthorizedRemoveRes.status === 403,
      'Non-Admin attempting to remove member returns 403 Forbidden'
    );
    assert(
      unauthorizedRemoveRes.data?.message?.includes('Only the Group Admin'),
      '403 response explicitly enforces Group Admin permission'
    );

    // ---------------------------------------------------------
    // TEST 12: Admin-Only Controls: Non-Admin attempts Delete Group (Expect 403 Forbidden)
    // ---------------------------------------------------------
    const unauthorizedDeleteRes = await request(`/chat/groups/${createdGroup.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${employeeToken2}` }, // Regular member, NOT group admin
    });
    assert(
      unauthorizedDeleteRes.status === 403,
      'Non-Admin attempting to delete group returns 403 Forbidden'
    );

    // ---------------------------------------------------------
    // TEST 13: Admin-Only Controls: Group Admin removes member (Expect 200 OK)
    // ---------------------------------------------------------
    const authorizedRemoveRes = await request(
      `/chat/groups/${createdGroup.id}/members/user_emp2_test`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${employeeToken}` }, // Group Admin
      }
    );
    assert(authorizedRemoveRes.status === 200, 'Group Admin DELETE /members/:id succeeds (200 OK)');
    assert(
      authorizedRemoveRes.data?.data?.members?.length === 1,
      'Member count reduced to 1 after admin removal'
    );

    // ---------------------------------------------------------
    // TEST 14: Admin-Only Controls: Group Admin deletes group (Expect 200 OK)
    // ---------------------------------------------------------
    const authorizedDeleteRes = await request(`/chat/groups/${createdGroup.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${employeeToken}` }, // Group Admin
    });
    assert(authorizedDeleteRes.status === 200, 'Group Admin DELETE /groups/:id permanently deletes group');

    console.log('\n========================================================');
    console.log(`📊 TEST RESULTS: ${passed}/${total} PASSED`);
    console.log('========================================================');
  } catch (err) {
    console.error('Test Suite encountered error:', err);
  }
}

// Run test if server is up
runTestSuite();
