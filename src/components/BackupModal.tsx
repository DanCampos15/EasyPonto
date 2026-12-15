import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  parseAndValidateBackup,
  type BackupValidationResult,
} from '../shared/utils/backup.ts';
import { formatSignedMinutes } from '../shared/utils/timeUtils.ts';

interface BackupModalProps {
  open: boolean;
  dbPath: string;
  recordCount: number;
  onClose: () => void;
  onExport: () => Promise<void>;
  onImport: (payload: unknown) => Promise<boolean>;
  onResetAll: () => Promise<boolean>;
}

export function BackupModal({
  open,
  dbPath,
  recordCount,
  onClose,
  onExport,
  onImport,
  onResetAll,
}: BackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [rawImportPayload, setRawImportPayload] = useState<unknown>(null);
  const [validation, setValidation] = useState<BackupValidationResult | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSelectedFileName('');
    setRawImportPayload(null);
    setValidation(null);
    setConfirmReset(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);

    try {
      const text = await file.text();
      const parsedJson: unknown = JSON.parse(text);
      const check = parseAndValidateBackup(parsedJson);
      setValidation(check);
      setRawImportPayload(check.ok ? parsedJson : null);
    } catch {
      setValidation({
        ok: false,
        error: 'Não foi possível ler o arquivo. Certifique-se de que é um JSON válido.',
      });
      setRawImportPayload(null);
    }
  };

  const handleConfirmImport = async () => {
    if (!rawImportPayload) return;
    setBusy(true);
    const ok = await onImport(rawImportPayload);
    setBusy(false);
    if (ok) onClose();
  };

  const handleReset = async () => {
    setBusy(true);
    const ok = await onResetAll();
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Database className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2
                id="backup-modal-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                Banco de Dados Local &amp; Backup JSON
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Persistência automática em SQLite + portabilidade via JSON
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* SQLite Info */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Arquivo SQLite ativo
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                {recordCount} {recordCount === 1 ? 'dia salvo' : 'dias salvos'}
              </span>
            </div>
            <p className="font-mono-num mt-1 break-all text-[11px] text-slate-500 dark:text-slate-400">
              {dbPath}
            </p>
          </div>

          {/* Export */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Exportar Backup (JSON)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Baixa todas as batidas, escalas semanais e o saldo inicial.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onExport()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Exportar</span>
            </button>
          </div>

          {/* Import */}
          <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Importar Backup (JSON)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Substitui os dados atuais no SQLite de forma transacional.
                </p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={handleFileChange}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Escolher JSON</span>
              </button>
            </div>

            {validation && !validation.ok && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{validation.error}</span>
              </div>
            )}

            {validation && validation.ok && (
              <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 text-xs dark:border-emerald-500/30 dark:bg-emerald-950/30">
                <div className="flex items-start gap-2 text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">
                      Backup validado: {selectedFileName}
                    </p>
                    <p className="mt-0.5 opacity-90">
                      {validation.summary.recordCount} dia(s) ·{' '}
                      {validation.summary.weekScheduleCount} escala(s) · Saldo
                      inicial:{' '}
                      <strong className="font-mono-num">
                        {formatSignedMinutes(
                          validation.summary.initialBalanceMinutes,
                        )}
                      </strong>
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConfirmImport}
                  className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                >
                  {busy ? 'Restaurando...' : 'Confirmar e Restaurar no Banco'}
                </button>
              </div>
            )}
          </div>

          {/* Danger Zone: Reset */}
          <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4 dark:border-rose-500/25 dark:bg-rose-950/20">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold text-rose-700 dark:text-rose-300">
                  Zerar Banco de Dados Local
                </h3>
                <p className="mt-0.5 text-[11px] text-rose-600/80 dark:text-rose-400/80">
                  Remove todas as batidas, escalas e redefine o saldo inicial para 00:00.
                </p>
              </div>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-500/40 dark:bg-slate-900 dark:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Limpar tudo</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleReset}
                    className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                  >
                    Confirmar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
