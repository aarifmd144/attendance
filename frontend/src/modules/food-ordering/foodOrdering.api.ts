import api from '../../services/api';
import { MenuItem, FoodOrder, StoreSession, OrderItemInput } from './foodOrdering.types';

const BASE_URL = '/v2/modules/food';

export const foodApi = {
  // Store Session Management
  getStoreStatus: async (): Promise<{ isStoreOpen: boolean; session: StoreSession | null; userRole?: string }> => {
    const res = await api.get(`${BASE_URL}/session/status`);
    return res.data.data;
  },

  openStoreSession: async (notes?: string): Promise<{ isStoreOpen: boolean; session: StoreSession }> => {
    const res = await api.post(`${BASE_URL}/session/open`, { notes });
    return res.data.data;
  },

  closeStoreSession: async (reason?: string): Promise<{ isStoreOpen: boolean; session: StoreSession }> => {
    const res = await api.post(`${BASE_URL}/session/close`, { reason });
    return res.data.data;
  },

  // Menu Items
  getMenuItems: async (): Promise<MenuItem[]> => {
    const res = await api.get(`${BASE_URL}/menu`);
    return res.data.data;
  },

  createMenuItem: async (item: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<MenuItem> => {
    const res = await api.post(`${BASE_URL}/menu`, item);
    return res.data.data;
  },

  updateMenuItem: async (id: string, item: Partial<MenuItem>): Promise<MenuItem> => {
    const res = await api.put(`${BASE_URL}/menu/${id}`, item);
    return res.data.data;
  },

  deleteMenuItem: async (id: string): Promise<void> => {
    await api.delete(`${BASE_URL}/menu/${id}`);
  },

  // Orders
  placeOrder: async (items: OrderItemInput[], notes?: string): Promise<FoodOrder> => {
    const res = await api.post(`${BASE_URL}/orders`, { items, notes });
    return res.data.data;
  },

  getMyOrders: async (): Promise<FoodOrder[]> => {
    const res = await api.get(`${BASE_URL}/orders/my`);
    return res.data.data;
  },

  getAllOrders: async (): Promise<FoodOrder[]> => {
    const res = await api.get(`${BASE_URL}/orders`);
    return res.data.data;
  },

  updateOrderStatus: async (id: string, status: FoodOrder['status']): Promise<FoodOrder> => {
    const res = await api.patch(`${BASE_URL}/orders/${id}/status`, { status });
    return res.data.data;
  },
};
