import React from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  Check,
  Clock,
  ChevronRight,
  Settings,
} from 'lucide-react';
import { Task } from '../types/task';
import {
  formatCountdown,
  formatDeadlineDate,
  getNotificationMessage,
  getTaskUrgency,
} from '../utils/taskHelpers';

interface NotificationPanelProps {
  urgentTasks: Task[];
  nowMs: number;
  notificationPermission: NotificationPermission | 'unsupported';
  notificationsEnabled: boolean;
  onToggleBrowserNotifications: () => void;
  onToggleComplete: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  compact?: boolean;
  onViewAllNotifications?: () => void;
  onOpenSettings?: () => void;
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  urgentTasks,
  nowMs,
  notificationPermission,
  notificationsEnabled,
  onToggleBrowserNotifications,
  onToggleComplete,
  onEditTask,
  compact = false,
  onViewAllNotifications,
  onOpenSettings,
}) => {
  const overdueTasks = urgentTasks.filter((t) => getTaskUrgency(t, nowMs) === 'overdue');
  const hoursTasks = urgentTasks.filter((t) => {
    const u = getTaskUrgency(t, nowMs);
    return u === 'one_hour' || u === 'three_hours' || u === 'hours';
  });
  const oneDayTasks = urgentTasks.filter((t) => getTaskUrgency(t, nowMs) === 'one_day');

  const visibleTasks = compact ? urgentTasks.slice(0, 4) : urgentTasks;

  return (
    <section
      aria-label="Pusat notifikasi batas waktu"
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-slate-200 bg-sky-50/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B1F3A] text-sky-300">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-sm sm:text-base font-bold text-[#0B1F3A]">
              Pengingat Deadline Mendesak
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {urgentTasks.length === 0
                ? 'Tidak ada tugas yang mendekati batas waktu dalam 1 hari ke depan.'
                : `${overdueTasks.length} terlambat · ${hoursTasks.length} beberapa jam lagi · ${oneDayTasks.length} 1 hari lagi`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {notificationPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={onToggleBrowserNotifications}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] cursor-pointer ${
                notificationsEnabled && notificationPermission === 'granted'
                  ? 'border-sky-300 bg-sky-100/80 text-[#0B1F3A] hover:bg-sky-200/70'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {notificationsEnabled && notificationPermission === 'granted' ? (
                <>
                  <Bell className="h-3.5 w-3.5 text-sky-700" />
                  <span>Notifikasi Browser Aktif</span>
                </>
              ) : (
                <>
                  <BellOff className="h-3.5 w-3.5 text-slate-500" />
                  <span>Aktifkan Notifikasi Browser</span>
                </>
              )}
            </button>
          )}

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0B1F3A] hover:bg-slate-50 transition-colors whitespace-nowrap min-h-[38px] cursor-pointer"
            >
              <Settings className="h-3.5 w-3.5 text-slate-600" />
              <span>Pengaturan</span>
            </button>
          )}

          {compact && urgentTasks.length > 4 && onViewAllNotifications && (
            <button
              type="button"
              onClick={onViewAllNotifications}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100/60 transition-colors whitespace-nowrap min-h-[38px] cursor-pointer"
            >
              <span>Lihat Semua ({urgentTasks.length})</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Urgent task rows */}
      {visibleTasks.length === 0 ? (
        <div className="px-5 py-6 text-sm text-slate-500">
          Semua tugas aktif masih memiliki rentang waktu aman di atas 1 hari.
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {visibleTasks.map((task) => {
            const urgency = getTaskUrgency(task, nowMs);
            const countdown = formatCountdown(task, nowMs);
            const message = getNotificationMessage(task, nowMs);

            const urgencyMeta =
              urgency === 'overdue'
                ? {
                    label: 'Terlambat',
                    textColor: 'text-red-700',
                    rowBg: 'bg-red-50/40',
                    icon: <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />,
                  }
                : urgency === 'one_hour'
                  ? {
                      label: '1 Jam Lagi',
                      textColor: 'text-amber-800',
                      rowBg: 'bg-amber-50/55',
                      icon: <Clock className="h-4 w-4 text-amber-600 shrink-0" />,
                    }
                  : urgency === 'three_hours' || urgency === 'hours'
                    ? {
                        label: urgency === 'three_hours' ? '3 Jam Lagi' : 'Beberapa Jam Lagi',
                        textColor: 'text-amber-700',
                        rowBg: 'bg-amber-50/40',
                        icon: <Clock className="h-4 w-4 text-amber-600 shrink-0" />,
                      }
                    : {
                        label: '1 Hari Lagi',
                        textColor: 'text-sky-800',
                        rowBg: 'bg-sky-50/35',
                        icon: <Bell className="h-4 w-4 text-sky-600 shrink-0" />,
                      };

            return (
              <li
                key={task.id}
                className={`flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between ${urgencyMeta.rowBg}`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5">{urgencyMeta.icon}</div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className={`text-xs font-bold ${urgencyMeta.textColor}`}>
                        {urgencyMeta.label}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs font-medium text-slate-600 truncate">
                        {task.course}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        {formatDeadlineDate(task.deadlineDate)}, {task.deadlineTime} WIB
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="mt-0.5 block text-left text-sm font-semibold text-slate-900 hover:text-sky-700 transition-colors truncate max-w-full cursor-pointer"
                    >
                      {task.title}
                    </button>

                    <p className="mt-0.5 text-xs text-slate-600">{message}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-7 sm:pl-0">
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${urgencyMeta.textColor}`}
                  >
                    {countdown}
                  </span>

                  <button
                    type="button"
                    onClick={() => onToggleComplete(task.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800 transition-colors whitespace-nowrap min-h-[36px] cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Selesai</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};
