import type {
  AppState,
  BackupPayloadV1,
  DayPunches,
  DayRecord,
  ScheduleType,
  ThemeMode,
} from '../types/ponto.ts';
import { getWeekStartKey, isValidDateKey } from './dateUtils.ts';
import { isValidHHmm } from './timeUtils.ts';

export const DEFAULT_APP_STATE: AppState = {
  version: 1,
  initialBalanceMinutes: 0,
  weekSchedules: {},
  records: {},
  theme: 'light',
};

export function createBackupPayload(state: AppState): BackupPayloadV1 {
  return {
    app: 'EasyPonto',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
      version: 1,
      initialBalanceMinutes: Math.round(state.initialBalanceMinutes),
      weekSchedules: { ...state.weekSchedules },
      records: { ...state.records },
      theme: state.theme === 'dark' ? 'dark' : 'light',
    },
  };
}

export type BackupValidationResult =
  | {
      ok: true;
      state: AppState;
      summary: {
        recordCount: number;
        weekScheduleCount: number;
        initialBalanceMinutes: number;
      };
    }
  | { ok: false; error: string };

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeOptionalTime(
  value: unknown,
  fieldLabel: string,
  dateKey: string,
): { ok: true; value?: string } | { ok: false; error: string } {
  if (value === undefined || value === null || value === '') {
    return { ok: true, value: undefined };
  }
  if (typeof value !== 'string' || !isValidHHmm(value.trim())) {
    return {
      ok: false,
      error: `Horário inválido em ${dateKey} (${fieldLabel}): "${String(value)}". Use o formato 24h HH:mm.`,
    };
  }
  return { ok: true, value: value.trim() };
}

export function parseAndValidateBackup(raw: unknown): BackupValidationResult {
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return {
        ok: false,
        error: 'Arquivo JSON inválido ou malformado.',
      };
    }
  }

  if (!isRecordObject(parsed)) {
    return { ok: false, error: 'Estrutura de backup inválida.' };
  }

  // Accept either wrapped BackupPayloadV1 ({ app, version, data }) or bare AppState
  const candidate = isRecordObject(parsed.data) ? parsed.data : parsed;

  const initialBalanceRaw = candidate.initialBalanceMinutes ?? 0;
  if (
    typeof initialBalanceRaw !== 'number' ||
    !Number.isFinite(initialBalanceRaw) ||
    !Number.isInteger(initialBalanceRaw)
  ) {
    return {
      ok: false,
      error: 'Saldo inicial inválido no arquivo de backup.',
    };
  }

  const themeRaw = candidate.theme;
  const theme: ThemeMode = themeRaw === 'dark' ? 'dark' : 'light';

  const weekSchedules: Record<string, ScheduleType> = {};
  if (candidate.weekSchedules !== undefined) {
    if (!isRecordObject(candidate.weekSchedules)) {
      return { ok: false, error: 'Mapa de escalas semanais inválido.' };
    }
    for (const [key, value] of Object.entries(candidate.weekSchedules)) {
      if (!isValidDateKey(key)) {
        return {
          ok: false,
          error: `Data de semana inválida nas escalas: "${key}".`,
        };
      }
      if (value !== 'normal' && value !== 'plantao') {
        return {
          ok: false,
          error: `Tipo de escala inválido para semana ${key}: "${String(value)}".`,
        };
      }
      weekSchedules[getWeekStartKey(key)] = value;
    }
  }

  const records: Record<string, DayRecord> = {};
  if (candidate.records !== undefined) {
    if (!isRecordObject(candidate.records)) {
      return { ok: false, error: 'Mapa de registros diários inválido.' };
    }

    for (const [dateKey, recRaw] of Object.entries(candidate.records)) {
      if (!isValidDateKey(dateKey)) {
        return {
          ok: false,
          error: `Data inválida nos registros: "${dateKey}".`,
        };
      }
      if (!isRecordObject(recRaw)) {
        return {
          ok: false,
          error: `Registro corrompido na data ${dateKey}.`,
        };
      }

      const punchesRaw = isRecordObject(recRaw.punches) ? recRaw.punches : {};
      const entryRes = sanitizeOptionalTime(punchesRaw.entry, 'Entrada', dateKey);
      if (!entryRes.ok) return entryRes;
      const lunchOutRes = sanitizeOptionalTime(
        punchesRaw.lunchOut,
        'Saída Almoço',
        dateKey,
      );
      if (!lunchOutRes.ok) return lunchOutRes;
      const lunchInRes = sanitizeOptionalTime(
        punchesRaw.lunchIn,
        'Retorno Almoço',
        dateKey,
      );
      if (!lunchInRes.ok) return lunchInRes;
      const exitRes = sanitizeOptionalTime(punchesRaw.exit, 'Saída', dateKey);
      if (!exitRes.ok) return exitRes;

      const punches: DayPunches = {};
      if (entryRes.value) punches.entry = entryRes.value;
      if (lunchOutRes.value) punches.lunchOut = lunchOutRes.value;
      if (lunchInRes.value) punches.lunchIn = lunchInRes.value;
      if (exitRes.value) punches.exit = exitRes.value;

      const isHoliday = Boolean(recRaw.isHoliday);
      const isAbsence = !isHoliday && Boolean(recRaw.isAbsence);
      const note =
        typeof recRaw.note === 'string' && recRaw.note.trim()
          ? recRaw.note.trim().slice(0, 200)
          : undefined;

      records[dateKey] = {
        date: dateKey,
        punches,
        isHoliday,
        isAbsence,
        ...(note ? { note } : {}),
      };
    }
  }

  const state: AppState = {
    version: 1,
    initialBalanceMinutes: initialBalanceRaw,
    weekSchedules,
    records,
    theme,
  };

  return {
    ok: true,
    state,
    summary: {
      recordCount: Object.keys(records).length,
      weekScheduleCount: Object.keys(weekSchedules).length,
      initialBalanceMinutes: initialBalanceRaw,
    },
  };
}
