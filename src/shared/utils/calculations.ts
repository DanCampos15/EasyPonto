import type {
  AppState,
  DayCalculation,
  DayPunches,
  DayRecord,
  ExitPrediction,
  MonthSummary,
  MonthWeekBreakdown,
  PunchField,
  ScheduleType,
  TotalBankSummary,
  WeekSummary,
} from '../types/ponto.ts';
import { getMonthDates, getWeekDates, getWeekStartKey } from './dateUtils.ts';
import { getDayRule, getScheduleForDate, getScheduleForWeek } from './scheduleEngine.ts';
import {
  formatDuration,
  formatHoursShort,
  formatMinutesToTime,
  formatSignedMinutes,
  parseTimeToMinutes,
} from './timeUtils.ts';

export const PUNCH_FIELD_LABELS: Record<PunchField, string> = {
  entry: 'Entrada',
  lunchOut: 'Saída Almoço',
  lunchIn: 'Retorno Almoço',
  exit: 'Saída',
};

export function hasAnyPunchValue(punches?: DayPunches): boolean {
  if (!punches) return false;
  return Boolean(
    punches.entry || punches.lunchOut || punches.lunchIn || punches.exit,
  );
}

export function isRecordEffectivelyEmpty(record?: DayRecord | null): boolean {
  if (!record) return true;
  return (
    !hasAnyPunchValue(record.punches) &&
    !record.isHoliday &&
    !record.isAbsence &&
    !(record.note && record.note.trim().length > 0)
  );
}

/**
 * Returns the next empty punch field for "Registrar Ponto Agora",
 * automatically adapting to 2 punches on Plantão Saturdays.
 */
export function getNextPunchField(
  dateKey: string,
  record: DayRecord | undefined,
  weekSchedules: Record<string, ScheduleType>,
): PunchField | null {
  const schedule = getScheduleForDate(dateKey, weekSchedules);
  const rule = getDayRule(dateKey, schedule);
  const punches = record?.punches ?? {};

  const order: PunchField[] =
    rule.punchMode === 2
      ? ['entry', 'exit']
      : ['entry', 'lunchOut', 'lunchIn', 'exit'];

  for (const field of order) {
    if (!punches[field]) {
      return field;
    }
  }
  return null;
}

/**
 * Computes worked hours, validation status, and bank balance for a single day.
 */
