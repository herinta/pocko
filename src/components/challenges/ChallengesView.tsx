import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Coins,
  MoreHorizontal,
  Pencil,
  Plane,
  Plus,
  Repeat,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useJakartaToday, usePockoStore } from '../../store/usePockoStore';
import { LUNCH_SAVING_AMOUNT } from '../../data/lunchReminder';
import type { GoalContribution } from '../../types/pocko';
import { formatIDR } from '../../utils/currency';
import { AddMoneyModal } from './AddMoneyModal';

interface ChallengesViewProps {
  embedded?: boolean;
  mode?: 'both' | 'challenge' | 'goal';
}

const ContributionIcon: React.FC<{ iconKey: GoalContribution['iconKey'] }> = ({ iconKey }) => {
  switch (iconKey) {
    case 'coffee':
      return (
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
          <Coffee className="h-4 w-4" />
        </span>
      );
    case 'roundup':
      return (
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-yellow-100 text-yellow-700 dark:bg-yellow-500/20 dark:text-yellow-300">
          <Coins className="h-4 w-4" />
        </span>
      );
    case 'autosave':
      return (
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
          <Repeat className="h-4 w-4" />
        </span>
      );
    case 'deposit':
      return (
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
          <Sparkles className="h-4 w-4" />
        </span>
      );
  }
};

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  embedded = false,
  mode = 'both',
}) => {
  const mobileSection = usePockoStore((s) => s.challengeSection);
  const setMobileSection = usePockoStore((s) => s.setChallengeSection);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [goalSettingsOpen, setGoalSettingsOpen] = useState(false);
  const [goalSettingsError, setGoalSettingsError] = useState('');
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [habitError, setHabitError] = useState('');
  const [actionError, setActionError] = useState('');
  const habit = usePockoStore((s) => s.selectedSavingHabit);
  const setHabit = usePockoStore((s) => s.setSavingHabit);
  const [showAllContrib, setShowAllContrib] = useState(false);

  const coffeeChallenge = usePockoStore((s) => habit === 'coffee' ? s.coffeeChallenge : s.lunchChallenge);
  const recordSavingHabit = usePockoStore((s) => s.recordSavingHabit);
  const resetCoffeeChallenge = usePockoStore((s) => s.resetCoffeeChallenge);
  const updateHabitChallenge = usePockoStore((s) => s.updateHabitChallenge);
  const goalBucket = usePockoStore((s) => s.goalBucket);
  const updateGoalSettings = usePockoStore((s) => s.updateGoalSettings);
  const saving = usePockoStore((s) => s.moneySaving);
  const setActiveTab = usePockoStore((s) => s.setActiveTab);

  // Local editor states initialized when opening modals
  const [goalTitleInput, setGoalTitleInput] = useState(goalBucket.title);
  const [goalTargetInput, setGoalTargetInput] = useState(String(goalBucket.targetAmount));
  const [goalDateInput, setGoalDateInput] = useState(goalBucket.targetDate);
  const [goalAutoSaveInput, setGoalAutoSaveInput] = useState(String(goalBucket.autoSaveWeekly));
  const [goalRoundUpInput, setGoalRoundUpInput] = useState(goalBucket.roundUpEnabled);

  const [habitTitleInput, setHabitTitleInput] = useState(coffeeChallenge.title);
  const [habitSavingInput, setHabitSavingInput] = useState(String(coffeeChallenge.dailySaving));

  const openGoalSettings = () => {
    setGoalSettingsError('');
    setGoalTitleInput(goalBucket.title);
    setGoalTargetInput(goalBucket.title ? String(goalBucket.targetAmount) : '');
    setGoalDateInput(goalBucket.targetDate);
    setGoalAutoSaveInput(String(goalBucket.autoSaveWeekly));
    setGoalRoundUpInput(goalBucket.roundUpEnabled);
    setGoalSettingsOpen(true);
  };

  const openHabitModal = () => {
    setHabitError('');
    setHabitTitleInput(coffeeChallenge.title || (habit === 'lunch' ? 'Saving Bekal' : 'Saving Kopi'));
    setHabitSavingInput(String(coffeeChallenge.dailySaving));
    setHabitModalOpen(true);
  };

  const saveHabit = async (resetCycle = false) => {
    setHabitError('');
    try {
      await updateHabitChallenge({ title: habitTitleInput, dailySaving: Number(habitSavingInput), resetCycle, habit });
      setHabitModalOpen(false);
    } catch (error) {
      setHabitError(error instanceof Error ? error.message : 'Tantangan belum bisa disimpan.');
    }
  };

  const logHabit = async (completed: boolean) => {
    setActionError('');
    try {
      await recordSavingHabit(habit, completed);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Tantangan belum bisa dicatat.');
    }
  };

  const actedToday = coffeeChallenge.lastActionOn === useJakartaToday();
  const cycleComplete = coffeeChallenge.days.every((day) => day.status !== 'upcoming');
  const progressRatio = coffeeChallenge.days.filter((day) => day.status !== 'upcoming').length / coffeeChallenge.totalDays;
  const ringRadius = 56;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  const goalPct = Math.min(
    100,
    Math.round((goalBucket.savedAmount / goalBucket.targetAmount) * 100)
  );
  const visibleContributions = showAllContrib
    ? goalBucket.contributions
    : goalBucket.contributions.slice(0, 3);

  const showChallengeCard =
    mode === 'challenge' || (mode === 'both' && (embedded || mobileSection === 'challenge'));
  const showGoalCard =
    mode === 'goal' || (mode === 'both' && (embedded || mobileSection === 'goal'));

  return (
    <div
      className={
        embedded
          ? 'w-full'
          : 'mx-auto flex w-full max-w-[430px] flex-col px-4 pt-4 pb-28'
      }
    >
      {/* Mobile Header */}
      {!embedded && (
        <header className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Back"
            onClick={() => {
              if (mobileSection === 'goal') {
                setMobileSection('challenge');
              } else {
                setActiveTab('home');
              }
            }}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white text-zinc-800 shadow-xs dark:bg-white/10 dark:text-zinc-100"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <h2 className="text-base font-extrabold text-zinc-900 dark:text-white">
            {mobileSection === 'challenge' ? coffeeChallenge.title || 'Tantangan' : 'Target tabungan'}
          </h2>

          <button
            type="button"
            aria-label="Switch challenge or goal"
            onClick={() =>
              setMobileSection(mobileSection === 'challenge' ? 'goal' : 'challenge')
            }
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white text-zinc-800 shadow-xs dark:bg-white/10 dark:text-zinc-100"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </header>
      )}

      {/* Mobile Segmented Switcher between Coffee Challenge & Lisbon Goal */}
      {!embedded && (
        <div className="mx-auto mt-3.5 flex w-full max-w-[280px] rounded-full bg-zinc-200/70 p-1 dark:bg-white/8">
          <button
            type="button"
            onClick={() => setMobileSection('challenge')}
            className={`flex-1 cursor-pointer rounded-full py-1.5 text-xs font-bold transition ${
              mobileSection === 'challenge'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-[#1C2C38] dark:text-white'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            Tantangan
          </button>
          <button
            type="button"
            onClick={() => setMobileSection('goal')}
            className={`flex-1 cursor-pointer rounded-full py-1.5 text-xs font-bold transition ${
              mobileSection === 'goal'
                ? 'bg-white text-zinc-900 shadow-xs dark:bg-[#1C2C38] dark:text-white'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            Target tabungan
          </button>
        </div>
      )}

      {/* Habit Challenge Card */}
      {showChallengeCard && (
        <div className="mt-3 flex gap-1.5">
          {(['coffee', 'lunch'] as const).map((item) => (
            <button key={item} type="button" aria-pressed={item === habit} onClick={() => { setHabit(item); setActionError(''); }}
              className={`cursor-pointer rounded-full px-3 py-1.5 text-xs font-bold ${item === habit
                ? 'bg-amber-200 text-amber-950 dark:bg-amber-500/25 dark:text-amber-200' : 'bg-zinc-100 dark:bg-white/10'}`}>
              {item === 'coffee' ? 'Saving Kopi' : 'Saving Bekal'}
            </button>
          ))}
        </div>
      )}
      {showChallengeCard && !coffeeChallenge.title && (
        <div className="pocko-card mt-4 rounded-[24px] p-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-300">Belum ada tantangan.</p>
          <button type="button" onClick={openHabitModal} className="mt-2 cursor-pointer text-sm font-bold text-blue-600 dark:text-blue-300">Buat tantangan</button>
        </div>
      )}
      {showChallengeCard && coffeeChallenge.title && (
        <div className={embedded ? 'w-full' : 'mt-4'}>
          <div className="pocko-card flex flex-col items-center rounded-[30px] px-5 py-6 text-center">
            {embedded ? (
              <div className="mb-2 flex w-full items-center justify-between">
                <button
                  type="button"
                  onClick={openHabitModal}
                  className="inline-flex cursor-pointer items-center gap-1.5 text-sm font-extrabold text-zinc-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                >
                  <span>{coffeeChallenge.title}</span>
                  <Pencil className="h-3 w-3 opacity-55" />
                </button>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                  Day {coffeeChallenge.currentDay}/{coffeeChallenge.totalDays}
                </span>
              </div>
            ) : (
              <div className="mb-1 flex w-full justify-end">
                <button
                  type="button"
                  onClick={openHabitModal}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-bold text-zinc-600 dark:bg-white/8 dark:text-zinc-300"
                >
                  <Pencil className="h-3 w-3" />
                  Customize
                </button>
              </div>
            )}

            {/* Circular Progress Ring */}
            <div className="relative flex h-36 w-36 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 132 132">
                <circle
                  cx="66"
                  cy="66"
                  r={ringRadius}
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="none"
                  className="text-zinc-100 dark:text-white/10"
                />
                <motion.circle
                  cx="66"
                  cy="66"
                  r={ringRadius}
                  stroke="#F59E0B"
                  strokeWidth="8"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  animate={{ strokeDashoffset }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                />
              </svg>

              {/* Center Coffee Cup Illustration */}
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <svg className="h-12 w-12" viewBox="0 0 48 48" fill="none">
                  <path
                    d="M15 17 H33 L30.5 36 C30.3 37.5 29 38.5 27.5 38.5 H20.5 C19 38.5 17.7 37.5 17.5 36 L15 17 Z"
                    fill="#F5ECE1"
                    stroke="#D6C5B3"
                    strokeWidth="1.5"
                  />
                  <path d="M16 23 H32 L31.2 30 H16.8 L16 23 Z" fill="#F97362" />
                  <path
                    d="M13 17 C13 14.5 15.5 13 24 13 C32.5 13 35 14.5 35 17 H13 Z"
                    fill="#FFFFFF"
                    stroke="#E5E7EB"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M21 9 C21 7.5 22.5 7 22 5.5 M26 9 C26 7.5 27.5 7 27 5.5"
                    stroke="#D97706"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
                <span className="tabular-nums mt-0.5 text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                  Day {coffeeChallenge.currentDay} | {coffeeChallenge.totalDays}
                </span>
              </div>
            </div>

            {/* Kept so far */}
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="tabular-nums text-xl font-extrabold text-[#15803D] dark:text-emerald-400">
                {formatIDR(coffeeChallenge.keptSoFar)}
              </span>
              <span className="text-sm font-semibold text-zinc-600 dark:text-zinc-300">
                kept so far
              </span>
            </div>

            {/* 7-day Streak Pills */}
            <div className="mt-5 grid w-full grid-cols-7 gap-1.5">
              {coffeeChallenge.days.map((d) => (
                <div key={d.dayLabel} className="flex flex-col items-center gap-1.5">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                      d.status === 'done'
                        ? 'bg-amber-400 text-white shadow-xs'
                        : d.status === 'missed'
                          ? 'bg-rose-100 text-rose-500 dark:bg-rose-500/20 dark:text-rose-300'
                          : 'border border-dashed border-zinc-300 bg-zinc-50 text-zinc-400 dark:border-white/15 dark:bg-white/5'
                    }`}
                  >
                    {d.status === 'done' && <Check className="h-4 w-4 stroke-[2.8]" />}
                    {d.status === 'missed' && <X className="h-3.5 w-3.5 stroke-[2.6]" />}
                  </div>
                  <span className="text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
                    {d.dayLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Insight Box */}
          <div className="mt-3.5 flex items-start gap-2.5 rounded-2xl bg-[#FDF6E7] px-4 py-3 dark:bg-[#222B24]">
            <Coffee className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
            <p className="text-xs font-medium leading-relaxed text-zinc-700 dark:text-zinc-200">
              {coffeeChallenge.insight}
            </p>
          </div>

          {/* Challenge Action Buttons */}
          <div className="mt-4 flex flex-col gap-2">
            {!actedToday && !cycleComplete ? (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void logHabit(true)}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-900 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-zinc-800 active:scale-[0.985] dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
                >
                  <Coffee className="h-4 w-4" />
                  <span>{habit === 'lunch' ? 'Aku bawa bekal hari ini' : 'Aku bikin kopi sendiri'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void logHabit(false)}
                  className="w-full cursor-pointer rounded-full py-2.5 text-xs font-bold text-zinc-500 transition hover:bg-zinc-200/60 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-white/8"
                >
                  Skip today
                </button>
              </>
            ) : (
              <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 dark:bg-emerald-500/15">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  {cycleComplete ? 'Siklus selesai.' : 'Tantangan hari ini sudah dicatat.'}
                </span>
                <button
                  type="button"
                  onClick={() => resetCoffeeChallenge(habit)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-zinc-700 shadow-xs dark:bg-white/10 dark:text-zinc-200"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset week
                </button>
              </div>
            )}
            {actionError && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">{actionError}</p>}
          </div>

          {/* Mobile Quick Jump to Lisbon Goal */}
          {!embedded && goalBucket.title && (
            <button
              type="button"
              onClick={() => setMobileSection('goal')}
              className="pocko-card mt-4 flex w-full cursor-pointer items-center justify-between rounded-2xl px-4 py-3 text-left transition hover:scale-[1.01]"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
                  <Plane className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-bold text-zinc-900 dark:text-white">
                    {goalBucket.title}
                  </div>
                  <div className="tabular-nums text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatIDR(goalBucket.savedAmount)} of {formatIDR(goalBucket.targetAmount)} · {goalBucket.status}
                  </div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-zinc-400" />
            </button>
          )}
        </div>
      )}

      {/* Goal Bucket Detail Card (Lisbon in July) */}
      {showGoalCard && !goalBucket.title && (
        <div className="pocko-card mt-4 rounded-[24px] p-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-300">Belum ada target tabungan.</p>
          <button type="button" onClick={openGoalSettings} className="mt-2 cursor-pointer text-sm font-bold text-blue-600 dark:text-blue-300">Buat target</button>
        </div>
      )}
      {showGoalCard && goalBucket.title && (
        <div className={embedded ? 'w-full' : 'mt-4'}>
          <div className="pocko-card flex flex-col rounded-[30px] p-5">
            {/* Airplane Hero */}
            <div className="flex flex-col items-center text-center">
              <div className="flex h-16 w-24 items-center justify-center rounded-2xl bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300">
                <Plane className="h-9 w-9 -rotate-12 stroke-[1.8]" />
              </div>

              <h3 className="mt-3 text-[22px] font-extrabold tracking-tight text-zinc-900 dark:text-white">
                {goalBucket.title}
              </h3>
              <p className="tabular-nums mt-0.5 text-sm font-semibold text-zinc-500 dark:text-zinc-400">
                {formatIDR(goalBucket.savedAmount)} of {formatIDR(goalBucket.targetAmount)}
              </p>

              {/* Progress Bar */}
              <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-white/10">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${goalPct}%` }}
                  transition={{ duration: 0.55, ease: 'easeOut' }}
                  className="h-full rounded-full bg-gradient-to-r from-[#2563EB] via-[#4F46E5] to-[#7C3AED]"
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                <span className="rounded-full bg-[#E2F5EA] px-2.5 py-0.5 text-[11px] font-bold text-[#15803D] dark:bg-emerald-500/20 dark:text-emerald-300">
                  {goalBucket.status}
                </span>
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {goalBucket.paceNote}
                </span>
              </div>
            </div>

            {/* Recent Contributions */}
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between">
                <h4 className="text-xs font-extrabold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                  Recent
                </h4>
                {goalBucket.contributions.length > 3 && (
                  <button
                    type="button"
                    onClick={() => setShowAllContrib((v) => !v)}
                    className="cursor-pointer text-xs font-bold text-blue-600 dark:text-blue-400"
                  >
                    {showAllContrib ? 'Show less' : 'See all'}
                  </button>
                )}
              </div>

              <div className="divide-y divide-zinc-900/6 dark:divide-white/8">
                {visibleContributions.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3">
                      <ContributionIcon iconKey={item.iconKey} />
                      <div>
                        <div className="text-xs font-bold text-zinc-900 dark:text-white">
                          {item.source}
                        </div>
                        <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                          {item.subtitle}
                        </div>
                      </div>
                    </div>
                    <span className="tabular-nums text-xs font-extrabold text-[#15803D] dark:text-emerald-400">
                      +{formatIDR(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* + Add Money Row */}
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setAddModalOpen(true)}
                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#3B82F6] py-3.5 text-sm font-bold text-white shadow-[0_12px_26px_-8px_rgba(37,99,235,0.5)] transition hover:brightness-105 active:scale-[0.985]"
              >
                <Plus className="h-4 w-4 stroke-[2.5]" />
                <span>Add money</span>
              </button>
              <button
                type="button"
                aria-label="Goal settings"
                onClick={openGoalSettings}
                className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-700 transition hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-200"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <AddMoneyModal open={addModalOpen} onClose={() => setAddModalOpen(false)} />

      {/* Goal & Contribution Settings Modal */}
      <AnimatePresence>
        {goalSettingsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-xs sm:items-center"
            onClick={() => { if (!saving) setGoalSettingsOpen(false); }}
          >
            <motion.form
              initial={{ y: 24, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 16, opacity: 0, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={async (e) => {
                e.preventDefault();
                setGoalSettingsError('');
                try {
                  await updateGoalSettings({
                    title: goalTitleInput,
                    targetAmount: Number(goalTargetInput),
                    targetDate: goalDateInput,
                    autoSaveWeekly: Number(goalAutoSaveInput),
                    roundUpEnabled: goalRoundUpInput,
                  });
                  setGoalSettingsOpen(false);
                } catch (error) {
                  setGoalSettingsError(error instanceof Error ? error.message : 'Could not save goal settings.');
                }
              }}
              className="pocko-card w-full max-w-sm rounded-[28px] p-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                  Goal & Auto-save Settings
                </h3>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setGoalSettingsOpen(false)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-white/10 dark:text-zinc-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-zinc-500">Nama Goal</label>
                  <input
                    type="text"
                    value={goalTitleInput}
                    onChange={(e) => setGoalTitleInput(e.target.value)}
                    className="mt-1 w-full rounded-2xl bg-zinc-50 px-3.5 py-2 text-sm font-bold text-zinc-900 outline-none dark:bg-white/5 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-bold text-zinc-500">Target (Rp)</label>
                    <input
                      type="number"
                      min="100000"
                      step="100000"
                      value={goalTargetInput}
                      onChange={(e) => setGoalTargetInput(e.target.value)}
                      className="tabular-nums mt-1 w-full rounded-2xl bg-zinc-50 px-3.5 py-2 text-sm font-bold text-zinc-900 outline-none dark:bg-white/5 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-zinc-500">Target Date</label>
                    <input
                      type="text"
                      value={goalDateInput}
                      onChange={(e) => setGoalDateInput(e.target.value)}
                      className="mt-1 w-full rounded-2xl bg-zinc-50 px-3.5 py-2 text-sm font-bold text-zinc-900 outline-none dark:bg-white/5 dark:text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-zinc-500">
                    Weekly savings plan (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={goalAutoSaveInput}
                    onChange={(e) => setGoalAutoSaveInput(e.target.value)}
                    className="tabular-nums mt-1 w-full rounded-2xl bg-zinc-50 px-3.5 py-2 text-sm font-bold text-zinc-900 outline-none dark:bg-white/5 dark:text-white"
                  />
                </div>
                <label className="flex cursor-pointer items-center justify-between rounded-2xl bg-zinc-50 px-3.5 py-2.5 dark:bg-white/5">
                  <span className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                    Round-ups otomatis (+Rp5rb / spend)
                  </span>
                  <input
                    type="checkbox"
                    checked={goalRoundUpInput}
                    onChange={(e) => setGoalRoundUpInput(e.target.checked)}
                    className="h-4 w-4 accent-blue-600"
                  />
                </label>
              </div>

              {goalSettingsError && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">{goalSettingsError}</p>}
              <button
                type="submit"
                disabled={saving}
                className="mt-5 w-full cursor-pointer rounded-full bg-blue-600 py-3 text-xs font-bold text-white disabled:opacity-60"
              >
                {saving ? 'Saving…' : 'Save goal settings'}
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Habit Challenge Customizer Modal */}
      <AnimatePresence>
        {habitModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-xs sm:items-center"
            onClick={() => setHabitModalOpen(false)}
          >
            <motion.form
              initial={{ y: 24, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 16, opacity: 0, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                void saveHabit();
              }}
              className="pocko-card w-full max-w-sm rounded-[28px] p-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                  Customize Habit Challenge
                </h3>
                <button
                  type="button"
                  onClick={() => setHabitModalOpen(false)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-white/10 dark:text-zinc-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {[
                  { title: 'Coffee at home', saving: 25000 },
                  { title: 'Bawa bekal', saving: LUNCH_SAVING_AMOUNT },
                  { title: 'No late delivery', saving: 65000 },
                ].map((preset) => (
                  <button
                    key={preset.title}
                    type="button"
                    onClick={() => {
                      setHabitTitleInput(preset.title);
                      setHabitSavingInput(String(preset.saving));
                    }}
                    className="cursor-pointer rounded-full bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300"
                  >
                    {preset.title}
                  </button>
                ))}
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-zinc-500">Nama tantangan</label>
                  <input
                    type="text"
                    value={habitTitleInput}
                    onChange={(e) => setHabitTitleInput(e.target.value)}
                    className="mt-1 w-full rounded-2xl bg-zinc-50 px-3.5 py-2 text-sm font-bold text-zinc-900 outline-none dark:bg-white/5 dark:text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-zinc-500">
                    Penghematan per hari (Rp)
                  </label>
                  <input
                    type="number"
                    min="5000"
                    step="5000"
                    value={habitSavingInput}
                    onChange={(e) => setHabitSavingInput(e.target.value)}
                    className="tabular-nums mt-1 w-full rounded-2xl bg-zinc-50 px-3.5 py-2 text-sm font-bold text-zinc-900 outline-none dark:bg-white/5 dark:text-white"
                  />
                </div>
              </div>

              {habitError && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">{habitError}</p>}
              <div className="mt-5 flex gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 cursor-pointer rounded-full bg-zinc-900 py-3 text-xs font-bold text-white dark:bg-white dark:text-zinc-900"
                >
                  Save habit
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveHabit(true)}
                  className="cursor-pointer rounded-full bg-amber-500 px-4 py-3 text-xs font-bold text-white"
                >
                  New 7-day
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
