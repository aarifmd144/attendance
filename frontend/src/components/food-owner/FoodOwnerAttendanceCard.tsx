import { useState, useEffect } from 'react';
import {
  LogIn,
  Coffee,
  PlayCircle,
  LogOut,
  Clock,
  Timer,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { FoodOwnerAttendance, FoodOwnerAttendanceStatus } from '../../types';
import { formatTime, formatMinutes } from '../../utils';

interface FoodOwnerAttendanceCardProps {
  attendance: FoodOwnerAttendance | null;
  loading: boolean;
  error?: string | null;
  onUpdated: (updated: FoodOwnerAttendance) => void;
  onRetry?: () => void;
}

const STATUS_DISPLAY: Record<
  FoodOwnerAttendanceStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  NOT_STARTED: {
    label: 'Not Started',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    dotClass: 'bg-slate-400',
  },
  WORKING: {
    label: 'Working',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500 animate-pulse',
  },
  ON_BREAK: {
    label: 'On Break',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500 animate-pulse',
  },
  COMPLETED: {
    label: 'Completed',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
    dotClass: 'bg-blue-500',
  },
};

export default function FoodOwnerAttendanceCard({
  attendance,
  loading,
  error,
  onUpdated,
  onRetry,
}: FoodOwnerAttendanceCardProps) {
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const status: FoodOwnerAttendanceStatus = attendance?.status || 'NOT_STARTED';
  const statusInfo = STATUS_DISPLAY[status];
  const canManageOrders = Boolean(attendance?.canManageOrders && status === 'WORKING');

  const openBreak = attendance?.breaks?.find((b) => !b.endTime);
  const currentBreakElapsed = openBreak
    ? Math.max(0, Math.floor((now.getTime() - new Date(openBreak.startTime).getTime()) / 60000))
    : 0;

  const liveBreakMinutes =
    status === 'ON_BREAK'
      ? (attendance?.totalBreakMinutes || 0) + currentBreakElapsed
      : attendance?.totalBreakMinutes || 0;

  const liveWorkMinutes = (() => {
    if (!attendance?.startTime || status === 'NOT_STARTED') return 0;
    if (status === 'COMPLETED' || attendance.exitTime) {
      return attendance.totalWorkMinutes || 0;
    }
    const gross = Math.max(
      0,
      Math.floor((now.getTime() - new Date(attendance.startTime).getTime()) / 60000)
    );
    return Math.max(0, gross - liveBreakMinutes);
  })();

  const extractErrorMessage = (err: any, fallback: string): string => {
    const data = err?.response?.data;
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message;
    }
    if (typeof data === 'string' && data.trim() && !data.trimStart().startsWith('<')) {
      return data.trim();
    }
    if (!err?.response) {
      return 'Unable to reach server. Please check your connection and current server URL.';
    }
    return fallback;
  };

  const handleAction = async (
    actionKey: 'start-work' | 'break-start' | 'resume-work' | 'exit-work',
    endpoint: string,
    confirmMsg?: string
  ) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setActionLoading(actionKey);
    try {
      const res = await api.post(endpoint);
      if (res.data?.data) {
        onUpdated(res.data.data);
      }
      toast.success(res.data?.message || 'Attendance updated');
    } catch (err: any) {
      toast.error(extractErrorMessage(err, 'Failed to update attendance'));
      if (err?.response?.status === 400 || err?.response?.status === 409) {
        onRetry?.();
      }
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-5 sm:p-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              Food Owner Shift & Attendance
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${statusInfo.badgeClass}`}
            >
              <span className={`w-2 h-2 rounded-full ${statusInfo.dotClass}`} />
              {statusInfo.label}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Start your work shift to enable food order acceptance, preparation, and delivery updates.
          </p>
        </div>

        {/* Food Order Access Status Pill */}
        <div
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold self-start lg:self-auto ${
            canManageOrders
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {canManageOrders ? (
            <>
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Food Order Access: Allowed</span>
            </>
          ) : (
            <>
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                Food Order Access: Blocked (
                {status === 'NOT_STARTED'
                  ? 'Start Work Required'
                  : status === 'ON_BREAK'
                  ? 'On Break'
                  : 'Shift Completed'}
                )
              </span>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>{error}</span>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold shrink-0 transition-colors"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
        <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3.5">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            Today's Start Time
          </span>
          <p className="text-lg font-extrabold text-slate-900 mt-1">
            {loading ? '...' : attendance?.startTime ? formatTime(attendance.startTime) : '--:--'}
          </p>
          {attendance?.exitTime && (
            <p className="text-[11px] text-slate-500 mt-0.5">
              Exit: {formatTime(attendance.exitTime)}
            </p>
          )}
        </div>

        <div className="bg-emerald-50/60 border border-emerald-200/70 rounded-xl p-3.5">
          <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider flex items-center gap-1.5">
            <Timer className="w-3.5 h-3.5 text-emerald-600" />
            Total Working Hours
          </span>
          <p className="text-lg font-extrabold text-emerald-900 mt-1">
            {loading ? '...' : formatMinutes(liveWorkMinutes)}
          </p>
        </div>

        <div className="bg-amber-50/70 border border-amber-200/70 rounded-xl p-3.5">
          <span className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider flex items-center gap-1.5">
            <Coffee className="w-3.5 h-3.5 text-amber-600" />
            Total Break Duration
          </span>
          <p className="text-lg font-extrabold text-amber-900 mt-1">
            {loading ? '...' : formatMinutes(liveBreakMinutes)}
          </p>
        </div>

        <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3.5">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            {canManageOrders ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
            )}
            Order Access Status
          </span>
          <p
            className={`text-sm font-bold mt-1.5 ${
              canManageOrders ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {canManageOrders ? 'Active & Permitted' : 'Blocked'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate" title={attendance?.orderAccessMessage}>
            {status === 'WORKING'
              ? 'Ready to manage orders'
              : status === 'ON_BREAK'
              ? 'Resume work to unlock'
              : status === 'COMPLETED'
              ? 'Shift ended for today'
              : 'Start work to unlock'}
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-slate-100">
        <button
          type="button"
          disabled={loading || status !== 'NOT_STARTED' || !!actionLoading}
          onClick={() => handleAction('start-work', '/food-owner-attendance/start-work')}
          className={`py-2.5 px-4 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-2 ${
            status === 'NOT_STARTED' && !loading
              ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600 shadow-sm'
              : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
          }`}
        >
          {actionLoading === 'start-work' ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <LogIn className="w-4 h-4" />
          )}
          <span>Start Work</span>
        </button>

        <button
          type="button"
          disabled={loading || status !== 'WORKING' || !!actionLoading}
          onClick={() => handleAction('break-start', '/food-owner-attendance/break/start')}
          className={`py-2.5 px-4 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-2 ${
            status === 'WORKING' && !loading
              ? 'bg-amber-500 hover:bg-amber-600 text-white border-amber-500 shadow-sm'
              : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
          }`}
        >
          {actionLoading === 'break-start' ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <Coffee className="w-4 h-4" />
          )}
          <span>Start Break</span>
        </button>

        <button
          type="button"
          disabled={loading || status !== 'ON_BREAK' || !!actionLoading}
          onClick={() => handleAction('resume-work', '/food-owner-attendance/resume-work')}
          className={`py-2.5 px-4 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-2 ${
            status === 'ON_BREAK' && !loading
              ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600 shadow-sm'
              : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
          }`}
        >
          {actionLoading === 'resume-work' ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <PlayCircle className="w-4 h-4" />
          )}
          <span>Resume Work</span>
        </button>

        <button
          type="button"
          disabled={loading || status !== 'WORKING' || !!actionLoading}
          onClick={() =>
            handleAction(
              'exit-work',
              '/food-owner-attendance/exit-work',
              'Are you sure you want to exit work for today? Food order processing will be locked afterward.'
            )
          }
          className={`py-2.5 px-4 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-2 ${
            status === 'WORKING' && !loading
              ? 'bg-rose-600 hover:bg-rose-700 text-white border-rose-600 shadow-sm'
              : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
          }`}
        >
          {actionLoading === 'exit-work' ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <LogOut className="w-4 h-4" />
          )}
          <span>Exit Work</span>
        </button>
      </div>
    </div>
  );
}
