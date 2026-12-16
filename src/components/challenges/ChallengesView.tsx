import { AmountInput } from '../shared/AmountInput';
import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Coffee, Utensils, Pencil, RotateCcw, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { SettingsButton } from '../shared/SettingsButton';
import { useJakartaToday, usePockoStore } from '../../store/usePockoStore';
import { LUNCH_SAVING_AMOUNT } from '../../data/lunchReminder';
import { formatIDR } from '../../utils/currency';

export function ChallengesView({ embedded = false }: { embedded?: boolean }) {
  const [checkpoint, setCheckpoint] = useState<number>();
  const correctCheckpoint = usePockoStore((s) => s.correctCheckpoint);
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [habitError, setHabitError] = useState('');
  const [actionError, setActionError] = useState('');
  const habit = usePockoStore((s) => s.selectedSavingHabit);
  const setHabit = usePockoStore((s) => s.setSavingHabit);

  const challenge = usePockoStore((s) => habit === 'coffee' ? s.coffeeChallenge : s.lunchChallenge);
  const recordSavingHabit = usePockoStore((s) => s.recordSavingHabit);
  const resetCoffeeChallenge = usePockoStore((s) => s.resetCoffeeChallenge);
  const updateHabitChallenge = usePockoStore((s) => s.updateHabitChallenge);
  const saving = usePockoStore((s) => s.moneySaving);

  const [habitTitleInput, setHabitTitleInput] = useState(challenge.title);
  const [habitSavingInput, setHabitSavingInput] = useState(String(challenge.dailySaving));

  const openHabitModal = () => {
    setHabitError('');
    setHabitTitleInput(challenge.title || (habit === 'lunch' ? 'Saving Lunch' : 'Saving Coffee'));
    setHabitSavingInput(String(challenge.dailySaving));
    setCheckpoint(undefined);
    setHabitModalOpen(true);
  };

  const saveHabit = async (resetCycle = false) => {
    setHabitError('');
    try {
      await updateHabitChallenge({ title: habitTitleInput, dailySaving: Number(habitSavingInput), resetCycle, habit });
      setHabitModalOpen(false);
    } catch (error) {
      setHabitError(error instanceof Error ? error.message : 'Could not save the challenge.');
    }
  };

  const logHabit = async (completed: boolean) => {
    setActionError('');
    try {
      await recordSavingHabit(habit, completed);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Could not log this challenge.');
    }
  };

  const actedToday = challenge.lastActionOn === useJakartaToday();
  const cycleComplete = challenge.days.every((day) => day.status !== 'upcoming');
  const progressRatio = challenge.days.filter((day) => day.status !== 'upcoming').length / challenge.totalDays;
  const ringRadius = 56;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  return (
    <div
      className={
        embedded
          ? 'w-full'
          : 'mx-auto flex w-full max-w-[430px] flex-col px-4 pt-4 pb-28'
      }
    >
      {!embedded && (
        <header className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold">Challenges</h1>
          <SettingsButton />
        </header>
      )}
      <div className="segments my-3">
          {(['coffee', 'lunch'] as const).map((item) => (
            <button key={item} type="button" aria-pressed={item === habit} onClick={() => { setHabit(item); setActionError(''); setCheckpoint(undefined); }}
              className="w-1/2">
              {item === 'coffee' ? 'Saving Coffee' : 'Saving Lunch'}
            </button>
          ))}
      </div>
      {!challenge.title && (
        <div className="pocko-card mt-4 p-4">
          <p className="text-sm text-muted">No challenge yet.</p>
          <button type="button" onClick={openHabitModal} className="btn btn-sm mt-3">Create challenge</button>
        </div>
      )}
      {challenge.title && (
        <div className={embedded ? 'w-full' : 'mt-1'}>
          <div className="pocko-card challenge-card flex flex-col items-center px-5 py-6 text-center">
            {embedded ? (
              <div className="mb-2 flex w-full items-center justify-between">
                <button
                  type="button"
                  onClick={openHabitModal}
                  className="text-action inline-flex items-center gap-1.5"
                >
                  <span>{challenge.title}</span>
                  <Pencil className="h-3 w-3 opacity-55" />
                </button>
                <span className="tint rounded-full px-2.5 py-0.5 text-[11px] font-bold">
                  Day {challenge.currentDay}/{challenge.totalDays}
                </span>
              </div>
            ) : (
              <div className="mb-1 flex w-full justify-end">
                <button
                  type="button"
                  onClick={openHabitModal}
                  className="btn-secondary btn-sm"
                >
                  <Pencil className="h-3 w-3" />
                  Customize
                </button>
              </div>
            )}

            {/* Circular Progress Ring */}
            <div className="challenge-ring relative flex h-36 w-36 items-center justify-center">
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
                  stroke="var(--pine)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  animate={{ strokeDashoffset }}
                  transition={{ duration: 0.6, ease: 'easeOut' }}
                />
              </svg>

              {/* Habit icon */}
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                {habit === 'lunch' ? (
                  <span aria-hidden className="grid h-12 w-12 place-items-center text-3xl">🍱</span>
                ) : <svg className="h-12 w-12" viewBox="0 0 48 48" fill="none">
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
                </svg>}
                <span className="tabular-nums mt-0.5 text-[11px] font-bold text-muted">
                  Day {challenge.currentDay} | {challenge.totalDays}
                </span>
              </div>
            </div>

            {/* Kept so far */}
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="tabular-nums text-xl font-extrabold tone-accent">
                {formatIDR(challenge.keptSoFar)}
              </span>
              <span className="text-sm font-semibold text-muted">
                kept so far
              </span>
            </div>

            {/* 7-day Streak Pills */}
            <div className="mt-5 grid w-full grid-cols-7 gap-1.5">
              {challenge.days.map((d, index) => (
                <button key={index} type="button" aria-label={`Day ${index + 1}, ${d.status}`}
                  aria-expanded={checkpoint === index} disabled={saving || d.status === 'upcoming'}
                  onClick={() => { setCheckpoint(checkpoint === index ? undefined : index); setActionError(''); }}
                  className="flex flex-col items-center gap-1.5 rounded-xl aria-expanded:ring-2 aria-expanded:ring-[var(--pine)]">
                  <div
                    className={`grid aspect-square w-full max-w-8 place-items-center rounded-full text-xs font-bold transition ${
                      d.status === 'done'
                        ? 'solid-accent'
                        : d.status === 'missed'
                          ? 'bg-rose-100 text-rose-500 dark:bg-rose-500/20 dark:text-rose-300'
                          : 'border border-dashed border-[var(--line)] bg-[var(--panel-inset)] text-muted'
                    }`}
                  >
                    {d.status === 'done' && <Check className="h-4 w-4 stroke-[2.8]" />}
                    {d.status === 'missed' && <X className="h-3.5 w-3.5 stroke-[2.6]" />}
                  </div>
                  <span className="text-[10px] font-semibold text-muted">
                    {d.dayLabel}
                  </span>
                </button>
              ))}
            </div>
            {checkpoint !== undefined && (
              <div className="mt-4 flex w-full flex-wrap items-center justify-center gap-2 text-xs font-bold">
                <span>Day {checkpoint + 1}</span>
                {(['done', 'missed', 'upcoming'] as const).map((status) => {
                  if (status === 'upcoming' && checkpoint !== challenge.currentDay - 1) return null;
                  return <button key={status} type="button" disabled={saving || challenge.days[checkpoint].status === status}
                    className="btn-secondary btn-sm" aria-pressed={challenge.days[checkpoint].status === status}
                    onClick={async () => {
                      setActionError('');
                      try {
                        await correctCheckpoint(habit, checkpoint, status);
                        setCheckpoint(undefined);
                      } catch (error) {
                        setActionError(error instanceof Error ? error.message : 'Could not update this day.');
                      }
                    }}>
                    {status === 'done' ? 'Done' : status === 'missed' ? 'Skipped' : 'Undo'}
                  </button>;
                })}
              </div>
            )}
          </div>

          {challenge.days.some((day) => day.status !== 'upcoming') && (
            <p className="mt-3 text-center text-xs text-muted">Tap a recorded day to change it.</p>
          )}

          {/* Challenge Action Buttons */}
          <div className="mt-4 flex flex-col gap-2">
            {!actedToday && !cycleComplete ? (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void logHabit(true)}
                  className="btn btn-lg w-full"
                >
                  {habit === 'lunch' ? <Utensils className="h-4 w-4" /> : <Coffee className="h-4 w-4" />}
                  <span>{habit === 'lunch' ? 'I packed my lunch today' : 'I made my own coffee'}</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void logHabit(false)}
                  className="btn-secondary w-full"
                >
                  Skip today
                </button>
              </>
            ) : (
              <div className="pocko-card flex items-center justify-between px-4 py-3">
                <span className="tone-accent text-xs font-bold">
                  {cycleComplete ? 'Cycle complete.' : 'Logged for today.'}
                </span>
                <button
                  type="button"
                  disabled={saving} onClick={() => {
                    if (window.confirm('Start a new week and clear these checkpoints?')) {
                      setCheckpoint(undefined);
                      void resetCoffeeChallenge(habit).catch(() => setActionError('Could not reset this challenge.'));
                    }
                  }}
                  className="btn-secondary btn-sm"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset week
                </button>
              </div>
            )}
            {actionError && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">{actionError}</p>}
          </div>

        </div>
      )}

      {createPortal(<AnimatePresence>
        {habitModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center scrim p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] backdrop-blur-xs sm:items-center"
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
              role="dialog" aria-modal="true" aria-label="Challenge settings" className="pocko-card glass-overlay max-h-[85dvh] w-full max-w-sm overflow-y-auto p-5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
                  Challenge settings
                </h3>
                <button
                  type="button"
                  onClick={() => setHabitModalOpen(false)}
                  className="icon-btn"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {[
                  { title: 'Coffee at home', saving: 25000 },
                  { title: 'Packed lunch', saving: LUNCH_SAVING_AMOUNT },
                  { title: 'No late delivery', saving: 65000 },
                ].map((preset) => (
                  <button
                    key={preset.title}
                    type="button"
                    onClick={() => {
                      setHabitTitleInput(preset.title);
                      setHabitSavingInput(String(preset.saving));
                    }}
                    className="btn-secondary btn-sm"
                  >
                    {preset.title}
                  </button>
                ))}
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-muted">Challenge name</label>
                  <input
                    type="text"
                    value={habitTitleInput}
                    onChange={(e) => setHabitTitleInput(e.target.value)}
                    className="field mt-1"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-muted">
                    Daily savings (Rp)
                  </label>
                  <AmountInput
                    min="5000"
                    step="5000"
                    value={habitSavingInput}
                    onValueChange={setHabitSavingInput}
                    className="field mt-1"
                  />
                </div>
              </div>

              {habitError && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">{habitError}</p>}
              <div className="mt-5 flex gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="btn flex-1"
                >
                  Save habit
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveHabit(true)}
                  className="btn-secondary"
                >
                  New week
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </div>
  );
};