export function calculateDay(
  dateKey: string,
  record: DayRecord | undefined,
  weekSchedules: Record<string, ScheduleType>,
  todayKey: string,
): DayCalculation {
  const schedule = getScheduleForDate(dateKey, weekSchedules);
  const rule = getDayRule(dateKey, schedule);

  const isHoliday = Boolean(record?.isHoliday);
  const isAbsence = !isHoliday && Boolean(record?.isAbsence) && !rule.isDayOff;
  const effectiveExpectedMinutes = isHoliday ? 0 : rule.expectedMinutes;
  const punches = record?.punches ?? {};

  const entry = parseTimeToMinutes(punches.entry);
  const lunchOut = parseTimeToMinutes(punches.lunchOut);
  const lunchIn = parseTimeToMinutes(punches.lunchIn);
  const exit = parseTimeToMinutes(punches.exit);

  // Check for malformed non-empty strings
  const rawFields: Array<[PunchField, string | undefined, number | null]> =
    rule.punchMode === 2
      ? [
          ['entry', punches.entry, entry],
          ['exit', punches.exit, exit],
        ]
      : [
          ['entry', punches.entry, entry],
          ['lunchOut', punches.lunchOut, lunchOut],
          ['lunchIn', punches.lunchIn, lunchIn],
          ['exit', punches.exit, exit],
        ];

  const hasAnyPunch = rawFields.some(([, raw]) => Boolean(raw && raw.trim()));

  for (const [field, raw, parsed] of rawFields) {
    if (raw && raw.trim() && parsed === null) {
      return {
        date: dateKey,
        schedule,
        rule,
        effectiveExpectedMinutes,
        workedMinutes: 0,
        balanceMinutes: null,
        countsTowardTotals: false,
        status: 'error',
        errorMessage: `Horário inválido em ${PUNCH_FIELD_LABELS[field]}`,
        lunchDurationMinutes: null,
        isHoliday,
        isAbsence,
        hasAnyPunch,
      };
    }
  }

  // No punches recorded
  if (!hasAnyPunch) {
    if (isHoliday) {
      return {
        date: dateKey,
        schedule,
        rule,
        effectiveExpectedMinutes: 0,
        workedMinutes: 0,
        balanceMinutes: 0,
        countsTowardTotals: true,
        status: 'holiday',
        lunchDurationMinutes: null,
        isHoliday: true,
        isAbsence: false,
        hasAnyPunch: false,
      };
    }
    if (isAbsence) {
      return {
        date: dateKey,
        schedule,
        rule,
        effectiveExpectedMinutes,
        workedMinutes: 0,
        balanceMinutes: -effectiveExpectedMinutes,
        countsTowardTotals: true,
        status: 'absence',
        lunchDurationMinutes: null,
        isHoliday: false,
        isAbsence: true,
        hasAnyPunch: false,
      };
    }
    return {
      date: dateKey,
      schedule,
      rule,
      effectiveExpectedMinutes,
      workedMinutes: 0,
      balanceMinutes: null,
      countsTowardTotals: false,
      status: 'empty',
      lunchDurationMinutes: null,
      isHoliday: false,
      isAbsence: false,
      hasAnyPunch: false,
    };
  }

  // 2-punch mode (Sábado de Plantão)
  if (rule.punchMode === 2) {
    if (entry !== null && exit !== null) {
      if (exit < entry) {
        return {
          date: dateKey,
          schedule,
          rule,
          effectiveExpectedMinutes,
          workedMinutes: 0,
          balanceMinutes: null,
          countsTowardTotals: false,
          status: 'error',
          errorMessage: 'Saída anterior à entrada',
          lunchDurationMinutes: null,
          isHoliday,
          isAbsence: false,
          hasAnyPunch: true,
        };
      }
      const workedMinutes = exit - entry;
      return {
        date: dateKey,
        schedule,
        rule,
        effectiveExpectedMinutes,
        workedMinutes,
        balanceMinutes: workedMinutes - effectiveExpectedMinutes,
        countsTowardTotals: true,
        status: 'complete',
        lunchDurationMinutes: null,
        isHoliday,
        isAbsence: false,
        hasAnyPunch: true,
      };
    }

    if (entry !== null && exit === null) {
      return {
        date: dateKey,
        schedule,
        rule,
        effectiveExpectedMinutes,
        workedMinutes: 0,
        balanceMinutes: null,
        countsTowardTotals: false,
        status: 'in_progress',
        errorMessage:
          dateKey < todayKey ? 'Batida incompleta (falta Saída)' : undefined,
        lunchDurationMinutes: null,
        isHoliday,
        isAbsence: false,
        hasAnyPunch: true,
      };
    }

    return {
      date: dateKey,
      schedule,
      rule,
      effectiveExpectedMinutes,
      workedMinutes: 0,
      balanceMinutes: null,
      countsTowardTotals: false,
      status: 'error',
      errorMessage: 'Preencha o horário de Entrada',
      lunchDurationMinutes: null,
      isHoliday,
      isAbsence: false,
      hasAnyPunch: true,
    };
  }

  // 4-punch mode (Normal Mon-Fri, Plantão Mon-Thu, and all Days Off)
  // Validate strict chronological order across all filled fields
  const sequence: Array<{ field: PunchField; min: number }> = [];
  if (entry !== null) sequence.push({ field: 'entry', min: entry });
  if (lunchOut !== null) sequence.push({ field: 'lunchOut', min: lunchOut });
  if (lunchIn !== null) sequence.push({ field: 'lunchIn', min: lunchIn });
  if (exit !== null) sequence.push({ field: 'exit', min: exit });

  for (let i = 1; i < sequence.length; i++) {
    if (sequence[i].min < sequence[i - 1].min) {
      return {
        date: dateKey,
        schedule,
        rule,
        effectiveExpectedMinutes,
        workedMinutes: 0,
        balanceMinutes: null,
        countsTowardTotals: false,
        status: 'error',
        errorMessage: `${PUNCH_FIELD_LABELS[sequence[i].field]} anterior à ${PUNCH_FIELD_LABELS[sequence[i - 1].field]}`,
        lunchDurationMinutes: null,
        isHoliday,
        isAbsence: false,
        hasAnyPunch: true,
      };
    }
  }

  // Full 4 punches
  if (entry !== null && lunchOut !== null && lunchIn !== null && exit !== null) {
    const workedMinutes = lunchOut - entry + (exit - lunchIn);
    const lunchDurationMinutes = lunchIn - lunchOut;
    return {
      date: dateKey,
      schedule,
      rule,
      effectiveExpectedMinutes,
      workedMinutes,
      balanceMinutes: workedMinutes - effectiveExpectedMinutes,
      countsTowardTotals: true,
      status: 'complete',
      lunchDurationMinutes,
      isHoliday,
      isAbsence: false,
      hasAnyPunch: true,
    };
  }

  // Direct 2 punches (Entry + Exit without lunch, e.g., overtime on a day off or direct shift)
  if (entry !== null && exit !== null && lunchOut === null && lunchIn === null) {
    const workedMinutes = exit - entry;
    return {
      date: dateKey,
      schedule,
      rule,
      effectiveExpectedMinutes,
      workedMinutes,
      balanceMinutes: workedMinutes - effectiveExpectedMinutes,
      countsTowardTotals: true,
      status: 'complete',
      lunchDurationMinutes: null,
      isHoliday,
      isAbsence: false,
      hasAnyPunch: true,
    };
  }

  // Only morning shift closed (Entry + LunchOut)
  if (entry !== null && lunchOut !== null && lunchIn === null && exit === null) {
    const workedMinutes = lunchOut - entry;
    // Today on a workday: still on lunch break, wait for afternoon before settling deficit
    if (dateKey === todayKey && effectiveExpectedMinutes > 0) {
      return {
        date: dateKey,
        schedule,
        rule,
        effectiveExpectedMinutes,
        workedMinutes,
        balanceMinutes: null,
        countsTowardTotals: false,
        status: 'in_progress',
        lunchDurationMinutes: null,
        isHoliday,
        isAbsence: false,
        hasAnyPunch: true,
      };
    }
    // Past day or day off / holiday: morning pair is a closed worked shift
    return {
      date: dateKey,
      schedule,
      rule,
      effectiveExpectedMinutes,
      workedMinutes,
      balanceMinutes: workedMinutes - effectiveExpectedMinutes,
      countsTowardTotals: true,
      status: 'complete',
      lunchDurationMinutes: null,
      isHoliday,
      isAbsence: false,
      hasAnyPunch: true,
    };
  }

  // Only afternoon shift closed (LunchIn + Exit)
  if (entry === null && lunchOut === null && lunchIn !== null && exit !== null) {
    const workedMinutes = exit - lunchIn;
    return {
      date: dateKey,
      schedule,
      rule,
      effectiveExpectedMinutes,
      workedMinutes,
      balanceMinutes: workedMinutes - effectiveExpectedMinutes,
      countsTowardTotals: true,
      status: 'complete',
      lunchDurationMinutes: null,
      isHoliday,
      isAbsence: false,
      hasAnyPunch: true,
    };
  }

  // Standard in-progress states: Entry only, OR Entry + LunchOut + LunchIn
  const isNormalInProgress =
    (entry !== null && lunchOut === null && lunchIn === null && exit === null) ||
    (entry !== null && lunchOut !== null && lunchIn !== null && exit === null);

  if (isNormalInProgress) {
    const partialWorked =
      entry !== null && lunchOut !== null ? lunchOut - entry : 0;
    const lunchDurationMinutes =
      lunchOut !== null && lunchIn !== null ? lunchIn - lunchOut : null;
    return {
      date: dateKey,
      schedule,
      rule,
      effectiveExpectedMinutes,
      workedMinutes: partialWorked,
      balanceMinutes: null,
      countsTowardTotals: false,
      status: 'in_progress',
      errorMessage:
        dateKey < todayKey ? 'Batida incompleta (falta Saída)' : undefined,
      lunchDurationMinutes,
      isHoliday,
      isAbsence: false,
      hasAnyPunch: true,
    };
  }

  // Unmatched combination (e.g., only LunchOut, only Exit, Entry+LunchIn without LunchOut)
  return {
    date: dateKey,
    schedule,
    rule,
    effectiveExpectedMinutes,
    workedMinutes: 0,
    balanceMinutes: null,
    countsTowardTotals: false,
    status: 'error',
    errorMessage: 'Preencha os pares de entrada e saída corretamente',
    lunchDurationMinutes: null,
    isHoliday,
    isAbsence: false,
    hasAnyPunch: true,
  };
}

