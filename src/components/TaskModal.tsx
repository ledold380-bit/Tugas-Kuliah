import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { TASK_CONSTRAINTS } from '../firebase';
import { Task, TaskFormData, TaskStatus } from '../types/task';
import { formatDateInput } from '../utils/taskHelpers';

interface TaskModalProps {
  isOpen: boolean;
  editingTask: Task | null;
  existingCourses: string[];
  onClose: () => void;
  onSubmit: (data: TaskFormData, editingId?: string) => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  editingTask,
  existingCourses,
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('');
  const [course, setCourse] = useState('');
  const [lecturer, setLecturer] = useState('');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [deadlineTime, setDeadlineTime] = useState('23:59');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('pending');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    if (editingTask) {
      setTitle(editingTask.title);
      setCourse(editingTask.course);
      setLecturer(editingTask.lecturer);
      setDeadlineDate(editingTask.deadlineDate);
      setDeadlineTime(editingTask.deadlineTime);
      setDescription(editingTask.description);
      setStatus(editingTask.status);
    } else {
      const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);
      setTitle('');
      setCourse('');
      setLecturer('');
      setDeadlineDate(formatDateInput(tomorrow));
      setDeadlineTime('23:59');
      setDescription('');
      setStatus('pending');
    }
    setErrorMsg('');
  }, [isOpen, editingTask]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Nama tugas wajib diisi.');
      return;
    }
    if (title.trim().length > TASK_CONSTRAINTS.titleMax) {
      setErrorMsg(`Nama tugas maksimal ${TASK_CONSTRAINTS.titleMax} karakter.`);
      return;
    }
    if (!course.trim()) {
      setErrorMsg('Nama mata kuliah wajib diisi.');
      return;
    }
    if (course.trim().length > TASK_CONSTRAINTS.courseMax) {
      setErrorMsg(`Nama mata kuliah maksimal ${TASK_CONSTRAINTS.courseMax} karakter.`);
      return;
    }
    if (!lecturer.trim()) {
      setErrorMsg('Nama dosen pengampu wajib diisi.');
      return;
    }
    if (lecturer.trim().length > TASK_CONSTRAINTS.lecturerMax) {
      setErrorMsg(`Nama dosen maksimal ${TASK_CONSTRAINTS.lecturerMax} karakter.`);
      return;
    }
    if (!TASK_CONSTRAINTS.datePattern.test(deadlineDate)) {
      setErrorMsg('Format tanggal deadline tidak valid.');
      return;
    }
    if (!TASK_CONSTRAINTS.timePattern.test(deadlineTime)) {
      setErrorMsg('Format jam deadline tidak valid.');
      return;
    }
    if (description.trim().length > TASK_CONSTRAINTS.descriptionMax) {
      setErrorMsg(`Deskripsi maksimal ${TASK_CONSTRAINTS.descriptionMax} karakter.`);
      return;
    }

    onSubmit(
      {
        title: title.trim().slice(0, TASK_CONSTRAINTS.titleMax),
        course: course.trim().slice(0, TASK_CONSTRAINTS.courseMax),
        lecturer: lecturer.trim().slice(0, TASK_CONSTRAINTS.lecturerMax),
        deadlineDate,
        deadlineTime,
        description: description.trim().slice(0, TASK_CONSTRAINTS.descriptionMax),
        status,
      },
      editingTask?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-[#0B1F3A] px-6 py-4 text-white">
          <div>
            <h2 id="task-modal-title" className="font-display text-base font-bold">
              {editingTask ? 'Edit Tugas Kuliah' : 'Tambah Tugas Baru'}
            </h2>
            <p className="text-xs text-sky-200 mt-0.5">
              Tugas akan otomatis diurutkan berdasarkan tanggal dan jam deadline.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form tugas"
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {errorMsg}
            </div>
          )}

          <div>
            <label htmlFor="task-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Tugas <span className="text-red-600">*</span>
            </label>
            <input
              id="task-title"
              type="text"
              maxLength={TASK_CONSTRAINTS.titleMax}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Makalah Sistem Operasi Terdistribusi"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-course"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Mata Kuliah <span className="text-red-600">*</span>
              </label>
              <input
                id="task-course"
                type="text"
                maxLength={TASK_CONSTRAINTS.courseMax}
                list="course-suggestions"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="Contoh: Basis Data Lanjut"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
              <datalist id="course-suggestions">
                {existingCourses.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label
                htmlFor="task-lecturer"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Nama Dosen <span className="text-red-600">*</span>
              </label>
              <input
                id="task-lecturer"
                type="text"
                maxLength={TASK_CONSTRAINTS.lecturerMax}
                value={lecturer}
                onChange={(e) => setLecturer(e.target.value)}
                placeholder="Contoh: Dr. Hendra Wijaya, M.Kom."
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-date"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Tanggal Deadline <span className="text-red-600">*</span>
              </label>
              <input
                id="task-date"
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="task-time"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Jam Deadline <span className="text-red-600">*</span>
              </label>
              <input
                id="task-time"
                type="time"
                value={deadlineTime}
                onChange={(e) => setDeadlineTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Deskripsi / Catatan Tugas
            </label>
            <textarea
              id="task-description"
              rows={3}
              maxLength={TASK_CONSTRAINTS.descriptionMax}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tuliskan ketentuan format file, tautan pengumpulan, atau catatan penting lainnya..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-500/20 resize-y"
            />
          </div>

          {editingTask && (
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">Status Tugas</span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setStatus('pending')}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    status === 'pending'
                      ? 'bg-white text-[#0B1F3A] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Belum Selesai
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('completed')}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    status === 'completed'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Selesai
                </button>
              </div>
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors min-h-[40px] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#0B1F3A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#13315C] transition-colors min-h-[40px] cursor-pointer"
            >
              {editingTask ? 'Simpan Perubahan' : 'Simpan Tugas'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
