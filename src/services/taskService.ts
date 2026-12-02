import { User } from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { OperationType, TASK_CONSTRAINTS, db, handleFirestoreError } from '../firebase';
import { Task, TaskFormData } from '../types/task';
import { createInitialSeedTasks, sortTasksByDeadline } from '../utils/taskHelpers';

function sanitizeTaskPayload(data: TaskFormData) {
  const safeTitle = data.title.trim().slice(0, TASK_CONSTRAINTS.titleMax);
  const safeCourse = data.course.trim().slice(0, TASK_CONSTRAINTS.courseMax);
  const safeLecturer = data.lecturer.trim().slice(0, TASK_CONSTRAINTS.lecturerMax);
  const safeDescription = data.description.trim().slice(0, TASK_CONSTRAINTS.descriptionMax);
  const safeDate = TASK_CONSTRAINTS.datePattern.test(data.deadlineDate)
    ? data.deadlineDate
    : '2026-12-31';
  const safeTime = TASK_CONSTRAINTS.timePattern.test(data.deadlineTime)
    ? data.deadlineTime
    : '23:59';
  const safeStatus = data.status === 'completed' ? 'completed' : 'pending';

  return {
    title: safeTitle,
    course: safeCourse,
    lecturer: safeLecturer,
    deadlineDate: safeDate,
    deadlineTime: safeTime,
    description: safeDescription,
    status: safeStatus as 'pending' | 'completed',
  };
}

function generateTaskId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function upsertUserProfile(user: User): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const profilePayload = {
    uid: user.uid,
    displayName: (user.displayName || '').slice(0, 120),
    email: (user.email || 'user@example.com').slice(0, 160),
    photoURL: (user.photoURL || '').slice(0, 500),
  };

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        ...profilePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName: profilePayload.displayName,
        email: profilePayload.email,
        photoURL: profilePayload.photoURL,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeUserTasks(
  userId: string,
  onTasksChange: (tasks: Task[]) => void,
  onError: (error: Error) => void
): () => void {
  const tasksPath = `users/${userId}/tasks`;
  const tasksQuery = query(
    collection(db, 'users', userId, 'tasks'),
    where('userId', '==', userId)
  );

  return onSnapshot(
    tasksQuery,
    (snapshot) => {
      const loaded: Task[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const createdAtTs = d.createdAt instanceof Timestamp ? d.createdAt.toDate().toISOString() : '';
        return {
          id: docSnap.id,
          title: String(d.title ?? ''),
          course: String(d.course ?? ''),
          lecturer: String(d.lecturer ?? ''),
          deadlineDate: String(d.deadlineDate ?? ''),
          deadlineTime: String(d.deadlineTime ?? '23:59'),
          description: String(d.description ?? ''),
          status: d.status === 'completed' ? 'completed' : 'pending',
          createdAt: createdAtTs || new Date().toISOString(),
          completedAt: typeof d.completedAt === 'string' && d.completedAt ? d.completedAt : undefined,
        };
      });
      onTasksChange(sortTasksByDeadline(loaded));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, tasksPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createUserTask(userId: string, formData: TaskFormData): Promise<void> {
  const taskId = generateTaskId();
  const taskPath = `users/${userId}/tasks/${taskId}`;
  const clean = sanitizeTaskPayload(formData);
  const completedAt = clean.status === 'completed' ? new Date().toISOString() : '';

  try {
    await setDoc(doc(db, 'users', userId, 'tasks', taskId), {
      userId,
      ...clean,
      completedAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, taskPath);
  }
}

export async function updateUserTask(
  userId: string,
  taskId: string,
  formData: TaskFormData,
  previousCompletedAt?: string
): Promise<void> {
  const taskPath = `users/${userId}/tasks/${taskId}`;
  const clean = sanitizeTaskPayload(formData);
  const completedAt =
    clean.status === 'completed'
      ? previousCompletedAt || new Date().toISOString()
      : '';

  try {
    await updateDoc(doc(db, 'users', userId, 'tasks', taskId), {
      ...clean,
      completedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, taskPath);
  }
}

export async function toggleUserTaskStatus(userId: string, task: Task): Promise<boolean> {
  const taskPath = `users/${userId}/tasks/${task.id}`;
  const nextCompleted = task.status !== 'completed';
  const nextStatus = nextCompleted ? 'completed' : 'pending';
  const completedAt = nextCompleted ? new Date().toISOString() : '';

  try {
    await updateDoc(doc(db, 'users', userId, 'tasks', task.id), {
      status: nextStatus,
      completedAt,
      updatedAt: serverTimestamp(),
    });
    return nextCompleted;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, taskPath);
  }
}

export async function deleteUserTask(userId: string, taskId: string): Promise<void> {
  const taskPath = `users/${userId}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, taskPath);
  }
}

export async function seedSampleTasksToFirestore(userId: string): Promise<void> {
  const seeds = createInitialSeedTasks();
  for (const seed of seeds) {
    await createUserTask(userId, {
      title: seed.title,
      course: seed.course,
      lecturer: seed.lecturer,
      deadlineDate: seed.deadlineDate,
      deadlineTime: seed.deadlineTime,
      description: seed.description,
      status: seed.status,
    });
  }
}
