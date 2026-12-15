import { Minus, Plus, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  combineSignedMinutes,
  formatSignedMinutes,
  splitSignedMinutes,
} from '../shared/utils/timeUtils.ts';

interface InitialBalanceModalProps {
  open: boolean;
  currentMinutes: number;
  onClose: () => void;
  onSave: (minutes: number) => Promise<boolean>;
}

export function InitialBalanceModal({
  open,
  currentMinutes,
  onClose,
  onSave,
}: InitialBalanceModalProps) {
  const initial = splitSignedMinutes(currentMinutes);
  const [sign, setSign] = useState<'+' | '-'>(initial.sign);
  const [hoursStr, setHoursStr] = useState(String(initial.hours));
  const [minutesStr, setMinutesStr] = useState(
    String(initial.minutes).padStart(2, '0'),
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const parts = splitSignedMinutes(currentMinutes);
    setSign(parts.sign);
    setHoursStr(String(parts.hours));
    setMinutesStr(String(parts.minutes).padStart(2, '0'));
  }, [open, currentMinutes]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const parsedHours = Math.max(0, parseInt(hoursStr || '0', 10) || 0);
  const parsedMinutes = Math.min(
    59,
    Math.max(0, parseInt(minutesStr || '0', 10) || 0),
  );
  const previewMinutes = combineSignedMinutes(sign, parsedHours, parsedMinutes);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const ok = await onSave(previewMinutes);
    setSaving(false);
    if (ok) onClose();
  };

  const handleResetZero = () => {
    setSign('+');
    setHoursStr('0');
    setMinutesStr('00');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="initial-balance-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <SlidersHorizontal className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2
                id="initial-balance-title"
                className="text-base font-bold text-slate-900 dark:text-white"
              >
                Saldo Inicial do Banco de Horas
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Somado apenas ao Banco Total Acumulado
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Sign Selector */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Tipo de Saldo
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSign('+')}
                className={[
                  'inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition',
                  sign === '+'
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400',
                ].join(' ')}
              >
                <Plus className="h-4 w-4" />
                <span>Positivo (+)</span>
              </button>
              <button
                type="button"
                onClick={() => setSign('-')}
                className={[
                  'inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-sm font-semibold transition',
                  sign === '-'
                    ? 'border-rose-500 bg-rose-50 text-rose-700 dark:border-rose-500/60 dark:bg-rose-500/15 dark:text-rose-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400',
                ].join(' ')}
              >
                <Minus className="h-4 w-4" />
                <span>Negativo (-)</span>
              </button>
            </div>
          </div>

          {/* Hours & Minutes */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="initial-hours"
                className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Horas
              </label>
              <input
                id="initial-hours"
                type="number"
                min={0}
                max={9999}
                value={hoursStr}
                onChange={(e) => setHoursStr(e.target.value.replace(/\D/g, ''))}
                className="font-mono-num w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div>
              <label
                htmlFor="initial-minutes"
                className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Minutos (00–59)
              </label>
              <input
                id="initial-minutes"
                type="number"
                min={0}
                max={59}
                value={minutesStr}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 2);
                  const clamped = digits
                    ? String(Math.min(59, Number(digits)))
                    : '';
                  setMinutesStr(clamped);
                }}
                className="font-mono-num w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          </div>

          {/* Preview Box */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Valor a ser aplicado:
            </span>
            <span
              className={[
                'font-mono-num text-xl font-bold',
                previewMinutes > 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : previewMinutes < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-600 dark:text-slate-300',
              ].join(' ')}
            >
              {formatSignedMinutes(previewMinutes)}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Esse saldo fica salvo no SQLite local, entra no backup JSON e soma ao{' '}
            <strong>Banco Total Acumulado</strong> sem alterar o saldo isolado do
            dia, da semana ou do mês.
          </p>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={handleResetZero}
              className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              Zerar (00:00)
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Salvando...' : 'Salvar Saldo'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
