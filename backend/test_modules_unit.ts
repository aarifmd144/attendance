/**
 * In-Process End-to-End Unit & Integration Verification Suite
 * Tests controllers, middleware, stores, role validation, and restricted states
 */

import { foodOrderingStore } from './src/modules/food-ordering/foodOrdering.store';
import { requireStoreOpen, requireFoodOwnerRole } from './src/modules/food-ordering/foodOrdering.middleware';
import * as foodController from './src/modules/food-ordering/foodOrdering.controller';

import { groupChatStore } from './src/modules/group-chat/groupChat.store';
import { requireGroupAdmin } from './src/modules/group-chat/groupChat.middleware';
import * as chatController from './src/modules/group-chat/groupChat.controller';

interface MockResponse {
  statusCode: number;
  jsonData: any;
  status: (code: number) => MockResponse;
  json: (data: any) => MockResponse;
}

function createMockRes(): MockResponse {
  const res: MockResponse = {
    statusCode: 200,
    jsonData: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: any) {
      this.jsonData = data;
      return this;
    },
  };
  return res;
}

async function runUnitTests() {
  console.log('========================================================');
  console.log('🧪 RUNNING ISOLATED MODULES VERIFICATION SUITE');
  console.log('========================================================\n');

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

  // -------------------------------------------------------------
  // MODULE 1: FOOD ORDERING SYSTEM
  // -------------------------------------------------------------
  console.log('🍔 MODULE 1: FOOD ORDERING SYSTEM');

  // Test 1: Store is initially closed
  assert(foodOrderingStore.isStoreOpen() === false, 'Initial state: isStoreOpen === false');

  // Test 2: Status endpoint returns isStoreOpen: false
  const res1 = createMockRes();
  foodController.getStoreStatus({ user: { id: 'u1', role: 'EMPLOYEE', email: 'e1@test.com' } } as any, res1 as any);
  assert(res1.jsonData?.data?.isStoreOpen === false, 'getStoreStatus reports isStoreOpen: false');

  // Test 3: Restricted State - requireStoreOpen middleware blocks with 403 Forbidden
  const res2 = createMockRes();
  let nextCalled = false;
  requireStoreOpen(
    { user: { id: 'u1', role: 'EMPLOYEE', email: 'e1@test.com' } } as any,
    res2 as any,
    () => { nextCalled = true; }
  );
  assert(res2.statusCode === 403, 'requireStoreOpen returns HTTP 403 Forbidden when store is closed');
  assert(nextCalled === false, 'Next function NOT called when store is closed');
  assert(
    res2.jsonData?.message === 'Ordering is currently closed. Waiting for the Food Owner to open the session.',
    'Restricted State displays exact waiting message'
  );

  // Test 4: Role enforcement - Non-owner trying to open store gets 403
  const resRole = createMockRes();
  let ownerNextCalled = false;
  requireFoodOwnerRole(
    { user: { id: 'u1', role: 'EMPLOYEE', email: 'e1@test.com' } } as any,
    resRole as any,
    () => { ownerNextCalled = true; }
  );
  assert(resRole.statusCode === 403, 'Non-owner blocked from opening session (403)');
  assert(ownerNextCalled === false, 'Non-owner denied permission to execute owner actions');

  // Test 5: Food Owner opens session
  const resOpen = createMockRes();
  foodController.openStoreSession(
    { user: { id: 'owner_1', role: 'FOOD_OWNER', email: 'owner@test.com' }, body: { notes: 'Morning Break' } } as any,
    resOpen as any
  );
  assert(resOpen.statusCode === 200, 'Food Owner openStoreSession returns 200 OK');
  assert(foodOrderingStore.isStoreOpen() === true, 'Store session is now OPEN (isStoreOpen === true)');

  // Test 6: Employee places order when store is open
  const resOrder = createMockRes();
  await foodController.placeOrder(
    {
      user: { id: 'emp_1', role: 'EMPLOYEE', email: 'emp@test.com' },
      body: {
        items: [
          { menuItemId: 'item_1', name: 'Masala Chai', price: 20, quantity: 2 },
          { menuItemId: 'item_3', name: 'Crispy Veg Samosa (2 pcs)', price: 35, quantity: 1 },
        ],
        notes: 'Hot please',
      },
    } as any,
    resOrder as any,
    () => {}
  );
  assert(resOrder.statusCode === 201, 'Employee order placed successfully (201 Created)');
  const orderData = resOrder.jsonData?.data;
  assert(orderData?.totalAmount === 75, 'Order total calculated correctly (20*2 + 35 = 75)');
  assert(orderData?.status === 'PENDING', 'Order initialized with status PENDING');

  // Test 7: Food Owner updates order status
  const resUpdate = createMockRes();
  foodController.updateOrderStatus(
    { params: { id: orderData.id }, body: { status: 'ACCEPTED' } } as any,
    resUpdate as any
  );
  assert(resUpdate.statusCode === 200, 'Food Owner updates order status to ACCEPTED');
  assert(resUpdate.jsonData?.data?.status === 'ACCEPTED', 'Status confirmed updated in store');

  // Test 8: Food Owner closes session or logs out
  const resClose = createMockRes();
  foodController.closeStoreSession(
    { user: { id: 'owner_1', role: 'FOOD_OWNER', email: 'owner@test.com' }, body: { reason: 'Break ended' } } as any,
    resClose as any
  );
  assert(resClose.statusCode === 200, 'closeStoreSession returns 200 OK');
  assert(foodOrderingStore.isStoreOpen() === false, 'Store session is now CLOSED (isStoreOpen === false)');

  // Test 9: Employee tries ordering after session closed -> blocked again with 403
  const resBlocked = createMockRes();
  let postCloseNext = false;
  requireStoreOpen({} as any, resBlocked as any, () => { postCloseNext = true; });
  assert(resBlocked.statusCode === 403, 'Order attempt after session close blocked with 403');
  assert(postCloseNext === false, 'requireStoreOpen prevents downstream execution');

  // -------------------------------------------------------------
  // MODULE 2: GROUP CHAT MANAGEMENT SYSTEM
  // -------------------------------------------------------------
  console.log('\n💬 MODULE 2: GROUP CHAT MANAGEMENT SYSTEM');

  // Test 10: Create Group with current user as admin
  const resCreateGrp = createMockRes();
  await chatController.createGroup(
    {
      user: { id: 'usr_admin', email: 'admin@corp.com' },
      body: {
        name: 'Design Core Team',
        description: 'Design system tokens and reviews',
        initialMemberIds: ['usr_member_1'],
      },
    } as any,
    resCreateGrp as any
  );
  assert(resCreateGrp.statusCode === 201, 'createGroup returns 201 Created');
  const group = resCreateGrp.jsonData?.data;
  assert(group.adminId === 'usr_admin', 'Group adminId matches creator user ID');
  assert(group.members.length === 2, 'Group initialized with Admin + Member (count: 2)');

  // Test 11: Member Directory inspection
  const resMembers = createMockRes();
  chatController.getGroupMembers({ params: { groupId: group.id } } as any, resMembers as any);
  assert(resMembers.statusCode === 200, 'getGroupMembers returns 200 OK');
  assert(resMembers.jsonData?.data?.totalCount === 2, 'Member directory accurately reports totalCount = 2');
  assert(resMembers.jsonData?.data?.members.length === 2, 'Member directory returns full member list');

  // Test 12: Group Info Management - Update Name & Description
  const resInfo = createMockRes();
  chatController.updateGroupInfo(
    {
      params: { groupId: group.id },
      body: { name: 'Design Core Team Global', description: 'Updated design system channel' },
    } as any,
    resInfo as any
  );
  assert(resInfo.statusCode === 200, 'updateGroupInfo returns 200 OK');
  assert(resInfo.jsonData?.data?.name === 'Design Core Team Global', 'Group name updated in database');

  // Test 13: Admin-Only Controls - Regular member blocked from removing member (403 Forbidden)
  const resUnauthRemove = createMockRes();
  let unauthRemoveNext = false;
  requireGroupAdmin(
    {
      user: { id: 'usr_member_1', role: 'EMPLOYEE' }, // NOT the group admin!
      params: { groupId: group.id },
    } as any,
    resUnauthRemove as any,
    () => { unauthRemoveNext = true; }
  );
  assert(resUnauthRemove.statusCode === 403, 'requireGroupAdmin blocks non-admin from removing members (403)');
  assert(unauthRemoveNext === false, 'Unauthorized remove action halted');

  // Test 14: Admin-Only Controls - Regular member blocked from deleting group (403 Forbidden)
  const resUnauthDelete = createMockRes();
  let unauthDeleteNext = false;
  requireGroupAdmin(
    {
      user: { id: 'usr_member_1', role: 'EMPLOYEE' }, // NOT the group admin!
      params: { groupId: group.id },
    } as any,
    resUnauthDelete as any,
    () => { unauthDeleteNext = true; }
  );
  assert(resUnauthDelete.statusCode === 403, 'requireGroupAdmin blocks non-admin from deleting group (403)');
  assert(unauthDeleteNext === false, 'Unauthorized delete action halted');

  // Test 15: Admin-Only Controls - Group Admin removes member (200 OK)
  const resAdminRemove = createMockRes();
  chatController.removeMember(
    {
      user: { id: 'usr_admin', role: 'EMPLOYEE' },
      params: { groupId: group.id, userId: 'usr_member_1' },
    } as any,
    resAdminRemove as any
  );
  assert(resAdminRemove.statusCode === 200, 'Group Admin removes member successfully (200 OK)');
  assert(resAdminRemove.jsonData?.data?.members.length === 1, 'Member list reflects removal');

  // Test 16: Admin-Only Controls - Group Admin deletes group (200 OK)
  const resAdminDelete = createMockRes();
  chatController.deleteGroup(
    {
      user: { id: 'usr_admin', role: 'EMPLOYEE' },
      params: { groupId: group.id },
    } as any,
    resAdminDelete as any
  );
  assert(resAdminDelete.statusCode === 200, 'Group Admin deletes group permanently (200 OK)');
  assert(groupChatStore.getGroupById(group.id) === undefined, 'Group confirmed removed from store');

  console.log('\n========================================================');
  console.log(`📊 FINAL RESULT: ${passed}/${total} TESTS PASSED`);
  console.log('========================================================\n');
}

runUnitTests();
