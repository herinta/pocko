import React from 'react';
import { motion } from 'framer-motion';
import {
  Bell,
  MessageCircle,
  Moon,
  Plus,
  Sun,
} from 'lucide-react';
import { useDaySnapshots, useJakartaToday, usePockoStore } from '../../store/usePockoStore';
import { addCalendarDays, formatExpenseDate } from '../../utils/expenseDate';
import { TransactionHistory } from '../money/TransactionHistory';
import { PockoLogo } from '../shared/PockoLogo';
import { formatIDR } from '../../utils/currency';
import { HourlySpendChart } from './HourlySpendChart';
import { SpendDatePicker } from './SpendDatePicker';

interface HomeViewProps {
  embedded?: boolean;
}

export const HomeView: React.FC<HomeViewProps> = ({ embedded = false }) => {
  const darkMode = usePockoStore((s) => s.darkMode);
  const toggleDarkMode = usePockoStore((s) => s.toggleDarkMode);
  const selectedDay = usePockoStore((s) => s.selectedDay);
  const range = usePockoStore((s) => s.spendDateRange);
  const daySnapshots = useDaySnapshots();
  const reviewCount = usePockoStore((s) => s.reviewQueue.length);
  const setAiOpen = usePockoStore((s) => s.setAiOpen);
  const setQuickAddSpendOpen = usePockoStore((s) => s.setQuickAddSpendOpen);
  const setRemindersModalOpen = usePockoStore((s) => s.setRemindersModalOpen);
  const reminderCount = usePockoStore((s) => s.reminderRules.filter((r) => r.enabled).length);
  const today = useJakartaToday();
  const day = selectedDay === 'yesterday' ? addCalendarDays(today, -1) : today;
  const shownRange = range ?? { start: day, end: day };
  const snapshot = daySnapshots.custom ?? daySnapshots[selectedDay];
  const dateLabel = shownRange.start === shownRange.end
    ? formatExpenseDate(shownRange.start)
    : `${formatExpenseDate(shownRange.start)} – ${formatExpenseDate(shownRange.end)}`;

  return (
    <div className={embedded ? 'w-full' : 'mx-auto flex w-full max-w-[430px] flex-col px-4 pt-4 pb-28'}>
      {/* Mobile Header */}
      {!embedded && (
        <header className="relative z-20 flex items-center justify-between">
          <PockoLogo className="text-[22px]" />

          <SpendDatePicker snapshots={daySnapshots} />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Smart spend reminders"
              onClick={() => setRemindersModalOpen(true)}
              className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/80 text-zinc-800 shadow-sm backdrop-blur-md transition hover:bg-white active:scale-95 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/15"
            >
              <Bell className="h-4 w-4" />
              {reminderCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-amber-500" />
              )}
            </button>
            <button
              type="button"
              aria-label="Open AI financial assistant"
              onClick={() => setAiOpen(true)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/80 text-zinc-800 shadow-sm backdrop-blur-md transition hover:bg-white active:scale-95 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/15"
            >
              <MessageCircle className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Toggle dark mode"
              onClick={toggleDarkMode}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/80 text-zinc-800 shadow-sm backdrop-blur-md transition hover:bg-white active:scale-95 dark:bg-white/10 dark:text-amber-300 dark:hover:bg-white/15"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>
      )}

      {/* Hero Spent Today */}
      <div className={`relative z-10 flex flex-col items-center text-center ${embedded ? 'pt-1' : 'mt-6'}`}>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            {range ? `Pengeluaran · ${dateLabel}` : `Pengeluaran ${snapshot.label.toLowerCase()}`}
          </span>
        </div>

        <motion.div
          key={snapshot.spentToday}
          initial={{ opacity: 0.4, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="tabular-nums mt-0.5 text-[42px] font-extrabold leading-none tracking-tight text-zinc-900 sm:text-[46px] dark:text-white"
        >
          {formatIDR(snapshot.spentToday)}
        </motion.div>

      </div>

      {/* Main Daily Card */}
      <div className="pocko-card relative z-10 mt-5 rounded-[28px] p-4 sm:p-5">
        {/* 3-Column Metrics */}
        <div className="grid grid-cols-2 divide-x divide-zinc-900/6 dark:divide-white/8">
          <div className="flex flex-col items-center px-2 text-center">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              Spends
            </span>
            <span className="tabular-nums mt-0.5 text-lg font-extrabold text-zinc-900 dark:text-white">
              {snapshot.spendsCount}
            </span>
          </div>

          <div className="flex flex-col items-center px-2 text-center">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              To review
            </span>
            <span className="tabular-nums mt-0.5 text-lg font-extrabold text-zinc-900 dark:text-white">
              {reviewCount}
            </span>
          </div>
        </div>

        {snapshot.spendsCount > 0 && (
          <div className="mt-2"><HourlySpendChart data={snapshot.hourlyData} darkMode={darkMode} /></div>
        )}
      </div>

      <section aria-label="Riwayat pengeluaran" className="pocko-card relative z-10 mt-4 rounded-[28px] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">Riwayat pengeluaran</h2>
          <button type="button" onClick={() => setQuickAddSpendOpen(true)}
            className="flex cursor-pointer items-center gap-1 rounded-full bg-blue-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-700">
            <Plus aria-hidden="true" className="h-3.5 w-3.5 stroke-[2.5]" />
            Tambah pengeluaran
          </button>
        </div>
        <TransactionHistory key={`${shownRange.start}/${shownRange.end}`} expenseRange={shownRange} />
      </section>
    </div>
  );
};
