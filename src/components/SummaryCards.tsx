import {
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Landmark,
  Pencil,
} from 'lucide-react';
import type {
  DayCalculation,
  MonthSummary,
  TotalBankSummary,
  WeekSummary,
} from '../shared/types/ponto.ts';
import { formatMonthYearPtBr } from '../shared/utils/dateUtils.ts';
import {
  formatDuration,
  formatSignedMinutes,
} from '../shared/utils/timeUtils.ts';

interface SummaryCardsProps {
  todayCalc: DayCalculation;
  weekSummary: WeekSummary;
  monthSummary: MonthSummary;
  totalBank: TotalBankSummary;
  isViewingCurrentWeek: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onOpenMonthlyModal: () => void;
  onOpenInitialBalance: () => void;
}

function getBalanceToneClass(minutes: number | null): string {
  if (minutes === null || minutes === 0) {
    return 'text-slate-700 dark:text-slate-200';
  }
  return minutes > 0
    ? 'text-emerald-600 dark:text-emerald-400'
    : 'text-rose-600 dark:text-rose-400';
}

export function SummaryCards({
  todayCalc,
  weekSummary,
  monthSummary,
  totalBank,
  isViewingCurrentWeek,
  onPrevMonth,
  onNextMonth,
  onOpenMonthlyModal,
  onOpenInitialBalance,
}: SummaryCardsProps) {
  const weekProgressPct =
    weekSummary.expectedMinutes > 0
      ? Math.min(
          100,
          Math.round((weekSummary.workedMinutes / weekSummary.expectedMinutes) * 100),
        )
      : weekSummary.workedMinutes > 0
        ? 100
        : 0;

  return (
    <section
      aria-label="Resumo do Banco de Horas"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* Card 1: Hoje */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            <Clock3 className="h-4 w-4 text-indigo-500" />
            Saldo de Hoje
          </span>
          {todayCalc.isHoliday ? (
            <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
              Feriado / Abonado
            </span>
          ) : todayCalc.rule.isDayOff ? (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              Folga
            </span>
          ) : todayCalc.status === 'in_progress' ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              Em andamento
            </span>
          ) : null}
        </div>

        <div className="mt-3">
          {todayCalc.status === 'in_progress' ? (
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400">
                Em aberto
              </span>
            </div>
          ) : todayCalc.status === 'error' ? (
            <span className="text-lg font-semibold text-rose-600 dark:text-rose-400">
              Revisar batidas
            </span>
          ) : todayCalc.balanceMinutes !== null ? (
            <span
              className={[
                'font-mono-num text-3xl font-bold tracking-tight',
                getBalanceToneClass(todayCalc.balanceMinutes),
              ].join(' ')}
            >
              {formatSignedMinutes(todayCalc.balanceMinutes)}
            </span>
          ) : (
            <span className="font-mono-num text-3xl font-bold tracking-tight text-slate-400 dark:text-slate-600">
              00:00
            </span>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Trabalhado:{' '}
            <strong className="font-mono-num text-slate-700 dark:text-slate-200">
              {formatDuration(todayCalc.workedMinutes)}
            </strong>
          </span>
          <span>
            Meta:{' '}
            <strong className="font-mono-num text-slate-700 dark:text-slate-200">
              {formatDuration(todayCalc.effectiveExpectedMinutes)}
            </strong>
          </span>
        </div>
      </div>

      {/* Card 2: Semana */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            <CalendarDays className="h-4 w-4 text-indigo-500" />
            {isViewingCurrentWeek ? 'Semana Atual' : 'Semana Selecionada'}
          </span>
          <span
            className={[
              'rounded-full px-2 py-0.5 text-[11px] font-medium',
              weekSummary.schedule === 'plantao'
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
            ].join(' ')}
          >
            {weekSummary.schedule === 'plantao' ? 'Plantão' : 'Normal'}
          </span>
        </div>

        <div className="mt-3">
          <span
            className={[
              'font-mono-num text-3xl font-bold tracking-tight',
              getBalanceToneClass(weekSummary.balanceMinutes),
            ].join(' ')}
          >
            {formatSignedMinutes(weekSummary.balanceMinutes)}
          </span>
        </div>

        <div className="mt-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              <strong className="font-mono-num text-slate-700 dark:text-slate-200">
                {formatDuration(weekSummary.workedMinutes)}
              </strong>{' '}
              / {formatDuration(weekSummary.expectedMinutes)}
            </span>
            <span className="tabular-nums">{weekProgressPct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={[
                'h-full rounded-full transition-all duration-300',
                weekSummary.schedule === 'plantao'
                  ? 'bg-amber-500'
                  : 'bg-indigo-500',
              ].join(' ')}
              style={{ width: `${weekProgressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Card 3: Mês */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs transition dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-1">
          <span className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            <Calendar className="h-4 w-4 text-indigo-500" />
            Mês
          </span>
          <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={onPrevMonth}
              aria-label="Mês anterior"
              className="rounded-md p-1 text-slate-500 transition hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenMonthlyModal}
              title="Ver detalhamento mensal por semanas"
              className="px-1.5 text-[11px] font-semibold text-slate-700 transition hover:text-indigo-600 dark:text-slate-200 dark:hover:text-indigo-400"
            >
              {formatMonthYearPtBr(monthSummary.monthKey)}
            </button>
            <button
              type="button"
              onClick={onNextMonth}
              aria-label="Próximo mês"
              className="rounded-md p-1 text-slate-500 transition hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="mt-3">
          <span
            className={[
              'font-mono-num text-3xl font-bold tracking-tight',
              getBalanceToneClass(monthSummary.balanceMinutes),
            ].join(' ')}
          >
            {formatSignedMinutes(monthSummary.balanceMinutes)}
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            Trabalhado:{' '}
            <strong className="font-mono-num text-slate-700 dark:text-slate-200">
              {formatDuration(monthSummary.workedMinutes)}
            </strong>
          </span>
          <button
            type="button"
            onClick={onOpenMonthlyModal}
            className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Ver resumo ({monthSummary.countedDays}d)
          </button>
        </div>
      </div>

      {/* Card 4: Banco Total Acumulado */}
      <div className="flex flex-col justify-between rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-indigo-50/70 via-white to-white p-5 shadow-2xs transition dark:border-indigo-500/30 dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-indigo-700 uppercase dark:text-indigo-300">
            <Landmark className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
            Banco Total
          </span>
          <button
            type="button"
            onClick={onOpenInitialBalance}
            title="Editar Saldo Inicial"
            aria-label="Editar Saldo Inicial"
            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium text-indigo-700 transition hover:bg-indigo-100/80 dark:text-indigo-300 dark:hover:bg-indigo-500/20"
          >
            <Pencil className="h-3 w-3" />
            <span>Inicial</span>
          </button>
        </div>

        <div className="mt-3">
          <span
            className={[
              'font-mono-num text-3xl font-bold tracking-tight',
              getBalanceToneClass(totalBank.totalBalanceMinutes),
            ].join(' ')}
          >
            {formatSignedMinutes(totalBank.totalBalanceMinutes)}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Inicial:{' '}
            <strong className="font-mono-num text-slate-700 dark:text-slate-200">
              {formatSignedMinutes(totalBank.initialBalanceMinutes)}
            </strong>
          </span>
          <span>
            Registros:{' '}
            <strong className="font-mono-num text-slate-700 dark:text-slate-200">
              {formatSignedMinutes(totalBank.recordedBalanceMinutes)}
            </strong>
          </span>
        </div>
      </div>
    </section>
  );
}
