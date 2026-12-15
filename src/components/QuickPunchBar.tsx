import {
  AlertCircle,
  CheckCircle2,
  Fingerprint,
  LogOut,
  Sparkles,
  Sun,
} from 'lucide-react';
import type {
  DayCalculation,
  DayRecord,
  ExitPrediction,
  PunchField,
} from '../shared/types/ponto.ts';
import { PUNCH_FIELD_LABELS } from '../shared/utils/calculations.ts';
import { formatDateFullPtBr } from '../shared/utils/dateUtils.ts';
import { formatDuration } from '../shared/utils/timeUtils.ts';

interface QuickPunchBarProps {
  todayKey: string;
  currentTimeHHmmss: string;
  todayCalc: DayCalculation;
  todayRecord: DayRecord | undefined;
  nextPunchField: PunchField | null;
  exitPrediction: ExitPrediction;
  onPunchNow: () => void;
}

export function QuickPunchBar({
  todayKey,
  currentTimeHHmmss,
  todayCalc,
  todayRecord,
  nextPunchField,
  exitPrediction,
  onPunchNow,
}: QuickPunchBarProps) {
  const punches = todayRecord?.punches ?? {};
  const visibleFields: PunchField[] =
    todayCalc.rule.punchMode === 2
      ? ['entry', 'exit']
      : ['entry', 'lunchOut', 'lunchIn', 'exit'];

  return (
    <section
      aria-label="Registro Rápido e Previsão de Saída"
      className="grid grid-cols-1 gap-4 lg:grid-cols-12"
    >
      {/* Left: Live Clock + Punch Now Button */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {formatDateFullPtBr(todayKey)}
            </p>
            <div className="mt-1 flex items-baseline gap-2.5">
              <span className="font-mono-num text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
                {currentTimeHHmmss}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                24h · Meta {formatDuration(todayCalc.effectiveExpectedMinutes)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onPunchNow}
            disabled={!nextPunchField}
            className={[
              'inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-all',
              nextPunchField
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/25 hover:bg-indigo-700 active:scale-[0.99] dark:bg-indigo-500 dark:hover:bg-indigo-400'
                : 'cursor-default border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300',
            ].join(' ')}
          >
            {nextPunchField ? (
              <>
                <Fingerprint className="h-4.5 w-4.5" />
                <span>Registrar {PUNCH_FIELD_LABELS[nextPunchField]} Agora</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4.5 w-4.5" />
                <span>Dia Completo</span>
              </>
            )}
          </button>
        </div>

        {/* Today's punch strip */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/80">
          <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
            Batidas de hoje:
          </span>
          {visibleFields.map((field) => {
            const val = punches[field];
            const isNext = nextPunchField === field;
            return (
              <span
                key={field}
                className={[
                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs',
                  val
                    ? 'border-indigo-200 bg-indigo-50/70 text-indigo-800 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-200'
                    : isNext
                      ? 'border-dashed border-indigo-300 bg-white text-slate-600 dark:border-indigo-500/50 dark:bg-slate-900 dark:text-slate-300'
                      : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-500',
                ].join(' ')}
              >
                <span className="text-[11px] opacity-80">
                  {PUNCH_FIELD_LABELS[field]}:
                </span>
                <strong className="font-mono-num font-semibold">
                  {val || '--:--'}
                </strong>
              </span>
            );
          })}
        </div>
      </div>

      {/* Right: Exit Time Prediction */}
      <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            <LogOut className="h-4 w-4 text-indigo-500" />
            Previsão de Saída (Hoje)
          </span>
          {exitPrediction.status === 'predicted' && (
            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
              Para fechar 00:00
            </span>
          )}
          {exitPrediction.status === 'goal_met' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <Sparkles className="h-3 w-3" />
              Meta atingida
            </span>
          )}
        </div>

        <div className="my-2.5 flex items-baseline gap-3">
          {exitPrediction.predictedExitLabel ? (
            <>
              <span className="font-mono-num text-3xl font-bold tracking-tight text-indigo-600 sm:text-4xl dark:text-indigo-400">
                {exitPrediction.predictedExitLabel}
              </span>
              {exitPrediction.remainingWorkMinutes !== null &&
                exitPrediction.remainingWorkMinutes > 0 && (
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    ({formatDuration(exitPrediction.remainingWorkMinutes)}{' '}
                    restantes)
                  </span>
                )}
            </>
          ) : exitPrediction.status === 'complete' ? (
            <span className="inline-flex items-center gap-2 text-xl font-bold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5" />
              Expediente encerrado
            </span>
          ) : exitPrediction.status === 'day_off' ||
            exitPrediction.status === 'holiday' ? (
            <span className="inline-flex items-center gap-2 text-xl font-bold text-sky-600 dark:text-sky-400">
              <Sun className="h-5 w-5" />
              Meta 00:00 (Crédito Integral)
            </span>
          ) : exitPrediction.status === 'error' ? (
            <span className="inline-flex items-center gap-2 text-base font-semibold text-rose-600 dark:text-rose-400">
              <AlertCircle className="h-5 w-5" />
              Ajuste os horários de hoje
            </span>
          ) : (
            <span className="font-mono-num text-3xl font-bold tracking-tight text-slate-300 dark:text-slate-700">
              --:--
            </span>
          )}
        </div>

        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {exitPrediction.message}
        </p>
      </div>
    </section>
  );
}
