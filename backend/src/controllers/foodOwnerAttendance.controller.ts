import { Response, NextFunction } from 'express';
import { format } from 'date-fns';
import ExcelJS from 'exceljs';
import prisma from '../utils/prisma';
import { AuthRequest } from '../middleware/auth';
import { createError } from '../middleware/errorHandler';
import { calcTotalBreakMinutes, calcWorkingMinutes, formatMinutes } from '../utils/calculations';
import { getTodayDate, parseLocalDate, formatDateKey, getMonthRange } from '../utils/dateUtils';

// Helper: get company settings for timezone
const getSettings = async () => {
  let settings = await prisma.companySetting.findFirst();
  if (!settings) {
    settings = await prisma.companySetting.create({ data: {} });
  }
  return settings;
};

// Helper: resolve display name for a Food Owner user
const resolveFoodOwnerName = (user?: { email: string; employee?: { name?: string | null } | null } | null) => {
  if (!user) return 'Food Owner';
  return user.employee?.name || user.email;
};

// Helper: normalize attendance state and derive order access status
const formatFoodOwnerAttendancePayload = (
  record: any | null,
  user?: { id: string; email: string; employee?: { name?: string | null; employeeId?: string | null } | null } | null
) => {
  if (!record) {
    return {
      id: null,
      userId: user?.id || null,
      foodOwnerName: resolveFoodOwnerName(user),
      foodOwnerEmail: user?.email || null,
      date: null,
      startTime: null,
      exitTime: null,
      totalWorkMinutes: 0,
      totalBreakMinutes: 0,
      status: 'NOT_STARTED' as const,
      breaks: [],
      canManageOrders: false,
      orderAccessMessage: 'Click "Start Work" to begin your shift and manage food orders.',
    };
  }

  const openBreak = (record.breaks || []).find((b: any) => !b.endTime);
  let effectiveStatus = record.status;

  // Safeguard consistency between timestamps and status
  if (record.exitTime) {
    effectiveStatus = 'COMPLETED';
  } else if (openBreak) {
    effectiveStatus = 'ON_BREAK';
  } else if (record.startTime && effectiveStatus === 'NOT_STARTED') {
    effectiveStatus = 'WORKING';
  }

  const canManageOrders =
    effectiveStatus === 'WORKING' && Boolean(record.startTime) && !record.exitTime && !openBreak;

  let orderAccessMessage = 'Active working session — food order processing is enabled.';
  if (effectiveStatus === 'NOT_STARTED') {
    orderAccessMessage = 'Click "Start Work" to begin your shift and manage food orders.';
  } else if (effectiveStatus === 'ON_BREAK') {
    orderAccessMessage = 'You are currently on break. Resume work to process food orders.';
  } else if (effectiveStatus === 'COMPLETED') {
    orderAccessMessage = 'Shift completed for today. Food order processing is disabled.';
  }

  return {
    ...record,
    status: effectiveStatus,
    foodOwnerName: resolveFoodOwnerName(record.user || user),
    foodOwnerEmail: record.user?.email || user?.email || null,
    canManageOrders,
    orderAccessMessage,
  };
};

/**
 * Shared validation helper used by Food Order processing controllers.
 * Checks whether the given Food Owner user currently has an active WORKING session for today.
 */
