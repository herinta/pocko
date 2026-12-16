import { AmountInput } from '../shared/AmountInput';
import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, X } from 'lucide-react';
import { categoryLabel, EXPENSE_CATEGORIES, expenseCategoryKey, isExpenseCategory } from '../../data/expenseCategories';
import { defaultSpendAccountId, useMonthlyBudgets, usePockoStore } from '../../store/usePockoStore';
import type { DayPresetId, NewSpendInput, SpendTimeSlot } from '../../types/pocko';
import { formatIDR, formatIDRCompact } from '../../utils/currency';

const AMOUNT_PRESETS = [25000, 50000, 90000, 150000];
const TIME_SLOTS: { id: SpendTimeSlot; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'late_night', label: 'Late-night' },
];

export const QuickAddSpendModal: React.FC = () => {
  const open = usePockoStore((s) => s.quickAddSpendOpen);
  const draft = usePockoStore((s) => s.quickAddDraft);
  return (
    <AnimatePresence>
      {open && <QuickAddSpendForm key={draft ? 'reminder' : 'manual'} draft={draft} />}
    </AnimatePresence>
  );
};

function QuickAddSpendForm({ draft }: { draft: Partial<NewSpendInput> | null }) {
  const setOpen = usePockoStore((s) => s.setQuickAddSpendOpen);
  const selectedDay = usePockoStore((s) => s.selectedDay);
  const hasDateRange = usePockoStore((s) => Boolean(s.spendDateRange));
  const addSpend = usePockoStore((s) => s.addSpend);
  const accounts = usePockoStore((s) => s.accounts);
  const saving = usePockoStore((s) => s.moneySaving);

  const draftAmount = draft?.amount ?? 50000;
  const draftCategory = categoryLabel(draft?.category ?? '');
  const presetAmount = AMOUNT_PRESETS.includes(draftAmount);
  const [amount, setAmount] = useState(presetAmount ? draftAmount : 50000);
  const [customAmount, setCustomAmount] = useState(presetAmount ? '' : String(draftAmount));
  const [merchant, setMerchant] = useState(draft?.merchant ?? '');
  const [category, setCategory] = useState(draftCategory);
  const [timeSlot, setTimeSlot] = useState<SpendTimeSlot>(draft?.timeSlot ?? 'afternoon');
  const [dayId, setDayId] = useState<DayPresetId>(draft?.dayId ?? (hasDateRange ? 'today' : selectedDay));
  const budgets = useMonthlyBudgets(dayId);
  const budgetKeys = new Set(budgets.map((budget) => expenseCategoryKey(budget.category)));
  const selectedBudget = budgets.find((budget) => expenseCategoryKey(budget.category) === expenseCategoryKey(category));
  const otherCategories = EXPENSE_CATEGORIES.filter((option) => !budgetKeys.has(expenseCategoryKey(option)));
  const [note, setNote] = useState(draft?.note ?? '');
  const [accountChoice, setAccountChoice] = useState(draft?.accountId === null ? '' : draft?.accountId);
  const [error, setError] = useState('');

  const effectiveAmount = customAmount.trim() ? Number(customAmount) : amount;
  const effectiveCategory = selectedBudget?.category ?? category;
  const isValid = Number.isFinite(effectiveAmount) && effectiveAmount > 0 && Boolean(effectiveCategory);

  const accountId = accountChoice ?? defaultSpendAccountId(accounts) ?? '';
  const close = () => {
    if (saving) return;
    setError('');
    setOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;

    setError('');
    try {
      await addSpend({
        amount: effectiveAmount, merchant: merchant.trim() || categoryLabel(effectiveCategory),
        category: effectiveCategory, timeSlot, dayId, note, accountId: accountId || null,
      });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save this spend.');
      return;
    }

    setOpen(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xs sm:items-center"
      onClick={close}
    >
      <motion.form
        initial={{ y: 24, opacity: 0, scale: 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 16, opacity: 0, scale: 0.97 }}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        role="dialog" aria-modal="true" aria-label="Add expense"
        className="pocko-card max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[28px] p-5"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-extrabold text-zinc-900 dark:text-white">
              Add expense
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close"
            disabled={saving}
            onClick={close}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-white/10 dark:text-zinc-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Amount Presets & Input */}
        <div className="mt-4">
          <label className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
            Amount (Rp)
          </label>
          <div className="mt-1.5 grid grid-cols-4 gap-2">
            {AMOUNT_PRESETS.map((preset) => {
              const active = !customAmount && amount === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setCustomAmount('');
                    setAmount(preset);
                  }}
                  className={`tabular-nums cursor-pointer rounded-2xl py-2 text-xs font-extrabold transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-zinc-100 text-zinc-800 hover:bg-zinc-200 dark:bg-white/8 dark:text-zinc-200'
                  }`}
                >
                  {formatIDRCompact(preset)}
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center rounded-2xl border border-zinc-900/10 bg-zinc-50 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/5">
            <span className="mr-1.5 text-sm font-bold text-zinc-400">Rp</span>
            <AmountInput
              min="1"
              step="1"
              placeholder="65.000"
              value={customAmount}
              onValueChange={setCustomAmount}
              className="tabular-nums w-full bg-transparent text-sm font-bold text-zinc-900 outline-none dark:text-white"
            />
          </div>
        </div>

        {/* Merchant */}
        <div className="mt-3.5">
          <label className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
            Merchant or description
          </label>
          <input
            type="text"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder="e.g. Kopi Kenangan, Noodle Bar Kō..."
            className="mt-1 w-full rounded-2xl border border-zinc-900/10 bg-zinc-50 px-3.5 py-2.5 text-sm font-medium text-zinc-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
          />
        </div>

        <label className="mt-3.5 block text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
          Category
          <select value={effectiveCategory} required onChange={(event) => setCategory(event.target.value)}
            className="mt-1 w-full rounded-2xl border border-zinc-900/10 bg-zinc-50 px-3 py-2 text-xs font-bold text-zinc-900 dark:border-white/10 dark:bg-white/5 dark:text-white">
            <option value="" className="text-zinc-900">Choose category</option>
            {budgets.length > 0 && (
              <optgroup label="Budget categories" className="text-zinc-900">
                {budgets.map((budget) => (
                  <option key={budget.id} value={budget.category}>
                    {categoryLabel(budget.category)} · {budget.remaining >= 0 ? 'Remaining' : 'Over'} {formatIDR(Math.abs(budget.remaining))}
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label={budgets.length ? 'Other categories' : 'Spending'} className="text-zinc-900">
              {otherCategories.map((option) => <option key={option} value={option}>{option}</option>)}
              {category && !selectedBudget && !isExpenseCategory(category) && <option value={category}>{category}</option>}
            </optgroup>
          </select>
        </label>

        {/* Day & Time Slot */}
        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
              Day
            </label>
            <select
              value={dayId}
              onChange={(e) => setDayId(e.target.value as DayPresetId)}
              className="mt-1 w-full rounded-2xl border border-zinc-900/10 bg-zinc-50 px-3 py-2 text-xs font-bold text-zinc-900 outline-none dark:border-white/10 dark:bg-white/5 dark:text-white"
            >
              <option value="today" className="text-zinc-900">Today</option>
              <option value="yesterday" className="text-zinc-900">Yesterday</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
              Time
            </label>
            <select
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value as SpendTimeSlot)}
              className="mt-1 w-full rounded-2xl border border-zinc-900/10 bg-zinc-50 px-3 py-2 text-xs font-bold text-zinc-900 outline-none dark:border-white/10 dark:bg-white/5 dark:text-white"
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot.id} value={slot.id} className="text-zinc-900">
                  {slot.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="mt-3.5 block text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
          Payment account
          <select value={accountId} onChange={(e) => setAccountChoice(e.target.value)}
            className="mt-1 w-full rounded-2xl border border-zinc-900/10 bg-zinc-50 px-3 py-2 text-xs font-bold text-zinc-900 outline-none dark:border-white/10 dark:bg-white/5 dark:text-white">
            <option value="" className="text-zinc-900">No account</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id} className="text-zinc-900">
                {account.name} · {account.institution}{account.last4 && ` •• ${account.last4}`}
              </option>
            ))}
          </select>
        </label>

        {/* Note */}
        <div className="mt-3.5">
          <label className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
            Note (optional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Why did you buy this?"
            className="mt-1 w-full rounded-2xl border border-zinc-900/10 bg-zinc-50 px-3.5 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/5 dark:text-white"
          />
        </div>

        {error && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
        <button
          type="submit"
          disabled={!isValid || saving}
          className="mt-5 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#3B82F6] py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:brightness-105 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          <span className="tabular-nums">
            {saving ? 'Saving…' : `Save expense ${isValid ? formatIDR(effectiveAmount) : ''}`}
          </span>
        </button>
      </motion.form>
    </motion.div>
  );
}
