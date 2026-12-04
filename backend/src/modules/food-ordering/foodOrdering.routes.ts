import { Router } from 'express';
import { moduleAuth } from '../auth.middleware';
import {
  requireStoreOpen,
  requireFoodOwnerRole,
} from './foodOrdering.middleware';
import {
  getStoreStatus,
  openStoreSession,
  closeStoreSession,
  getMenuItems,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  placeOrder,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
} from './foodOrdering.controller';

const router = Router();

// Store Session Management (Food Owner)
router.get('/session/status', moduleAuth, getStoreStatus);
router.post('/session/open', moduleAuth, requireFoodOwnerRole, openStoreSession);
router.post('/session/close', moduleAuth, requireFoodOwnerRole, closeStoreSession);

// Menu Items (Publicly browsable, Owner managed)
router.get('/menu', moduleAuth, getMenuItems);
router.post('/menu', moduleAuth, requireFoodOwnerRole, createMenuItem);
router.put('/menu/:id', moduleAuth, requireFoodOwnerRole, updateMenuItem);
router.delete('/menu/:id', moduleAuth, requireFoodOwnerRole, deleteMenuItem);

// Food Orders (Employees can ONLY order when isStoreOpen === true)
router.post('/orders', moduleAuth, requireStoreOpen, placeOrder);
router.get('/orders/my', moduleAuth, getMyOrders);

// Food Orders Management (Food Owner)
router.get('/orders', moduleAuth, requireFoodOwnerRole, getAllOrders);
router.patch('/orders/:id/status', moduleAuth, requireFoodOwnerRole, updateOrderStatus);

export default router;
