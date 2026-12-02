import {
  NotificationMilestone,
  NotificationPreferences,
  Task,
  UrgencyLevel,
} from '../types/task';

export const STORAGE_KEY = 'pengingat_tugas_kuliah_tasks_v1';
export const JAKARTA_TIMEZONE = 'Asia/Jakarta';

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  enabled: false,
  notifyOneDay: true,
  notifyThreeHours: true,
  notifyOneHour: true,
  notifyOverdue: true,
  timezone: 'Asia/Jakarta',
};

/**
 * Mengonversi tanggal (YYYY-MM-DD) dan jam (HH:mm) pada zona waktu Asia/Jakarta (UTC+07:00)
 * menjadi timestamp milidetik absolut.
 */
export function getDeadlineTimestamp(task: Pick<Task, 'deadlineDate' | 'deadlineTime'>): number {
  const safeTime =
    task.deadlineTime && /^\d{2}:\d{2}$/.test(task.deadlineTime) ? task.deadlineTime : '23:59';
  if (!task.deadlineDate || !/^\d{4}-\d{2}-\d{2}$/.test(task.deadlineDate)) {
    return Number.MAX_SAFE_INTEGER;
  }

  const parsed = Date.parse(`${task.deadlineDate}T${safeTime}:00+07:00`);
  return Number.isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed;
}

/**
 * Mengurutkan tugas secara otomatis berdasarkan tanggal dan jam deadline (Asia/Jakarta)
 * dari yang paling cepat (paling atas) hingga paling lama (paling bawah).
 */
export function sortTasksByDeadline(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    const timeA = getDeadlineTimestamp(a);
    const timeB = getDeadlineTimestamp(b);
    if (timeA !== timeB) {
      return timeA - timeB;
    }
    return a.createdAt.localeCompare(b.createdAt);
  });
}

/**
 * Menentukan tingkat urgensi deadline tugas terhadap waktu sekarang (Asia/Jakarta).
 */
export function getTaskUrgency(task: Task, nowMs: number): UrgencyLevel {
  if (task.status === 'completed') {
    return 'completed';
  }
  const deadlineMs = getDeadlineTimestamp(task);
  const diffMs = deadlineMs - nowMs;

  if (diffMs <= 0) {
    return 'overdue';
  }
  const diffHours = diffMs / (1000 * 60 * 60);
  if (diffHours <= 1) {
    return 'one_hour';
  }
  if (diffHours <= 3) {
    return 'three_hours';
  }
  if (diffHours <= 12) {
    return 'hours';
  }
  if (diffHours <= 24) {
    return 'one_day';
  }
  return 'upcoming';
}

/**
 * Menentukan milestone notifikasi aktif (1 hari, 3 jam, 1 jam sebelum deadline, atau terlewat)
 * sesuai preferensi yang diaktifkan oleh pengguna.
 */
export function getActiveNotificationMilestone(
  task: Task,
  nowMs: number,
  prefs: NotificationPreferences
): NotificationMilestone | null {
  if (!prefs.enabled || task.status === 'completed') {
    return null;
  }

  const deadlineMs = getDeadlineTimestamp(task);
  if (deadlineMs === Number.MAX_SAFE_INTEGER) {
    return null;
  }

  const diffMs = deadlineMs - nowMs;
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffMs <= 0) {
    return prefs.notifyOverdue ? 'overdue' : null;
  }
  if (diffHours <= 1) {
    return prefs.notifyOneHour ? 'one_hour' : null;
  }
  if (diffHours <= 3) {
    return prefs.notifyThreeHours ? 'three_hours' : null;
  }
  if (diffHours <= 24) {
    return prefs.notifyOneDay ? 'one_day' : null;
  }
  return null;
}

/**
 * ID deterministik untuk mencegah notifikasi berulang bagi tugas + milestone + deadline yang sama.
 */
export function buildNotificationLogId(
  taskId: string,
  milestone: NotificationMilestone,
  deadlineDate: string,
  deadlineTime: string
): string {
  const cleanTaskId = taskId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const cleanDate = deadlineDate.replace(/[^0-9]/g, '');
  const cleanTime = deadlineTime.replace(/[^0-9]/g, '');
  return `${cleanTaskId}_${milestone}_${cleanDate}_${cleanTime}`.slice(0, 128);
}

export function getMilestoneLabel(milestone: NotificationMilestone): string {
  switch (milestone) {
    case 'one_day':
      return '1 Hari Lagi';
    case 'three_hours':
      return '3 Jam Lagi';
    case 'one_hour':
      return '1 Jam Lagi';
    case 'overdue':
      return 'Deadline Terlewat';
  }
}

