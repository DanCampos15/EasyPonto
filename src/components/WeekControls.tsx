import {
  Briefcase,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import type { ScheduleType } from '../shared/types/ponto.ts';
import { formatWeekRangePtBr } from '../shared/utils/dateUtils.ts';
import { SCHEDULE_DESCRIPTIONS } from '../shared/utils/scheduleEngine.ts';

interface WeekControlsProps {
  weekStartKey: string;
  schedule: ScheduleType;
  isViewingCurrentWeek: boolean;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onGoToToday: () => void;
  onChangeSchedule: (schedule: ScheduleType) => void;
}

export function WeekControls({
  weekStartKey,
  schedule,
  isViewingCurrentWeek,
  onPrevWeek,
  onNextWeek,
  onGoToToday,
  onChangeSchedule,
}: WeekControlsProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs md:flex-row md:items-center md:justify-between dark:border-slate-800 dark:bg-slate-900">
      {/* Week Navigation */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={onPrevWeek}
            aria-label="Semana anterior"
            className="rounded-lg p-1.5 text-slate-600 transition hover:bg-white hover:text-slate-900 hover:shadow-2xs dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[175px] px-3 text-center text-sm font-semibold text-slate-800 dark:text-slate-100">
            {formatWeekRangePtBr(weekStartKey)}
          </span>
          <button
            type="button"
            onClick={onNextWeek}
            aria-label="Próxima semana"
            className="rounded-lg p-1.5 text-slate-600 transition hover:bg-white hover:text-slate-900 hover:shadow-2xs dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {!isViewingCurrentWeek && (
          <button
            type="button"
            onClick={onGoToToday}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Semana Atual</span>
          </button>
        )}
      </div>

      {/* Weekly Schedule Toggle */}
      <div className="flex flex-col items-start gap-1.5 md:items-end">
        <div
          role="group"
          aria-label="Escala da semana"
          className="inline-flex rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-700 dark:bg-slate-800"
        >
          <button
            type="button"
            onClick={() => onChangeSchedule('normal')}
            aria-pressed={schedule === 'normal'}
            className={[
              'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all',
              schedule === 'normal'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
            ].join(' ')}
          >
            <Briefcase className="h-3.5 w-3.5" />
            <span>Escala Normal (5x2)</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSchedule('plantao')}
            aria-pressed={schedule === 'plantao'}
            className={[
              'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all',
              schedule === 'plantao'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
            ].join(' ')}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>Escala de Plantão</span>
          </button>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {SCHEDULE_DESCRIPTIONS[schedule].summary}
        </p>
      </div>
    </div>
  );
}
