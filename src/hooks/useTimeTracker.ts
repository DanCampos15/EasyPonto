import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pontoApi } from '../api/pontoApi.ts';
import type {
  AppState,
  DayRecord,
  PunchField,
  ScheduleType,
  ThemeMode,
} from '../shared/types/ponto.ts';
import { DEFAULT_APP_STATE } from '../shared/utils/backup.ts';
import {
  calculateDay,
  calculateExitPrediction,
  calculateMonthSummary,
  calculateTotalBankBalance,
  calculateWeekSummary,
  getNextPunchField,
  isRecordEffectivelyEmpty,
  PUNCH_FIELD_LABELS,
} from '../shared/utils/calculations.ts';
import {
  addDays,
  getMonthKey,
  getTodayKey,
  getWeekStartKey,
  shiftMonthKey,
} from '../shared/utils/dateUtils.ts';
import {
  getCurrentTimeHHmm,
  getCurrentTimeHHmmss,
} from '../shared/utils/timeUtils.ts';

export type SyncStatus = 'loading' | 'synced' | 'saving' | 'offline';

export interface ToastNotice {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

function getPreferredTheme(): ThemeMode {
  try {
    const cached = localStorage.getItem('easyponto:theme');
    if (cached === 'dark' || cached === 'light') return cached;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // ignore storage access issues
  }
  return 'light';
}

function applyThemeToDom(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', theme === 'dark');
  try {
    localStorage.setItem('easyponto:theme', theme);
  } catch {
    // ignore
  }
}

export function useTimeTracker() {
  const [state, setState] = useState<AppState>(() => ({
    ...DEFAULT_APP_STATE,
    theme: getPreferredTheme(),
  }));
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('loading');
  const [dbPath, setDbPath] = useState<string>('data/easyponto.db');
  const [now, setNow] = useState<Date>(() => new Date());
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const todayKey = useMemo(() => getTodayKey(now), [now]);
  const currentTimeHHmmss = useMemo(() => getCurrentTimeHHmmss(now), [now]);
  const [selectedWeekStart, setSelectedWeekStart] = useState<string>(() =>
    getWeekStartKey(getTodayKey()),
  );
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() =>
    getMonthKey(getTodayKey()),
  );

  const pendingSavesRef = useRef(0);
  const toastIdRef = useRef(1);
  const stateRef = useRef(state);
  stateRef.current = state;

  const pushToast = useCallback(
    (type: ToastNotice['type'], message: string) => {
      const id = toastIdRef.current++;
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3800);
    },
    [],
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Live 1-second clock
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Apply DOM theme whenever state.theme changes
  useEffect(() => {
    applyThemeToDom(state.theme);
  }, [state.theme]);

  // Initial load from local SQLite backend
  const reloadFromServer = useCallback(async () => {
    setSyncStatus('loading');
    try {
      const [loadedState, health] = await Promise.all([
        pontoApi.getState(),
        pontoApi.getHealth(),
      ]);
      setState(loadedState);
      if (health.dbPath) setDbPath(health.dbPath);
      setSyncStatus('synced');
    } catch (err) {
      setSyncStatus('offline');
      pushToast(
        'error',
        err instanceof Error
          ? err.message
          : 'Servidor local indisponível. Verifique se o backend está rodando.',
      );
    }
  }, [pushToast]);

  useEffect(() => {
    void reloadFromServer();
  }, [reloadFromServer]);

  const runMutation = useCallback(
    async <T,>(task: () => Promise<T>): Promise<T | null> => {
      pendingSavesRef.current += 1;
      setSyncStatus('saving');
      try {
        const result = await task();
        pendingSavesRef.current = Math.max(0, pendingSavesRef.current - 1);
        if (pendingSavesRef.current === 0) setSyncStatus('synced');
        return result;
      } catch (err) {
        pendingSavesRef.current = Math.max(0, pendingSavesRef.current - 1);
        setSyncStatus('offline');
        pushToast(
          'error',
          err instanceof Error
            ? err.message
            : 'Falha ao salvar no banco de dados local.',
        );
        return null;
      }
    },
    [pushToast],
  );

  const persistRecord = useCallback(
    async (dateKey: string, nextRecord: DayRecord) => {
      const prevRecord = stateRef.current.records[dateKey];
      const cleaned = isRecordEffectivelyEmpty(nextRecord);

      setState((prev) => {
        const nextRecords = { ...prev.records };
        if (cleaned) {
          delete nextRecords[dateKey];
        } else {
          nextRecords[dateKey] = nextRecord;
        }
        return { ...prev, records: nextRecords };
      });

      const res = await runMutation<unknown>(() =>
        cleaned
          ? pontoApi.deleteDayRecord(dateKey)
          : pontoApi.saveDayRecord(dateKey, nextRecord),
      );

      if (!res) {
        // Rollback optimistic update on failure
        setState((prev) => {
          const restored = { ...prev.records };
          if (prevRecord) restored[dateKey] = prevRecord;
          else delete restored[dateKey];
          return { ...prev, records: restored };
        });
      }
      return res !== null;
    },
    [runMutation],
  );

