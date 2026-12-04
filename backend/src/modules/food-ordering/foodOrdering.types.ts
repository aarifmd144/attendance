export interface StoreSession {
  id: string;
  ownerId: string;
  isStoreOpen: boolean;
  openedAt?: string;
  closedAt?: string;
  sessionNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MenuItem {
  id: string;
  name: string;
  description?: string;
  category: string;
  price: number;
  imageUrl?: string;
  isAvailable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItemInput {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface FoodOrder {
  id: string;
  orderNumber: string;
  userId: string;
  employeeName?: string;
  employeeEmail?: string;
  items: OrderItemInput[];
  totalAmount: number;
  status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED';
  notes?: string;
  sessionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderDto {
  items: OrderItemInput[];
  notes?: string;
}
