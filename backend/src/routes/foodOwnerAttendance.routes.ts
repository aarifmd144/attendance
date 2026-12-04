import { Router, Response, NextFunction } from 'express';
import {
  getTodayFoodOwnerAttendance,
  startFoodOwnerWork,
  startFoodOwnerBreak,
  resumeFoodOwnerWork,
  exitFoodOwnerWork,
  getFoodOwnerAttendanceReport,
  exportFoodOwnerAttendanceReport,
} from '../controllers/foodOwnerAttendance.controller';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth';

const router = Router();

const requireStrictFoodOwner = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (req.user?.role !== 'FOOD_OWNER') {
    return res.status(403).json({
      success: false,
      message: 'Food Owner account required',
    });
  }
  next();
};

router.use(authenticate);

// Food Owner self-attendance routes
router.get('/today', requireStrictFoodOwner, getTodayFoodOwnerAttendance);
router.post('/start-work', requireStrictFoodOwner, startFoodOwnerWork);
router.post('/break/start', requireStrictFoodOwner, startFoodOwnerBreak);
router.post('/break/end', requireStrictFoodOwner, resumeFoodOwnerWork);
router.post('/resume-work', requireStrictFoodOwner, resumeFoodOwnerWork);
router.post('/exit-work', requireStrictFoodOwner, exitFoodOwnerWork);

// Admin Food Owner Attendance Report routes
router.get('/report', requireAdmin, getFoodOwnerAttendanceReport);
router.get('/report/export', requireAdmin, exportFoodOwnerAttendanceReport);

export default router;
