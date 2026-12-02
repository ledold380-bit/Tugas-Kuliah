import React from 'react';
import {
  BellRing,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock,
  GraduationCap,
  LogOut,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import { NavSection } from '../types/task';
import { PWAInstallButton } from './PWAInstallButton';

interface CourseSummary {
  name: string;
  activeCount: number;
}

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  selectedCourse: string;
  onSelectCourse: (course: string) => void;
  courses: CourseSummary[];
  counts: {
    total: number;
    pending: number;
    completed: number;
    urgent: number;
  };
  onOpenAddModal: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  user?: {
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  } | null;
  onSignOut?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  selectedCourse,
  onSelectCourse,
  courses,
  counts,
  onOpenAddModal,
  mobileOpen,
  onCloseMobile,
  user,
  onSignOut,
}) => {
  const navItems: {
    id: NavSection;
    label: string;
    icon: React.ReactNode;
    count?: number;
    highlightUrgent?: boolean;
  }[] = [
    {
      id: 'dashboard',
      label: 'Ringkasan Tugas',
      icon: <ClipboardList className="h-4 w-4 shrink-0" />,
      count: counts.total,
    },
    {
      id: 'active',
      label: 'Belum Selesai',
      icon: <Clock className="h-4 w-4 shrink-0" />,
      count: counts.pending,
    },
    {
      id: 'completed',
      label: 'Tugas Selesai',
      icon: <CheckCircle2 className="h-4 w-4 shrink-0" />,
      count: counts.completed,
    },
    {
      id: 'notifications',
      label: 'Pengingat Deadline',
      icon: <BellRing className="h-4 w-4 shrink-0" />,
      count: counts.urgent,
      highlightUrgent: counts.urgent > 0,
    },
    {
      id: 'notification-settings',
      label: 'Pengaturan Notifikasi',
      icon: <Settings className="h-4 w-4 shrink-0" />,
    },
  ];

  const handleNavClick = (section: NavSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const handleCourseClick = (course: string) => {
    onSelectCourse(course);
    if (activeSection === 'notifications') {
      onSelectSection('dashboard');
    }
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0B1F3A] text-slate-100">
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300 border border-sky-400/30">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold tracking-tight text-white leading-snug truncate">
              PENGINGAT TUGAS
            </p>
            <p className="text-xs font-medium text-sky-300/90 tracking-wide truncate">
              KULIAH
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu"
          className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Primary action */}
      <div className="px-4 pt-5 pb-3">
        <button
          type="button"
          onClick={() => {
            onOpenAddModal();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 whitespace-nowrap min-h-[42px] cursor-pointer"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Tambah Tugas</span>
        </button>
      </div>

      {/* Main Navigation */}
      <nav aria-label="Navigasi utama" className="px-3 py-2 space-y-1">
        <p className="px-3 pb-1.5 text-xs font-medium text-slate-400">Menu Utama</p>
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors min-h-[42px] cursor-pointer ${
                isActive
                  ? 'bg-sky-500/15 text-sky-200 border border-sky-400/25'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white border border-transparent'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <span className={isActive ? 'text-sky-300' : 'text-slate-400'}>{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.count === 'number' && (
                <span
                  className={`ml-2 font-mono text-xs tabular-nums ${
                    item.highlightUrgent
                      ? 'font-semibold text-amber-300'
                      : isActive
                        ? 'text-sky-200'
                        : 'text-slate-400'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Quick Course Filter */}
      <div className="mt-4 flex-1 overflow-y-auto border-t border-white/10 px-3 py-4">
        <div className="flex items-center justify-between px-3 pb-2">
          <span className="flex items-center gap-1.5 text-xs font-medium text-slate-400">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Mata Kuliah</span>
          </span>
          {selectedCourse !== 'all' && (
            <button
              type="button"
              onClick={() => handleCourseClick('all')}
              className="text-xs font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <div className="space-y-0.5">
          <button
            type="button"
            onClick={() => handleCourseClick('all')}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors min-h-[38px] cursor-pointer ${
              selectedCourse === 'all'
                ? 'bg-white/10 text-white'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <span className="truncate">Semua Mata Kuliah</span>
            <span className="ml-2 font-mono text-slate-400 tabular-nums">{counts.pending}</span>
          </button>

          {courses.map((course) => {
            const isSelected = selectedCourse === course.name;
            return (
              <button
                key={course.name}
                type="button"
                onClick={() => handleCourseClick(course.name)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors min-h-[38px] cursor-pointer ${
                  isSelected
                    ? 'bg-sky-500/20 text-sky-200'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
                title={course.name}
              >
                <span className="truncate">{course.name}</span>
                <span className="ml-2 font-mono text-slate-400 tabular-nums">
                  {course.activeCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer: PWA Install & Authenticated User */}
      <div className="border-t border-white/10 px-4 py-3.5 space-y-3">
        <PWAInstallButton variant="sidebar" />

        {user && (
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Foto profil'}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 shrink-0 rounded-lg object-cover border border-white/15"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-xs font-bold text-sky-200 border border-sky-400/25">
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {user.displayName || 'Mahasiswa'}
                </p>
                <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
              </div>
            </div>

            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                title="Keluar dari akun"
                aria-label="Keluar dari akun Google"
                className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {sidebarContent}
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