/**
 * Calculates the dynamic exit time prediction for the current day
 * so the user knows the exact time to leave to close the day at 00:00.
 */
export function calculateExitPrediction(
  todayKey: string,
  record: DayRecord | undefined,
  weekSchedules: Record<string, ScheduleType>,
): ExitPrediction {
  const schedule = getScheduleForDate(todayKey, weekSchedules);
  const rule = getDayRule(todayKey, schedule);
  const dayCalc = calculateDay(todayKey, record, weekSchedules, todayKey);

  if (record?.isHoliday) {
    return {
      status: 'holiday',
      predictedExitMinutes: null,
      predictedExitLabel: null,
      suggestedLunchInLabel: null,
      remainingWorkMinutes: 0,
      usesDefaultLunch: false,
      defaultLunchMinutes: 0,
      message:
        'Dia marcado como Feriado / Abonado (meta 00:00). Horas trabalhadas somam como crédito.',
    };
  }

  if (rule.isDayOff) {
    return {
      status: 'day_off',
      predictedExitMinutes: null,
      predictedExitLabel: null,
      suggestedLunchInLabel: null,
      remainingWorkMinutes: 0,
      usesDefaultLunch: false,
      defaultLunchMinutes: 0,
      message:
        'Folga nesta escala (meta 00:00). Todas as horas trabalhadas hoje somam integralmente como crédito.',
    };
  }

  if (dayCalc.status === 'error') {
    return {
      status: 'error',
      predictedExitMinutes: null,
      predictedExitLabel: null,
      suggestedLunchInLabel: null,
      remainingWorkMinutes: null,
      usesDefaultLunch: false,
      defaultLunchMinutes: rule.defaultLunchMinutes,
      message: dayCalc.errorMessage ?? 'Verifique os horários preenchidos.',
    };
  }

  if (dayCalc.status === 'complete' && dayCalc.balanceMinutes !== null) {
    const bal = formatSignedMinutes(dayCalc.balanceMinutes);
    return {
      status: 'complete',
      predictedExitMinutes: null,
      predictedExitLabel: null,
      suggestedLunchInLabel: null,
      remainingWorkMinutes: 0,
      usesDefaultLunch: false,
      defaultLunchMinutes: rule.defaultLunchMinutes,
      message: `Expediente encerrado com saldo de ${bal} (${formatDuration(dayCalc.workedMinutes)} trabalhadas).`,
    };
  }

  const punches = record?.punches ?? {};
  const entry = parseTimeToMinutes(punches.entry);
  const lunchOut = parseTimeToMinutes(punches.lunchOut);
  const lunchIn = parseTimeToMinutes(punches.lunchIn);

  if (entry === null) {
    return {
      status: 'no_entry',
      predictedExitMinutes: null,
      predictedExitLabel: null,
      suggestedLunchInLabel: null,
      remainingWorkMinutes: rule.expectedMinutes,
      usesDefaultLunch: rule.punchMode === 4,
      defaultLunchMinutes: rule.defaultLunchMinutes,
      message: `Registre a Entrada para calcular o horário de saída (meta: ${formatDuration(rule.expectedMinutes)}).`,
    };
  }

  // 2-punch mode (Sábado de Plantão)
  if (rule.punchMode === 2) {
    const predicted = entry + rule.expectedMinutes;
    return {
      status: 'predicted',
      predictedExitMinutes: predicted,
      predictedExitLabel: formatMinutesToTime(predicted),
      suggestedLunchInLabel: null,
      remainingWorkMinutes: rule.expectedMinutes,
      usesDefaultLunch: false,
      defaultLunchMinutes: 0,
      message: `Turno único de ${formatDuration(rule.expectedMinutes)} sem intervalo de almoço.`,
    };
  }

  // 4-punch mode: Entry + LunchOut + LunchIn filled (exact actual lunch known!)
  if (lunchOut !== null && lunchIn !== null) {
    const morningWorked = lunchOut - entry;
    const actualLunch = lunchIn - lunchOut;
    const remaining = rule.expectedMinutes - morningWorked;

    if (remaining <= 0) {
      return {
        status: 'goal_met',
        predictedExitMinutes: lunchIn,
        predictedExitLabel: formatMinutesToTime(lunchIn),
        suggestedLunchInLabel: null,
        remainingWorkMinutes: 0,
        usesDefaultLunch: false,
        defaultLunchMinutes: rule.defaultLunchMinutes,
        message: `Meta de ${formatDuration(rule.expectedMinutes)} já atingida no 1º turno!`,
      };
    }

    const predicted = lunchIn + remaining;
    return {
      status: 'predicted',
      predictedExitMinutes: predicted,
      predictedExitLabel: formatMinutesToTime(predicted),
      suggestedLunchInLabel: null,
      remainingWorkMinutes: remaining,
      usesDefaultLunch: false,
      defaultLunchMinutes: rule.defaultLunchMinutes,
      message: `Faltam ${formatDuration(remaining)} após ${formatHoursShort(actualLunch)} de almoço real.`,
    };
  }

  // 4-punch mode: Entry + LunchOut filled (currently on lunch break)
  if (lunchOut !== null) {
    const morningWorked = lunchOut - entry;
    const remaining = Math.max(0, rule.expectedMinutes - morningWorked);
    const suggestedLunchIn = lunchOut + rule.defaultLunchMinutes;
    const predicted = suggestedLunchIn + remaining;
    return {
      status: remaining === 0 ? 'goal_met' : 'predicted',
      predictedExitMinutes: predicted,
      predictedExitLabel: formatMinutesToTime(predicted),
      suggestedLunchInLabel: formatMinutesToTime(suggestedLunchIn),
      remainingWorkMinutes: remaining,
      usesDefaultLunch: true,
      defaultLunchMinutes: rule.defaultLunchMinutes,
      message: `Retorno sugerido às ${formatMinutesToTime(suggestedLunchIn)} (intervalo padrão de ${formatHoursShort(rule.defaultLunchMinutes)}).`,
    };
  }

  // 4-punch mode: Only Entry filled
  const predicted = entry + rule.expectedMinutes + rule.defaultLunchMinutes;
  return {
    status: 'predicted',
    predictedExitMinutes: predicted,
    predictedExitLabel: formatMinutesToTime(predicted),
    suggestedLunchInLabel: null,
    remainingWorkMinutes: rule.expectedMinutes,
    usesDefaultLunch: true,
    defaultLunchMinutes: rule.defaultLunchMinutes,
    message: `Considerando intervalo padrão de ${formatHoursShort(rule.defaultLunchMinutes)} (${rule.label}).`,
  };
}

