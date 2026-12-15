import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isValidHHmm } from '../shared/utils/timeUtils.ts';

interface TimeInput24hProps {
  value: string;
  placeholder?: string;
  ariaLabel: string;
  disabled?: boolean;
  hasError?: boolean;
  onChange: (value: string) => void;
}

/**
 * Normalizes quick keyboard input into strict 24h "HH:mm" when possible.
 * Examples: "830" -> "08:30", "0830" -> "08:30", "8:5" -> "08:05", "18:00" -> "18:00".
 */
function normalizeTimeDraft(draft: string): string | null {
  const trimmed = draft.trim();
  if (!trimmed) return '';

  if (isValidHHmm(trimmed)) return trimmed;

  const colonMatch = /^(\d{1,2}):(\d{1,2})$/.exec(trimmed);
  if (colonMatch) {
    const h = Number(colonMatch[1]);
    const m = Number(colonMatch[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
    return null;
  }

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 3) {
    const h = Number(digits.slice(0, 1));
    const m = Number(digits.slice(1, 3));
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
  }
  if (digits.length === 4) {
    const h = Number(digits.slice(0, 2));
    const m = Number(digits.slice(2, 4));
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
  }

  return null;
}

function formatWhileTyping(raw: string, prev: string): string {
  const cleaned = raw.replace(/[^\d:]/g, '');
  // Allow user to backspace freely
  if (cleaned.length < prev.length) {
    return cleaned.slice(0, 5);
  }
  if (cleaned.includes(':')) {
    const parts = cleaned.split(':');
    const hours = parts[0].slice(0, 2);
    const mins = (parts[1] ?? '').slice(0, 2);
    return `${hours}:${mins}`;
  }
  const digits = cleaned.slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}:${digits.slice(2)}`;
  }
  return digits;
}

export function TimeInput24h({
  value,
  placeholder = '--:--',
  ariaLabel,
  disabled = false,
  hasError = false,
  onChange,
}: TimeInput24hProps) {
  const [draft, setDraft] = useState(value);
  const [localInvalid, setLocalInvalid] = useState(false);

  useEffect(() => {
    setDraft(value);
    setLocalInvalid(false);
  }, [value]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatWhileTyping(e.target.value, draft);
    setDraft(formatted);
    setLocalInvalid(false);

    if (formatted === '') {
      if (value !== '') onChange('');
      return;
    }

    if (formatted.length === 5 && isValidHHmm(formatted)) {
      if (formatted !== value) onChange(formatted);
    }
  };

  const commitDraft = () => {
    const normalized = normalizeTimeDraft(draft);
    if (normalized === null) {
      setLocalInvalid(true);
      return;
    }
    setLocalInvalid(false);
    setDraft(normalized);
    if (normalized !== value) {
      onChange(normalized);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      commitDraft();
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      setDraft(value);
      setLocalInvalid(false);
      e.currentTarget.blur();
    }
  };

  const handleClear = () => {
    setDraft('');
    setLocalInvalid(false);
    if (value !== '') onChange('');
  };

  const showError = hasError || localInvalid;

  return (
    <div className="group relative inline-flex w-full items-center">
      <input
        type="text"
        inputMode="numeric"
        maxLength={5}
        value={draft}
        disabled={disabled}
        aria-label={ariaLabel}
        placeholder={placeholder}
        onChange={handleInputChange}
        onBlur={commitDraft}
        onKeyDown={handleKeyDown}
        className={[
          'font-mono-num w-full rounded-lg border px-2.5 py-1.5 text-center text-sm transition-all outline-none',
          'placeholder:text-slate-300 dark:placeholder:text-slate-600',
          draft ? 'pr-6 font-medium' : '',
          disabled
            ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-600'
            : showError
              ? 'border-rose-400 bg-rose-50/70 text-rose-700 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 dark:border-rose-500/70 dark:bg-rose-950/30 dark:text-rose-300'
              : draft
                ? 'border-slate-300 bg-white text-slate-900 hover:border-indigo-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-indigo-400'
                : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-200 dark:hover:border-slate-700 dark:focus:bg-slate-900',
        ].join(' ')}
      />
      {draft && !disabled && (
        <button
          type="button"
          tabIndex={-1}
          onClick={handleClear}
          title="Limpar horário"
          aria-label={`Limpar ${ariaLabel}`}
          className="absolute right-1.5 flex h-4 w-4 items-center justify-center rounded-full text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-slate-200 hover:text-slate-700 focus:opacity-100 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-slate-200"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
