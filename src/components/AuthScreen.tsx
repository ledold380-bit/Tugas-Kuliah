import React from 'react';
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  Cloud,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthScreenProps {
  onSignInWithGoogle: () => void;
  isSigningIn: boolean;
  authError: string | null;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onSignInWithGoogle,
  isSigningIn,
  authError,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B1F3A] text-sky-300">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-bold tracking-tight text-[#0B1F3A]">
                PENGINGAT TUGAS KULIAH
              </p>
              <p className="text-xs text-slate-500">Manajemen Deadline Akademik</p>
            </div>
          </div>

          <PWAInstallButton variant="header" />
        </div>
      </header>

      {/* Main Centered Split Card */}
      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center px-4 py-10 sm:px-6">
        <div className="grid w-full grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white lg:grid-cols-12">
          {/* Left Navy Overview */}
          <div className="bg-[#0B1F3A] p-7 sm:p-10 text-white lg:col-span-7 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold tracking-wide text-sky-300">
                Sinkronisasi Akun Google
              </p>
              <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight leading-tight text-balance">
                Kelola Seluruh Deadline Tugas Kuliah di Semua Perangkat Anda
              </h1>
              <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-xl">
                Masuk dengan akun Google untuk menyimpan daftar tugas kuliah secara permanen di cloud, mengaksesnya dari HP Android maupun laptop, dan menerima pengingat otomatis.
              </p>

              <ul className="mt-7 space-y-4 text-sm">
                <li className="flex items-start gap-3">
                  <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                  <span className="text-slate-200">
                    Pengurutan otomatis berdasarkan tanggal dan jam deadline tercepat
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                  <span className="text-slate-200">
                    Hitung mundur waktu nyata serta peringatan 1 hari dan beberapa jam lagi
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                  <span className="text-slate-200">
                    Data tersimpan aman di Firestore dan terisolasi khusus untuk akun Anda
                  </span>
                </li>
              </ul>
            </div>

            <div className="mt-8 flex items-center gap-2 border-t border-white/10 pt-5 text-xs text-slate-300">
              <ShieldCheck className="h-4 w-4 shrink-0 text-sky-300" />
              <span>Hanya Anda yang dapat melihat dan mengelola daftar tugas milik Anda.</span>
            </div>
          </div>

          {/* Right Sign-In Panel */}
          <div className="flex flex-col justify-center p-7 sm:p-10 lg:col-span-5">
            <h2 className="font-display text-xl font-bold text-[#0B1F3A]">Masuk ke Akun Anda</h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
              Gunakan akun Google kampus atau pribadi untuk menyinkronkan tugas kuliah secara otomatis.
            </p>

            {authError && (
              <div
                role="alert"
                className="mt-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-700 leading-relaxed"
              >
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={onSignInWithGoogle}
              disabled={isSigningIn}
              className="mt-6 flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 hover:border-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:opacity-60 disabled:cursor-not-allowed transition-colors min-h-[46px] cursor-pointer"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>{isSigningIn ? 'Menghubungkan ke Google...' : 'Masuk dengan Google'}</span>
            </button>

            <div className="mt-6 flex items-start gap-2 rounded-lg border border-sky-100 bg-sky-50/70 p-3.5 text-xs text-slate-600">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
              <span>
                Bisa diinstal sebagai aplikasi (PWA) di HP Android dan laptop agar lebih cepat dibuka setiap hari.
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