export function buildNotificationContent(
  task: Task,
  milestone: NotificationMilestone
): { title: string; body: string; deadlineLabel: string } {
  const deadlineLabel = `${formatDeadlineDate(task.deadlineDate)}, ${task.deadlineTime} WIB`;

  switch (milestone) {
    case 'one_day':
      return {
        title: `Pengingat 1 Hari Lagi: ${task.title}`,
        body: `Mata kuliah ${task.course} · Batas waktu: ${deadlineLabel}`,
        deadlineLabel,
      };
    case 'three_hours':
      return {
        title: `Pengingat 3 Jam Lagi: ${task.title}`,
        body: `Mata kuliah ${task.course} · Batas waktu: ${deadlineLabel}`,
        deadlineLabel,
      };
    case 'one_hour':
      return {
        title: `Segera! 1 Jam Lagi: ${task.title}`,
        body: `Mata kuliah ${task.course} · Batas waktu: ${deadlineLabel}`,
        deadlineLabel,
      };
    case 'overdue':
      return {
        title: `Deadline Terlewat: ${task.title}`,
        body: `Mata kuliah ${task.course} · Melewati batas ${deadlineLabel}`,
        deadlineLabel,
      };
  }
}

/**
 * Format hitung mundur deadline dalam bahasa Indonesia yang ringkas dan presisi.
 */
export function formatCountdown(task: Task, nowMs: number): string {
  if (task.status === 'completed') {
    return 'Selesai dikerjakan';
  }

  const deadlineMs = getDeadlineTimestamp(task);
  const diffMs = deadlineMs - nowMs;
  const absMs = Math.abs(diffMs);

  const totalSeconds = Math.floor(absMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (diffMs <= 0) {
    if (days > 0) {
      return `Terlambat ${days}h ${hours}j`;
    }
    if (hours > 0) {
      return `Terlambat ${hours}j ${minutes}m`;
    }
    return `Terlambat ${minutes}m ${seconds}d`;
  }

  if (days > 0) {
    return `${days}h ${hours}j ${String(minutes).padStart(2, '0')}m lagi`;
  }
  if (hours > 0) {
    return `${hours}j ${String(minutes).padStart(2, '0')}m ${String(seconds).padStart(2, '0')}d lagi`;
  }
  return `${minutes}m ${String(seconds).padStart(2, '0')}d lagi`;
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export function formatDeadlineDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  if (!year || !month || !day) return dateStr;
  const dateObj = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const dayName = DAY_NAMES[dateObj.getUTCDay()];
  const monthName = MONTH_NAMES[month - 1] ?? '';
  return `${dayName}, ${String(day).padStart(2, '0')} ${monthName} ${year}`;
}

function getJakartaParts(date: Date): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: JAKARTA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value || '00';

  const rawHour = get('hour');
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: rawHour === '24' ? '00' : rawHour,
    minute: get('minute'),
    second: get('second'),
  };
}

