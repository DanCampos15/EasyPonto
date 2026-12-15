import {
  AlertTriangle,
  CalendarOff,
  CalendarX2,
  Trash2,
} from 'lucide-react';
import type {
  DayCalculation,
  DayRecord,
  PunchField,
  WeekSummary,
} from '../shared/types/ponto.ts';
import {
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  formatDayMonth,
  getIsoDayOfWeek,
} from '../shared/utils/dateUtils.ts';
import {
  formatDuration,
  formatSignedMinutes,
} from '../shared/utils/timeUtils.ts';
import { TimeInput24h } from './TimeInput24h.tsx';

interface WeekViewProps {
  weekSummary: WeekSummary;
  records: Record<string, DayRecord>;
  todayKey: string;
  onUpdatePunch: (dateKey: string, field: PunchField, value: string) => void;
  onToggleHoliday: (dateKey: string) => void;
  onToggleAbsence: (dateKey: string) => void;
  onClearDay: (dateKey: string) => void;
}

function BalanceBadge({ day }: { day: DayCalculation }) {
  if (day.status === 'error') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
        <AlertTriangle className="h-3 w-3" />
        Erro
      </span>
    );
  }
  if (day.status === 'in_progress') {
    return (
      <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
        Em aberto
      </span>
    );
  }
  if (day.status === 'empty' || day.balanceMinutes === null) {
    return (
      <span className="font-mono-num text-sm text-slate-300 dark:text-slate-600">
        —
      </span>
    );
  }

  const positive = day.balanceMinutes > 0;
  const negative = day.balanceMinutes < 0;

  return (
    <span
      className={[
        'font-mono-num inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold',
        positive
          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
          : negative
            ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
      ].join(' ')}
    >
      {formatSignedMinutes(day.balanceMinutes)}
    </span>
  );
}

function DayBadges({
  day,
  isToday,
}: {
  day: DayCalculation;
  isToday: boolean;
}) {
  return (
    <div className="mt-0.5 flex flex-wrap items-center gap-1">
      {isToday && (
        <span className="rounded bg-indigo-600 px-1.5 py-0.2 text-[10px] font-bold tracking-wide text-white uppercase">
          Hoje
        </span>
      )}
      {day.isHoliday && (
        <span className="rounded bg-sky-100 px-1.5 py-0.2 text-[10px] font-semibold text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">
          Feriado / Abonado
        </span>
      )}
      {day.isAbsence && (
        <span className="rounded bg-rose-100 px-1.5 py-0.2 text-[10px] font-semibold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
          Falta / Abatido
        </span>
      )}
      {!day.isHoliday && day.rule.isDayOff && (
        <span className="rounded bg-slate-200/80 px-1.5 py-0.2 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
          Folga
        </span>
      )}
      {!day.isHoliday && day.rule.punchMode === 2 && (
        <span className="rounded bg-amber-100 px-1.5 py-0.2 text-[10px] font-semibold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
          Plantão 2 batidas
        </span>
      )}
    </div>
  );
}

