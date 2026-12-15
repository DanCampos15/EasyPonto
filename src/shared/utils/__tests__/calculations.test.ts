import { describe, expect, it } from 'vitest';
import type { AppState, DayRecord, ScheduleType } from '../../types/ponto.ts';
import {
  createBackupPayload,
  DEFAULT_APP_STATE,
  parseAndValidateBackup,
} from '../backup.ts';
import {
  calculateDay,
  calculateExitPrediction,
  calculateMonthSummary,
  calculateTotalBankBalance,
  calculateWeekSummary,
  getNextPunchField,
} from '../calculations.ts';
import {
  getIsoDayOfWeek,
  getWeekDates,
  getWeekStartKey,
  isValidDateKey,
  shiftMonthKey,
} from '../dateUtils.ts';
import { getDayRule, WEEKLY_TARGET_MINUTES } from '../scheduleEngine.ts';
import {
  combineSignedMinutes,
  formatDuration,
  formatMinutesToTime,
  formatSignedMinutes,
  parseTimeToMinutes,
  splitSignedMinutes,
} from '../timeUtils.ts';

describe('timeUtils & dateUtils (sem bugs de fuso horário)', () => {
  it('converte e formata horas e saldos com sinal com exatidão', () => {
    expect(parseTimeToMinutes('08:24')).toBe(504);
    expect(parseTimeToMinutes('23:59')).toBe(1439);
    expect(parseTimeToMinutes('24:00')).toBeNull();
    expect(parseTimeToMinutes('12:60')).toBeNull();

    expect(formatDuration(504)).toBe('08:24');
    expect(formatDuration(2520)).toBe('42:00');
    expect(formatDuration(7245)).toBe('120:45');

    expect(formatSignedMinutes(0)).toBe('00:00');
    expect(formatSignedMinutes(15)).toBe('+00:15');
    expect(formatSignedMinutes(-10)).toBe('-00:10');
    expect(formatSignedMinutes(750)).toBe('+12:30');
    expect(formatSignedMinutes(-105)).toBe('-01:45');

    expect(formatMinutesToTime(1455)).toBe('00:15 (+1d)');
  });

  it('divide e combina saldo inicial positivo, negativo e > 24h', () => {
    expect(splitSignedMinutes(750)).toEqual({ sign: '+', hours: 12, minutes: 30 });
    expect(splitSignedMinutes(-105)).toEqual({ sign: '-', hours: 1, minutes: 45 });
    expect(combineSignedMinutes('+', 120, 45)).toBe(7245);
    expect(combineSignedMinutes('-', 1, 45)).toBe(-105);
    expect(combineSignedMinutes('-', 0, 0)).toBe(0);
  });

  it('valida datas locais e calcula semanas atravessando mês e ano corretamente', () => {
    expect(isValidDateKey('2026-12-15')).toBe(true);
    expect(isValidDateKey('2026-02-29')).toBe(false);
    expect(isValidDateKey('2024-02-29')).toBe(true);
    expect(isValidDateKey('2026-13-01')).toBe(false);

    // 2026-12-15 é Terça-feira (ISO 2); segunda da semana é 2026-12-14
    expect(getIsoDayOfWeek('2026-12-15')).toBe(2);
    expect(getWeekStartKey('2026-12-15')).toBe('2026-12-14');

    // Virada de ano: 2027-01-01 (Sexta) pertence à semana iniciada em 2026-12-28
    expect(getWeekStartKey('2027-01-01')).toBe('2026-12-28');
    expect(getWeekDates('2026-12-28')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);

    expect(shiftMonthKey('2026-12', 1)).toBe('2027-01');
    expect(shiftMonthKey('2026-01', -1)).toBe('2025-12');
  });
});