export function formatDateInput(date: Date): string {
  const p = getJakartaParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

export function formatTimeInput(date: Date): string {
  const p = getJakartaParts(date);
  return `${p.hour}:${p.minute}`;
}

export function formatJakartaNow(nowMs: number): string {
  const p = getJakartaParts(new Date(nowMs));
  return `${formatDeadlineDate(`${p.year}-${p.month}-${p.day}`)} · ${p.hour}:${p.minute}:${p.second} WIB`;
}

export function getNotificationMessage(task: Task, nowMs: number): string {
  const urgency = getTaskUrgency(task, nowMs);
  const deadlineMs = getDeadlineTimestamp(task);
  const diffHours = Math.max(0, (deadlineMs - nowMs) / (1000 * 60 * 60));

  if (urgency === 'overdue') {
    return `Melewati batas waktu (${formatDeadlineDate(task.deadlineDate)}, ${task.deadlineTime} WIB)`;
  }
  if (urgency === 'one_hour' || urgency === 'three_hours' || urgency === 'hours') {
    const hrs = Math.floor(diffHours);
    const mins = Math.floor((diffHours - hrs) * 60);
    if (hrs === 0) {
      return `Segera kumpulkan! Tersisa ${mins} menit lagi (${task.deadlineTime} WIB)`;
    }
    return `Batas waktu ${hrs} jam ${mins} menit lagi (${formatDeadlineDate(task.deadlineDate)}, ${task.deadlineTime} WIB)`;
  }
  if (urgency === 'one_day') {
    return `Pengingat 1 hari lagi (${formatDeadlineDate(task.deadlineDate)} pukul ${task.deadlineTime} WIB)`;
  }
  return `Jadwal mendatang: ${formatDeadlineDate(task.deadlineDate)} pukul ${task.deadlineTime} WIB`;
}

/**
 * Membuat data contoh awal yang realistis dengan patokan waktu Asia/Jakarta.
 */
export function createInitialSeedTasks(referenceNowMs: number = Date.now()): Task[] {
  const shiftHours = (hoursOffset: number) => {
    const dt = new Date(referenceNowMs + hoursOffset * 3600 * 1000);
    return {
      date: formatDateInput(dt),
      time: formatTimeInput(dt),
    };
  };

  const overdueSlot = shiftHours(-5);
  const oneHourSlot = shiftHours(0.8);
  const threeHoursSlot = shiftHours(2.6);
  const oneDaySlot = shiftHours(22);
  const threeDaysSlot = shiftHours(74);
  const completedSlot = shiftHours(-26);

  const seed: Task[] = [
    {
      id: 'seed-1',
      title: 'Laporan Praktikum Basis Data Relasional (Normalisasi 3NF)',
      course: 'Basis Data Lanjut',
      lecturer: 'Dr. Hendra Wijaya, M.Kom.',
      deadlineDate: oneHourSlot.date,
      deadlineTime: oneHourSlot.time,
      description:
        'Menyusun ERD lengkap, skema tabel SQL, serta analisis normalisasi hingga BCNF pada studi kasus sistem akademik.',
      status: 'pending',
      createdAt: new Date(referenceNowMs - 86400000 * 3).toISOString(),
    },
    {
      id: 'seed-2',
      title: 'Analisis Kompleksitas Algoritma Divide & Conquer',
      course: 'Desain & Analisis Algoritma',
      lecturer: 'Prof. Ratna Sari, Ph.D.',
      deadlineDate: overdueSlot.date,
      deadlineTime: overdueSlot.time,
      description:
        'Pembuktian kompleksitas waktu Merge Sort dan Quick Sort menggunakan Master Theorem beserta implementasi Python.',
      status: 'pending',
      createdAt: new Date(referenceNowMs - 86400000 * 5).toISOString(),
    },
    {
      id: 'seed-3',
      title: 'Quiz & Latihan Konfigurasi Subnetting VLSM',
      course: 'Jaringan Komputer',
      lecturer: 'Ir. Bagus Pratama, M.T.',
      deadlineDate: threeHoursSlot.date,
      deadlineTime: threeHoursSlot.time,
      description:
        'Menyelesaikan 5 soal studi kasus topologi VLAN dan tabel subnetting VLSM.',
      status: 'pending',
      createdAt: new Date(referenceNowMs - 86400000 * 2).toISOString(),
    },
    {
      id: 'seed-4',
      title: 'Presentasi Prototype UI/UX Aplikasi Layanan Kampus',
      course: 'Interaksi Manusia & Komputer',
      lecturer: 'Nadia Kusuma, S.T., M.Cs.',
      deadlineDate: oneDaySlot.date,
      deadlineTime: oneDaySlot.time,
      description:
        'Mempersiapkan slide deck evaluasi heuristik Nielsen dan demo wireframe interaktif di Figma.',
      status: 'pending',
      createdAt: new Date(referenceNowMs - 86400000 * 2).toISOString(),
    },
    {
      id: 'seed-5',
      title: 'Esai Kritis Etika Kecerdasan Buatan di Sektor Publik',
      course: 'Etika Profesi & Teknologi',
      lecturer: 'Dra. Siti Aminah, M.Hum.',
      deadlineDate: threeDaysSlot.date,
      deadlineTime: threeDaysSlot.time,
      description:
        'Minimal 1.500 kata dengan minimal 5 referensi jurnal terakreditasi tahun 2022–2026.',
      status: 'pending',
      createdAt: new Date(referenceNowMs - 86400000 * 1).toISOString(),
    },
    {
      id: 'seed-6',
      title: 'Ringkasan Bab 1–3 Arsitektur Microservices',
      course: 'Rekayasa Perangkat Lunak',
      lecturer: 'Budi Santoso, M.Kom.',
      deadlineDate: completedSlot.date,
      deadlineTime: completedSlot.time,
      description:
        'Merangkum pola komunikasi sinkron/asinkron dan strategi pemecahan monolit ke layanan terdistribusi.',
      status: 'completed',
      createdAt: new Date(referenceNowMs - 86400000 * 6).toISOString(),
      completedAt: new Date(referenceNowMs - 86400000 * 1.5).toISOString(),
    },
  ];

  return sortTasksByDeadline(seed);
}
