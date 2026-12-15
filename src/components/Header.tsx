import {
  Clock,
  Database,
  HardDriveDownload,
  Moon,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  WifiOff,
} from 'lucide-react';
import type { SyncStatus } from '../hooks/useTimeTracker.ts';
import type { ScheduleType, ThemeMode } from '../shared/types/ponto.ts';
import { SCHEDULE_DESCRIPTIONS } from '../shared/utils/scheduleEngine.ts';
import { formatSignedMinutes } from '../shared/utils/timeUtils.ts';

interface HeaderProps {
  activeWeekSchedule: ScheduleType;
  initialBalanceMinutes: number;
  theme: ThemeMode;
  syncStatus: SyncStatus;
  dbPath: string;
  onOpenInitialBalance: () => void;
  onOpenBackup: () => void;
  onToggleTheme: () => void;
  onRetrySync: () => void;
}

export function Header({
  activeWeekSchedule,
  initialBalanceMinutes,
  theme,
  syncStatus,
  dbPath,
  onOpenInitialBalance,
  onOpenBackup,
  onToggleTheme,
  onRetrySync,
}: HeaderProps) {
  const isPlantao = activeWeekSchedule === 'plantao';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/85">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/25">
            <Clock className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                EasyPonto
              </h1>
              <span
                className={[
                  'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
                  isPlantao
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                    : 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
                ].join(' ')}
                title={SCHEDULE_DESCRIPTIONS[activeWeekSchedule].summary}
              >
                {SCHEDULE_DESCRIPTIONS[activeWeekSchedule].title}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Controle de Ponto &amp; Banco de Horas · 42h semanais
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* SQLite Connection Badge */}
          {syncStatus === 'offline' ? (
            <button
              type="button"
              onClick={onRetrySync}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-950/50 dark:text-rose-300 dark:hover:bg-rose-950"
              title="Falha na conexão com o backend SQLite local. Clique para tentar novamente."
            >
              <WifiOff className="h-3.5 w-3.5" />
              <span>Banco offline</span>
              <RefreshCw className="h-3 w-3" />
            </button>
          ) : (
            <div
              className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600 md:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              title={`Banco de dados SQLite local: ${dbPath}`}
            >
              <span
                className={[
                  'h-2 w-2 rounded-full',
                  syncStatus === 'saving' || syncStatus === 'loading'
                    ? 'animate-pulse bg-amber-500'
                    : 'bg-emerald-500',
                ].join(' ')}
              />
              <Database className="h-3.5 w-3.5 text-slate-400" />
              <span>
                {syncStatus === 'saving'
                  ? 'Salvando...'
                  : syncStatus === 'loading'
                    ? 'Carregando...'
                    : 'SQLite Local'}
              </span>
            </div>
          )}

          {/* Initial Balance Quick Edit Button */}
          <button
            type="button"
            onClick={onOpenInitialBalance}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-500/60 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Saldo Inicial:</span>
            <span
              className={[
                'font-mono-num font-semibold',
                initialBalanceMinutes > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : initialBalanceMinutes < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-500 dark:text-slate-400',
              ].join(' ')}
            >
              {formatSignedMinutes(initialBalanceMinutes)}
            </span>
          </button>

          {/* Backup JSON Button */}
          <button
            type="button"
            onClick={onOpenBackup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-800"
          >
            <HardDriveDownload className="h-3.5 w-3.5" />
            <span>Backup JSON</span>
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'
            }
            title={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
