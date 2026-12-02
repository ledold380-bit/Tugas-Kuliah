import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { OperationType, app, db, handleFirestoreError } from '../firebase';
import {
  NotificationLogEntry,
  NotificationMilestone,
  NotificationPreferences,
} from '../types/task';
import { DEFAULT_NOTIFICATION_PREFERENCES } from '../utils/taskHelpers';

const PREF_DOC_ID = 'notifications';

export type FcmRegistrationStatus =
  | 'registered'
  | 'missing_vapid'
  | 'unsupported'
  | 'permission_denied'
  | 'iframe_restricted'
  | 'error';

export interface FcmSyncResult {
  status: FcmRegistrationStatus;
  token?: string;
  message: string;
}

export function isRunningInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function getLiveNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

/**
 * Meminta izin notifikasi langsung dalam call-stack klik pengguna (user gesture).
 */
export function requestNotificationPermissionDirect(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return Promise.resolve('unsupported');
  }

  if (window.Notification.permission === 'granted') {
    return Promise.resolve('granted');
  }

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve(window.Notification.permission);
    };

    try {
      const maybePromise = window.Notification.requestPermission((callbackResult) => {
        if (!settled) {
          settled = true;
          resolve(window.Notification.permission || callbackResult);
        }
      });

      if (maybePromise && typeof maybePromise.then === 'function') {
        maybePromise
          .then((promiseResult) => {
            if (!settled) {
              settled = true;
              resolve(window.Notification.permission || promiseResult);
            }
          })
          .catch(() => finish());
      }
    } catch {
      finish();
    }
  });
}

