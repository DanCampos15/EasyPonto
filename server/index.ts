import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { PontoDatabase } from './db.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '127.0.0.1';
const DB_PATH =
  process.env.EASYPONTO_DB_PATH || path.join(projectRoot, 'data', 'easyponto.db');
const STATIC_DIR = path.join(projectRoot, 'dist');

const db = new PontoDatabase(DB_PATH);
const app = createApp(db, { staticDir: STATIC_DIR });

const server = app.listen(PORT, HOST, () => {
  console.log(`[EasyPonto] API ativa em http://${HOST}:${PORT}`);
  console.log(`[EasyPonto] Banco SQLite local: ${db.getDbPath()}`);
});

function shutdown(signal: string): void {
  console.log(`\n[EasyPonto] Encerrando (${signal})...`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
