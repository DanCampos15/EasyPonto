export type ScheduleType = 'normal' | 'plantao';

export type PunchField = 'entry' | 'lunchOut' | 'lunchIn' | 'exit';

export type ThemeMode = 'light' | 'dark';

export type IsoDayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface DayPunches {
  entry?: string;
  lunchOut?: string;
  lunchIn?: string;
  exit?: string;
}

export interface DayRecord {
  date: string; // "YYYY-MM-DD"
  punches: DayPunches;
  isHoliday: boolean;
  isAbsence: boolean;
  note?: string;
}

export interface AppState {
  version: 1;
  initialBalanceMinutes: number;
  weekSchedules: Record<string, ScheduleType>;
  records: Record<string, DayRecord>;
  theme: ThemeMode;
}

export interface BackupPayloadV1 {
  app: 'EasyPonto';
  version: 1;
  exportedAt: string;
  data: AppState;
}

export interface DayRule {
  isDayOff: boolean;
  punchMode: 2 | 4;
  expectedMinutes: number;
  defaultLunchMinutes: number;
  placeholders: DayPunches;
  label: string;
}

export type DayStatus =
  | 'empty'
  | 'holiday'
  | 'absence'
  | 'in_progress'
  | 'complete'
  | 'error';

export interface DayCalculation {
  date: string;
  schedule: ScheduleType;
  rule: DayRule;
  effectiveExpectedMinutes: number;
  workedMinutes: number;
  balanceMinutes: number | null;
  countsTowardTotals: boolean;
  status: DayStatus;
  errorMessage?: string;
  lunchDurationMinutes: number | null;
  isHoliday: boolean;
  isAbsence: boolean;
  hasAnyPunch: boolean;
}

export type ExitPredictionStatus =
  | 'no_entry'
  | 'day_off'
  | 'holiday'
  | 'complete'
  | 'predicted'
  | 'goal_met'
  | 'error';

export interface ExitPrediction {
  status: ExitPredictionStatus;
  predictedExitMinutes: number | null;
  predictedExitLabel: string | null;
  suggestedLunchInLabel: string | null;
  remainingWorkMinutes: number | null;
  usesDefaultLunch: boolean;
  defaultLunchMinutes: number;
  message: string;
}

export interface WeekSummary {
  weekStartKey: string;
  schedule: ScheduleType;
  days: DayCalculation[];
  workedMinutes: number;
  expectedMinutes: number;
  balanceMinutes: number;
  countedDays: number;
}

export interface MonthWeekBreakdown {
  weekStartKey: string;
  schedule: ScheduleType;
  datesInMonth: string[];
  workedMinutes: number;
  expectedMinutes: number;
  balanceMinutes: number;
  countedDays: number;
}

export interface MonthSummary {
  monthKey: string; // "YYYY-MM"
  workedMinutes: number;
  expectedMinutes: number;
  balanceMinutes: number;
  countedDays: number;
  weeks: MonthWeekBreakdown[];
}

export interface TotalBankSummary {
  initialBalanceMinutes: number;
  recordedBalanceMinutes: number;
  totalBalanceMinutes: number;
  countedDays: number;
}
