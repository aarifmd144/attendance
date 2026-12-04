import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthRequest } from '../middleware/auth';
import prisma from '../utils/prisma';

/**
 * Isolated authentication middleware for V2 extension modules.
 * - Hooks cleanly into existing req.user if already populated by upstream auth.
 * - Verifies Bearer JWT tokens and fetches user from DB if present.
 * - Gracefully falls back to cryptographic token claims during DB migrations or offline tests.
 */
export const moduleAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  // If req.user is already set by host app, proceed immediately
  if (req.user && req.user.id) {
    return next();
  }

  try {
    let token = '';
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.query?.token) {
      token = String(req.query.token);
    }

    if (!token) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }

    const secret = process.env.JWT_SECRET || 'attendance-system-jwt-secret-key-2024-production-ready';
    const decoded = jwt.verify(token, secret) as {
      id: string;
      email: string;
      role: string;
      employeeId?: string;
    };

    try {
      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        include: { employee: true },
      });

      if (user) {
        req.user = {
          id: user.id,
          email: user.email,
          role: user.role,
          employeeId: user.employee?.id,
        };
        return next();
      }
    } catch (dbErr) {
      // Database offline/unreachable: proceed with verified token payload
    }

    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
      employeeId: decoded.employeeId,
    };

    next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};
