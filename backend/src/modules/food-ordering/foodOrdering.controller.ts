import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { foodOrderingStore } from './foodOrdering.store';
import { OrderItemInput } from './foodOrdering.types';

// ============================================================
// STORE SESSION CONTROLLERS
// ============================================================

export const getStoreStatus = (req: AuthRequest, res: Response) => {
  const isStoreOpen = foodOrderingStore.isStoreOpen();
  const session = foodOrderingStore.getSession();
  return res.json({
    success: true,
    data: {
      isStoreOpen,
      session,
      userRole: req.user?.role,
    },
  });
};

export const openStoreSession = (req: AuthRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const { notes } = req.body;
  const session = foodOrderingStore.openSession(userId, notes);

  return res.json({
    success: true,
    message: 'Food ordering session successfully opened.',
    data: {
      isStoreOpen: true,
      session,
    },
  });
};

export const closeStoreSession = (req: AuthRequest, res: Response) => {
  const userId = req.user?.id;
  const { reason } = req.body;
  const session = foodOrderingStore.closeSession(userId, reason || 'Food Owner closed session');

  return res.json({
    success: true,
    message: 'Food ordering session closed.',
    data: {
      isStoreOpen: false,
      session,
    },
  });
};

// ============================================================
// MENU ITEM CONTROLLERS
// ============================================================

export const getMenuItems = (_req: AuthRequest, res: Response) => {
  const items = foodOrderingStore.getMenuItems();
  return res.json({
    success: true,
    data: items,
    isStoreOpen: foodOrderingStore.isStoreOpen(),
  });
};

export const createMenuItem = (req: AuthRequest, res: Response) => {
  const { name, description, category, price, imageUrl, isAvailable } = req.body;
  if (!name || price === undefined) {
    return res.status(400).json({ success: false, message: 'Name and price are required' });
  }

  const item = foodOrderingStore.createMenuItem({
    name,
    description: description || '',
    category: category || 'General',
    price: Number(price),
    imageUrl: imageUrl || '',
    isAvailable: isAvailable !== false,
  });

  return res.status(201).json({
    success: true,
    message: 'Menu item created successfully',
    data: item,
  });
};

export const updateMenuItem = (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const updated = foodOrderingStore.updateMenuItem(id, req.body);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Menu item not found' });
  }

  return res.json({
    success: true,
    message: 'Menu item updated',
    data: updated,
  });
};

export const deleteMenuItem = (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const deleted = foodOrderingStore.deleteMenuItem(id);
  if (!deleted) {
    return res.status(404).json({ success: false, message: 'Menu item not found' });
  }

  return res.json({
    success: true,
    message: 'Menu item deleted successfully',
  });
};

// ============================================================
// ORDER CONTROLLERS
// ============================================================

export const placeOrder = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const { items, notes } = req.body as { items: OrderItemInput[]; notes?: string };
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one item is required' });
    }

    const order = await foodOrderingStore.createOrder(userId, items, notes);

    return res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: order,
    });
  } catch (error) {
    next(error);
  }
};

export const getMyOrders = (req: AuthRequest, res: Response) => {
  const userId = req.user?.id;
  if (!userId) {
    return res.status(401).json({ success: false, message: 'Unauthorized' });
  }

  const orders = foodOrderingStore.getOrdersByUserId(userId);
  return res.json({
    success: true,
    data: orders,
  });
};

export const getAllOrders = (_req: AuthRequest, res: Response) => {
  const orders = foodOrderingStore.getAllOrders();
  return res.json({
    success: true,
    data: orders,
  });
};

export const updateOrderStatus = (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;
  const validStatuses = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'DELIVERED', 'CANCELLED'];

  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid order status' });
  }

  const updated = foodOrderingStore.updateOrderStatus(id, status);
  if (!updated) {
    return res.status(404).json({ success: false, message: 'Order not found' });
  }

  return res.json({
    success: true,
    message: `Order status updated to ${status}`,
    data: updated,
  });
};