describe('scheduleEngine (Escalas Normal 5x2 e Plantão = 42h semanais)', () => {
  it('soma exatamente 42h00 na Escala Normal (5x2)', () => {
    const weekDates = getWeekDates('2026-12-14'); // Seg..Dom
    const rules = weekDates.map((d) => getDayRule(d, 'normal'));

    expect(rules.slice(0, 5).every((r) => r.expectedMinutes === 504)).toBe(true); // 08h24
    expect(rules.slice(0, 5).every((r) => r.defaultLunchMinutes === 96)).toBe(true); // 01h36
    expect(rules[5].isDayOff).toBe(true); // Sábado
    expect(rules[6].isDayOff).toBe(true); // Domingo

    const total = rules.reduce((sum, r) => sum + r.expectedMinutes, 0);
    expect(total).toBe(WEEKLY_TARGET_MINUTES); // 2520 min = 42h00
  });

  it('soma exatamente 42h00 na Escala de Plantão com Sábado de 2 batidas', () => {
    const weekDates = getWeekDates('2026-12-14'); // Seg..Dom
    const rules = weekDates.map((d) => getDayRule(d, 'plantao'));

    expect(rules.slice(0, 4).every((r) => r.expectedMinutes === 570)).toBe(true); // Seg-Qui 09h30
    expect(rules.slice(0, 4).every((r) => r.defaultLunchMinutes === 60)).toBe(true); // 01h00
    expect(rules[4].isDayOff).toBe(true); // Sexta Folga
    expect(rules[5].isDayOff).toBe(false); // Sábado Plantão
    expect(rules[5].punchMode).toBe(2);
    expect(rules[5].expectedMinutes).toBe(240); // 04h00
    expect(rules[6].isDayOff).toBe(true); // Domingo Folga

    const total = rules.reduce((sum, r) => sum + r.expectedMinutes, 0);
    expect(total).toBe(WEEKLY_TARGET_MINUTES); // 2520 min = 42h00
  });
});

