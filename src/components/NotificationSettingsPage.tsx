import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Cloud,
  ExternalLink,
  Info,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { FcmSyncResult } from '../services/notificationService';
import { NotificationLogEntry, NotificationPreferences } from '../types/task';
import { formatJakartaNow, getMilestoneLabel } from '../utils/taskHelpers';

interface NotificationSettingsPageProps {
  preferences: NotificationPreferences;
  onUpdatePreferences: (next: NotificationPreferences) => Promise<void>;
  onToggleMasterNotifications: () => Promise<void>;
  onSendTestNotification: () => Promise<void>;
  onRefreshPermission: () => void;
  notificationPermission: NotificationPermission | 'unsupported';
  isInIframe: boolean;
  fcmStatus: FcmSyncResult | null;
  notificationLogs: NotificationLogEntry[];
  onDeleteLog: (logId: string) => Promise<void>;
  nowMs: number;
}

export const NotificationSettingsPage: React.FC<NotificationSettingsPageProps> = ({
  preferences,
  onUpdatePreferences,
  onToggleMasterNotifications,
  onSendTestNotification,
  onRefreshPermission,
  notificationPermission,
  isInIframe,
  fcmStatus,
  notificationLogs,
  onDeleteLog,
  nowMs,
}) => {
  const [isTesting, setIsTesting] = useState(false);

  const isMasterActive =
    preferences.enabled && notificationPermission === 'granted';

  const handleToggleRule = async (
    field: 'notifyOneDay' | 'notifyThreeHours' | 'notifyOneHour' | 'notifyOverdue'
  ) => {
    await onUpdatePreferences({
      ...preferences,
      [field]: !preferences[field],
      timezone: 'Asia/Jakarta',
    });
  };

  const handleTestClick = async () => {
    setIsTesting(true);
    try {
      await onSendTestNotification();
    } finally {
      setIsTesting(false);
    }
  };

  const permissionText =
    notificationPermission === 'granted'
      ? 'Diizinkan oleh browser (Granted)'
      : notificationPermission === 'unsupported'
        ? 'Browser tidak mendukung API notifikasi sistem'
        : isInIframe
          ? 'Dibatasi oleh iframe Preview Google AI Studio'
          : notificationPermission === 'denied'
            ? 'Diblokir untuk domain aplikasi ini'
            : 'Belum diizinkan (klik Aktifkan Notifikasi untuk meminta izin)';

  const appStandaloneUrl =
    typeof window !== 'undefined' ? window.location.href : '/';

  const scheduleOptions: {
    key: 'notifyOneDay' | 'notifyThreeHours' | 'notifyOneHour' | 'notifyOverdue';
    title: string;
    description: string;
  }[] = [
    {
      key: 'notifyOneDay',
      title: '1 Hari Sebelum Deadline',
      description: 'Mengirim pengingat saat sisa waktu tugas masuk rentang 24 jam sebelum batas waktu WIB.',
    },
    {
      key: 'notifyThreeHours',
      title: '3 Jam Sebelum Deadline',
      description: 'Mengirim peringatan lanjutan saat tersisa 3 jam menuju batas pengumpulan.',
    },
    {
      key: 'notifyOneHour',
      title: '1 Jam Sebelum Deadline',
      description: 'Peringatan mendesak terakhir 1 jam sebelum deadline tugas berakhir.',
    },
    {
      key: 'notifyOverdue',
      title: 'Saat Deadline Terlewat',
      description: 'Pemberitahuan otomatis apabila batas waktu tugas telah terlewat dan belum ditandai selesai.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Master Control & Timezone Card */}
      <section
        aria-label="Status dan tombol notifikasi utama"
        className="rounded-xl border border-slate-200 bg-white overflow-hidden"
      >
        <div className="flex flex-col gap-4 border-b border-slate-200 bg-sky-50/50 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                isMasterActive ? 'bg-[#0B1F3A] text-sky-300' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {isMasterActive ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#0B1F3A]">
                Status Notifikasi Otomatis
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-slate-600">
                {isMasterActive
                  ? 'Aktif · Pengingat deadline otomatis berjalan untuk akun Anda.'
                  : 'Nonaktif · Aktifkan untuk menerima pengingat 1 hari, 3 jam, 1 jam, dan terlambat.'}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                <span
                  className={
                    notificationPermission === 'granted'
                      ? 'font-semibold text-emerald-700'
                      : notificationPermission === 'denied' && !isInIframe
                        ? 'font-semibold text-red-700'
                        : 'text-slate-600'
                  }
                >
                  Izin Browser: {permissionText}
                </span>
                <button
                  type="button"
                  onClick={onRefreshPermission}
                  className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Periksa Ulang Izin</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleMasterNotifications}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap min-h-[42px] cursor-pointer ${
                isMasterActive
                  ? 'border border-slate-300 bg-white text-slate-800 hover:bg-red-50 hover:text-red-700 hover:border-red-300'
                  : 'bg-[#0B1F3A] text-white hover:bg-[#13315C]'
              }`}
            >
              {isMasterActive ? (
                <>
                  <BellOff className="h-4 w-4" />
                  <span>Nonaktifkan Notifikasi</span>
                </>
              ) : (
                <>
                  <Bell className="h-4 w-4" />
                  <span>Aktifkan Notifikasi</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleTestClick}
              disabled={isTesting}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-sky-300 bg-sky-50 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#0B1F3A] hover:bg-sky-100 disabled:opacity-60 transition-colors whitespace-nowrap min-h-[42px] cursor-pointer"
            >
              <Send className="h-4 w-4 text-sky-700" />
              <span>{isTesting ? 'Mengirim...' : 'Uji Notifikasi'}</span>
            </button>
          </div>
        </div>

        {/* Iframe Preview Restriction Banner (shown only when inside iframe and permission is not granted) */}
        {isInIframe && notificationPermission !== 'granted' && (
          <div className="flex flex-col gap-3 border-b border-amber-200 bg-amber-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div className="text-xs text-amber-950 leading-relaxed space-y-1">
                <p className="font-semibold">
                  Mode Preview Google AI Studio Membatasi Web Notification
                </p>
                <p>
                  Aplikasi ini sedang berjalan di dalam <strong>iframe lintas-domain</strong> pada Preview AI Studio, sehingga browser tidak meneruskan izin notifikasi dari <span className="font-mono">aistudio.google.com</span> ke dalam jendela preview. Untuk mengaktifkan dan menguji notifikasi browser/PWA secara penuh, buka aplikasi pada URL yang sudah dipublikasikan di tab baru.
                </p>
              </div>
            </div>

            <a
              href={appStandaloneUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#13315C] transition-colors whitespace-nowrap min-h-[38px]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Buka di Tab Baru</span>
            </a>
          </div>
        )}

        {/* Timezone & Deduplication Summary Row */}
        <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 sm:divide-x">
          <div className="px-5 py-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Clock className="h-3.5 w-3.5 text-[#0B1F3A]" />
              <span>Zona Waktu Perhitungan Deadline</span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-[#0B1F3A]">Asia/Jakarta (WIB · UTC+07:00)</p>
            <p className="mt-0.5 font-mono text-xs text-slate-600 tabular-nums">
              Waktu sekarang: {formatJakartaNow(nowMs)}
            </p>
          </div>

          <div className="px-5 py-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
              <span>Pencegahan Notifikasi Berulang</span>
            </div>
            <p className="mt-1.5 text-sm font-bold text-slate-900">
              Aktif &amp; Tersimpan di Firestore
            </p>
            <p className="mt-0.5 text-xs text-slate-600">
              Setiap pengingat (1 hari, 3 jam, 1 jam, terlewat) hanya dikirim 1 kali per jadwal deadline tugas.
            </p>
          </div>
        </div>
      </section>

      {/* Per-Milestone Schedule Toggles */}
      <section
        aria-label="Pengaturan jadwal pengingat deadline"
        className="rounded-xl border border-slate-200 bg-white overflow-hidden"
      >
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-base font-bold text-[#0B1F3A]">
            Jadwal Pengingat Otomatis
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Pilih waktu pengingat yang ingin diterima. Setiap notifikasi mencantumkan nama tugas dan waktu deadline (WIB).
          </p>
        </div>

        <ul className="divide-y divide-slate-100">
          {scheduleOptions.map((item) => {
            const checked = preferences[item.key];
            return (
              <li
                key={item.key}
                className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">{item.description}</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  aria-label={item.title}
                  onClick={() => handleToggleRule(item.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer ${
                    checked
                      ? 'border-[#0B1F3A] bg-[#0B1F3A]'
                      : 'border-slate-300 bg-slate-200'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      checked ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* FCM Status & Starter Tier Transparency */}
      <section
        aria-label="Status Firebase Cloud Messaging dan Starter Tier"
        className="rounded-xl border border-slate-200 bg-white overflow-hidden"
      >
        <div className="border-b border-slate-200 px-5 py-4 flex items-center gap-2.5">
          <Cloud className="h-4 w-4 text-[#0B1F3A]" />
          <h2 className="font-display text-base font-bold text-[#0B1F3A]">
            Status Firebase Cloud Messaging (FCM) &amp; Paket Starter Tier
          </h2>
        </div>

        <div className="p-5 space-y-4 text-xs sm:text-sm">
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-800">Status Perangkat FCM</span>
              <span className="font-mono text-xs font-semibold text-[#0B1F3A]">
                {fcmStatus?.status === 'registered'
                  ? 'Terdaftar'
                  : fcmStatus?.status === 'missing_vapid'
                    ? 'Menunggu VAPID Key'
                    : 'Mode PWA Lokal'}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {fcmStatus?.message ||
                'Aktifkan notifikasi untuk mendaftarkan perangkat dan menyinkronkan pengingat otomatis.'}
            </p>
            {fcmStatus?.token && (
              <p className="font-mono text-[11px] text-slate-500 break-all">
                Token terpasang: {fcmStatus.token.slice(0, 22)}...
              </p>
            )}
          </div>

          <div className="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50/60 p-4 text-xs text-slate-700 leading-relaxed">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
            <div className="space-y-1.5">
              <p className="font-semibold text-[#0B1F3A]">
                Informasi Mode Starter Tier (Gratis)
              </p>
              <p>
                Pada proyek <strong>Firebase Starter Tier</strong>, notifikasi 1 hari, 3 jam, 1 jam, dan deadline terlewat berjalan melalui <strong>Service Worker PWA &amp; Browser</strong> selama aplikasi terbuka atau berjalan di latar tab/PWA tanpa biaya.
              </p>
              <p>
                Pengiriman push FCM otomatis oleh <strong>backend terjadwal saat aplikasi tertutup total</strong> memerlukan layanan berbayar (upgrade ke paket <strong>Blaze / Cloud Billing</strong> untuk Firebase Admin SDK, Cloud Functions/Cloud Run terjadwal, serta VAPID Key Web Push).
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Sent Notification Deduplication Logs */}
      <section
        aria-label="Riwayat notifikasi terkirim"
        className="rounded-xl border border-slate-200 bg-white overflow-hidden"
      >
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">
              Riwayat Pengingat Terkirim
            </h2>
            <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
              ({notificationLogs.length})
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Catatan pengingat yang sudah dikirim agar tidak terjadi notifikasi ganda untuk jadwal tugas yang sama.
          </p>
        </div>

        {notificationLogs.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            Belum ada notifikasi pengingat yang dikirim. Setelah aktif, setiap pengingat yang terkirim akan tercatat di sini.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {notificationLogs.map((log) => (
              <li
                key={log.id}
                className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs sm:text-sm"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{log.taskTitle}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      <span className="font-semibold text-[#0B1F3A]">
                        {getMilestoneLabel(log.milestone)}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">{log.deadlineLabel}</span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteLog(log.id)}
                  title="Hapus catatan riwayat"
                  aria-label={`Hapus catatan notifikasi ${log.taskTitle}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors shrink-0 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
