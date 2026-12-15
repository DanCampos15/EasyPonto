const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidHHmm(value: string): boolean {
  return TIME_REGEX.test(value);
}

/**
 * Converts a 24h "HH:mm" string into integer minutes since 00:00 (0..1439).
 * Returns null if empty or invalid.
 */
export function parseTimeToMinutes(value?: string | null): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  const match = TIME_REGEX.exec(trimmed);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

/**
 * Formats a clock time in integer minutes (supports wrap beyond 24h cleanly).
 */
export function formatMinutesToTime(totalMinutes: number): string {
  const safe = Math.round(totalMinutes);
  const daysOverflow = Math.floor(safe / 1440);
  const normalized = ((safe % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  const base = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  if (daysOverflow > 0) {
    return `${base} (+${daysOverflow}d)`;
  }
  return base;
}

/**
 * Formats a non-negative duration in integer minutes as "HH:mm" (supports >= 24h, e.g. "42:00", "120:30").
 */
export function formatDuration(totalMinutes: number): string {
  const abs = Math.abs(Math.round(totalMinutes));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Formats a signed balance in integer minutes:
 * +750 -> "+12:30", -105 -> "-01:45", 0 -> "00:00".
 */
export function formatSignedMinutes(minutes: number): string {
  const rounded = Math.round(minutes);
  if (rounded === 0) return '00:00';
  const sign = rounded > 0 ? '+' : '-';
  return `${sign}${formatDuration(Math.abs(rounded))}`;
}

/**
 * Formats a duration in human-readable PT-BR style for labels (e.g., 96 -> "1h36", 60 -> "1h00").
 */
export function formatHoursShort(minutes: number): string {
  const abs = Math.abs(Math.round(minutes));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${h}h${String(m).padStart(2, '0')}`;
}

export function getCurrentTimeHHmm(now: Date = new Date()): string {
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function getCurrentTimeHHmmss(now: Date = new Date()): string {
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function splitSignedMinutes(totalMinutes: number): {
  sign: '+' | '-';
  hours: number;
  minutes: number;
} {
  const rounded = Math.round(totalMinutes);
  const sign: '+' | '-' = rounded < 0 ? '-' : '+';
  const abs = Math.abs(rounded);
  return {
    sign,
    hours: Math.floor(abs / 60),
    minutes: abs % 60,
  };
}

export function combineSignedMinutes(
  sign: '+' | '-',
  hours: number,
  minutes: number,
): number {
  const safeHours = Math.max(0, Math.floor(Number.isFinite(hours) ? hours : 0));
  const safeMinutes = Math.min(
    59,
    Math.max(0, Math.floor(Number.isFinite(minutes) ? minutes : 0)),
  );
  const abs = safeHours * 60 + safeMinutes;
  if (abs === 0) return 0;
  return sign === '-' ? -abs : abs;
}
