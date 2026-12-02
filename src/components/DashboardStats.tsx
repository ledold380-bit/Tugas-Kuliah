import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Layers } from 'lucide-react';
import { StatusFilter } from '../types/task';

interface DashboardStatsProps {
  total: number;
  pending: number;
  completed: number;
  overdue: number;
  activeFilter: StatusFilter;
  onFilterSelect: (filter: StatusFilter) => void;
}

export const DashboardStats: React.FC<DashboardStatsProps> = ({
  total,
  pending,
  completed,
  overdue,
  activeFilter,
  onFilterSelect,
}) => {
  const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const onTrackCount = Math.max(0, pending - overdue);

  const cards: {
    id: StatusFilter;
    label: string;
    value: number;
    subtext: string;
    icon: React.ReactNode;
    accentClass: string;
    valueClass: string;
  }[] = [
    {
      id: 'all',
      label: 'Seluruh Tugas',
      value: total,
      subtext: total === 0 ? 'Belum ada tugas tercatat' : `${pending} aktif · ${completed} selesai`,
      icon: <Layers className="h-4 w-4 text-[#0B1F3A]" />,
      accentClass: 'bg-sky-50 border-sky-100',
      valueClass: 'text-[#0B1F3A]',
    },
    {
      id: 'pending',
      label: 'Belum Selesai',
      value: pending,
      subtext:
        pending === 0
          ? 'Semua tugas telah tuntas'
          : `${onTrackCount} terjadwal · ${overdue} terlambat`,
      icon: <Clock className="h-4 w-4 text-sky-700" />,
      accentClass: 'bg-sky-50 border-sky-100',
      valueClass: 'text-sky-900',
    },
    {
      id: 'completed',
      label: 'Tugas Selesai',
      value: completed,
      subtext: `${completionPct}% tingkat penyelesaian`,
      icon: <CheckCircle2 className="h-4 w-4 text-emerald-700" />,
      accentClass: 'bg-emerald-50 border-emerald-100',
      valueClass: 'text-emerald-700',
    },
    {
      id: 'overdue',
      label: 'Tugas Terlambat',
      value: overdue,
      subtext: overdue > 0 ? 'Segera selesaikan sekarang' : 'Tidak ada tugas terlambat',
      icon: (
        <AlertTriangle
          className={`h-4 w-4 ${overdue > 0 ? 'text-red-600' : 'text-slate-500'}`}
        />
      ),
      accentClass: overdue > 0 ? 'bg-red-50 border-red-100' : 'bg-slate-50 border-slate-100',
      valueClass: overdue > 0 ? 'text-red-600' : 'text-slate-900',
    },
  ];

  return (
    <section aria-label="Ringkasan statistik tugas" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {cards.map((card) => {
        const isSelected = activeFilter === card.id;
        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onFilterSelect(card.id)}
            className={`group flex flex-col justify-between rounded-xl border bg-white p-4 sm:p-5 text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
              isSelected
                ? 'border-sky-500 ring-1 ring-sky-500/20'
                : 'border-slate-200 hover:border-sky-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-medium text-slate-600">{card.label}</span>
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${card.accentClass}`}
              >
                {card.icon}
              </span>
            </div>

            <div className="mt-3">
              <p className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${card.valueClass}`}>
                {card.value}
              </p>
              <p className="mt-1 text-xs text-slate-500 truncate">{card.subtext}</p>
            </div>
          </button>
        );
      })}
    </section>
  );
};