export function subscribeNotificationPreferences(
  userId: string,
  onPrefsChange: (prefs: NotificationPreferences) => void,
  onError?: (err: Error) => void
): () => void {
  const prefPath = `users/${userId}/preferences/${PREF_DOC_ID}`;
  const prefRef = doc(db, 'users', userId, 'preferences', PREF_DOC_ID);

  return onSnapshot(
    prefRef,
    (snap) => {
      if (!snap.exists()) {
        onPrefsChange({ ...DEFAULT_NOTIFICATION_PREFERENCES });
        return;
      }
      const d = snap.data();
      onPrefsChange({
        enabled: Boolean(d.enabled),
        notifyOneDay: d.notifyOneDay !== false,
        notifyThreeHours: d.notifyThreeHours !== false,
        notifyOneHour: d.notifyOneHour !== false,
        notifyOverdue: d.notifyOverdue !== false,
        timezone: 'Asia/Jakarta',
        updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt.toDate().toISOString() : undefined,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, prefPath);
      } catch (wrapped) {
        if (onError) onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveNotificationPreferences(
  userId: string,
  prefs: NotificationPreferences
): Promise<void> {
  const prefPath = `users/${userId}/preferences/${PREF_DOC_ID}`;
  const prefRef = doc(db, 'users', userId, 'preferences', PREF_DOC_ID);

  try {
    await setDoc(prefRef, {
      userId,
      enabled: Boolean(prefs.enabled),
      notifyOneDay: Boolean(prefs.notifyOneDay),
      notifyThreeHours: Boolean(prefs.notifyThreeHours),
      notifyOneHour: Boolean(prefs.notifyOneHour),
      notifyOverdue: Boolean(prefs.notifyOverdue),
      timezone: 'Asia/Jakarta',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, prefPath);
  }
}

export function subscribeNotificationLogs(
  userId: string,
  onLogsChange: (logs: NotificationLogEntry[]) => void,
  onError?: (err: Error) => void
): () => void {
  const logsPath = `users/${userId}/notificationLogs`;
  const logsQuery = query(
    collection(db, 'users', userId, 'notificationLogs'),
    where('userId', '==', userId)
  );

  return onSnapshot(
    logsQuery,
    (snapshot) => {
      const items: NotificationLogEntry[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          taskId: String(d.taskId ?? ''),
          taskTitle: String(d.taskTitle ?? ''),
          milestone: (d.milestone as NotificationMilestone) || 'one_day',
          deadlineLabel: String(d.deadlineLabel ?? ''),
          channel: d.channel === 'fcm' || d.channel === 'pwa_sw' ? d.channel : 'browser',
          sentAt:
            d.sentAt instanceof Timestamp ? d.sentAt.toDate().toISOString() : new Date().toISOString(),
        };
      });

      items.sort((a, b) => b.sentAt.localeCompare(a.sentAt));
      onLogsChange(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, logsPath);
      } catch (wrapped) {
        if (onError) onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function recordSentNotificationLog(
  userId: string,
  entry: {
    logId: string;
    taskId: string;
    taskTitle: string;
    milestone: NotificationMilestone;
    deadlineLabel: string;
    channel: 'fcm' | 'pwa_sw' | 'browser';
  }
): Promise<void> {
  const logPath = `users/${userId}/notificationLogs/${entry.logId}`;
  try {
    await setDoc(doc(db, 'users', userId, 'notificationLogs', entry.logId), {
      userId,
      taskId: entry.taskId.slice(0, 128),
      taskTitle: entry.taskTitle.slice(0, 200),
      milestone: entry.milestone,
      deadlineLabel: entry.deadlineLabel.slice(0, 80),
      channel: entry.channel,
      sentAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, logPath);
  }
}

export async function clearNotificationLog(userId: string, logId: string): Promise<void> {
  const logPath = `users/${userId}/notificationLogs/${logId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'notificationLogs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, logPath);
  }
}

function hashTokenId(token: string): string {
  let hash = 0;
  for (let i = 0; i < token.length; i++) {
    hash = (hash * 31 + token.charCodeAt(i)) >>> 0;
  }
  return `fcm_${hash.toString(16)}`;
}

export async function registerFcmTokenForUser(userId: string): Promise<FcmSyncResult> {
  const livePermission = getLiveNotificationPermission();
  if (livePermission === 'unsupported') {
    return {
      status: 'unsupported',
      message: 'Browser ini tidak mendukung API notifikasi push.',
    };
  }

  if (livePermission !== 'granted') {
    if (isRunningInIframe()) {
      return {
        status: 'iframe_restricted',
        message:
          'Mode Preview Google AI Studio berjalan di dalam iframe yang membatasi Web Notification. Uji FCM pada URL aplikasi yang sudah dipublikasikan di tab terpisah.',
      };
    }
    return {
      status: 'permission_denied',
      message: 'Izin notifikasi browser belum aktif pada domain aplikasi ini.',
    };
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) {
    return {
      status: 'unsupported',
      message: 'Firebase Cloud Messaging tidak didukung pada browser/mode jendela ini.',
    };
  }

  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;
  if (!vapidKey || !vapidKey.trim()) {
    return {
      status: 'missing_vapid',
      message:
        'VITE_FIREBASE_VAPID_KEY belum dikonfigurasi. Pengingat aktif menggunakan Service Worker PWA lokal.',
    };
  }

  try {
    const baseUrl = import.meta.env.BASE_URL || '/';
    const swRegistration =
      'serviceWorker' in navigator
        ? await navigator.serviceWorker.register(`${baseUrl}firebase-messaging-sw.js`, {
            scope: baseUrl,
          })
        : undefined;

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey: vapidKey.trim(),
      serviceWorkerRegistration: swRegistration,
    });

    if (!token) {
      return {
        status: 'error',
        message: 'Token FCM tidak berhasil dibuat oleh browser.',
      };
    }

    const tokenId = hashTokenId(token);
    const tokenPath = `users/${userId}/fcmTokens/${tokenId}`;
    try {
      await setDoc(doc(db, 'users', userId, 'fcmTokens', tokenId), {
        userId,
        token: token.slice(0, 512),
        platform: (navigator.userAgent || 'web').slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, tokenPath);
    }

    return {
      status: 'registered',
      token,
      message: 'Perangkat terdaftar di Firebase Cloud Messaging (FCM).',
    };
  } catch {
    return {
      status: 'error',
      message: 'Gagal mendaftarkan token FCM. Pengingat tetap berjalan melalui Service Worker PWA.',
    };
  }
}

export async function subscribeForegroundFcmMessages(
  onPayload: (title: string, body: string) => void
): Promise<() => void> {
  const supported = await isSupported().catch(() => false);
  if (!supported) return () => {};

  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;
  if (!vapidKey || !vapidKey.trim()) return () => {};

  try {
    const messaging = getMessaging(app);
    return onMessage(messaging, (payload) => {
      const title = payload.notification?.title || payload.data?.title || 'PENGINGAT TUGAS KULIAH';
      const body = payload.notification?.body || payload.data?.body || '';
      onPayload(title, body);
    });
  } catch {
    return () => {};
  }
}

/**
 * Menampilkan notifikasi native menggunakan Web Notification API secara langsung,
 * dengan fallback ke Service Worker PWA (untuk Android Chrome / standalone PWA).
 */
export async function showNativeReminderNotification(params: {
  title: string;
  body: string;
  tag: string;
}): Promise<'pwa_sw' | 'browser' | null> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return null;
  }
  if (window.Notification.permission !== 'granted') {
    return null;
  }

  const baseUrl = import.meta.env.BASE_URL || '/';
  const iconUrl = `${baseUrl}pwa-192x192.png`;

  try {
    const notification = new window.Notification(params.title, {
      body: params.body,
      icon: iconUrl,
      badge: iconUrl,
      tag: params.tag,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
    return 'browser';
  } catch {
    // Android Chrome & beberapa PWA mobile mewajibkan ServiceWorkerRegistration.showNotification
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration(baseUrl);
      if (reg) {
        await reg.showNotification(params.title, {
          body: params.body,
          icon: iconUrl,
          badge: iconUrl,
          tag: params.tag,
          renotify: false,
          data: { url: baseUrl },
        } as NotificationOptions);
        return 'pwa_sw';
      }
    }
  } catch {
    return null;
  }

  return null;
}
