import type { DayRule, IsoDayOfWeek, ScheduleType } from '../types/ponto.ts';
import { getIsoDayOfWeek, getWeekStartKey } from './dateUtils.ts';

export const WEEKLY_TARGET_MINUTES = 42 * 60; // 2520 min = 42h00

const NORMAL_WORKDAY: DayRule = {
  isDayOff: false,
  punchMode: 4,
  expectedMinutes: 8 * 60 + 24, // 504 min = 08h24
  defaultLunchMinutes: 1 * 60 + 36, // 96 min = 01h36
  placeholders: {
    entry: '08:00',
    lunchOut: '12:24',
    lunchIn: '14:00',
    exit: '18:00',
  },
  label: 'Normal',
};

const PLANTAO_WEEKDAY: DayRule = {
  isDayOff: false,
  punchMode: 4,
  expectedMinutes: 9 * 60 + 30, // 570 min = 09h30
  defaultLunchMinutes: 60, // 60 min = 01h00
  placeholders: {
    entry: '07:30',
    lunchOut: '11:30',
    lunchIn: '12:30',
    exit: '18:00',
  },
  label: 'Plantão',
};

const PLANTAO_SATURDAY: DayRule = {
  isDayOff: false,
  punchMode: 2,
  expectedMinutes: 4 * 60, // 240 min = 04h00
  defaultLunchMinutes: 0,
  placeholders: {
    entry: '08:00',
    exit: '12:00',
  },
  label: 'Plantão Sáb',
};

const DAY_OFF_RULE: DayRule = {
  isDayOff: true,
  punchMode: 4,
  expectedMinutes: 0,
  defaultLunchMinutes: 0,
  placeholders: {},
  label: 'Folga',
};

export function getScheduleForWeek(
  weekStartKey: string,
  weekSchedules: Record<string, ScheduleType>,
): ScheduleType {
  const monday = getWeekStartKey(weekStartKey);
  return weekSchedules[monday] ?? 'normal';
}

export function getScheduleForDate(
  dateKey: string,
  weekSchedules: Record<string, ScheduleType>,
): ScheduleType {
  return getScheduleForWeek(getWeekStartKey(dateKey), weekSchedules);
}

export function getDayRuleForIsoDay(
  isoDay: IsoDayOfWeek,
  schedule: ScheduleType,
): DayRule {
  if (schedule === 'normal') {
    // Segunda (1) a Sexta (5) = 08h24; Sábado (6) e Domingo (7) = Folga
    if (isoDay >= 1 && isoDay <= 5) {
      return NORMAL_WORKDAY;
    }
    return DAY_OFF_RULE;
  }

  // Escala de Plantão:
  // Segunda (1) a Quinta (4) = 09h30
  // Sexta (5) = Folga
  // Sábado (6) = 04h00 (2 batidas)
  // Domingo (7) = Folga
  if (isoDay >= 1 && isoDay <= 4) {
    return PLANTAO_WEEKDAY;
  }
  if (isoDay === 6) {
    return PLANTAO_SATURDAY;
  }
  return DAY_OFF_RULE;
}

export function getDayRule(dateKey: string, schedule: ScheduleType): DayRule {
  return getDayRuleForIsoDay(getIsoDayOfWeek(dateKey), schedule);
}

export const SCHEDULE_DESCRIPTIONS: Record<
  ScheduleType,
  { title: string; shortLabel: string; summary: string }
> = {
  normal: {
    title: 'Escala Normal (5x2)',
    shortLabel: 'Normal',
    summary: 'Seg–Sex 08h24 (intervalo 1h36) · Sáb/Dom folga · 42h/sem',
  },
  plantao: {
    title: 'Escala de Plantão',
    shortLabel: 'Plantão',
    summary: 'Seg–Qui 09h30 (1h00) · Sex/Dom folga · Sáb 04h00 · 42h/sem',
  },
};
