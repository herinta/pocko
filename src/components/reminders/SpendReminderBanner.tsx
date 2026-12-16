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
  const selectedDay = usePockoStore((s) => s.spendDateRange || s.selectedDay === 'week' ? 'today' : s.selectedDay);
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
            className="pocko-card glass-overlay pointer-events-auto w-full max-w-[420px] p-3.5"
          >
            <div className="flex items-start gap-3">
              <div className="icon-tile h-10 w-10 text-lg">
                <span>{activeReminder.emoji}</span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="solid-accent inline-flex h-4 w-4 items-center justify-center rounded-md text-[10px] font-bold">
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
                    className="icon-btn"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <p className="mt-1 text-xs font-medium leading-snug text-muted">
                  {activeReminder.message}
                </p>
                {error && <p role="alert" className="mt-1 text-xs text-rose-700 dark:text-rose-300">{error}</p>}

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {isLunchReminder ? (
                    <button type="button" onClick={openLunchReminder}
                      className="btn btn-sm">
                      Open Saving Lunch
                    </button>
                  ) : <>
                  <button
                    type="button"
                    onClick={handleOneTapLog}
                    disabled={saving}
                    className="btn btn-sm"
                  >
                    <Plus className="h-3 w-3 stroke-[2.5]" />
                    <span>
                      {saving ? 'Saving…' : `Log ${activeReminder.quickMerchant} (${formatIDRCompact(activeReminder.quickAmount)})`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCustomLog}
                    className="btn-secondary btn-sm"
                  >
                    <Pencil className="h-3 w-3" />
                    <span>Enter another amount</span>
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
