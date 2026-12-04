import { v4 as uuidv4 } from 'uuid';
import { StoreSession, MenuItem, FoodOrder, OrderItemInput } from './foodOrdering.types';
import prisma from '../../utils/prisma';

class FoodOrderingStore {
  private currentSession: StoreSession | null = null;
  private menuItems: Map<string, MenuItem> = new Map();
  private orders: Map<string, FoodOrder> = new Map();
  private isOnlineFoodOwnerActive: boolean = false;

  constructor() {
    this.seedDefaultMenu();
  }

  private seedDefaultMenu() {
    const defaults: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>[] = [
      {
        name: 'Masala Chai',
        description: 'Traditional Indian spiced tea brewed with ginger and cardamom',
        category: 'Beverages',
        price: 20,
        isAvailable: true,
      },
      {
        name: 'Filter Coffee',
        description: 'Authentic South Indian aromatic filter coffee',
        category: 'Beverages',
        price: 25,
        isAvailable: true,
      },
      {
        name: 'Crispy Veg Samosa (2 pcs)',
        description: 'Golden fried crust stuffed with spicy potato & green peas mix',
        category: 'Snacks',
        price: 35,
        isAvailable: true,
      },
      {
        name: 'Grilled Veg Club Sandwich',
        description: 'Triple-layer toasted sandwich loaded with fresh veggies and mint chutney',
        category: 'Snacks',
        price: 80,
        isAvailable: true,
      },
      {
        name: 'Paneer Kathi Roll',
        description: 'Marinated cottage cheese tossed with peppers wrapped in paratha',
        category: 'Meals',
        price: 110,
        isAvailable: true,
      },
      {
        name: 'Fresh Mint Lime Soda',
        description: 'Refreshing carbonated cooler with real lime juice and mint leaves',
        category: 'Beverages',
        price: 40,
        isAvailable: true,
      },
    ];

    const now = new Date().toISOString();
    defaults.forEach((item, index) => {
      const id = `item_${index + 1}`;
      this.menuItems.set(id, {
        ...item,
        id,
        createdAt: now,
        updatedAt: now,
      });
    });
  }

  // --- Session Management ---
  public isStoreOpen(): boolean {
    return !!(this.currentSession && this.currentSession.isStoreOpen);
  }

  public getSession(): StoreSession | null {
    return this.currentSession;
  }

  public openSession(ownerId: string, notes?: string): StoreSession {
    const now = new Date().toISOString();
    this.currentSession = {
      id: uuidv4(),
      ownerId,
      isStoreOpen: true,
      openedAt: now,
      sessionNotes: notes || 'Food session active',
      createdAt: now,
      updatedAt: now,
    };
    this.isOnlineFoodOwnerActive = true;
    return this.currentSession;
  }

  public closeSession(ownerId?: string, reason: string = 'Session closed by owner'): StoreSession | null {
    if (!this.currentSession) {
      return null;
    }
    const now = new Date().toISOString();
    this.currentSession = {
      ...this.currentSession,
      isStoreOpen: false,
      closedAt: now,
      sessionNotes: reason,
      updatedAt: now,
    };
    this.isOnlineFoodOwnerActive = false;
    return this.currentSession;
  }

  public setFoodOwnerActive(isActive: boolean, ownerId?: string) {
    this.isOnlineFoodOwnerActive = isActive;
    // Automatically close store if owner logs out / disconnects
    if (!isActive && this.currentSession?.isStoreOpen) {
      this.closeSession(ownerId, 'Food Owner logged out or disconnected');
    }
  }

  // --- Menu Management ---
  public getMenuItems(): MenuItem[] {
    return Array.from(this.menuItems.values());
  }

  public getMenuItemById(id: string): MenuItem | undefined {
    return this.menuItems.get(id);
  }

  public createMenuItem(data: Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>): MenuItem {
    const now = new Date().toISOString();
    const id = uuidv4();
    const item: MenuItem = {
      ...data,
      id,
      createdAt: now,
      updatedAt: now,
    };
    this.menuItems.set(id, item);
    return item;
  }

  public updateMenuItem(id: string, data: Partial<Omit<MenuItem, 'id' | 'createdAt' | 'updatedAt'>>): MenuItem | null {
    const existing = this.menuItems.get(id);
    if (!existing) return null;

    const updated: MenuItem = {
      ...existing,
      ...data,
      updatedAt: new Date().toISOString(),
    };
    this.menuItems.set(id, updated);
    return updated;
  }

  public deleteMenuItem(id: string): boolean {
    return this.menuItems.delete(id);
  }

  // --- Order Management ---
  public async createOrder(
    userId: string,
    items: OrderItemInput[],
    notes?: string
  ): Promise<FoodOrder> {
    const now = new Date().toISOString();
    const orderNumber = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const totalAmount = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    // Resolve user details non-destructively
    let employeeName = 'Employee';
    let employeeEmail = '';
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { employee: true },
      });
      if (user) {
        employeeName = user.employee?.name || user.email.split('@')[0];
        employeeEmail = user.email;
      }
    } catch (e) {
      // Graceful fallback if database lookup fails
    }

    const order: FoodOrder = {
      id: uuidv4(),
      orderNumber,
      userId,
      employeeName,
      employeeEmail,
      items,
      totalAmount,
      status: 'PENDING',
      notes,
      sessionId: this.currentSession?.id,
      createdAt: now,
      updatedAt: now,
    };

    this.orders.set(order.id, order);
    return order;
  }

  public getOrdersByUserId(userId: string): FoodOrder[] {
    return Array.from(this.orders.values())
      .filter((o) => o.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public getAllOrders(): FoodOrder[] {
    return Array.from(this.orders.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public updateOrderStatus(orderId: string, status: FoodOrder['status']): FoodOrder | null {
    const existing = this.orders.get(orderId);
    if (!existing) return null;

    const updated: FoodOrder = {
      ...existing,
      status,
      updatedAt: new Date().toISOString(),
    };
    this.orders.set(orderId, updated);
    return updated;
  }
}

export const foodOrderingStore = new FoodOrderingStore();