  const updatePunch = useCallback(
    async (dateKey: string, field: PunchField, value: string) => {
      const existing = stateRef.current.records[dateKey] ?? {
        date: dateKey,
        punches: {},
        isHoliday: false,
        isAbsence: false,
      };
      const nextPunches = { ...existing.punches };
      const trimmed = value.trim();
      if (trimmed) {
        nextPunches[field] = trimmed;
      } else {
        delete nextPunches[field];
      }

      const nextRecord: DayRecord = {
        ...existing,
        date: dateKey,
        punches: nextPunches,
        // Recording a punch clears explicit absence flag
        isAbsence: trimmed ? false : existing.isAbsence,
      };

      await persistRecord(dateKey, nextRecord);
    },
    [persistRecord],
  );

  const punchNow = useCallback(async () => {
    const today = getTodayKey(new Date());
    const current = stateRef.current;
    const nextField = getNextPunchField(
      today,
      current.records[today],
      current.weekSchedules,
    );

    if (!nextField) {
      pushToast('info', 'Todas as batidas de hoje já foram registradas.');
      return;
    }

    const timeNow = getCurrentTimeHHmm(new Date());
    const existing = current.records[today] ?? {
      date: today,
      punches: {},
      isHoliday: false,
      isAbsence: false,
    };

    const nextRecord: DayRecord = {
      ...existing,
      date: today,
      punches: {
        ...existing.punches,
        [nextField]: timeNow,
      },
      isAbsence: false,
    };

    const ok = await persistRecord(today, nextRecord);
    if (ok) {
      // Jump to current week if user was looking at another week
      setSelectedWeekStart(getWeekStartKey(today));
      pushToast(
        'success',
        `${PUNCH_FIELD_LABELS[nextField]} registrada às ${timeNow}.`,
      );
    }
  }, [persistRecord, pushToast]);

  const toggleHoliday = useCallback(
    async (dateKey: string) => {
      const existing = stateRef.current.records[dateKey] ?? {
        date: dateKey,
        punches: {},
        isHoliday: false,
        isAbsence: false,
      };
      const nextHoliday = !existing.isHoliday;
      const nextRecord: DayRecord = {
        ...existing,
        date: dateKey,
        isHoliday: nextHoliday,
        isAbsence: nextHoliday ? false : existing.isAbsence,
      };
      const ok = await persistRecord(dateKey, nextRecord);
      if (ok) {
        pushToast(
          'info',
          nextHoliday
            ? 'Dia marcado como Feriado / Abonado (meta 00:00).'
            : 'Marcação de Feriado / Abonado removida.',
        );
      }
    },
    [persistRecord, pushToast],
  );

  const toggleAbsence = useCallback(
    async (dateKey: string) => {
      const existing = stateRef.current.records[dateKey] ?? {
        date: dateKey,
        punches: {},
        isHoliday: false,
        isAbsence: false,
      };
      const nextAbsence = !existing.isAbsence;
      const nextRecord: DayRecord = {
        ...existing,
        date: dateKey,
        punches: nextAbsence ? {} : existing.punches,
        isHoliday: nextAbsence ? false : existing.isHoliday,
        isAbsence: nextAbsence,
      };
      const ok = await persistRecord(dateKey, nextRecord);
      if (ok) {
        pushToast(
          'info',
          nextAbsence
            ? 'Dia marcado como Falta / Folga compensada.'
            : 'Marcação de Falta removida.',
        );
      }
    },
    [persistRecord, pushToast],
  );

  const clearDay = useCallback(
    async (dateKey: string) => {
      const ok = await persistRecord(dateKey, {
        date: dateKey,
        punches: {},
        isHoliday: false,
        isAbsence: false,
      });
      if (ok) {
        pushToast('info', 'Registros do dia limpos.');
      }
    },
    [persistRecord, pushToast],
  );

  const setWeekSchedule = useCallback(
    async (weekStartKey: string, schedule: ScheduleType) => {
      const monday = getWeekStartKey(weekStartKey);
      const prevSchedule = stateRef.current.weekSchedules[monday];

      setState((prev) => ({
        ...prev,
        weekSchedules: {
          ...prev.weekSchedules,
          [monday]: schedule,
        },
      }));

      const res = await runMutation(() =>
        pontoApi.setWeekSchedule(monday, schedule),
      );
      if (!res) {
        setState((prev) => {
          const restored = { ...prev.weekSchedules };
          if (prevSchedule) restored[monday] = prevSchedule;
          else delete restored[monday];
          return { ...prev, weekSchedules: restored };
        });
      } else {
        pushToast(
          'success',
          schedule === 'plantao'
            ? 'Semana alterada para Escala de Plantão (Seg–Qui + Sáb).'
            : 'Semana alterada para Escala Normal (5x2).',
        );
      }
    },
    [runMutation, pushToast],
  );