export const checkFoodOwnerActiveWorkSession = async (
  userId: string
): Promise<{
  allowed: boolean;
  status: 'NOT_STARTED' | 'WORKING' | 'ON_BREAK' | 'COMPLETED';
  message: string;
}> => {
  const settings = await getSettings();
  const tz = settings?.timezone || 'Asia/Kolkata';
  const today = getTodayDate(tz);

  const record = await prisma.foodOwnerAttendance.findUnique({
    where: {
      userId_date: { userId, date: today },
    },
    include: {
      breaks: true,
    },
  });

  if (!record || !record.startTime || record.status === 'NOT_STARTED') {
    return {
      allowed: false,
      status: 'NOT_STARTED',
      message: 'Attendance required: Please click "Start Work" before accepting, preparing, or delivering food orders.',
    };
  }

  if (record.exitTime || record.status === 'COMPLETED') {
    return {
      allowed: false,
      status: 'COMPLETED',
      message: 'Shift completed: You have exited work for today. Food order processing is blocked.',
    };
  }

  const openBreak = record.breaks.find((b) => !b.endTime);
  if (openBreak || record.status === 'ON_BREAK') {
    return {
      allowed: false,
      status: 'ON_BREAK',
      message: 'On break: Order acceptance, preparation, and delivery updates are blocked until you resume work.',
    };
  }

  if (record.status !== 'WORKING') {
    return {
      allowed: false,
      status: record.status as any,
      message: 'Active working session required to manage food orders.',
    };
  }

  return {
    allowed: true,
    status: 'WORKING',
    message: 'Active working session verified.',
  };
};

