import type {
  AppState,
  DayRecord,
  ScheduleType,
  ThemeMode,
} from '../shared/types/ponto.ts';

export interface HealthResponse {
  ok: boolean;
  engine: string;
  dbPath: string;
  timestamp: string;
}

export interface ImportBackupResponse {
  ok: boolean;
  state: AppState;
  summary: {
    recordCount: number;
    weekScheduleCount: number;
    initialBalanceMinutes: number;
  };
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const message =
      parsed &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      typeof (parsed as { error: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : `Erro na comunicação com o servidor local (HTTP ${response.status}).`;
    throw new Error(message);
  }

  return parsed as T;
}

export const pontoApi = {
  getHealth(): Promise<HealthResponse> {
    return requestJson<HealthResponse>('/api/health');
  },

  getState(): Promise<AppState> {
    return requestJson<AppState>('/api/state');
  },

  saveDayRecord(
    dateKey: string,
    record: DayRecord,
  ): Promise<{ date: string; record: DayRecord | null }> {
    return requestJson(`/api/records/${encodeURIComponent(dateKey)}`, {
      method: 'PUT',
      body: JSON.stringify(record),
    });
  },

  deleteDayRecord(dateKey: string): Promise<{ ok: boolean; date: string }> {
    return requestJson(`/api/records/${encodeURIComponent(dateKey)}`, {
      method: 'DELETE',
    });
  },

  setWeekSchedule(
    weekStartKey: string,
    schedule: ScheduleType,
  ): Promise<{ weekStart: string; schedule: ScheduleType }> {
    return requestJson(`/api/week-schedules/${encodeURIComponent(weekStartKey)}`, {
      method: 'PUT',
      body: JSON.stringify({ schedule }),
    });
  },

  updateSettings(patch: {
    initialBalanceMinutes?: number;
    theme?: ThemeMode;
  }): Promise<{ initialBalanceMinutes: number; theme: ThemeMode }> {
    return requestJson('/api/settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  },

  importBackup(payload: unknown): Promise<ImportBackupResponse> {
    return requestJson<ImportBackupResponse>('/api/backup/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  resetAll(): Promise<{ ok: boolean; state: AppState }> {
    return requestJson('/api/reset', {
      method: 'POST',
    });
  },

  async downloadBackup(): Promise<string> {
    const response = await fetch('/api/backup/export');
    if (!response.ok) {
      throw new Error('Não foi possível exportar o backup do banco local.');
    }
    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') ?? '';
    const match = /filename="([^"]+)"/.exec(disposition);
    const filename = match ? match[1] : 'easyponto-backup.json';

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return filename;
  },
};