export function WeekView({
  weekSummary,
  records,
  todayKey,
  onUpdatePunch,
  onToggleHoliday,
  onToggleAbsence,
  onClearDay,
}: WeekViewProps) {
  const weekBalanceClass =
    weekSummary.balanceMinutes > 0
      ? 'text-emerald-600 dark:text-emerald-400'
      : weekSummary.balanceMinutes < 0
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-slate-700 dark:text-slate-200';

  return (
    <section
      aria-label="Registros da Semana"
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Desktop Table */}
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
              <th className="w-44 px-4 py-3">Dia</th>
              <th className="w-28 px-2 py-3 text-center">Entrada</th>
              <th className="w-28 px-2 py-3 text-center">Saída Almoço</th>
              <th className="w-28 px-2 py-3 text-center">Retorno Almoço</th>
              <th className="w-28 px-2 py-3 text-center">Saída</th>
              <th className="w-24 px-3 py-3 text-right">Trabalhado</th>
              <th className="w-20 px-3 py-3 text-right">Meta</th>
              <th className="w-28 px-3 py-3 text-right">Saldo</th>
              <th className="w-32 px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {weekSummary.days.map((day) => {
              const isoDay = getIsoDayOfWeek(day.date);
              const isToday = day.date === todayKey;
              const rec = records[day.date];
              const punches = rec?.punches ?? {};
              const hasAnyData = day.hasAnyPunch || day.isHoliday || day.isAbsence;
              const canMarkAbsence =
                !day.rule.isDayOff && !day.isHoliday && !day.hasAnyPunch;

              const rowBg = isToday
                ? 'bg-indigo-50/45 dark:bg-indigo-950/25'
                : day.isHoliday
                  ? 'bg-sky-50/40 dark:bg-sky-950/15'
                  : day.isAbsence
                    ? 'bg-rose-50/40 dark:bg-rose-950/15'
                    : day.rule.isDayOff
                      ? 'bg-slate-50/70 dark:bg-slate-950/40'
                      : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30';

              return (
                <tr key={day.date} className={`transition-colors ${rowBg}`}>
                  {/* Day Column */}
                  <td
                    className={[
                      'px-4 py-3 align-middle',
                      isToday ? 'border-l-3 border-l-indigo-600' : '',
                    ].join(' ')}
                  >
                    <div className="flex items-baseline gap-2">
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {DAY_NAMES_SHORT[isoDay]}
                      </span>
                      <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                        {formatDayMonth(day.date)}
                      </span>
                    </div>
                    <DayBadges day={day} isToday={isToday} />
                    {day.errorMessage && (
                      <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        <span>{day.errorMessage}</span>
                      </p>
                    )}
                  </td>

                  {/* Entry */}
                  <td className="px-2 py-3">
                    <TimeInput24h
                      value={punches.entry ?? ''}
                      placeholder={day.rule.placeholders.entry ?? '--:--'}
                      ariaLabel={`Entrada ${DAY_NAMES_FULL[isoDay]} ${formatDayMonth(day.date)}`}
                      disabled={day.isAbsence}
                      hasError={day.status === 'error'}
                      onChange={(v) => onUpdatePunch(day.date, 'entry', v)}
                    />
                  </td>

                  {/* Middle columns: either Lunch Out + Lunch In OR Plantão Saturday badge */}
                  {day.rule.punchMode === 2 ? (
                    <td colSpan={2} className="px-2 py-3 text-center">
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-amber-300/80 bg-amber-50/70 px-3 py-1.5 text-xs font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                        <span>Sem intervalo de almoço (2 batidas)</span>
                      </div>
                    </td>
                  ) : (
                    <>
                      <td className="px-2 py-3">
                        <TimeInput24h
                          value={punches.lunchOut ?? ''}
                          placeholder={day.rule.placeholders.lunchOut ?? '--:--'}
                          ariaLabel={`Saída almoço ${DAY_NAMES_FULL[isoDay]} ${formatDayMonth(day.date)}`}
                          disabled={day.isAbsence}
                          hasError={day.status === 'error'}
                          onChange={(v) => onUpdatePunch(day.date, 'lunchOut', v)}
                        />
                      </td>
                      <td className="px-2 py-3">
                        <TimeInput24h
                          value={punches.lunchIn ?? ''}
                          placeholder={day.rule.placeholders.lunchIn ?? '--:--'}
                          ariaLabel={`Retorno almoço ${DAY_NAMES_FULL[isoDay]} ${formatDayMonth(day.date)}`}
                          disabled={day.isAbsence}
                          hasError={day.status === 'error'}
                          onChange={(v) => onUpdatePunch(day.date, 'lunchIn', v)}
                        />
                      </td>
                    </>
                  )}

                  {/* Exit */}
                  <td className="px-2 py-3">
                    <TimeInput24h
                      value={punches.exit ?? ''}
                      placeholder={day.rule.placeholders.exit ?? '--:--'}
                      ariaLabel={`Saída ${DAY_NAMES_FULL[isoDay]} ${formatDayMonth(day.date)}`}
                      disabled={day.isAbsence}
                      hasError={day.status === 'error'}
                      onChange={(v) => onUpdatePunch(day.date, 'exit', v)}
                    />
                  </td>

                  {/* Worked */}
                  <td className="font-mono-num px-3 py-3 text-right text-sm font-medium text-slate-700 dark:text-slate-200">
                    {day.workedMinutes > 0 || day.status === 'complete'
                      ? formatDuration(day.workedMinutes)
                      : '—'}
                  </td>

                  {/* Expected Meta */}
                  <td className="font-mono-num px-3 py-3 text-right text-sm text-slate-500 dark:text-slate-400">
                    {formatDuration(day.effectiveExpectedMinutes)}
                  </td>

                  {/* Balance */}
                  <td className="px-3 py-3 text-right">
                    <BalanceBadge day={day} />
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleHoliday(day.date)}
                        title={
                          day.isHoliday
                            ? 'Remover Feriado / Abonado'
                            : 'Marcar como Feriado / Abonado (zera meta)'
                        }
                        aria-label={`Feriado ou abonado em ${formatDayMonth(day.date)}`}
                        aria-pressed={day.isHoliday}
                        className={[
                          'rounded-lg p-1.5 transition',
                          day.isHoliday
                            ? 'bg-sky-600 text-white shadow-2xs hover:bg-sky-700'
                            : 'text-slate-400 hover:bg-sky-50 hover:text-sky-600 dark:text-slate-500 dark:hover:bg-sky-500/15 dark:hover:text-sky-300',
                        ].join(' ')}
                      >
                        <CalendarOff className="h-4 w-4" />
                      </button>

                      {canMarkAbsence && (
                        <button
                          type="button"
                          onClick={() => onToggleAbsence(day.date)}
                          title={
                            day.isAbsence
                              ? 'Remover marcação de Falta'
                              : 'Marcar Falta / Folga compensada (abate meta do banco)'
                          }
                          aria-label={`Falta em ${formatDayMonth(day.date)}`}
                          aria-pressed={day.isAbsence}
                          className={[
                            'rounded-lg p-1.5 transition',
                            day.isAbsence
                              ? 'bg-rose-600 text-white shadow-2xs hover:bg-rose-700'
                              : 'text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-500/15 dark:hover:text-rose-300',
                          ].join(' ')}
                        >
                          <CalendarX2 className="h-4 w-4" />
                        </button>
                      )}

                      {hasAnyData && (
                        <button
                          type="button"
                          onClick={() => onClearDay(day.date)}
                          title="Limpar registros deste dia"
                          aria-label={`Limpar ${formatDayMonth(day.date)}`}
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>

          {/* Weekly Totals Footer */}
          <tfoot>
            <tr className="border-t border-slate-200 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-900">
              <td
                colSpan={5}
                className="px-4 py-3.5 text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300"
              >
                Totais da Semana ({weekSummary.countedDays}{' '}
                {weekSummary.countedDays === 1 ? 'dia contabilizado' : 'dias contabilizados'})
              </td>
              <td className="font-mono-num px-3 py-3.5 text-right text-sm font-bold text-slate-900 dark:text-white">
                {formatDuration(weekSummary.workedMinutes)}
              </td>
              <td className="font-mono-num px-3 py-3.5 text-right text-sm font-semibold text-slate-600 dark:text-slate-300">
                {formatDuration(weekSummary.expectedMinutes)}
              </td>
              <td
                className={`font-mono-num px-3 py-3.5 text-right text-sm font-bold ${weekBalanceClass}`}
              >
                {formatSignedMinutes(weekSummary.balanceMinutes)}
              </td>
              <td className="px-4 py-3.5" />
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile / Tablet Card View */}
      <div className="divide-y divide-slate-200 lg:hidden dark:divide-slate-800">
        {weekSummary.days.map((day) => {
          const isoDay = getIsoDayOfWeek(day.date);
          const isToday = day.date === todayKey;
          const rec = records[day.date];
          const punches = rec?.punches ?? {};
          const hasAnyData = day.hasAnyPunch || day.isHoliday || day.isAbsence;
          const canMarkAbsence =
            !day.rule.isDayOff && !day.isHoliday && !day.hasAnyPunch;

          return (
            <div
              key={day.date}
              className={[
                'space-y-3 p-4',
                isToday
                  ? 'border-l-3 border-l-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/25'
                  : day.isHoliday
                    ? 'bg-sky-50/35 dark:bg-sky-950/15'
                    : day.rule.isDayOff
                      ? 'bg-slate-50/70 dark:bg-slate-950/40'
                      : '',
              ].join(' ')}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {DAY_NAMES_FULL[isoDay]}
                    </span>
                    <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                      {formatDayMonth(day.date)}
                    </span>
                  </div>
                  <DayBadges day={day} isToday={isToday} />
                </div>
                <BalanceBadge day={day} />
              </div>

              {day.rule.punchMode === 2 ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Entrada
                    </label>
                    <TimeInput24h
                      value={punches.entry ?? ''}
                      placeholder={day.rule.placeholders.entry ?? '--:--'}
                      ariaLabel={`Entrada ${formatDayMonth(day.date)}`}
                      disabled={day.isAbsence}
                      hasError={day.status === 'error'}
                      onChange={(v) => onUpdatePunch(day.date, 'entry', v)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Saída
                    </label>
                    <TimeInput24h
                      value={punches.exit ?? ''}
                      placeholder={day.rule.placeholders.exit ?? '--:--'}
                      ariaLabel={`Saída ${formatDayMonth(day.date)}`}
                      disabled={day.isAbsence}
                      hasError={day.status === 'error'}
                      onChange={(v) => onUpdatePunch(day.date, 'exit', v)}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Entrada
                    </label>
                    <TimeInput24h
                      value={punches.entry ?? ''}
                      placeholder={day.rule.placeholders.entry ?? '--:--'}
                      ariaLabel={`Entrada ${formatDayMonth(day.date)}`}
                      disabled={day.isAbsence}
                      hasError={day.status === 'error'}
                      onChange={(v) => onUpdatePunch(day.date, 'entry', v)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Saída Almoço
                    </label>
                    <TimeInput24h
                      value={punches.lunchOut ?? ''}
                      placeholder={day.rule.placeholders.lunchOut ?? '--:--'}
                      ariaLabel={`Saída almoço ${formatDayMonth(day.date)}`}
                      disabled={day.isAbsence}
                      hasError={day.status === 'error'}
                      onChange={(v) => onUpdatePunch(day.date, 'lunchOut', v)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Retorno Almoço
                    </label>
                    <TimeInput24h
                      value={punches.lunchIn ?? ''}
                      placeholder={day.rule.placeholders.lunchIn ?? '--:--'}
                      ariaLabel={`Retorno almoço ${formatDayMonth(day.date)}`}
                      disabled={day.isAbsence}
                      hasError={day.status === 'error'}
                      onChange={(v) => onUpdatePunch(day.date, 'lunchIn', v)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Saída
                    </label>
                    <TimeInput24h
                      value={punches.exit ?? ''}
                      placeholder={day.rule.placeholders.exit ?? '--:--'}
                      ariaLabel={`Saída ${formatDayMonth(day.date)}`}
                      disabled={day.isAbsence}
                      hasError={day.status === 'error'}
                      onChange={(v) => onUpdatePunch(day.date, 'exit', v)}
                    />
                  </div>
                </div>
              )}

              {day.errorMessage && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{day.errorMessage}</span>
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
                  <span>
                    Trab:{' '}
                    <strong className="font-mono-num text-slate-700 dark:text-slate-200">
                      {day.workedMinutes > 0 || day.status === 'complete'
                        ? formatDuration(day.workedMinutes)
                        : '—'}
                    </strong>
                  </span>
                  <span>
                    Meta:{' '}
                    <strong className="font-mono-num text-slate-700 dark:text-slate-200">
                      {formatDuration(day.effectiveExpectedMinutes)}
                    </strong>
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleHoliday(day.date)}
                    className={[
                      'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition',
                      day.isHoliday
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-sky-50 hover:text-sky-700 dark:bg-slate-800 dark:text-slate-300',
                    ].join(' ')}
                  >
                    <CalendarOff className="h-3 w-3" />
                    <span>Feriado</span>
                  </button>

                  {canMarkAbsence && (
                    <button
                      type="button"
                      onClick={() => onToggleAbsence(day.date)}
                      className={[
                        'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition',
                        day.isAbsence
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-700 dark:bg-slate-800 dark:text-slate-300',
                      ].join(' ')}
                    >
                      <CalendarX2 className="h-3 w-3" />
                      <span>Falta</span>
                    </button>
                  )}

                  {hasAnyData && (
                    <button
                      type="button"
                      onClick={() => onClearDay(day.date)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Mobile Footer Totals */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-4 dark:bg-slate-900">
          <span className="text-xs font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300">
            Total da Semana
          </span>
          <div className="flex items-center gap-4 text-sm">
            <span className="font-mono-num text-slate-700 dark:text-slate-200">
              {formatDuration(weekSummary.workedMinutes)} /{' '}
              {formatDuration(weekSummary.expectedMinutes)}
            </span>
            <span className={`font-mono-num font-bold ${weekBalanceClass}`}>
              {formatSignedMinutes(weekSummary.balanceMinutes)}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