describe('calculations (saldos, horas extras, feriados, previsão e saldo inicial)', () => {
  const today = '2026-12-15'; // Terça

  it('calcula saldo positivo, negativo e zerado na Escala Normal', () => {
    const schedules: Record<string, ScheduleType> = {};

    // Jornada exata 08:24 -> saldo 00:00
    const exactRec: DayRecord = {
      date: '2026-12-14',
      punches: { entry: '08:00', lunchOut: '12:24', lunchIn: '14:00', exit: '18:00' },
      isHoliday: false,
      isAbsence: false,
    };
    const exact = calculateDay('2026-12-14', exactRec, schedules, today);
    expect(exact.workedMinutes).toBe(504);
    expect(exact.balanceMinutes).toBe(0);

    // +00:15
    const posRec: DayRecord = {
      date: '2026-12-15',
      punches: { entry: '08:00', lunchOut: '12:24', lunchIn: '14:00', exit: '18:15' },
      isHoliday: false,
      isAbsence: false,
    };
    expect(calculateDay('2026-12-15', posRec, schedules, today).balanceMinutes).toBe(15);

    // -00:10
    const negRec: DayRecord = {
      date: '2026-12-14',
      punches: { entry: '08:10', lunchOut: '12:24', lunchIn: '14:00', exit: '18:00' },
      isHoliday: false,
      isAbsence: false,
    };
    expect(calculateDay('2026-12-14', negRec, schedules, today).balanceMinutes).toBe(-10);
  });

  it('adapta Sábado de Plantão para 2 batidas e próxima batida correta', () => {
    const schedules: Record<string, ScheduleType> = { '2026-12-14': 'plantao' };
    const satDate = '2026-12-19';

    expect(getNextPunchField(satDate, undefined, schedules)).toBe('entry');
    expect(
      getNextPunchField(
        satDate,
        { date: satDate, punches: { entry: '08:00' }, isHoliday: false, isAbsence: false },
        schedules,
      ),
    ).toBe('exit');

    const satCalc = calculateDay(
      satDate,
      {
        date: satDate,
        punches: { entry: '08:00', exit: '12:30' },
        isHoliday: false,
        isAbsence: false,
      },
      schedules,
      today,
    );
    expect(satCalc.workedMinutes).toBe(270);
    expect(satCalc.effectiveExpectedMinutes).toBe(240);
    expect(satCalc.balanceMinutes).toBe(30); // +00:30
  });

  it('contabiliza 100% como saldo positivo em Folgas e Feriados/Abonados', () => {
    const schedules: Record<string, ScheduleType> = { '2026-12-14': 'plantao' };

    // Sexta de Plantão é Folga: 2 batidas diretas 09:00-12:00 -> +03:00
    const friOvertime = calculateDay(
      '2026-12-18',
      {
        date: '2026-12-18',
        punches: { entry: '09:00', exit: '12:00' },
        isHoliday: false,
        isAbsence: false,
      },
      schedules,
      today,
    );
    expect(friOvertime.balanceMinutes).toBe(180);

    // Feriado sem trabalho -> 00:00 (não gera negativo)
    const holidayOff = calculateDay(
      '2026-12-14',
      { date: '2026-12-14', punches: {}, isHoliday: true, isAbsence: false },
      schedules,
      today,
    );
    expect(holidayOff.effectiveExpectedMinutes).toBe(0);
    expect(holidayOff.balanceMinutes).toBe(0);

    // Feriado com trabalho -> 100% positivo
    const holidayWork = calculateDay(
      '2026-12-14',
      {
        date: '2026-12-14',
        punches: { entry: '08:00', lunchOut: '12:00', lunchIn: '13:00', exit: '15:00' },
        isHoliday: true,
        isAbsence: false,
      },
      schedules,
      today,
    );
    expect(holidayWork.balanceMinutes).toBe(360); // +06:00
  });

  it('calcula Previsão de Saída corretamente em todos os cenários', () => {
    // 1) Normal: apenas Entrada 08:10 -> 08:10 + 08:24 + 01:36 = 18:10
    const pred1 = calculateExitPrediction(
      '2026-12-15',
      { date: '2026-12-15', punches: { entry: '08:10' }, isHoliday: false, isAbsence: false },
      {},
    );
    expect(pred1.status).toBe('predicted');
    expect(pred1.predictedExitLabel).toBe('18:10');
    expect(pred1.usesDefaultLunch).toBe(true);

    // 2) Normal: Entrada 08:00, Saída Almoço 12:30 (4h30), Retorno 13:30 (1h00 almoço) -> faltam 3h54 -> 17:24
    const pred2 = calculateExitPrediction(
      '2026-12-15',
      {
        date: '2026-12-15',
        punches: { entry: '08:00', lunchOut: '12:30', lunchIn: '13:30' },
        isHoliday: false,
        isAbsence: false,
      },
      {},
    );
    expect(pred2.status).toBe('predicted');
    expect(pred2.predictedExitLabel).toBe('17:24');
    expect(pred2.usesDefaultLunch).toBe(false);
    expect(pred2.remainingWorkMinutes).toBe(234);

    // 3) Plantão Seg-Qui: Entrada 07:45 -> 07:45 + 09:30 + 01:00 = 18:15
    const pred3 = calculateExitPrediction(
      '2026-12-15',
      { date: '2026-12-15', punches: { entry: '07:45' }, isHoliday: false, isAbsence: false },
      { '2026-12-14': 'plantao' },
    );
    expect(pred3.predictedExitLabel).toBe('18:15');

    // 4) Plantão Sábado (2 batidas): Entrada 08:15 -> 12:15
    const pred4 = calculateExitPrediction(
      '2026-12-19',
      { date: '2026-12-19', punches: { entry: '08:15' }, isHoliday: false, isAbsence: false },
      { '2026-12-14': 'plantao' },
    );
    expect(pred4.predictedExitLabel).toBe('12:15');
    expect(pred4.usesDefaultLunch).toBe(false);
  });

  it('soma Saldo Inicial apenas ao Banco Total sem distorcer Dia, Semana ou Mês', () => {
    const state: AppState = {
      ...DEFAULT_APP_STATE,
      initialBalanceMinutes: 750, // +12:30
      weekSchedules: {
        '2026-11-30': 'plantao', // Semana cruza Nov/Dez!
        '2026-12-14': 'normal',
      },
      records: {
        // Terça 2026-12-01 pertence à semana 2026-11-30 (Plantão -> meta 09:30 = 570 min)
        '2026-12-01': {
          date: '2026-12-01',
          punches: { entry: '07:30', lunchOut: '11:30', lunchIn: '12:30', exit: '18:30' }, // 10:00 -> +00:30
          isHoliday: false,
          isAbsence: false,
        },
        // Segunda 2026-12-14 (Normal -> meta 08:24 = 504 min)
        '2026-12-14': {
          date: '2026-12-14',
          punches: { entry: '08:00', lunchOut: '12:24', lunchIn: '14:00', exit: '17:50' }, // 08:14 -> -00:10
          isHoliday: false,
          isAbsence: false,
        },
        // Dia atual em aberto (não deve debitar a semana/mês/total prematuramente)
        '2026-12-15': {
          date: '2026-12-15',
          punches: { entry: '08:00' },
          isHoliday: false,
          isAbsence: false,
        },
      },
    };

    const week = calculateWeekSummary('2026-12-14', state, today);
    const month = calculateMonthSummary('2026-12', state, today);
    const total = calculateTotalBankBalance(state, today);

    expect(week.balanceMinutes).toBe(-10); // Apenas 14/12 (-00:10)
    expect(month.balanceMinutes).toBe(20); // +00:30 (01/12 Plantão) - 00:10 (14/12 Normal) = +00:20
    expect(total.recordedBalanceMinutes).toBe(20);
    expect(total.initialBalanceMinutes).toBe(750);
    expect(total.totalBalanceMinutes).toBe(770); // +12:30 + 00:20 = +12:50
  });

  it('detecta horários fora de ordem cronológica', () => {
    const calc = calculateDay(
      '2026-12-14',
      {
        date: '2026-12-14',
        punches: { entry: '09:00', lunchOut: '08:30', lunchIn: '13:00', exit: '18:00' },
        isHoliday: false,
        isAbsence: false,
      },
      {},
      today,
    );
    expect(calc.status).toBe('error');
    expect(calc.countsTowardTotals).toBe(false);
    expect(calc.errorMessage).toContain('Saída Almoço anterior');
  });
});

describe('backup JSON validation', () => {
  it('exporta e valida backup completo mantendo saldo inicial negativo e escalas', () => {
    const original: AppState = {
      version: 1,
      initialBalanceMinutes: -105,
      weekSchedules: { '2026-12-14': 'plantao' },
      records: {
        '2026-12-14': {
          date: '2026-12-14',
          punches: { entry: '07:30', lunchOut: '11:30', lunchIn: '12:30', exit: '18:00' },
          isHoliday: false,
          isAbsence: false,
        },
      },
      theme: 'dark',
    };

    const payload = createBackupPayload(original);
    const parsed = parseAndValidateBackup(JSON.stringify(payload));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state).toEqual(original);
      expect(parsed.summary.initialBalanceMinutes).toBe(-105);
      expect(parsed.summary.recordCount).toBe(1);
    }
  });

  it('rejeita JSON corrompido ou horário inválido', () => {
    expect(parseAndValidateBackup('{invalid').ok).toBe(false);
    expect(
      parseAndValidateBackup({
        initialBalanceMinutes: 0,
        records: {
          '2026-12-14': { punches: { entry: '25:99' }, isHoliday: false },
        },
      }).ok,
    ).toBe(false);
  });
});