// GET /api/food-owner-attendance/today
export const getTodayFoodOwnerAttendance = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.user?.role !== 'FOOD_OWNER') {
      return next(createError('Food Owner access required', 403));
    }

    const settings = await getSettings();
    const tz = settings?.timezone || 'Asia/Kolkata';
    const today = getTodayDate(tz);

    const [user, record] = await Promise.all([
      prisma.user.findUnique({
        where: { id: req.user.id },
        select: {
          id: true,
          email: true,
          employee: { select: { name: true, employeeId: true } },
        },
      }),
      prisma.foodOwnerAttendance.findUnique({
        where: {
          userId_date: { userId: req.user.id, date: today },
        },
        include: {
          breaks: { orderBy: { startTime: 'asc' } },
          user: {
            select: {
              id: true,
              email: true,
              employee: { select: { name: true, employeeId: true } },
            },
          },
        },
      }),
    ]);

    res.json({
      success: true,
      data: formatFoodOwnerAttendancePayload(record, user),
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/food-owner-attendance/start-work
export const startFoodOwnerWork = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.user?.role !== 'FOOD_OWNER') {
      return next(createError('Food Owner access required', 403));
    }

    const settings = await getSettings();
    const tz = settings?.timezone || 'Asia/Kolkata';
    const today = getTodayDate(tz);
    const now = new Date();

    const existing = await prisma.foodOwnerAttendance.findUnique({
      where: {
        userId_date: { userId: req.user.id, date: today },
      },
      include: { breaks: true },
    });

    if (existing) {
      if (existing.exitTime || existing.status === 'COMPLETED') {
        return next(createError('You have already completed your work shift for today.', 400));
      }
      if (existing.startTime || existing.status !== 'NOT_STARTED') {
        return next(createError('Work session has already been started for today.', 400));
      }
    }

    const attendance = existing
      ? await prisma.foodOwnerAttendance.update({
          where: { id: existing.id },
          data: {
            startTime: now,
            status: 'WORKING',
            totalBreakMinutes: 0,
            totalWorkMinutes: 0,
          },
          include: {
            breaks: { orderBy: { startTime: 'asc' } },
            user: {
              select: {
                id: true,
                email: true,
                employee: { select: { name: true, employeeId: true } },
              },
            },
          },
        })
      : await prisma.foodOwnerAttendance.create({
          data: {
            userId: req.user.id,
            date: today,
            startTime: now,
            status: 'WORKING',
            totalBreakMinutes: 0,
            totalWorkMinutes: 0,
          },
          include: {
            breaks: { orderBy: { startTime: 'asc' } },
            user: {
              select: {
                id: true,
                email: true,
                employee: { select: { name: true, employeeId: true } },
              },
            },
          },
        });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'FOOD_OWNER_WORK_STARTED',
        entityType: 'FoodOwnerAttendance',
        entityId: attendance.id,
        description: `Food Owner started work at ${now.toLocaleTimeString()}`,
        ipAddress: req.ip,
      },
    });

    res.status(201).json({
      success: true,
      data: formatFoodOwnerAttendancePayload(attendance),
      message: 'Work started successfully. Food order processing is now enabled.',
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/food-owner-attendance/break/start
export const startFoodOwnerBreak = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.user?.role !== 'FOOD_OWNER') {
      return next(createError('Food Owner access required', 403));
    }

    const settings = await getSettings();
    const tz = settings?.timezone || 'Asia/Kolkata';
    const today = getTodayDate(tz);
    const now = new Date();

    const attendance = await prisma.foodOwnerAttendance.findUnique({
      where: {
        userId_date: { userId: req.user.id, date: today },
      },
      include: { breaks: { orderBy: { startTime: 'asc' } } },
    });

    if (!attendance || !attendance.startTime || attendance.status === 'NOT_STARTED') {
      return next(createError('Please start work first before taking a break.', 400));
    }
    if (attendance.exitTime || attendance.status === 'COMPLETED') {
      return next(createError('You have already exited work for today.', 400));
    }

    const openBreak = attendance.breaks.find((b) => !b.endTime);
    if (openBreak || attendance.status === 'ON_BREAK') {
      return next(createError('You are already on a break. Resume work first.', 400));
    }

    const [, updated] = await prisma.$transaction([
      prisma.foodOwnerBreak.create({
        data: {
          attendanceId: attendance.id,
          startTime: now,
        },
      }),
      prisma.foodOwnerAttendance.update({
        where: { id: attendance.id },
        data: { status: 'ON_BREAK' },
        include: {
          breaks: { orderBy: { startTime: 'asc' } },
          user: {
            select: {
              id: true,
              email: true,
              employee: { select: { name: true, employeeId: true } },
            },
          },
        },
      }),
    ]);

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'FOOD_OWNER_BREAK_STARTED',
        entityType: 'FoodOwnerAttendance',
        entityId: attendance.id,
        description: `Food Owner started break at ${now.toLocaleTimeString()}`,
        ipAddress: req.ip,
      },
    });

    res.json({
      success: true,
      data: formatFoodOwnerAttendancePayload(updated),
      message: 'Break started. Food order processing is paused until you resume work.',
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/food-owner-attendance/break/end (and /resume-work)
export const resumeFoodOwnerWork = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.user?.role !== 'FOOD_OWNER') {
      return next(createError('Food Owner access required', 403));
    }

    const settings = await getSettings();
    const tz = settings?.timezone || 'Asia/Kolkata';
    const today = getTodayDate(tz);
    const now = new Date();

    const attendance = await prisma.foodOwnerAttendance.findUnique({
      where: {
        userId_date: { userId: req.user.id, date: today },
      },
      include: { breaks: { orderBy: { startTime: 'asc' } } },
    });

    if (!attendance || !attendance.startTime) {
      return next(createError('No active attendance record found for today.', 404));
    }
    if (attendance.exitTime || attendance.status === 'COMPLETED') {
      return next(createError('Work shift is already completed for today.', 400));
    }

    const openBreak = attendance.breaks.find((b) => !b.endTime);
    if (!openBreak) {
      return next(createError('No active break found to resume from.', 400));
    }

    const durationMinutes = Math.max(
      0,
      Math.round((now.getTime() - openBreak.startTime.getTime()) / 60000)
    );

    await prisma.foodOwnerBreak.update({
      where: { id: openBreak.id },
      data: { endTime: now, durationMinutes },
    });

    const allBreaks = await prisma.foodOwnerBreak.findMany({
      where: { attendanceId: attendance.id },
    });
    const totalBreakMinutes = calcTotalBreakMinutes(allBreaks);

    const updated = await prisma.foodOwnerAttendance.update({
      where: { id: attendance.id },
      data: {
        totalBreakMinutes,
        status: 'WORKING',
      },
      include: {
        breaks: { orderBy: { startTime: 'asc' } },
        user: {
          select: {
            id: true,
            email: true,
            employee: { select: { name: true, employeeId: true } },
          },
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'FOOD_OWNER_BREAK_ENDED',
        entityType: 'FoodOwnerAttendance',
        entityId: attendance.id,
        description: `Food Owner resumed work at ${now.toLocaleTimeString()} (break ${durationMinutes} min)`,
        ipAddress: req.ip,
      },
    });

    res.json({
      success: true,
      data: formatFoodOwnerAttendancePayload(updated),
      message: 'Work resumed. Food order processing is enabled again.',
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/food-owner-attendance/exit-work
export const exitFoodOwnerWork = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    if (req.user?.role !== 'FOOD_OWNER') {
      return next(createError('Food Owner access required', 403));
    }

    const settings = await getSettings();
    const tz = settings?.timezone || 'Asia/Kolkata';
    const today = getTodayDate(tz);
    const now = new Date();

    const attendance = await prisma.foodOwnerAttendance.findUnique({
      where: {
        userId_date: { userId: req.user.id, date: today },
      },
      include: { breaks: { orderBy: { startTime: 'asc' } } },
    });

    if (!attendance || !attendance.startTime || attendance.status === 'NOT_STARTED') {
      return next(createError('Please start work first before exiting.', 400));
    }
    if (attendance.exitTime || attendance.status === 'COMPLETED') {
      return next(createError('Work exit has already been recorded for today.', 400));
    }

    const openBreak = attendance.breaks.find((b) => !b.endTime);
    if (openBreak || attendance.status === 'ON_BREAK') {
      return next(createError('Please resume work (end your current break) before exiting work.', 400));
    }

    const totalBreakMinutes = calcTotalBreakMinutes(attendance.breaks);
    const totalWorkMinutes = calcWorkingMinutes(attendance.startTime, now, totalBreakMinutes);

    const updated = await prisma.foodOwnerAttendance.update({
      where: { id: attendance.id },
      data: {
        exitTime: now,
        totalBreakMinutes,
        totalWorkMinutes,
        status: 'COMPLETED',
      },
      include: {
        breaks: { orderBy: { startTime: 'asc' } },
        user: {
          select: {
            id: true,
            email: true,
            employee: { select: { name: true, employeeId: true } },
          },
        },
      },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: 'FOOD_OWNER_WORK_ENDED',
        entityType: 'FoodOwnerAttendance',
        entityId: attendance.id,
        description: `Food Owner exited work at ${now.toLocaleTimeString()}, worked ${totalWorkMinutes} min`,
        ipAddress: req.ip,
      },
    });

    res.json({
      success: true,
      data: formatFoodOwnerAttendancePayload(updated),
      message: 'Work exited successfully. Shift completed for today.',
    });
  } catch (error) {
    next(error);
  }
};

// Build shared where clause for Admin reports
const buildReportWhereClause = async (query: any) => {
  const settings = await getSettings();
  const tz = settings?.timezone || 'Asia/Kolkata';

  const where: any = {};

  if (query.date) {
    where.date = parseLocalDate(String(query.date), tz);
  } else if (query.startDate || query.endDate) {
    where.date = {};
    if (query.startDate) where.date.gte = parseLocalDate(String(query.startDate), tz);
    if (query.endDate) where.date.lte = parseLocalDate(String(query.endDate), tz);
  } else if (query.year && query.month) {
    const { start, end } = getMonthRange(Number(query.year), Number(query.month));
    where.date = { gte: start, lte: end };
  }

  if (query.status && query.status !== 'ALL') {
    where.status = String(query.status);
  }
  if (query.userId) {
    where.userId = String(query.userId);
  }

  return { where, tz };
};

// GET /api/food-owner-attendance/report (Admin only)
export const getFoodOwnerAttendanceReport = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const { where } = await buildReportWhereClause(req.query);

    const [records, foodOwners] = await Promise.all([
      prisma.foodOwnerAttendance.findMany({
        where,
        include: {
          breaks: { orderBy: { startTime: 'asc' } },
          user: {
            select: {
              id: true,
              email: true,
              employee: { select: { name: true, employeeId: true } },
            },
          },
        },
        orderBy: [{ date: 'desc' }, { startTime: 'desc' }],
      }),
      prisma.user.findMany({
        where: { role: 'FOOD_OWNER' },
        select: {
          id: true,
          email: true,
          employee: { select: { name: true, employeeId: true } },
        },
      }),
    ]);

    const formatted = records.map((r) => formatFoodOwnerAttendancePayload(r));

    const stats = {
      totalRecords: formatted.length,
      workingCount: formatted.filter((r) => r.status === 'WORKING').length,
      onBreakCount: formatted.filter((r) => r.status === 'ON_BREAK').length,
      completedCount: formatted.filter((r) => r.status === 'COMPLETED').length,
      totalWorkMinutes: formatted.reduce((sum, r) => sum + (r.totalWorkMinutes || 0), 0),
      totalBreakMinutes: formatted.reduce((sum, r) => sum + (r.totalBreakMinutes || 0), 0),
    };

    res.json({
      success: true,
      data: formatted,
      stats,
      foodOwners: foodOwners.map((u) => ({
        id: u.id,
        email: u.email,
        name: resolveFoodOwnerName(u),
      })),
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/food-owner-attendance/report/export (Admin only)
export const exportFoodOwnerAttendanceReport = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const fmt = String(req.query.format || 'excel');
    const { where, tz } = await buildReportWhereClause(req.query);

    const records = await prisma.foodOwnerAttendance.findMany({
      where,
      include: {
        breaks: { orderBy: { startTime: 'asc' } },
        user: {
          select: {
            id: true,
            email: true,
            employee: { select: { name: true, employeeId: true } },
          },
        },
      },
      orderBy: [{ date: 'desc' }, { startTime: 'desc' }],
    });

    const formatted = records.map((r) => formatFoodOwnerAttendancePayload(r));

    const statusLabelMap: Record<string, string> = {
      NOT_STARTED: 'Not Started',
      WORKING: 'Working',
      ON_BREAK: 'On Break',
      COMPLETED: 'Completed',
    };

    if (fmt === 'csv') {
      const headers =
        'Food Owner Name,Date,Start Time,Break Duration,Exit Time,Total Working Hours,Attendance Status\n';
      const rows = formatted
        .map((r) =>
          [
            `"${(r.foodOwnerName || '').replace(/"/g, '""')}"`,
            r.date ? formatDateKey(r.date, tz) : '-',
            r.startTime ? format(new Date(r.startTime), 'hh:mm a') : '-',
            formatMinutes(r.totalBreakMinutes || 0),
            r.exitTime ? format(new Date(r.exitTime), 'hh:mm a') : '-',
            formatMinutes(r.totalWorkMinutes || 0),
            statusLabelMap[r.status] || r.status,
          ].join(',')
        )
        .join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename=food_owner_attendance_report.csv'
      );
      return res.send(headers + rows);
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Food Owner Attendance');

    sheet.columns = [
      { header: 'Food Owner Name', key: 'name', width: 26 },
      { header: 'Date', key: 'date', width: 14 },
      { header: 'Start Time', key: 'startTime', width: 14 },
      { header: 'Break Duration', key: 'breakDuration', width: 16 },
      { header: 'Exit Time', key: 'exitTime', width: 14 },
      { header: 'Total Working Hours', key: 'workHours', width: 20 },
      { header: 'Attendance Status', key: 'status', width: 18 },
    ];

    sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD97706' } };
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };

    formatted.forEach((r) => {
      sheet.addRow({
        name: r.foodOwnerName,
        date: r.date ? formatDateKey(r.date, tz) : '-',
        startTime: r.startTime ? format(new Date(r.startTime), 'hh:mm a') : '-',
        breakDuration: formatMinutes(r.totalBreakMinutes || 0),
        exitTime: r.exitTime ? format(new Date(r.exitTime), 'hh:mm a') : '-',
        workHours: formatMinutes(r.totalWorkMinutes || 0),
        status: statusLabelMap[r.status] || r.status,
      });
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename=food_owner_attendance_report.xlsx'
    );
    await workbook.xlsx.write(res);
    res.end();
  } catch (error) {
    next(error);
  }
};
