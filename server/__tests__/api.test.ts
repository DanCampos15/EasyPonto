import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../app.ts';
import { PontoDatabase } from '../db.ts';

describe('Backend Express + SQLite Local API', () => {
  const openDbs: PontoDatabase[] = [];
  const tempDirs: string[] = [];

  afterEach(() => {
    while (openDbs.length > 0) {
      openDbs.pop()?.close();
    }
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      if (dir) fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  function setupMemoryApi() {
    const db = new PontoDatabase(':memory:');
    openDbs.push(db);
    return { db, app: createApp(db) };
  }

  it('retorna healthcheck e estado inicial limpo', async () => {
    const { app } = setupMemoryApi();

    const health = await request(app).get('/api/health').expect(200);
    expect(health.body.ok).toBe(true);
    expect(health.body.engine).toBe('sqlite');

    const state = await request(app).get('/api/state').expect(200);
    expect(state.body).toEqual({
      version: 1,
      initialBalanceMinutes: 0,
      weekSchedules: {},
      records: {},
      theme: 'light',
    });
  });

  it('cria, atualiza, valida e remove registros diários, escalas e configurações', async () => {
    const { app } = setupMemoryApi();

    // Rejeita horário inválido
    await request(app)
      .put('/api/records/2026-12-14')
      .send({ punches: { entry: '29:99' }, isHoliday: false })
      .expect(400);

    // Salva batidas válidas
    const saved = await request(app)
      .put('/api/records/2026-12-14')
      .send({
        punches: {
          entry: '08:00',
          lunchOut: '12:24',
          lunchIn: '14:00',
          exit: '18:15',
        },
        isHoliday: false,
        isAbsence: false,
      })
      .expect(200);
    expect(saved.body.record.punches.exit).toBe('18:15');

    // Alterna escala passando uma quarta-feira -> normaliza para segunda (2026-12-14)
    const sched = await request(app)
      .put('/api/week-schedules/2026-12-16')
      .send({ schedule: 'plantao' })
      .expect(200);
    expect(sched.body).toEqual({ weekStart: '2026-12-14', schedule: 'plantao' });

    // Atualiza saldo inicial negativo (-01:45 = -105) e tema escuro
    await request(app)
      .put('/api/settings')
      .send({ initialBalanceMinutes: -105, theme: 'dark' })
      .expect(200);

    const state = await request(app).get('/api/state').expect(200);
    expect(state.body.initialBalanceMinutes).toBe(-105);
    expect(state.body.theme).toBe('dark');
    expect(state.body.weekSchedules['2026-12-14']).toBe('plantao');
    expect(state.body.records['2026-12-14'].punches.entry).toBe('08:00');

    // Remove o registro
    await request(app).delete('/api/records/2026-12-14').expect(200);
    const afterDelete = await request(app).get('/api/state').expect(200);
    expect(afterDelete.body.records['2026-12-14']).toBeUndefined();
  });

  it('executa ciclo completo de Exportar -> Resetar -> Importar Backup JSON transacionalmente', async () => {
    const { app } = setupMemoryApi();

    await request(app)
      .put('/api/settings')
      .send({ initialBalanceMinutes: 750, theme: 'dark' })
      .expect(200);
    await request(app)
      .put('/api/week-schedules/2026-12-14')
      .send({ schedule: 'plantao' })
      .expect(200);
    await request(app)
      .put('/api/records/2026-12-19')
      .send({ punches: { entry: '08:00', exit: '12:00' }, isHoliday: false })
      .expect(200);

    // Exporta JSON
    const exported = await request(app).get('/api/backup/export').expect(200);
    expect(exported.headers['content-disposition']).toContain('easyponto-backup-');
    const backupJson = JSON.parse(exported.text);

    // Rejeita backup inválido sem apagar o banco
    await request(app)
      .post('/api/backup/import')
      .send({ data: { initialBalanceMinutes: 'invalido' } })
      .expect(400);
    const stillIntact = await request(app).get('/api/state').expect(200);
    expect(stillIntact.body.initialBalanceMinutes).toBe(750);

    // Reseta tudo
    await request(app).post('/api/reset').expect(200);
    const afterReset = await request(app).get('/api/state').expect(200);
    expect(afterReset.body.initialBalanceMinutes).toBe(0);
    expect(Object.keys(afterReset.body.records)).toHaveLength(0);

    // Importa o backup exportado
    const restored = await request(app)
      .post('/api/backup/import')
      .send(backupJson)
      .expect(200);
    expect(restored.body.ok).toBe(true);
    expect(restored.body.state.initialBalanceMinutes).toBe(750);
    expect(restored.body.state.weekSchedules['2026-12-14']).toBe('plantao');
    expect(restored.body.state.records['2026-12-19'].punches).toEqual({
      entry: '08:00',
      exit: '12:00',
    });
  });

  it('persiste dados de forma durável em arquivo SQLite real no disco', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'easyponto-test-'));
    tempDirs.push(tmpDir);
    const dbFile = path.join(tmpDir, 'easyponto.db');

    const db1 = new PontoDatabase(dbFile);
    db1.updateSettings({ initialBalanceMinutes: 315, theme: 'dark' });
    db1.setWeekSchedule('2026-12-14', 'plantao');
    db1.upsertDayRecord({
      date: '2026-12-15',
      punches: { entry: '07:30', lunchOut: '11:30', lunchIn: '12:30', exit: '18:00' },
      isHoliday: false,
      isAbsence: false,
    });
    db1.close();

    // Reabre o mesmo arquivo SQLite em uma nova instância
    const db2 = new PontoDatabase(dbFile);
    openDbs.push(db2);
    const state = db2.getFullState();

    expect(fs.existsSync(dbFile)).toBe(true);
    expect(state.initialBalanceMinutes).toBe(315);
    expect(state.theme).toBe('dark');
    expect(state.weekSchedules['2026-12-14']).toBe('plantao');
    expect(state.records['2026-12-15'].punches.exit).toBe('18:00');
  });
});
