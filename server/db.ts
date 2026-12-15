import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AppState,
  DayPunches,
  DayRecord,
  ScheduleType,
  ThemeMode,
} from '../src/shared/types/ponto.ts';
import { isRecordEffectivelyEmpty } from '../src/shared/utils/calculations.ts';
import { getWeekStartKey } from '../src/shared/utils/dateUtils.ts';

interface SettingRow {
  key: string;
  value: string;
}

interface WeekScheduleRow {
  week_start_date: string;
  schedule_type: ScheduleType;
}

interface DayRecordRow {
  date: string;
  entry: string | null;
  lunch_out: string | null;
  lunch_in: string | null;
  exit: string | null;
  is_holiday: number;
  is_absence: number;
  note: string | null;
}

export class PontoDatabase {
  private readonly db: DatabaseSync;
  private readonly dbPath: string;

  constructor(dbPath: string = path.resolve(process.cwd(), 'data', 'easyponto.db')) {
    this.dbPath = dbPath;
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.initialize();
  }

  private initialize(): void {
    if (this.dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
      this.db.exec('PRAGMA synchronous = NORMAL;');
    }
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA busy_timeout = 5000;');

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS week_schedules (
        week_start_date TEXT PRIMARY KEY,
        schedule_type TEXT NOT NULL CHECK (schedule_type IN ('normal', 'plantao')),
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS day_records (
        date TEXT PRIMARY KEY,
        entry TEXT,
        lunch_out TEXT,
        lunch_in TEXT,
        exit TEXT,
        is_holiday INTEGER NOT NULL DEFAULT 0,
        is_absence INTEGER NOT NULL DEFAULT 0,
        note TEXT,
        updated_at TEXT NOT NULL
      );
    `);
  }

  public getDbPath(): string {
    return this.dbPath;
  }

  public getFullState(): AppState {
    const settingRows = this.db
      .prepare('SELECT key, value FROM settings')
      .all() as unknown as SettingRow[];

    let initialBalanceMinutes = 0;
    let theme: ThemeMode = 'light';

    for (const row of settingRows) {
      if (row.key === 'initial_balance_minutes') {
        const parsed = Number(row.value);
        if (Number.isFinite(parsed) && Number.isInteger(parsed)) {
          initialBalanceMinutes = parsed;
        }
      } else if (row.key === 'theme') {
        theme = row.value === 'dark' ? 'dark' : 'light';
      }
    }

    const scheduleRows = this.db
      .prepare('SELECT week_start_date, schedule_type FROM week_schedules ORDER BY week_start_date ASC')
      .all() as unknown as WeekScheduleRow[];

    const weekSchedules: Record<string, ScheduleType> = {};
    for (const row of scheduleRows) {
      weekSchedules[row.week_start_date] =
        row.schedule_type === 'plantao' ? 'plantao' : 'normal';
    }

    const recordRows = this.db
      .prepare(
        'SELECT date, entry, lunch_out, lunch_in, exit, is_holiday, is_absence, note FROM day_records ORDER BY date ASC',
      )
      .all() as unknown as DayRecordRow[];

    const records: Record<string, DayRecord> = {};
    for (const row of recordRows) {
      const punches: DayPunches = {};
      if (row.entry) punches.entry = row.entry;
      if (row.lunch_out) punches.lunchOut = row.lunch_out;
      if (row.lunch_in) punches.lunchIn = row.lunch_in;
      if (row.exit) punches.exit = row.exit;

      const isHoliday = Boolean(row.is_holiday);
      const isAbsence = !isHoliday && Boolean(row.is_absence);

      records[row.date] = {
        date: row.date,
        punches,
        isHoliday,
        isAbsence,
        ...(row.note ? { note: row.note } : {}),
      };
    }

    return {
      version: 1,
      initialBalanceMinutes,
      weekSchedules,
      records,
      theme,
    };
  }

  public upsertDayRecord(record: DayRecord): DayRecord | null {
    const normalized: DayRecord = {
      date: record.date,
      punches: {
        ...(record.punches.entry ? { entry: record.punches.entry } : {}),
        ...(record.punches.lunchOut ? { lunchOut: record.punches.lunchOut } : {}),
        ...(record.punches.lunchIn ? { lunchIn: record.punches.lunchIn } : {}),
        ...(record.punches.exit ? { exit: record.punches.exit } : {}),
      },
      isHoliday: Boolean(record.isHoliday),
      isAbsence: !record.isHoliday && Boolean(record.isAbsence),
      ...(record.note && record.note.trim() ? { note: record.note.trim().slice(0, 200) } : {}),
    };

    if (isRecordEffectivelyEmpty(normalized)) {
      this.deleteDayRecord(normalized.date);
      return null;
    }

    const nowIso = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO day_records (date, entry, lunch_out, lunch_in, exit, is_holiday, is_absence, note, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(date) DO UPDATE SET
           entry = excluded.entry,
           lunch_out = excluded.lunch_out,
           lunch_in = excluded.lunch_in,
           exit = excluded.exit,
           is_holiday = excluded.is_holiday,
           is_absence = excluded.is_absence,
           note = excluded.note,
           updated_at = excluded.updated_at`,
      )
      .run(
        normalized.date,
        normalized.punches.entry ?? null,
        normalized.punches.lunchOut ?? null,
        normalized.punches.lunchIn ?? null,
        normalized.punches.exit ?? null,
        normalized.isHoliday ? 1 : 0,
        normalized.isAbsence ? 1 : 0,
        normalized.note ?? null,
        nowIso,
      );

    return normalized;
  }

