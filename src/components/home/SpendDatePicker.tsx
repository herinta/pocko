import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { useJakartaToday, usePockoStore } from '../../store/usePockoStore';
import type { DayPresetId, DaySnapshot, SpendDateRange } from '../../types/pocko';
import { formatIDRCompact } from '../../utils/currency';
import { addCalendarDays } from '../../utils/expenseDate';

interface SpendDatePickerProps {
  snapshots: Record<DayPresetId, DaySnapshot>;
  desktop?: boolean;
}

const presets: DayPresetId[] = ['today', 'yesterday'];
const optionClass = 'flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition';
const selectedClass = 'bg-emerald-50 font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300';
const unselectedClass = 'font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/10';
const inputClass = 'mt-1 w-full rounded-lg border border-zinc-900/15 bg-transparent px-2 py-2 text-[16px] dark:border-white/20 dark:scheme-dark';

export function SpendDatePicker({ snapshots, desktop = false }: SpendDatePickerProps) {
  const panelId = useId();
  const selectedDay = usePockoStore((state) => state.selectedDay);
  const range = usePockoStore((state) => state.spendDateRange);
  const setSelectedDay = usePockoStore((state) => state.setSelectedDay);
  const setSpendDateRange = usePockoStore((state) => state.setSpendDateRange);
  const hasSyncError = usePockoStore((state) => Boolean(state.supabaseError));
  const hydrate = usePockoStore((state) => state.hydrateFromSupabase);
  const today = useJakartaToday();
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<SpendDateRange | null>(null);
  const [error, setError] = useState('');

  function close() {
    setOpen(false);
    setDraft(null);
    setError('');
  }

  useEffect(() => {
    if (!open) return;
    function dismissOutside(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) close();
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && open) {
      close();
      trigger.current?.focus();
    }
  }

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    try {
      setSpendDateRange(draft);
      close();
      trigger.current?.focus();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Periksa tanggal yang dipilih.');
    }
  }

  return (
    <div ref={container} className="relative z-40" onKeyDown={onKeyDown} onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
    }}>
      <button ref={trigger} type="button" aria-expanded={open} aria-controls={open ? panelId : undefined}
        onClick={() => open ? close() : setOpen(true)}
        className="flex cursor-pointer items-center gap-1 rounded-full bg-white/80 px-3 py-1.5 text-xs font-bold text-zinc-800 shadow-sm hover:bg-white dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/15">
        {range ? 'Rentang tanggal' : snapshots[selectedDay].label}
        <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 opacity-70" />
      </button>
      {open && (
        <div id={panelId} className={`absolute top-full mt-2 w-48 rounded-2xl border border-zinc-900/8 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-[#172530] ${desktop ? 'left-0' : 'left-1/2 -translate-x-1/2'}`}>
          {presets.map((preset) => (
            <button type="button" key={preset} aria-pressed={!range && selectedDay === preset}
              onClick={() => { setSelectedDay(preset); close(); trigger.current?.focus(); }}
              className={`${optionClass} ${!range && selectedDay === preset ? selectedClass : unselectedClass}`}>
              <span>{snapshots[preset].label}</span>
              <span className="tabular-nums text-[10px] opacity-70">{formatIDRCompact(snapshots[preset].spentToday)}</span>
            </button>
          ))}
          <button type="button" aria-expanded={Boolean(draft)} className={`${optionClass} ${range ? selectedClass : unselectedClass}`}
            onClick={() => {
              const day = selectedDay === 'yesterday' ? addCalendarDays(today, -1) : today;
              setDraft(draft ? null : range ?? { start: day, end: day });
              setError('');
            }}>
            Rentang tanggal
          </button>
          {draft && (
            <form onSubmit={apply} className="grid gap-2 border-t border-zinc-900/6 px-2 pt-2 pb-1 text-xs font-semibold dark:border-white/8">
              <label>
                Tanggal awal
                <input type="date" required max={draft.end || today} value={draft.start} className={inputClass}
                  onChange={(event) => { setDraft({ ...draft, start: event.target.value }); setError(''); }} />
              </label>
              <label>
                Tanggal akhir
                <input type="date" required min={draft.start} max={today} value={draft.end} className={inputClass}
                  onChange={(event) => { setDraft({ ...draft, end: event.target.value }); setError(''); }} />
              </label>
              {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
              <button type="submit" className="cursor-pointer rounded-full bg-blue-600 px-3 py-2 font-bold text-white hover:bg-blue-700">
                Terapkan
              </button>
            </form>
          )}
          {hasSyncError && !desktop && (
            <button type="button" onClick={() => { void hydrate(); close(); }}
              className="mt-1 w-full cursor-pointer rounded-xl px-3 py-1.5 text-left text-[10px] font-semibold text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-white/10">
              Coba sambungkan lagi
            </button>
          )}
        </div>
      )}
    </div>
  );
}
