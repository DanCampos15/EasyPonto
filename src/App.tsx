import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useState } from 'react';
import { BackupModal } from './components/BackupModal.tsx';
import { Header } from './components/Header.tsx';
import { InitialBalanceModal } from './components/InitialBalanceModal.tsx';
import { MonthlySummaryModal } from './components/MonthlySummaryModal.tsx';
import { QuickPunchBar } from './components/QuickPunchBar.tsx';
import { SummaryCards } from './components/SummaryCards.tsx';
import { WeekControls } from './components/WeekControls.tsx';
import { WeekView } from './components/WeekView.tsx';
import { useTimeTracker } from './hooks/useTimeTracker.ts';

export function App() {
  const tracker = useTimeTracker();
  const [initialBalanceOpen, setInitialBalanceOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [monthlyModalOpen, setMonthlyModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        activeWeekSchedule={tracker.weekSummary.schedule}
        initialBalanceMinutes={tracker.state.initialBalanceMinutes}
        theme={tracker.state.theme}
        syncStatus={tracker.syncStatus}
        dbPath={tracker.dbPath}
        onOpenInitialBalance={() => setInitialBalanceOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
        onToggleTheme={() => void tracker.toggleTheme()}
        onRetrySync={() => void tracker.reloadFromServer()}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {/* Top 4 KPI Dashboard Cards */}
        <SummaryCards
          todayCalc={tracker.todayCalc}
          weekSummary={tracker.weekSummary}
          monthSummary={tracker.monthSummary}
          totalBank={tracker.totalBank}
          isViewingCurrentWeek={tracker.isViewingCurrentWeek}
          onPrevMonth={tracker.goToPrevMonth}
          onNextMonth={tracker.goToNextMonth}
          onOpenMonthlyModal={() => setMonthlyModalOpen(true)}
          onOpenInitialBalance={() => setInitialBalanceOpen(true)}
        />

        {/* Quick Punch Now + Dynamic Exit Prediction */}
        <QuickPunchBar
          todayKey={tracker.todayKey}
          currentTimeHHmmss={tracker.currentTimeHHmmss}
          todayCalc={tracker.todayCalc}
          todayRecord={tracker.todayRecord}
          nextPunchField={tracker.nextPunchField}
          exitPrediction={tracker.exitPrediction}
          onPunchNow={() => void tracker.punchNow()}
        />

        {/* Week Navigation + Schedule Selector */}
        <WeekControls
          weekStartKey={tracker.selectedWeekStart}
          schedule={tracker.weekSummary.schedule}
          isViewingCurrentWeek={tracker.isViewingCurrentWeek}
          onPrevWeek={tracker.goToPrevWeek}
          onNextWeek={tracker.goToNextWeek}
          onGoToToday={tracker.goToToday}
          onChangeSchedule={(schedule) =>
            void tracker.setWeekSchedule(tracker.selectedWeekStart, schedule)
          }
        />

        {/* Weekly Editable Grid / Cards */}
        <WeekView
          weekSummary={tracker.weekSummary}
          records={tracker.state.records}
          todayKey={tracker.todayKey}
          onUpdatePunch={(date, field, value) =>
            void tracker.updatePunch(date, field, value)
          }
          onToggleHoliday={(date) => void tracker.toggleHoliday(date)}
          onToggleAbsence={(date) => void tracker.toggleAbsence(date)}
          onClearDay={(date) => void tracker.clearDay(date)}
        />

        {/* Subtle Footer Note */}
        <footer className="pb-4 text-center text-xs text-slate-400 dark:text-slate-600">
          EasyPonto · Dados salvos automaticamente em SQLite local ({tracker.dbPath}) · Formato 24h (HH:mm)
        </footer>
      </main>

      {/* Modals */}
      <InitialBalanceModal
        open={initialBalanceOpen}
        currentMinutes={tracker.state.initialBalanceMinutes}
        onClose={() => setInitialBalanceOpen(false)}
        onSave={(minutes) => tracker.setInitialBalance(minutes)}
      />

      <BackupModal
        open={backupOpen}
        dbPath={tracker.dbPath}
        recordCount={Object.keys(tracker.state.records).length}
        onClose={() => setBackupOpen(false)}
        onExport={() => tracker.exportBackup()}
        onImport={(payload) => tracker.importBackup(payload)}
        onResetAll={() => tracker.resetAllData()}
      />

      <MonthlySummaryModal
        open={monthlyModalOpen}
        monthSummary={tracker.monthSummary}
        onClose={() => setMonthlyModalOpen(false)}
        onPrevMonth={tracker.goToPrevMonth}
        onNextMonth={tracker.goToNextMonth}
        onSelectWeek={tracker.goToWeek}
      />

      {/* Toast Notifications */}
      {tracker.toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2"
        >
          {tracker.toasts.map((toast) => (
            <div
              key={toast.id}
              className={[
                'flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg backdrop-blur-md',
                toast.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50/95 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/90 dark:text-emerald-200'
                  : toast.type === 'error'
                    ? 'border-rose-200 bg-rose-50/95 text-rose-900 dark:border-rose-500/30 dark:bg-rose-950/90 dark:text-rose-200'
                    : 'border-slate-200 bg-white/95 text-slate-800 dark:border-slate-700 dark:bg-slate-900/95 dark:text-slate-200',
              ].join(' ')}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : toast.type === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              ) : (
                <Info className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
              )}
              <span className="flex-1">{toast.message}</span>
              <button
                type="button"
                onClick={() => tracker.dismissToast(toast.id)}
                aria-label="Fechar aviso"
                className="opacity-60 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
