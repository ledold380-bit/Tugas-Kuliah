import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Task } from '../types/task';
import { formatCountdown, formatDeadlineDate, getTaskUrgency } from '../utils/taskHelpers';

interface TaskTableProps {
  title: string;
  subtitle: string;
  tasks: Task[];
  nowMs: number;
  variant: 'active' | 'completed';
  emptyMessage: string;
  onToggleComplete: (taskId: string) => void;
  onEditTask: (task: Task) => void;
  onRequestDelete: (task: Task) => void;
  onOpenAddModal?: () => void;
  onLoadSampleData?: () => void;
  isLoading?: boolean;
}

export const TaskTable: React.FC<TaskTableProps> = ({
  title,
  subtitle,
  tasks,
  nowMs,
  variant,
  emptyMessage,
  onToggleComplete,
  onEditTask,
  onRequestDelete,
  onOpenAddModal,
  onLoadSampleData,
  isLoading = false,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderStatusDisplay = (task: Task) => {
    const urgency = getTaskUrgency(task, nowMs);

    if (urgency === 'completed') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span>Selesai</span>
        </span>
      );
    }

    if (urgency === 'overdue') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700 whitespace-nowrap">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-600" />
          <span>Terlambat</span>
        </span>
      );
    }

    if (urgency === 'one_hour') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>1 Jam Lagi</span>
        </span>
      );
    }

    if (urgency === 'three_hours' || urgency === 'hours') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 whitespace-nowrap">
          <Clock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>{urgency === 'three_hours' ? '3 Jam Lagi' : 'Beberapa Jam Lagi'}</span>
        </span>
      );
    }

    if (urgency === 'one_day') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 whitespace-nowrap">
          <Bell className="h-3.5 w-3.5 shrink-0 text-sky-600" />
          <span>1 Hari Lagi</span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
        <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        <span>Belum Selesai</span>
      </span>
    );
  };

  const getCountdownColorClass = (task: Task) => {
    const urgency = getTaskUrgency(task, nowMs);
    if (urgency === 'completed') return 'text-emerald-700';
    if (urgency === 'overdue') return 'text-red-700 font-bold';
    if (urgency === 'one_hour' || urgency === 'three_hours' || urgency === 'hours') {
      return 'text-amber-700 font-bold';
    }
    if (urgency === 'one_day') return 'text-sky-700 font-semibold';
    return 'text-slate-700';
  };

  return (
    <section
      aria-label={title}
      className="rounded-xl border border-slate-200 bg-white overflow-hidden"
    >
      {/* Section Header */}
      <div className="flex flex-col gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-base font-bold text-[#0B1F3A]">{title}</h2>
            <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
              ({tasks.length})
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div className="divide-y divide-slate-100">
          {[1, 2, 3].map((row) => (
            <div key={row} className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-2/3 rounded bg-slate-200/70 animate-pulse" />
                <div className="h-3 w-1/3 rounded bg-slate-100 animate-pulse" />
              </div>
              <div className="h-4 w-24 rounded bg-slate-100 animate-pulse" />
            </div>
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400">
            {variant === 'completed' ? (
              <CheckCircle2 className="h-5 w-5" />
            ) : (
              <Clock className="h-5 w-5" />
            )}
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-800">{emptyMessage}</p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            {variant === 'active'
              ? 'Semua tugas yang Anda tambahkan akan langsung diurutkan otomatis berdasarkan tanggal dan jam deadline paling cepat.'
              : 'Tugas yang Anda tandai selesai akan otomatis dipindahkan ke bagian ini.'}
          </p>
          {variant === 'active' && (onOpenAddModal || onLoadSampleData) && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {onOpenAddModal && (
                <button
                  type="button"
                  onClick={onOpenAddModal}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#13315C] transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Tugas Pertama</span>
                </button>
              )}
              {onLoadSampleData && (
                <button
                  type="button"
                  onClick={onLoadSampleData}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <span>Isi Contoh Tugas Kuliah</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Desktop / Laptop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="w-12 py-3 pl-5 pr-2">
                    <span className="sr-only">Tandai Selesai</span>
                  </th>
                  <th className="py-3 px-3 min-w-[230px]">Tugas &amp; Deskripsi</th>
                  <th className="py-3 px-3 min-w-[180px]">Mata Kuliah &amp; Dosen</th>
                  <th className="py-3 px-3 whitespace-nowrap">Deadline</th>
                  <th className="py-3 px-3 whitespace-nowrap">Hitung Mundur</th>
                  <th className="py-3 px-3 whitespace-nowrap">Status</th>
                  <th className="py-3 pl-3 pr-5 text-right whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tasks.map((task) => {
                  const urgency = getTaskUrgency(task, nowMs);
                  const isCompleted = task.status === 'completed';
                  const isOverdue = urgency === 'overdue';
                  const isExpanded = Boolean(expandedIds[task.id]);
                  const hasLongDesc = task.description.trim().length > 90;

                  return (
                    <tr
                      key={task.id}
                      className={`transition-colors ${
                        isOverdue
                          ? 'bg-red-50/35 hover:bg-red-50/60'
                          : isCompleted
                            ? 'bg-slate-50/40 hover:bg-slate-50'
                            : 'hover:bg-sky-50/40'
                      }`}
                    >
                      {/* Checkbox column */}
                      <td className="py-3.5 pl-5 pr-2 align-top">
                        <button
                          type="button"
                          onClick={() => onToggleComplete(task.id)}
                          aria-label={
                            isCompleted
                              ? `Kembalikan ${task.title} ke belum selesai`
                              : `Tandai ${task.title} selesai`
                          }
                          title={isCompleted ? 'Batalkan selesai' : 'Tandai selesai'}
                          className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded border transition-colors cursor-pointer ${
                            isCompleted
                              ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'border-slate-300 bg-white text-transparent hover:border-sky-600 hover:text-sky-600'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </td>

                      {/* Title & Description */}
                      <td className="py-3.5 px-3 align-top">
                        <p
                          className={`font-semibold leading-snug ${
                            isCompleted ? 'text-slate-500 line-through' : 'text-slate-900'
                          }`}
                        >
                          {task.title}
                        </p>
                        {task.description ? (
                          <div className="mt-1">
                            <p
                              className={`text-xs leading-relaxed text-slate-600 ${
                                !isExpanded ? 'line-clamp-2' : ''
                              }`}
                            >
                              {task.description}
                            </p>
                            {hasLongDesc && (
                              <button
                                type="button"
                                onClick={() => toggleExpand(task.id)}
                                className="mt-0.5 text-xs font-medium text-sky-700 hover:underline cursor-pointer"
                              >
                                {isExpanded ? 'Sembunyikan' : 'Selengkapnya'}
                              </button>
                            )}
                          </div>
                        ) : (
                          <p className="mt-1 text-xs text-slate-400">Tanpa deskripsi tambahan</p>
                        )}
                      </td>

                      {/* Course & Lecturer */}
                      <td className="py-3.5 px-3 align-top">
                        <p className="text-xs sm:text-sm font-semibold text-[#0B1F3A]">
                          {task.course}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">{task.lecturer}</p>
                      </td>

                      {/* Deadline Date & Time */}
                      <td className="py-3.5 px-3 align-top whitespace-nowrap">
                        <p className="font-mono text-xs font-medium text-slate-800 tabular-nums">
                          {formatDeadlineDate(task.deadlineDate)}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                          Pukul {task.deadlineTime} WIB
                        </p>
                      </td>

                      {/* Live Countdown */}
                      <td className="py-3.5 px-3 align-top whitespace-nowrap">
                        <span
                          className={`font-mono text-xs tabular-nums ${getCountdownColorClass(task)}`}
                        >
                          {formatCountdown(task, nowMs)}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3 align-top whitespace-nowrap">
                        {renderStatusDisplay(task)}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onToggleComplete(task.id)}
                            title={isCompleted ? 'Kembalikan ke aktif' : 'Tandai selesai'}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                              isCompleted
                                ? 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                : 'text-emerald-700 hover:bg-emerald-50'
                            }`}
                          >
                            {isCompleted ? (
                              <>
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Aktifkan</span>
                              </>
                            ) : (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Selesai</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onEditTask(task)}
                            aria-label={`Edit ${task.title}`}
                            title="Edit tugas"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-sky-50 hover:text-sky-700 transition-colors cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onRequestDelete(task)}
                            aria-label={`Hapus ${task.title}`}
                            title="Hapus tugas"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <ul className="divide-y divide-slate-200 md:hidden">
            {tasks.map((task) => {
              const urgency = getTaskUrgency(task, nowMs);
              const isCompleted = task.status === 'completed';
              const isOverdue = urgency === 'overdue';

              return (
                <li
                  key={task.id}
                  className={`p-4 ${isOverdue ? 'bg-red-50/35' : isCompleted ? 'bg-slate-50/40' : 'bg-white'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        {renderStatusDisplay(task)}
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className={`font-mono text-xs tabular-nums ${getCountdownColorClass(task)}`}>
                          {formatCountdown(task, nowMs)}
                        </span>
                      </div>

                      <h3
                        className={`mt-1.5 text-sm font-bold leading-snug ${
                          isCompleted ? 'text-slate-500 line-through' : 'text-slate-900'
                        }`}
                      >
                        {task.title}
                      </h3>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                        <span className="font-semibold text-[#0B1F3A]">{task.course}</span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span>{task.lecturer}</span>
                      </div>

                      {task.description && (
                        <p className="mt-2 text-xs leading-relaxed text-slate-600">
                          {task.description}
                        </p>
                      )}

                      <p className="mt-2 font-mono text-xs text-slate-500 tabular-nums">
                        Deadline: {formatDeadlineDate(task.deadlineDate)} · {task.deadlineTime} WIB
                      </p>
                    </div>
                  </div>

                  {/* Mobile Action Row with >=44px touch targets */}
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => onToggleComplete(task.id)}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors min-h-[42px] cursor-pointer ${
                        isCompleted
                          ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      {isCompleted ? (
                        <>
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Aktifkan Lagi</span>
                        </>
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Tandai Selesai</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      aria-label={`Edit ${task.title}`}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-sky-50 hover:text-sky-800 min-h-[42px] min-w-[44px] cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onRequestDelete(task)}
                      aria-label={`Hapus ${task.title}`}
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 min-h-[42px] min-w-[44px] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
};