  const setInitialBalance = useCallback(
    async (minutes: number) => {
      const prevMinutes = stateRef.current.initialBalanceMinutes;
      setState((prev) => ({ ...prev, initialBalanceMinutes: minutes }));
      const res = await runMutation(() =>
        pontoApi.updateSettings({ initialBalanceMinutes: minutes }),
      );
      if (!res) {
        setState((prev) => ({ ...prev, initialBalanceMinutes: prevMinutes }));
        return false;
      }
      pushToast('success', 'Saldo inicial atualizado no banco local.');
      return true;
    },
    [runMutation, pushToast],
  );

  const toggleTheme = useCallback(async () => {
    const prevTheme = stateRef.current.theme;
    const nextTheme: ThemeMode = prevTheme === 'dark' ? 'light' : 'dark';
    setState((prev) => ({ ...prev, theme: nextTheme }));
    const res = await runMutation(() =>
      pontoApi.updateSettings({ theme: nextTheme }),
    );
    if (!res) {
      setState((prev) => ({ ...prev, theme: prevTheme }));
    }
  }, [runMutation]);

  const exportBackup = useCallback(async () => {
    try {
      const filename = await pontoApi.downloadBackup();
      pushToast('success', `Backup exportado: ${filename}`);
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Erro ao exportar backup.',
      );
    }
  }, [pushToast]);

  const importBackup = useCallback(
    async (payload: unknown) => {
      const res = await runMutation(() => pontoApi.importBackup(payload));
      if (!res) return false;
      setState(res.state);
      pushToast(
        'success',
        `Backup restaurado: ${res.summary.recordCount} registro(s) importado(s).`,
      );
      return true;
    },
    [runMutation, pushToast],
  );

  const resetAllData = useCallback(async () => {
    const res = await runMutation(() => pontoApi.resetAll());
    if (!res) return false;
    setState(res.state);
    pushToast('info', 'Todos os registros foram limpos do banco local.');
    return true;
  }, [runMutation, pushToast]);

  // Navigation helpers
  const goToPrevWeek = useCallback(() => {
    setSelectedWeekStart((w) => addDays(w, -7));
  }, []);

  const goToNextWeek = useCallback(() => {
    setSelectedWeekStart((w) => addDays(w, 7));
  }, []);

  const goToToday = useCallback(() => {
    const today = getTodayKey();
    setSelectedWeekStart(getWeekStartKey(today));
    setSelectedMonthKey(getMonthKey(today));
  }, []);

  const goToWeek = useCallback((weekStartKey: string) => {
    setSelectedWeekStart(getWeekStartKey(weekStartKey));
  }, []);

  const goToPrevMonth = useCallback(() => {
    setSelectedMonthKey((m) => shiftMonthKey(m, -1));
  }, []);

  const goToNextMonth = useCallback(() => {
    setSelectedMonthKey((m) => shiftMonthKey(m, 1));
  }, []);

  // Derived calculations
  const todayCalc = useMemo(
    () =>
      calculateDay(todayKey, state.records[todayKey], state.weekSchedules, todayKey),
    [todayKey, state.records, state.weekSchedules],
  );

  const todayRecord = state.records[todayKey];

  const nextPunchField = useMemo(
    () => getNextPunchField(todayKey, todayRecord, state.weekSchedules),
    [todayKey, todayRecord, state.weekSchedules],
  );

  const exitPrediction = useMemo(
    () => calculateExitPrediction(todayKey, todayRecord, state.weekSchedules),
    [todayKey, todayRecord, state.weekSchedules],
  );

  const weekSummary = useMemo(
    () => calculateWeekSummary(selectedWeekStart, state, todayKey),
    [selectedWeekStart, state, todayKey],
  );

  const monthSummary = useMemo(
    () => calculateMonthSummary(selectedMonthKey, state, todayKey),
    [selectedMonthKey, state, todayKey],
  );

  const totalBank = useMemo(
    () => calculateTotalBankBalance(state, todayKey),
    [state, todayKey],
  );

  const isViewingCurrentWeek =
    selectedWeekStart === getWeekStartKey(todayKey);

  return {
    state,
    syncStatus,
    dbPath,
    todayKey,
    currentTimeHHmmss,
    selectedWeekStart,
    selectedMonthKey,
    isViewingCurrentWeek,
    todayCalc,
    todayRecord,
    nextPunchField,
    exitPrediction,
    weekSummary,
    monthSummary,
    totalBank,
    toasts,
    dismissToast,
    reloadFromServer,
    updatePunch,
    punchNow,
    toggleHoliday,
    toggleAbsence,
    clearDay,
    setWeekSchedule,
    setInitialBalance,
    toggleTheme,
    exportBackup,
    importBackup,
    resetAllData,
    goToPrevWeek,
    goToNextWeek,
    goToToday,
    goToWeek,
    goToPrevMonth,
    goToNextMonth,
  };
}
