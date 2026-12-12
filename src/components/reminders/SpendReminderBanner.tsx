import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Pencil, Plus, X } from 'lucide-react';
import { usePockoStore } from '../../store/usePockoStore';
import { formatIDRCompact } from '../../utils/currency';

export const SpendReminderBanner: React.FC = () => {
  const activeReminder = usePockoStore((s) => s.activeReminder);
  const dismissActiveReminder = usePockoStore((s) => s.dismissActiveReminder);
  const openLunchReminder = usePockoStore((s) => s.openLunchReminder);
  const addSpend = usePockoStore((s) => s.addSpend);
  const openQuickAddWithDraft = usePockoStore((s) => s.openQuickAddWithDraft);
  const selectedDay = usePockoStore((s) => s.spendDateRange ? 'today' : s.selectedDay);
  const saving = usePockoStore((s) => s.moneySaving);
  const [error, setError] = useState('');

  if (!activeReminder) return null;

  const hh = String(activeReminder.hour).padStart(2, '0');
  const mm = String(activeReminder.minute).padStart(2, '0');
  const isLunchReminder = activeReminder.kind === 'saving_lunch';

  const handleOneTapLog = async () => {
    if (activeReminder.kind === 'saving_lunch') return;
    setError('');
    try {
      await addSpend({
        amount: activeReminder.quickAmount,
        merchant: activeReminder.quickMerchant,
        category: activeReminder.quickCategory,
        timeSlot: activeReminder.timeSlot,
        dayId: selectedDay,
        note: `Quick-logged from "${activeReminder.title}" reminder`,
      });
      dismissActiveReminder();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not log this spend.');
    }
  };

  const handleCustomLog = () => {
    if (activeReminder.kind === 'saving_lunch') return;
    openQuickAddWithDraft({
      amount: activeReminder.quickAmount,
      merchant: activeReminder.quickMerchant,
      category: activeReminder.quickCategory,
      timeSlot: activeReminder.timeSlot,
      dayId: selectedDay,
    });
  };

  return (
    <AnimatePresence>
      {activeReminder && (
        <div className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-50 flex justify-center px-3">
          <motion.div
            key={activeReminder.id}
            initial={{ y: -28, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -24, opacity: 0, scale: 0.96 }}
            transition={{ type: 'spring', damping: 24, stiffness: 300 }}
            role="status"
            aria-live="polite"
            className="pointer-events-auto w-full max-w-[420px] rounded-[24px] border border-zinc-900/10 bg-white/95 p-3.5 shadow-[0_20px_45px_-12px_rgba(24,24,27,0.25)] backdrop-blur-xl dark:border-white/15 dark:bg-[#16242F]/95 dark:shadow-[0_24px_50px_-14px_rgba(0,0,0,0.7)]"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-lg shadow-xs dark:bg-amber-500/20">
                <span>{activeReminder.emoji}</span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-md bg-amber-400 text-[9px] font-black text-zinc-900">
                      p
                    </span>
                    <span className="text-xs font-extrabold text-zinc-900 dark:text-white">
                      {activeReminder.title}
                    </span>
                    <span className="tabular-nums inline-flex items-center gap-0.5 text-[10px] font-semibold text-zinc-400">
                      <Bell className="h-2.5 w-2.5" />
                      {hh}:{mm}{isLunchReminder && ' WIB'}
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-label="Dismiss reminder"
                    onClick={() => {
                      setError('');
                      dismissActiveReminder();
                    }}
                    className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-white/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <p className="mt-1 text-xs font-medium leading-snug text-zinc-600 dark:text-zinc-300">
                  {activeReminder.message}
                </p>
                {error && <p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-300">{error}</p>}

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {isLunchReminder ? (
                    <button type="button" onClick={openLunchReminder}
                      className="cursor-pointer rounded-full bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700">
                      Buka Saving Bekal
                    </button>
                  ) : <>
                  <button
                    type="button"
                    onClick={handleOneTapLog}
                    disabled={saving}
                    className="tabular-nums inline-flex cursor-pointer items-center gap-1 rounded-full bg-gradient-to-r from-[#2563EB] to-[#3B82F6] px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition hover:brightness-105 active:scale-95"
                  >
                    <Plus className="h-3 w-3 stroke-[2.5]" />
                    <span>
                      {saving ? 'Menyimpan…' : `Catat ${activeReminder.quickMerchant} (${formatIDRCompact(activeReminder.quickAmount)})`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCustomLog}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-zinc-100 px-3 py-1.5 text-[11px] font-bold text-zinc-700 transition hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-200"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Isi nominal lain</span>
                  </button>
                  </>}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
