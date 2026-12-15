import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import type { MonthSummary } from '../shared/types/ponto.ts';
import {
  formatMonthYearPtBr,
  formatWeekRangePtBr,
} from '../shared/utils/dateUtils.ts';
import {
  formatDuration,
  formatSignedMinutes,
} from '../shared/utils/timeUtils.ts';

interface MonthlySummaryModalProps {
  open: boolean;
  monthSummary: MonthSummary;
  onClose: () => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onSelectWeek: (weekStartKey: string) => void;
}

export function MonthlySummaryModal({
  open,
  monthSummary,
  onClose,
  onPrevMonth,
  onNextMonth,
  onSelectWeek,
}: MonthlySummaryModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const balanceTone =
    monthSummary.balanceMinutes > 0
      ? 'text-emerald-600 dark:text-emerald-400'
      : monthSummary.balanceMinutes < 0
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-slate-700 dark:text-slate-200';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="monthly-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Calendar className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2
                id="monthly-modal-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                Resumo Mensal por Semana
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Clique em uma semana para editar os pontos diretamente
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={onPrevMonth}
                aria-label="Mês anterior"
                className="rounded-lg p-1 text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[130px] px-2 text-center text-xs font-semibold text-slate-800 dark:text-slate-100">
                {formatMonthYearPtBr(monthSummary.monthKey)}
              </span>
              <button
                type="button"
                onClick={onNextMonth}
                aria-label="Próximo mês"
                className="rounded-lg p-1 text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>

        {/* KPI strip */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Trabalhado no Mês
            </p>
            <p className="font-mono-num mt-1 text-lg font-bold text-slate-900 dark:text-white">
              {formatDuration(monthSummary.workedMinutes)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Meta Prevista do Mês
            </p>
            <p className="font-mono-num mt-1 text-lg font-bold text-slate-700 dark:text-slate-200">
              {formatDuration(monthSummary.expectedMinutes)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Saldo do Mês
            </p>
            <p className={`font-mono-num mt-1 text-lg font-bold ${balanceTone}`}>
              {formatSignedMinutes(monthSummary.balanceMinutes)}
            </p>
          </div>
        </div>

        {/* Weeks list */}
        <div className="mt-4 max-h-[50vh] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {monthSummary.weeks.map((week) => {
            const wTone =
              week.balanceMinutes > 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : week.balanceMinutes < 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400';

            return (
              <button
                key={week.weekStartKey}
                type="button"
                onClick={() => {
                  onSelectWeek(week.weekStartKey);
                  onClose();
                }}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/60"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {formatWeekRangePtBr(week.weekStartKey)}
                    </span>
                    <span
                      className={[
                        'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        week.schedule === 'plantao'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                          : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
                      ].join(' ')}
                    >
                      {week.schedule === 'plantao' ? 'Plantão' : 'Normal'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {week.datesInMonth.length} dia(s) neste mês ·{' '}
                    {week.countedDays} contabilizado(s) · Trabalhado:{' '}
                    <span className="font-mono-num">
                      {formatDuration(week.workedMinutes)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className={`font-mono-num text-sm font-bold ${wTone}`}>
                    {formatSignedMinutes(week.balanceMinutes)}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
