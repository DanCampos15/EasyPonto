import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import type { DayPunches, DayRecord, ScheduleType, ThemeMode } from '../src/shared/types/ponto.ts';
import { createBackupPayload, parseAndValidateBackup } from '../src/shared/utils/backup.ts';
import { getTodayKey, isValidDateKey } from '../src/shared/utils/dateUtils.ts';
import { isValidHHmm } from '../src/shared/utils/timeUtils.ts';
import type { PontoDatabase } from './db.ts';

function sanitizePunchValue(value: unknown): { ok: true; value?: string } | { ok: false } {
  if (value === undefined || value === null || value === '') {
    return { ok: true, value: undefined };
  }
  if (typeof value !== 'string') return { ok: false };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, value: undefined };
  if (!isValidHHmm(trimmed)) return { ok: false };
  return { ok: true, value: trimmed };
}

export function createApp(
  db: PontoDatabase,
  options?: { staticDir?: string },
): Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      engine: 'sqlite',
      dbPath: db.getDbPath(),
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/state', (_req, res) => {
    res.json(db.getFullState());
  });

  app.put('/api/records/:date', (req, res) => {
    const dateParam = String(req.params.date ?? '');
    if (!isValidDateKey(dateParam)) {
      res.status(400).json({ error: `Data inválida: "${dateParam}". Use YYYY-MM-DD.` });
      return;
    }

    const body = req.body ?? {};
    const punchesIn = typeof body.punches === 'object' && body.punches !== null ? body.punches : {};

    const entry = sanitizePunchValue(punchesIn.entry);
    const lunchOut = sanitizePunchValue(punchesIn.lunchOut);
    const lunchIn = sanitizePunchValue(punchesIn.lunchIn);
    const exit = sanitizePunchValue(punchesIn.exit);

    if (!entry.ok || !lunchOut.ok || !lunchIn.ok || !exit.ok) {
      res.status(400).json({
        error: 'Um ou mais horários estão em formato inválido. Use 24h (HH:mm).',
      });
      return;
    }

    const punches: DayPunches = {};
    if (entry.value) punches.entry = entry.value;
    if (lunchOut.value) punches.lunchOut = lunchOut.value;
    if (lunchIn.value) punches.lunchIn = lunchIn.value;
    if (exit.value) punches.exit = exit.value;

    const isHoliday = Boolean(body.isHoliday);
    const isAbsence = !isHoliday && Boolean(body.isAbsence);
    const note =
      typeof body.note === 'string' && body.note.trim()
        ? body.note.trim().slice(0, 200)
        : undefined;

    const payload: DayRecord = {
      date: dateParam,
      punches,
      isHoliday,
      isAbsence,
      ...(note ? { note } : {}),
    };

    const saved = db.upsertDayRecord(payload);
    res.json({ date: dateParam, record: saved });
  });

  app.delete('/api/records/:date', (req, res) => {
    const dateParam = String(req.params.date ?? '');
    if (!isValidDateKey(dateParam)) {
      res.status(400).json({ error: `Data inválida: "${dateParam}".` });
      return;
    }
    db.deleteDayRecord(dateParam);
    res.json({ ok: true, date: dateParam });
  });

  app.put('/api/week-schedules/:weekStart', (req, res) => {
    const weekStartParam = String(req.params.weekStart ?? '');
    if (!isValidDateKey(weekStartParam)) {
      res.status(400).json({ error: `Data de semana inválida: "${weekStartParam}".` });
      return;
    }

    const schedule = req.body?.schedule;
    if (schedule !== 'normal' && schedule !== 'plantao') {
      res.status(400).json({
        error: 'Tipo de escala inválido. Valores permitidos: "normal" ou "plantao".',
      });
      return;
    }

    const normalizedMonday = db.setWeekSchedule(weekStartParam, schedule as ScheduleType);
    res.json({ weekStart: normalizedMonday, schedule });
  });

  app.put('/api/settings', (req, res) => {
    const body = req.body ?? {};
    const patch: { initialBalanceMinutes?: number; theme?: ThemeMode } = {};

    if (body.initialBalanceMinutes !== undefined) {
      if (
        typeof body.initialBalanceMinutes !== 'number' ||
        !Number.isFinite(body.initialBalanceMinutes) ||
        !Number.isInteger(body.initialBalanceMinutes)
      ) {
        res.status(400).json({
          error: 'Saldo inicial deve ser um número inteiro de minutos.',
        });
        return;
      }
      patch.initialBalanceMinutes = body.initialBalanceMinutes;
    }

    if (body.theme !== undefined) {
      if (body.theme !== 'light' && body.theme !== 'dark') {
        res.status(400).json({ error: 'Tema inválido. Use "light" ou "dark".' });
        return;
      }
      patch.theme = body.theme;
    }

    const updated = db.updateSettings(patch);
    res.json(updated);
  });

  app.get('/api/backup/export', (_req, res) => {
    const payload = createBackupPayload(db.getFullState());
    const filename = `easyponto-backup-${getTodayKey()}.json`;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(JSON.stringify(payload, null, 2));
  });

  app.post('/api/backup/import', (req, res) => {
    const validation = parseAndValidateBackup(req.body);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const state = db.replaceAllState(validation.state);
    res.json({
      ok: true,
      state,
      summary: validation.summary,
    });
  });

  app.post('/api/reset', (_req, res) => {
    const state = db.resetAll();
    res.json({ ok: true, state });
  });

  // Serve built frontend in production mode
  if (options?.staticDir && fs.existsSync(path.join(options.staticDir, 'index.html'))) {
    app.use(express.static(options.staticDir));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(options.staticDir!, 'index.html'));
    });
  }

  // Handle malformed JSON & unexpected errors cleanly
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Corpo JSON malformado na requisição.' });
      return;
    }
    console.error('[EasyPonto API Error]', err);
    res.status(500).json({ error: 'Erro interno ao processar a solicitação.' });
  });

  return app;
}
