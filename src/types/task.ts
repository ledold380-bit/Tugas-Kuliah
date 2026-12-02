export type TaskStatus = 'pending' | 'completed';

export type UrgencyLevel =
  | 'overdue'
  | 'one_hour'
  | 'three_hours'
  | 'hours'
  | 'one_day'
  | 'upcoming'
  | 'completed';

export type StatusFilter = 'all' | 'pending' | 'overdue' | 'completed';

export type NavSection =
  | 'dashboard'
  | 'active'
  | 'completed'
  | 'notifications'
  | 'notification-settings';

export type NotificationMilestone = 'one_day' | 'three_hours' | 'one_hour' | 'overdue';

export interface NotificationPreferences {
  enabled: boolean;
  notifyOneDay: boolean;
  notifyThreeHours: boolean;
  notifyOneHour: boolean;
  notifyOverdue: boolean;
  timezone: 'Asia/Jakarta';
  updatedAt?: string;
}

export interface NotificationLogEntry {
  id: string;
  taskId: string;
  taskTitle: string;
  milestone: NotificationMilestone;
  deadlineLabel: string;
  channel: 'fcm' | 'pwa_sw' | 'browser';
  sentAt: string;
}

export interface Task {
  id: string;
  title: string;
  course: string;
  lecturer: string;
  deadlineDate: string; // YYYY-MM-DD (Asia/Jakarta)
  deadlineTime: string; // HH:mm (Asia/Jakarta)
  description: string;
  status: TaskStatus;
  createdAt: string;
  completedAt?: string;
}

export interface TaskFormData {
  title: string;
  course: string;
  lecturer: string;
  deadlineDate: string;
  deadlineTime: string;
  description: string;
  status: TaskStatus;
}
