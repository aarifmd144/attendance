import http from 'http';
import jwt from 'jsonwebtoken';
import { app } from './src/index';
import { foodOrderingStore } from './src/modules/food-ordering/foodOrdering.store';
import { groupChatStore } from './src/modules/group-chat/groupChat.store';

const TEST_PORT = 5099;
const JWT_SECRET = process.env.JWT_SECRET || 'attendance-system-jwt-secret-key-2024-production-ready';
const BASE_URL = `http://localhost:${TEST_PORT}/api/v2/modules`;

// Tokens with mock user payloads matching req.user interface
const adminToken = jwt.sign(
  { id: 'usr_admin_test', email: 'admin@company.com', role: 'ADMIN' },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const foodOwnerToken = jwt.sign(
  { id: 'usr_foodowner_test', email: 'foodowner@company.com', role: 'FOOD_OWNER' },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const employeeToken = jwt.sign(
  { id: 'usr_emp1_test', email: 'emp1@company.com', role: 'EMPLOYEE' },
  JWT_SECRET,
  { expiresIn: '1h' }
);

const employeeToken2 = jwt.sign(
  { id: 'usr_emp2_test', email: 'emp2@company.com', role: 'EMPLOYEE' },
  JWT_SECRET,
  { expiresIn: '1h' }
);

async function request(endpoint: string, options: any = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  const fetchOptions: any = {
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

async function run() {
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(TEST_PORT, () => resolve()));
  console.log(`\n========================================================`);
  console.log(`🧪 TESTING ISOLATED EXTENSION MODULES (PORT ${TEST_PORT})`);
  console.log(`========================================================\n`);

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string) {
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
    // MODULE 1: FOOD ORDERING SYSTEM
    // ---------------------------------------------------------
    console.log('🍔 MODULE 1: FOOD ORDERING SYSTEM');

    // 1. Initial Store Status is closed
    const status1 = await request('/food/session/status', {
      headers: { Authorization: `Bearer ${employeeToken}` },
    });
    assert(status1.status === 200, 'GET /food/session/status returns 200');
    assert(status1.data?.data?.isStoreOpen === false, 'Initial state isStoreOpen === false');

    // 2. Employee tries ordering when closed -> 403 Forbidden
    const orderWhenClosed = await request('/food/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${employeeToken}` },
      body: {
        items: [{ menuItemId: 'item_1', name: 'Masala Chai', price: 20, quantity: 2 }],
      },
    });
    assert(orderWhenClosed.status === 403, 'Order when closed returns 403 Forbidden');
    assert(
      orderWhenClosed.data?.message === 'Ordering is currently closed. Waiting for the Food Owner to open the session.',
      'Exact restricted state message returned for closed store'
    );

    // 3. Food Owner opens store session
    const openSessionRes = await request('/food/session/open', {
      method: 'POST',
      headers: { Authorization: `Bearer ${foodOwnerToken}` },
      body: { notes: 'Lunch counter open' },
    });
    assert(openSessionRes.status === 200, 'Food Owner opens session (200 OK)');
    assert(openSessionRes.data?.data?.isStoreOpen === true, 'Store state is now isStoreOpen === true');

    // 4. Employee orders when open -> 201 Created
    const orderWhenOpen = await request('/food/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${employeeToken}` },
      body: {
        items: [
          { menuItemId: 'item_1', name: 'Masala Chai', price: 20, quantity: 2 },
          { menuItemId: 'item_3', name: 'Crispy Veg Samosa (2 pcs)', price: 35, quantity: 1 },
        ],
        notes: 'Less spicy please',
      },
    });
    assert(orderWhenOpen.status === 201, 'Employee places order successfully when store is open (201 Created)');
    const createdOrder = orderWhenOpen.data?.data;
    assert(createdOrder?.totalAmount === 75, 'Order total calculated correctly (20*2 + 35 = 75)');
    assert(createdOrder?.status === 'PENDING', 'New order starts in PENDING status');

    // 5. Food Owner updates order status
    const updateStatusRes = await request(`/food/orders/${createdOrder.id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${foodOwnerToken}` },
      body: { status: 'ACCEPTED' },
    });
    assert(updateStatusRes.status === 200, 'Food Owner accepts order (200 OK)');
    assert(updateStatusRes.data?.data?.status === 'ACCEPTED', 'Order status updated to ACCEPTED');

    // 6. Food Owner closes store session
    const closeSessionRes = await request('/food/session/close', {
      method: 'POST',
      headers: { Authorization: `Bearer ${foodOwnerToken}` },
      body: { reason: 'Lunch hours ended' },
    });
    assert(closeSessionRes.status === 200, 'Food Owner closes session (200 OK)');
    assert(closeSessionRes.data?.data?.isStoreOpen === false, 'Store state is now isStoreOpen === false');

    // 7. Employee tries ordering after close -> 403 Forbidden
    const orderAfterClose = await request('/food/orders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${employeeToken}` },
      body: {
        items: [{ menuItemId: 'item_1', name: 'Masala Chai', price: 20, quantity: 1 }],
      },
    });
    assert(orderAfterClose.status === 403, 'Order after session closed returns 403 Forbidden');

    // ---------------------------------------------------------
    // MODULE 2: GROUP CHAT MANAGEMENT SYSTEM
    // ---------------------------------------------------------
    console.log('\n💬 MODULE 2: GROUP CHAT MANAGEMENT SYSTEM');

    // 8. Create Group (Creator becomes Admin)
    const createGroupRes = await request('/chat/groups', {
      method: 'POST',
      headers: { Authorization: `Bearer ${employeeToken}` },
      body: {
        name: 'Alpha Engineering Squad',
        description: 'Frontend and Backend integration channel',
        initialMemberIds: ['usr_emp2_test'],
      },
    });
    assert(createGroupRes.status === 201, 'POST /chat/groups creates group (201 Created)');
    const newGroup = createGroupRes.data?.data;
    assert(newGroup?.adminId === 'usr_emp1_test', 'Creator assigned as Group Admin (group.adminId === req.user.id)');
    assert(newGroup?.members?.length === 2, 'Group initialized with 2 members');

    // 9. Member Directory (Count & Full List)
    const directoryRes = await request(`/chat/groups/${newGroup.id}/members`, {
      headers: { Authorization: `Bearer ${employeeToken2}` },
    });
    assert(directoryRes.status === 200, 'GET /chat/groups/:id/members returns 200');
    assert(directoryRes.data?.data?.totalCount === 2, 'Member Directory returns accurate totalCount = 2');
    assert(directoryRes.data?.data?.members?.length === 2, 'Member Directory provides full member list');

    // 10. Group Info Management (Update Name and Description)
    const updateInfoRes = await request(`/chat/groups/${newGroup.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${employeeToken}` },
      body: {
        name: 'Alpha Engineering & DevOps',
        description: 'Updated: Full-stack & CI/CD deployment collaboration',
      },
    });
    assert(updateInfoRes.status === 200, 'PATCH /chat/groups/:id updates group name & description');
    assert(updateInfoRes.data?.data?.name === 'Alpha Engineering & DevOps', 'Group name updated in database');

    // 11. Admin-Only Control: Non-Admin attempts to remove member -> 403 Forbidden
    const unauthRemoveRes = await request(`/chat/groups/${newGroup.id}/members/usr_emp1_test`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${employeeToken2}` }, // Not group admin!
    });
    assert(unauthRemoveRes.status === 403, 'Non-Admin attempting to remove member returns 403 Forbidden');
    assert(
      unauthRemoveRes.data?.message?.includes('Only the Group Admin'),
      '403 response explicitly cites Group Admin restriction'
    );

    // 12. Admin-Only Control: Non-Admin attempts to delete group -> 403 Forbidden
    const unauthDeleteRes = await request(`/chat/groups/${newGroup.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${employeeToken2}` }, // Not group admin!
    });
    assert(unauthDeleteRes.status === 403, 'Non-Admin attempting to delete group returns 403 Forbidden');

    // 13. Admin-Only Control: Group Admin removes member -> 200 OK
    const authRemoveRes = await request(`/chat/groups/${newGroup.id}/members/usr_emp2_test`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${employeeToken}` }, // Group Admin
    });
    assert(authRemoveRes.status === 200, 'Group Admin successfully removes member (200 OK)');
    assert(authRemoveRes.data?.data?.members?.length === 1, 'Member count reduced after removal');

    // 14. Admin-Only Control: Group Admin deletes group -> 200 OK
    const authDeleteRes = await request(`/chat/groups/${newGroup.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${employeeToken}` }, // Group Admin
    });
    assert(authDeleteRes.status === 200, 'Group Admin successfully deletes group (200 OK)');

    console.log(`\n========================================================`);
    console.log(`🏁 FINAL SCORE: ${passed}/${total} TESTS PASSED`);
    console.log(`========================================================\n`);
  } catch (err) {
    console.error('Test run failed:', err);
  } finally {
    server.close();
    process.exit(0);
  }
}

run();
