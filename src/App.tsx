import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  BellRing,
  CheckCircle2,
  GraduationCap,
  Menu,
  Plus,
  Search,
  Settings,
  X,
} from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { DashboardStats } from './components/DashboardStats';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { NotificationPanel } from './components/NotificationPanel';
import { NotificationSettingsPage } from './components/NotificationSettingsPage';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { Sidebar } from './components/Sidebar';
import { TaskModal } from './components/TaskModal';
import { TaskTable } from './components/TaskTable';
import { auth, googleProvider } from './firebase';
import {
  FcmSyncResult,
  clearNotificationLog,
  getLiveNotificationPermission,
  isRunningInIframe,
  recordSentNotificationLog,
  registerFcmTokenForUser,
  requestNotificationPermissionDirect,
  saveNotificationPreferences,
  showNativeReminderNotification,
  subscribeForegroundFcmMessages,
  subscribeNotificationLogs,
  subscribeNotificationPreferences,
} from './services/notificationService';
import {
  createUserTask,
  deleteUserTask,
  seedSampleTasksToFirestore,
  subscribeUserTasks,
  toggleUserTaskStatus,
  updateUserTask,
  upsertUserProfile,
} from './services/taskService';
import {
  NavSection,
  NotificationLogEntry,
  NotificationPreferences,
  StatusFilter,
  Task,
  TaskFormData,
} from './types/task';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  STORAGE_KEY,
  buildNotificationContent,
  buildNotificationLogId,
  formatDeadlineDate,
  getActiveNotificationMilestone,
  getTaskUrgency,
  sortTasksByDeadline,
} from './utils/taskHelpers';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoading, setTasksLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [notificationPrefs, setNotificationPrefs] = useState<NotificationPreferences>(
    DEFAULT_NOTIFICATION_PREFERENCES
  );
  const [notificationLogs, setNotificationLogs] = useState<NotificationLogEntry[]>([]);
  const [logsReady, setLogsReady] = useState(false);
  const [fcmStatus, setFcmStatus] = useState<FcmSyncResult | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getLiveNotificationPermission());
  const isInIframe = useMemo(() => isRunningInIframe(), []);

  const refreshNotificationPermission = () => {
    const live = getLiveNotificationPermission();
    setNotificationPermission(live);
    return live;
  };

  const inFlightLogIdsRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);
  const migrationAttemptedForUidRef = useRef<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3600);
  };

  // Keep Notification.permission synchronized live when user adjusts browser settings or refocuses tab
  useEffect(() => {
    const syncPermission = () => {
      setNotificationPermission(getLiveNotificationPermission());
    };

    syncPermission();
    window.addEventListener('focus', syncPermission);
    document.addEventListener('visibilitychange', syncPermission);

    let permStatus: PermissionStatus | null = null;
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'notifications' as PermissionName })
        .then((status) => {
          permStatus = status;
          syncPermission();
          status.onchange = syncPermission;
        })
        .catch(() => {
          // Ignore browsers where Permissions API does not support notifications query
        });
    }

    return () => {
      window.removeEventListener('focus', syncPermission);
      document.removeEventListener('visibilitychange', syncPermission);
      if (permStatus) {
        permStatus.onchange = null;
      }
    };
  }, []);

  // Monitor Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        setUser(firebaseUser);
        setAuthReady(true);

        if (firebaseUser) {
          try {
            await upsertUserProfile(firebaseUser);
          } catch (err) {
            console.error('Gagal memperbarui profil pengguna:', err);
          }
        } else {
          setTasks([]);
          setNotificationLogs([]);
          setNotificationPrefs(DEFAULT_NOTIFICATION_PREFERENCES);
          setLogsReady(false);
          setTasksLoading(false);
          setFirestoreError(null);
        }
      },
      (error) => {
        console.error('Firebase Auth state error:', error);
        setAuthError(
          'Gagal memeriksa sesi akun Google. Periksa konfigurasi Firebase atau koneksi internet Anda.'
        );
        setAuthReady(true);
      }
    );

    return () => unsubscribe();
  }, []);

  // Subscribe to user's private Firestore tasks, notification preferences, and deduplication logs
  useEffect(() => {
    if (!authReady || !user) {
      return;
    }

    setTasksLoading(true);
    setLogsReady(false);
    setFirestoreError(null);

    const unsubTasks = subscribeUserTasks(
      user.uid,
      async (loadedTasks) => {
        setTasks(loadedTasks);
        setTasksLoading(false);

        const migrationKey = `pengingat_tugas_kuliah_migrated_${user.uid}`;
        if (
          loadedTasks.length === 0 &&
          migrationAttemptedForUidRef.current !== user.uid &&
          window.localStorage.getItem(migrationKey) !== 'done'
        ) {
          migrationAttemptedForUidRef.current = user.uid;
          try {
            const rawLocal = window.localStorage.getItem(STORAGE_KEY);
            if (rawLocal) {
              const parsedLocal = JSON.parse(rawLocal);
              if (Array.isArray(parsedLocal) && parsedLocal.length > 0) {
                for (const item of parsedLocal) {
                  await createUserTask(user.uid, {
                    title: String(item.title || 'Tugas Kuliah'),
                    course: String(item.course || 'Mata Kuliah'),
                    lecturer: String(item.lecturer || 'Dosen Pengampu'),
                    deadlineDate: String(item.deadlineDate || '2026-12-31'),
                    deadlineTime: String(item.deadlineTime || '23:59'),
                    description: String(item.description || ''),
                    status: item.status === 'completed' ? 'completed' : 'pending',
                  });
                }
                showToast('Tugas lokal Anda berhasil disinkronkan ke akun Google.');
              }
            }
            window.localStorage.setItem(migrationKey, 'done');
          } catch {
            // Ignore malformed local storage
          }
        }
      },
      (err) => {
        setTasksLoading(false);
        const msg = err.message || '';
        if (msg.includes('Quota exceeded')) {
          setFirestoreError(
            'Kuota harian Firestore telah tercapai. Kuota akan direset keesokan harinya.'
          );
        } else {
          setFirestoreError(
            'Gagal memuat daftar tugas dari Firestore. Pastikan koneksi dan konfigurasi Firebase aktif.'
          );
        }
      }
    );

    const unsubPrefs = subscribeNotificationPreferences(user.uid, (prefs) => {
      setNotificationPrefs(prefs);
    });

    const unsubLogs = subscribeNotificationLogs(user.uid, (logs) => {
      setNotificationLogs(logs);
      setLogsReady(true);
    });

    return () => {
      unsubTasks();
      unsubPrefs();
      unsubLogs();
    };
  }, [authReady, user]);

  // Register FCM token & foreground message listener when user enabled notifications
  useEffect(() => {
    if (!user || !notificationPrefs.enabled || notificationPermission !== 'granted') {
      return;
    }

    let unsubForeground: (() => void) | null = null;
    let active = true;

    registerFcmTokenForUser(user.uid).then((result) => {
      if (active) setFcmStatus(result);
    });

    subscribeForegroundFcmMessages((title, body) => {
      if (!active) return;
      showToast(`${title} — ${body}`);
      void showNativeReminderNotification({
        title,
        body,
        tag: `fcm-fg-${Date.now()}`,
      });
    }).then((unsub) => {
      unsubForeground = unsub;
    });

    return () => {
      active = false;
      if (unsubForeground) unsubForeground();
    };
  }, [user, notificationPrefs.enabled, notificationPermission]);

  // Live 1-second timer for real-time countdown & Asia/Jakarta schedule checks
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  // Automatic Asia/Jakarta deadline reminder engine (1 day, 3 hours, 1 hour, overdue) with Firestore deduplication
  useEffect(() => {
    if (!user || !logsReady || !notificationPrefs.enabled) {
      return;
    }

    const sentIds = new Set(notificationLogs.map((l) => l.id));

    tasks.forEach((task) => {
      if (task.status === 'completed') return;

      const milestone = getActiveNotificationMilestone(task, nowMs, notificationPrefs);
      if (!milestone) return;

      const logId = buildNotificationLogId(
        task.id,
        milestone,
        task.deadlineDate,
        task.deadlineTime
      );

      if (sentIds.has(logId) || inFlightLogIdsRef.current.has(logId)) {
        return;
      }

      inFlightLogIdsRef.current.add(logId);
      const { title, body, deadlineLabel } = buildNotificationContent(task, milestone);

      void (async () => {
        try {
          const deliveredChannel = await showNativeReminderNotification({
            title,
            body,
            tag: logId,
          });
          showToast(`${title} (${deadlineLabel})`);
          await recordSentNotificationLog(user.uid, {
            logId,
            taskId: task.id,
            taskTitle: task.title,
            milestone,
            deadlineLabel,
            channel: deliveredChannel ?? 'browser',
          });
        } catch (err) {
          console.error('Gagal memproses pengingat otomatis:', err);
          inFlightLogIdsRef.current.delete(logId);
        }
      })();
    });
  }, [user, tasks, nowMs, notificationPrefs, notificationLogs, logsReady]);

  const handleSignInWithGoogle = async () => {
    setAuthError(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Berhasil masuk dengan akun Google.');
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthError('Jendela login Google ditutup sebelum proses selesai. Silakan coba lagi.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Browser memblokir jendela pop-up Google Sign-In. Izinkan pop-up untuk situs ini lalu coba lagi.'
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          `Domain "${window.location.hostname}" belum terdaftar di Firebase Authentication (Authorized domains). Tambahkan domain ini di Firebase Console.`
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Koneksi jaringan terputus. Periksa internet Anda lalu coba masuk kembali.');
      } else {
        setAuthError('Gagal masuk dengan akun Google. Silakan coba beberapa saat lagi.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setActiveSection('dashboard');
      setSearchQuery('');
      setSelectedCourse('all');
      setStatusFilter('all');
      showToast('Anda telah keluar dari akun Google.');
    } catch {
      showToast('Gagal keluar dari akun. Silakan coba lagi.');
    }
  };

  const handleToggleNotificationsMaster = async () => {
    if (!user) return;

    const liveBefore = refreshNotificationPermission();
    const currentlyActive = notificationPrefs.enabled && liveBefore === 'granted';

    if (currentlyActive) {
      await saveNotificationPreferences(user.uid, {
        ...notificationPrefs,
        enabled: false,
        timezone: 'Asia/Jakarta',
      });
      showToast('Notifikasi pengingat deadline dinonaktifkan.');
      return;
    }

    if (liveBefore === 'unsupported') {
      showToast('Browser ini tidak mendukung Web Notification API.');
      return;
    }

    // Panggil Notification.requestPermission() langsung dalam event klik pengguna sebelum operasi async lain
    let finalPermission: NotificationPermission | 'unsupported' = liveBefore;
    if (liveBefore !== 'granted') {
      finalPermission = await requestNotificationPermissionDirect();
      setNotificationPermission(finalPermission);
    }

    if (finalPermission !== 'granted') {
      if (isInIframe) {
        showToast(
          'Mode Preview Google AI Studio (iframe) membatasi Web Notification. Buka URL aplikasi di tab baru untuk mengaktifkan notifikasi.'
        );
      } else {
        showToast(
          `Izin notifikasi belum aktif (${finalPermission}). Klik ikon gembok di bilah alamat browser untuk mengizinkan notifikasi pada situs ini.`
        );
      }
      return;
    }

    await saveNotificationPreferences(user.uid, {
      ...notificationPrefs,
      enabled: true,
      timezone: 'Asia/Jakarta',
    });

    const fcmResult = await registerFcmTokenForUser(user.uid);
    setFcmStatus(fcmResult);
    showToast('Notifikasi deadline (Asia/Jakarta) berhasil diaktifkan.');
  };

  const handleUpdateNotificationPreferences = async (next: NotificationPreferences) => {
    if (!user) return;
    await saveNotificationPreferences(user.uid, next);
    showToast('Pengaturan jadwal notifikasi disimpan.');
  };

  const handleSendTestNotification = async () => {
    let livePerm = refreshNotificationPermission();

    if (livePerm === 'unsupported') {
      showToast('Browser ini tidak mendukung Web Notification API.');
      return;
    }

    if (livePerm === 'default') {
      livePerm = await requestNotificationPermissionDirect();
      setNotificationPermission(livePerm);
    }

    if (livePerm !== 'granted') {
      if (isInIframe) {
        showToast(
          'Preview Google AI Studio berjalan di dalam iframe yang membatasi Web Notification. Silakan uji pada URL aplikasi yang sudah dipublikasikan di tab terpisah.'
        );
      } else {
        showToast(
          'Izin notifikasi belum diberikan untuk domain aplikasi ini. Aktifkan izin notifikasi pada pengaturan situs browser Anda.'
        );
      }
      return;
    }

    const nextPending = tasks.find((t) => t.status === 'pending');
    const sampleTitle = nextPending
      ? `Uji Pengingat: ${nextPending.title}`
      : 'Uji Pengingat: Makalah Basis Data Lanjut';
    const sampleBody = nextPending
      ? `Mata kuliah ${nextPending.course} · Batas waktu: ${formatDeadlineDate(nextPending.deadlineDate)}, ${nextPending.deadlineTime} WIB`
      : 'Mata kuliah Basis Data · Batas waktu: Hari ini, 23:59 WIB';

    const channel = await showNativeReminderNotification({
      title: sampleTitle,
      body: sampleBody,
      tag: `test-notif-${Date.now()}`,
    });

    if (channel) {
      showToast(`Notifikasi uji coba terkirim: "${sampleTitle}"`);
    } else {
      showToast(
        'Gagal menampilkan notifikasi sistem. Pastikan mode Jangan Ganggu (Do Not Disturb) perangkat tidak aktif.'
      );
    }
  };

  const handleDeleteNotificationLog = async (logId: string) => {
    if (!user) return;
    inFlightLogIdsRef.current.delete(logId);
    await clearNotificationLog(user.uid, logId);
    showToast('Catatan riwayat notifikasi dihapus.');
  };

  // Unique courses list & sidebar course summaries
  const uniqueCourses = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => {
      if (t.course.trim()) set.add(t.course.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [tasks]);

  const courseSummaries = useMemo(() => {
    return uniqueCourses.map((name) => ({
      name,
      activeCount: tasks.filter((t) => t.course === name && t.status === 'pending').length,
    }));
  }, [uniqueCourses, tasks]);

  // Dashboard global counts
  const counts = useMemo(() => {
    const total = tasks.length;
    const pendingTasksAll = tasks.filter((t) => t.status === 'pending');
    const completed = tasks.length - pendingTasksAll.length;
    const overdue = pendingTasksAll.filter((t) => getTaskUrgency(t, nowMs) === 'overdue').length;
    const urgent = pendingTasksAll.filter((t) => {
      const u = getTaskUrgency(t, nowMs);
      return (
        u === 'overdue' ||
        u === 'one_hour' ||
        u === 'three_hours' ||
        u === 'hours' ||
        u === 'one_day'
      );
    }).length;

    return {
      total,
      pending: pendingTasksAll.length,
      completed,
      overdue,
      urgent,
    };
  }, [tasks, nowMs]);

  // Urgent tasks sorted by earliest deadline first
  const urgentTasks = useMemo(() => {
    return sortTasksByDeadline(
      tasks.filter((t) => {
        if (t.status === 'completed') return false;
        const u = getTaskUrgency(t, nowMs);
        return (
          u === 'overdue' ||
          u === 'one_hour' ||
          u === 'three_hours' ||
          u === 'hours' ||
          u === 'one_day'
        );
      })
    );
  }, [tasks, nowMs]);

  // Filtered tasks obeying search, course filter, and status filter
  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return sortTasksByDeadline(
      tasks.filter((task) => {
        if (selectedCourse !== 'all' && task.course !== selectedCourse) {
          return false;
        }

        if (statusFilter === 'pending' && task.status !== 'pending') {
          return false;
        }
        if (statusFilter === 'completed' && task.status !== 'completed') {
          return false;
        }
        if (
          statusFilter === 'overdue' &&
          !(task.status === 'pending' && getTaskUrgency(task, nowMs) === 'overdue')
        ) {
          return false;
        }

        if (q) {
          const matchesQuery =
            task.title.toLowerCase().includes(q) ||
            task.course.toLowerCase().includes(q) ||
            task.lecturer.toLowerCase().includes(q) ||
            task.description.toLowerCase().includes(q);
          if (!matchesQuery) return false;
        }

        return true;
      })
    );
  }, [tasks, searchQuery, selectedCourse, statusFilter, nowMs]);

  const activeTasks = useMemo(
    () => sortTasksByDeadline(filteredTasks.filter((t) => t.status === 'pending')),
    [filteredTasks]
  );

  const completedTasks = useMemo(
    () => sortTasksByDeadline(filteredTasks.filter((t) => t.status === 'completed')),
    [filteredTasks]
  );

  // Handlers
  const handleOpenAddModal = () => {
    setEditingTask(null);
    setIsTaskModalOpen(true);
  };

  const handleOpenEditModal = (task: Task) => {
    setEditingTask(task);
    setIsTaskModalOpen(true);
  };

  const handleSubmitTask = async (data: TaskFormData, editingId?: string) => {
    if (!user) return;
    try {
      if (editingId) {
        const existing = tasks.find((t) => t.id === editingId);
        await updateUserTask(user.uid, editingId, data, existing?.completedAt);
        showToast('Perubahan tugas berhasil disimpan ke cloud.');
      } else {
        await createUserTask(user.uid, data);
        showToast('Tugas baru disimpan dan diurutkan berdasarkan deadline.');
      }
    } catch {
      showToast('Gagal menyimpan tugas. Periksa koneksi atau coba lagi.');
    }
  };

  const handleToggleComplete = async (taskId: string) => {
    if (!user) return;
    const target = tasks.find((t) => t.id === taskId);
    if (!target) return;
    try {
      const nowCompleted = await toggleUserTaskStatus(user.uid, target);
      showToast(
        nowCompleted
          ? 'Tugas ditandai selesai dan dipindahkan ke bagian Tugas Selesai.'
          : 'Tugas dikembalikan ke daftar belum selesai.'
      );
    } catch {
      showToast('Gagal memperbarui status tugas.');
    }
  };

  const handleConfirmDelete = async (taskId: string) => {
    if (!user) return;
    try {
      await deleteUserTask(user.uid, taskId);
      setTaskToDelete(null);
      showToast('Tugas berhasil dihapus.');
    } catch {
      showToast('Gagal menghapus tugas.');
    }
  };

  const handleLoadSampleData = async () => {
    if (!user) return;
    try {
      await seedSampleTasksToFirestore(user.uid);
      showToast('Contoh tugas kuliah berhasil ditambahkan ke akun Anda.');
    } catch {
      showToast('Gagal memuat contoh tugas kuliah.');
    }
  };

  const handleSelectSection = (section: NavSection) => {
    setActiveSection(section);
    if (section === 'active') {
      setStatusFilter('pending');
    } else if (section === 'completed') {
      setStatusFilter('completed');
    } else if (section === 'dashboard') {
      setStatusFilter('all');
    }
  };

  const handleKpiFilterClick = (filter: StatusFilter) => {
    setStatusFilter(filter);
    if (filter === 'completed') {
      setActiveSection('completed');
    } else if (filter === 'pending' || filter === 'overdue') {
      setActiveSection('active');
    } else {
      setActiveSection('dashboard');
    }
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCourse('all');
    setStatusFilter('all');
    setActiveSection('dashboard');
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' || selectedCourse !== 'all' || statusFilter !== 'all';

  const sectionTitleMap: Record<NavSection, string> = {
    dashboard: 'Ringkasan Tugas Kuliah',
    active: 'Daftar Tugas Belum Selesai',
    completed: 'Daftar Tugas Selesai',
    notifications: 'Pengingat Batas Waktu',
    'notification-settings': 'Pengaturan Notifikasi',
  };

  const isTaskListSection =
    activeSection === 'dashboard' || activeSection === 'active' || activeSection === 'completed';

  const showActiveTable =
    isTaskListSection && activeSection !== 'completed' && statusFilter !== 'completed';

  const showCompletedTable =
    isTaskListSection &&
    activeSection !== 'active' &&
    (statusFilter === 'all' || statusFilter === 'completed');

  const isNotifMasterActive =
    notificationPrefs.enabled && notificationPermission === 'granted';

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B1F3A] text-sky-300">
            <GraduationCap className="h-6 w-6" />
          </div>
          <p className="font-display text-sm font-bold text-[#0B1F3A]">PENGINGAT TUGAS KULIAH</p>
          <p className="text-xs text-slate-500">Memeriksa sesi akun Google...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthScreen
          onSignInWithGoogle={handleSignInWithGoogle}
          isSigningIn={isSigningIn}
          authError={authError}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Left Sidebar */}
      <Sidebar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        selectedCourse={selectedCourse}
        onSelectCourse={(course) => setSelectedCourse(course)}
        courses={courseSummaries}
        counts={{
          total: counts.total,
          pending: counts.pending,
          completed: counts.completed,
          urgent: counts.urgent,
        }}
        onOpenAddModal={handleOpenAddModal}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        user={{
          displayName: user.displayName,
          email: user.email,
          photoURL: user.photoURL,
        }}
        onSignOut={handleSignOut}
      />

      {/* Main Content Area */}
      <div className="lg:pl-64 flex flex-col min-h-screen">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Buka menu navigasi"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B1F3A] hover:bg-slate-50 lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-[#0B1F3A] truncate">
                  {sectionTitleMap[activeSection]}
                </h1>
                <p className="hidden sm:block text-xs text-slate-500 truncate">
                  PENGINGAT TUGAS KULIAH · Zona waktu Asia/Jakarta (WIB) · {user.email}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:block">
                <PWAInstallButton variant="header" />
              </div>

              <button
                type="button"
                onClick={() => setActiveSection('notification-settings')}
                aria-label="Buka pengaturan notifikasi"
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${
                  activeSection === 'notification-settings'
                    ? 'border-sky-500 bg-sky-50 text-[#0B1F3A]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Settings className="h-4 w-4 text-slate-600" />
                <span className="hidden md:inline">Pengaturan</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('notifications')}
                aria-label="Lihat pengingat deadline"
                className={`relative inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] cursor-pointer ${
                  activeSection === 'notifications'
                    ? 'border-sky-500 bg-sky-50 text-[#0B1F3A]'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <BellRing
                  className={`h-4 w-4 ${counts.urgent > 0 ? 'text-amber-600' : 'text-slate-500'}`}
                />
                <span className="hidden sm:inline">Pengingat</span>
                {counts.urgent > 0 && (
                  <span className="font-mono text-xs font-bold text-amber-700 tabular-nums">
                    ({counts.urgent})
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleOpenAddModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#13315C] transition-colors whitespace-nowrap min-h-[40px] cursor-pointer"
              >
                <Plus className="h-4 w-4 shrink-0" />
                <span>Tambah Tugas</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 space-y-6">
          {firestoreError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {firestoreError}
            </div>
          )}

          {activeSection === 'notification-settings' ? (
            <NotificationSettingsPage
              preferences={notificationPrefs}
              onUpdatePreferences={handleUpdateNotificationPreferences}
              onToggleMasterNotifications={handleToggleNotificationsMaster}
              onSendTestNotification={handleSendTestNotification}
              onRefreshPermission={() => {
                const live = refreshNotificationPermission();
                showToast(`Status izin browser saat ini: ${live}`);
              }}
              notificationPermission={notificationPermission}
              isInIframe={isInIframe}
              fcmStatus={fcmStatus}
              notificationLogs={notificationLogs}
              onDeleteLog={handleDeleteNotificationLog}
              nowMs={nowMs}
            />
          ) : (
            <>
              {/* 4 KPI Summary Cards */}
              <DashboardStats
                total={counts.total}
                pending={counts.pending}
                completed={counts.completed}
                overdue={counts.overdue}
                activeFilter={statusFilter}
                onFilterSelect={handleKpiFilterClick}
              />

              {/* Urgent Deadlines Banner / Notification Center */}
              {(activeSection === 'notifications' ||
                (activeSection === 'dashboard' && urgentTasks.length > 0)) && (
                <NotificationPanel
                  urgentTasks={urgentTasks}
                  nowMs={nowMs}
                  notificationPermission={notificationPermission}
                  notificationsEnabled={isNotifMasterActive}
                  onToggleBrowserNotifications={handleToggleNotificationsMaster}
                  onToggleComplete={handleToggleComplete}
                  onEditTask={handleOpenEditModal}
                  compact={activeSection === 'dashboard'}
                  onViewAllNotifications={() => setActiveSection('notifications')}
                  onOpenSettings={() => setActiveSection('notification-settings')}
                />
              )}

              {/* Search & Filter Controls (shown on task views) */}
              {isTaskListSection && (
                <section
                  aria-label="Pencarian dan filter tugas"
                  className="rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    {/* Search Input */}
                    <div className="relative flex-1 max-w-xl">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari nama tugas, mata kuliah, dosen, atau deskripsi..."
                        aria-label="Cari tugas kuliah"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/15"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          aria-label="Hapus pencarian"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    {/* Course Dropdown & Status Segmented Controls */}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-wrap">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="course-filter"
                          className="text-xs font-semibold text-slate-600 whitespace-nowrap"
                        >
                          Mata Kuliah:
                        </label>
                        <select
                          id="course-filter"
                          value={selectedCourse}
                          onChange={(e) => setSelectedCourse(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-medium text-slate-800 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/15 min-h-[40px] cursor-pointer"
                        >
                          <option value="all">Semua Mata Kuliah</option>
                          {uniqueCourses.map((courseName) => (
                            <option key={courseName} value={courseName}>
                              {courseName}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Status Filter Buttons */}
                      <div
                        role="group"
                        aria-label="Filter status tugas"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 overflow-x-auto"
                      >
                        {(
                          [
                            { id: 'all', label: 'Semua' },
                            { id: 'pending', label: 'Belum Selesai' },
                            { id: 'overdue', label: 'Terlambat' },
                            { id: 'completed', label: 'Selesai' },
                          ] as { id: StatusFilter; label: string }[]
                        ).map((tab) => {
                          const active = statusFilter === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setStatusFilter(tab.id)}
                              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                active
                                  ? 'bg-[#0B1F3A] text-white shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>

                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetAllFilters}
                          className="text-xs font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap self-start sm:self-center cursor-pointer"
                        >
                          Reset Filter
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              )}

              {/* Active Tasks Table (Automatically sorted earliest deadline first) */}
              {showActiveTable && (
                <TaskTable
                  title={
                    statusFilter === 'overdue'
                      ? 'Tugas Terlambat'
                      : 'Tugas Aktif (Urutan Deadline Tercepat)'
                  }
                  subtitle="Diurutkan otomatis berdasarkan tanggal dan jam deadline (Asia/Jakarta · WIB) paling dekat di posisi teratas."
                  tasks={activeTasks}
                  nowMs={nowMs}
                  variant="active"
                  isLoading={tasksLoading}
                  emptyMessage={
                    hasActiveFilters
                      ? 'Tidak ada tugas aktif yang sesuai dengan filter atau pencarian Anda.'
                      : 'Belum ada tugas aktif saat ini.'
                  }
                  onToggleComplete={handleToggleComplete}
                  onEditTask={handleOpenEditModal}
                  onRequestDelete={(t) => setTaskToDelete(t)}
                  onOpenAddModal={!hasActiveFilters ? handleOpenAddModal : undefined}
                  onLoadSampleData={
                    !hasActiveFilters && tasks.length === 0 ? handleLoadSampleData : undefined
                  }
                />
              )}

              {/* Completed Tasks Section */}
              {showCompletedTable && (
                <TaskTable
                  title="Tugas Selesai"
                  subtitle="Daftar tugas yang telah Anda tandai selesai. Anda tetap dapat mengedit, mengaktifkan kembali, atau menghapusnya."
                  tasks={completedTasks}
                  nowMs={nowMs}
                  variant="completed"
                  isLoading={tasksLoading}
                  emptyMessage={
                    hasActiveFilters
                      ? 'Tidak ada tugas selesai yang sesuai dengan filter atau pencarian Anda.'
                      : 'Belum ada tugas yang diselesaikan.'
                  }
                  onToggleComplete={handleToggleComplete}
                  onEditTask={handleOpenEditModal}
                  onRequestDelete={(t) => setTaskToDelete(t)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Add / Edit Task Modal */}
      <TaskModal
        isOpen={isTaskModalOpen}
        editingTask={editingTask}
        existingCourses={uniqueCourses}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleSubmitTask}
      />

      {/* Delete Confirmation Modal */}
      <DeleteConfirmModal
        task={taskToDelete}
        onCancel={() => setTaskToDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />

      {/* Non-blocking Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-lg border border-sky-400/30 bg-[#0B1F3A] px-4 py-3 text-xs sm:text-sm font-medium text-white shadow-lg max-w-sm"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-sky-300" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
