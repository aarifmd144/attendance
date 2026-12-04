import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth';
import { foodOrderingStore } from './foodOrdering.store';

/**
 * Middleware: Enforces that the Food Owner has actively opened the session.
 * When isStoreOpen === false, blocks ordering endpoints with 403 Forbidden.
 */
export const requireStoreOpen = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!foodOrderingStore.isStoreOpen()) {
    return res.status(403).json({
      success: false,
      message: 'Ordering is currently closed. Waiting for the Food Owner to open the session.',
      isStoreOpen: false,
    });
  }
  next();
};

/**
 * Middleware: Enforces that the requester has the FOOD_OWNER role (or system ADMIN).
 */
export const requireFoodOwnerRole = (req: AuthRequest, res: Response, next: NextFunction) => {
  const role = req.user?.role;
  if (role !== 'FOOD_OWNER' && role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: Food Owner access required',
    });
  }
  next();
};