  public deleteDayRecord(dateKey: string): void {
    this.db.prepare('DELETE FROM day_records WHERE date = ?').run(dateKey);
  }

  public setWeekSchedule(weekStartKey: string, schedule: ScheduleType): string {
    const monday = getWeekStartKey(weekStartKey);
    const nowIso = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO week_schedules (week_start_date, schedule_type, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(week_start_date) DO UPDATE SET
           schedule_type = excluded.schedule_type,
           updated_at = excluded.updated_at`,
      )
      .run(monday, schedule, nowIso);
    return monday;
  }

  public updateSettings(patch: {
    initialBalanceMinutes?: number;
    theme?: ThemeMode;
  }): { initialBalanceMinutes: number; theme: ThemeMode } {
    const nowIso = new Date().toISOString();
    const upsertSetting = this.db.prepare(
      `INSERT INTO settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET
         value = excluded.value,
         updated_at = excluded.updated_at`,
    );

    this.runInTransaction(() => {
      if (patch.initialBalanceMinutes !== undefined) {
        upsertSetting.run(
          'initial_balance_minutes',
          String(Math.round(patch.initialBalanceMinutes)),
          nowIso,
        );
      }
      if (patch.theme !== undefined) {
        upsertSetting.run('theme', patch.theme, nowIso);
      }
    });

    const current = this.getFullState();
    return {
      initialBalanceMinutes: current.initialBalanceMinutes,
      theme: current.theme,
    };
  }

  public replaceAllState(state: AppState): AppState {
    const nowIso = new Date().toISOString();
    this.runInTransaction(() => {
      this.db.exec('DELETE FROM day_records;');
      this.db.exec('DELETE FROM week_schedules;');
      this.db.exec('DELETE FROM settings;');

      const insertSetting = this.db.prepare(
        'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)',
      );
      insertSetting.run(
        'initial_balance_minutes',
        String(Math.round(state.initialBalanceMinutes)),
        nowIso,
      );
      insertSetting.run('theme', state.theme === 'dark' ? 'dark' : 'light', nowIso);

      const insertSchedule = this.db.prepare(
        'INSERT INTO week_schedules (week_start_date, schedule_type, updated_at) VALUES (?, ?, ?)',
      );
      for (const [weekKey, schedule] of Object.entries(state.weekSchedules)) {
        insertSchedule.run(getWeekStartKey(weekKey), schedule, nowIso);
      }

      const insertRecord = this.db.prepare(
        `INSERT INTO day_records (date, entry, lunch_out, lunch_in, exit, is_holiday, is_absence, note, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const [dateKey, rec] of Object.entries(state.records)) {
        if (isRecordEffectivelyEmpty(rec)) continue;
        insertRecord.run(
          dateKey,
          rec.punches.entry ?? null,
          rec.punches.lunchOut ?? null,
          rec.punches.lunchIn ?? null,
          rec.punches.exit ?? null,
          rec.isHoliday ? 1 : 0,
          !rec.isHoliday && rec.isAbsence ? 1 : 0,
          rec.note ?? null,
          nowIso,
        );
      }
    });

    return this.getFullState();
  }

  public resetAll(): AppState {
    const currentTheme = this.getFullState().theme;
    const nowIso = new Date().toISOString();
    this.runInTransaction(() => {
      this.db.exec('DELETE FROM day_records;');
      this.db.exec('DELETE FROM week_schedules;');
      this.db.exec('DELETE FROM settings;');
      const insertSetting = this.db.prepare(
        'INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)',
      );
      insertSetting.run('initial_balance_minutes', '0', nowIso);
      insertSetting.run('theme', currentTheme, nowIso);
    });
    return this.getFullState();
  }

  private runInTransaction(fn: () => void): void {
    this.db.exec('BEGIN IMMEDIATE;');
    try {
      fn();
      this.db.exec('COMMIT;');
    } catch (error) {
      this.db.exec('ROLLBACK;');
      throw error;
    }
  }

  public close(): void {
    this.db.close();
  }
}