export function calculateWeekSummary(
  weekStartKey: string,
  state: AppState,
  todayKey: string,
): WeekSummary {
  const monday = getWeekStartKey(weekStartKey);
  const schedule = getScheduleForWeek(monday, state.weekSchedules);
  const dates = getWeekDates(monday);

  const days = dates.map((dateKey) =>
    calculateDay(dateKey, state.records[dateKey], state.weekSchedules, todayKey),
  );

  let workedMinutes = 0;
  let expectedMinutes = 0;
  let balanceMinutes = 0;
  let countedDays = 0;

  for (const day of days) {
    workedMinutes += day.workedMinutes;
    expectedMinutes += day.effectiveExpectedMinutes;
    if (day.countsTowardTotals && day.balanceMinutes !== null) {
      balanceMinutes += day.balanceMinutes;
      countedDays += 1;
    }
  }

  return {
    weekStartKey: monday,
    schedule,
    days,
    workedMinutes,
    expectedMinutes,
    balanceMinutes,
    countedDays,
  };
}

export function calculateMonthSummary(
  monthKey: string,
  state: AppState,
  todayKey: string,
): MonthSummary {
  const dates = getMonthDates(monthKey);
  const weekBuckets = new Map<string, MonthWeekBreakdown>();

  let workedMinutes = 0;
  let expectedMinutes = 0;
  let balanceMinutes = 0;
  let countedDays = 0;

  for (const dateKey of dates) {
    const weekStartKey = getWeekStartKey(dateKey);
    const schedule = getScheduleForWeek(weekStartKey, state.weekSchedules);
    const day = calculateDay(
      dateKey,
      state.records[dateKey],
      state.weekSchedules,
      todayKey,
    );

    let bucket = weekBuckets.get(weekStartKey);
    if (!bucket) {
      bucket = {
        weekStartKey,
        schedule,
        datesInMonth: [],
        workedMinutes: 0,
        expectedMinutes: 0,
        balanceMinutes: 0,
        countedDays: 0,
      };
      weekBuckets.set(weekStartKey, bucket);
    }

    bucket.datesInMonth.push(dateKey);
    bucket.workedMinutes += day.workedMinutes;
    bucket.expectedMinutes += day.effectiveExpectedMinutes;
    workedMinutes += day.workedMinutes;
    expectedMinutes += day.effectiveExpectedMinutes;

    if (day.countsTowardTotals && day.balanceMinutes !== null) {
      bucket.balanceMinutes += day.balanceMinutes;
      bucket.countedDays += 1;
      balanceMinutes += day.balanceMinutes;
      countedDays += 1;
    }
  }

  return {
    monthKey,
    workedMinutes,
    expectedMinutes,
    balanceMinutes,
    countedDays,
    weeks: Array.from(weekBuckets.values()),
  };
}

/**
 * Total accumulated bank balance across ALL recorded days + Initial Balance.
 */
export function calculateTotalBankBalance(
  state: AppState,
  todayKey: string,
): TotalBankSummary {
  let recordedBalanceMinutes = 0;
  let countedDays = 0;

  for (const [dateKey, record] of Object.entries(state.records)) {
    const day = calculateDay(dateKey, record, state.weekSchedules, todayKey);
    if (day.countsTowardTotals && day.balanceMinutes !== null) {
      recordedBalanceMinutes += day.balanceMinutes;
      countedDays += 1;
    }
  }

  return {
    initialBalanceMinutes: state.initialBalanceMinutes,
    recordedBalanceMinutes,
    totalBalanceMinutes: state.initialBalanceMinutes + recordedBalanceMinutes,
    countedDays,
  };
}
