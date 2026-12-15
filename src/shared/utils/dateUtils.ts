import type { IsoDayOfWeek } from '../types/ponto.ts';

const DATE_KEY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_KEY_REGEX = /^(\d{4})-(\d{2})$/;

export const DAY_NAMES_FULL: Record<IsoDayOfWeek, string> = {
  1: 'Segunda-feira',
  2: 'Terça-feira',
  3: 'Quarta-feira',
  4: 'Quinta-feira',
  5: 'Sexta-feira',
  6: 'Sábado',
  7: 'Domingo',
};

export const DAY_NAMES_SHORT: Record<IsoDayOfWeek, string> = {
  1: 'Seg',
  2: 'Ter',
  3: 'Qua',
  4: 'Qui',
  5: 'Sex',
  6: 'Sáb',
  7: 'Dom',
};

export const MONTH_NAMES_FULL = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const MONTH_NAMES_SHORT = [
  'jan',
  'fev',
  'mar',
  'abr',
  'mai',
  'jun',
  'jul',
  'ago',
  'set',
  'out',
  'nov',
  'dez',
] as const;

/**
 * Constructs a Date at local noon (12:00:00) to stay completely immune to
 * UTC offset shifts and DST midnight transitions.
 */
export function parseDateKeyToLocalNoon(dateKey: string): Date {
  const match = DATE_KEY_REGEX.exec(dateKey);
  if (!match) {
    throw new Error(`Data inválida: ${dateKey}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function dateToKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidDateKey(value: string): boolean {
  const match = DATE_KEY_REGEX.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(year, month - 1, day, 12, 0, 0, 0);
  return (
    d.getFullYear() === year &&
    d.getMonth() === month - 1 &&
    d.getDate() === day
  );
}

export function isValidMonthKey(value: string): boolean {
  const match = MONTH_KEY_REGEX.exec(value);
  if (!match) return false;
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

export function getTodayKey(now: Date = new Date()): string {
  return dateToKey(now);
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function getIsoDayOfWeek(dateKey: string): IsoDayOfWeek {
  const jsDay = parseDateKeyToLocalNoon(dateKey).getDay(); // 0=Sun..6=Sat
  return (jsDay === 0 ? 7 : jsDay) as IsoDayOfWeek;
}

export function addDays(dateKey: string, deltaDays: number): string {
  const d = parseDateKeyToLocalNoon(dateKey);
  d.setDate(d.getDate() + deltaDays);
  return dateToKey(d);
}

/**
 * Returns the ISO Monday ("YYYY-MM-DD") of the week containing `dateKey`.
 */
export function getWeekStartKey(dateKey: string): string {
  const isoDay = getIsoDayOfWeek(dateKey);
  return addDays(dateKey, -(isoDay - 1));
}

/**
 * Returns the 7 date keys (Mon..Sun) for a week starting on `weekStartKey`.
 */
export function getWeekDates(weekStartKey: string): string[] {
  const monday = getWeekStartKey(weekStartKey);
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/**
 * Returns all date keys in a given "YYYY-MM" month.
 */
export function getMonthDates(monthKey: string): string[] {
  const match = MONTH_KEY_REGEX.exec(monthKey);
  if (!match) throw new Error(`Mês inválido: ${monthKey}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const daysInMonth = new Date(year, month, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, i) => {
    const d = String(i + 1).padStart(2, '0');
    return `${year}-${String(month).padStart(2, '0')}-${d}`;
  });
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const match = MONTH_KEY_REGEX.exec(monthKey);
  if (!match) throw new Error(`Mês inválido: ${monthKey}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const d = new Date(year, month - 1 + deltaMonths, 1, 12, 0, 0, 0);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function formatDayMonth(dateKey: string): string {
  const [, month, day] = dateKey.split('-');
  return `${day}/${month}`;
}

export function formatDateFullPtBr(dateKey: string): string {
  const isoDay = getIsoDayOfWeek(dateKey);
  const [year, monthStr, dayStr] = dateKey.split('-');
  const monthName = MONTH_NAMES_FULL[Number(monthStr) - 1].toLowerCase();
  return `${DAY_NAMES_FULL[isoDay]}, ${Number(dayStr)} de ${monthName} de ${year}`;
}

export function formatWeekRangePtBr(weekStartKey: string): string {
  const monday = getWeekStartKey(weekStartKey);
  const sunday = addDays(monday, 6);
  const [y1, m1, d1] = monday.split('-');
  const [y2, m2, d2] = sunday.split('-');
  const monShort1 = MONTH_NAMES_SHORT[Number(m1) - 1];
  const monShort2 = MONTH_NAMES_SHORT[Number(m2) - 1];

  if (y1 !== y2) {
    return `${Number(d1)} ${monShort1} ${y1} – ${Number(d2)} ${monShort2} ${y2}`;
  }
  if (m1 === m2) {
    return `${Number(d1)} – ${Number(d2)} ${monShort1} ${y1}`;
  }
  return `${Number(d1)} ${monShort1} – ${Number(d2)} ${monShort2} ${y1}`;
}

export function formatMonthYearPtBr(monthKey: string): string {
  const [year, monthStr] = monthKey.split('-');
  const monthName = MONTH_NAMES_FULL[Number(monthStr) - 1];
  return `${monthName} ${year}`;
}
