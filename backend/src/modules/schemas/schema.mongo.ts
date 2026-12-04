// ============================================================
// ISOLATED MONGOOSE SCHEMAS (MONGODB)
// For document-based deployments of the extension modules
// ============================================================

export interface IStoreSession {
  ownerId: string; // Foreign key referencing User ObjectId/String
  isStoreOpen: boolean;
  openedAt?: Date;
  closedAt?: Date;
  sessionNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IMenuItem {
  name: string;
  description?: string;
  category: string;
  price: number;
  imageUrl?: string;
  isAvailable: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IFoodOrder {
  orderNumber: string;
  userId: string; // Foreign key referencing User ObjectId/String
  items: Array<{
    menuItemId: string;
    name: string;
    price: number;
    quantity: number;
  }>;
  totalAmount: number;
  status: 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'READY' | 'DELIVERED' | 'CANCELLED';
  notes?: string;
  sessionId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IChatGroup {
  name: string;
  description?: string;
  adminId: string; // Foreign key referencing User ObjectId/String
  avatarUrl?: string;
  members: Array<{
    userId: string; // Foreign key referencing User ObjectId/String
    role: 'ADMIN' | 'MEMBER';
    joinedAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}
