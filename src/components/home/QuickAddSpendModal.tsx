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
  const [dayId, setDayId] = useState<DayPresetId>(draft?.dayId ?? (hasDateRange || selectedDay === 'week' ? 'today' : selectedDay));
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
      className="fixed inset-0 z-50 flex items-end justify-center scrim p-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-xs sm:items-center"
      onClick={close}
    >
      <motion.form
        initial={{ y: 24, opacity: 0, scale: 0.97 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 16, opacity: 0, scale: 0.97 }}
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        role="dialog" aria-modal="true" aria-label="Add expense"
        className="pocko-card glass-overlay max-h-[90dvh] w-full max-w-md overflow-y-auto p-5"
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
            className="icon-btn"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Amount Presets & Input */}
        <div className="mt-4">
          <label className="text-[11px] font-bold text-muted">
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
                  aria-pressed={active} className="btn-secondary btn-sm btn-preset tabular-nums"
                >
                  {formatIDRCompact(preset)}
                </button>
              );
            })}
          </div>
          <div className="field mt-2 flex items-center gap-1">
            <span className="mr-1.5 text-sm font-bold text-zinc-400">Rp</span>
            <AmountInput
              min="1"
              step="1"
              placeholder="65.000"
              value={customAmount}
              onValueChange={setCustomAmount}
              className="tabular-nums min-w-0 flex-1 bg-transparent outline-none"
            />
          </div>
        </div>

        {/* Merchant */}
        <div className="mt-3.5">
          <label className="text-[11px] font-bold text-muted">
            Merchant or description
          </label>
          <input
            type="text"
            value={merchant}
            onChange={(e) => setMerchant(e.target.value)}
            placeholder="e.g. Kopi Kenangan, Noodle Bar Kō..."
            className="field mt-1"
          />
        </div>

        <label className="mt-3.5 block text-[11px] font-bold text-muted">
          Category
          <select value={effectiveCategory} required onChange={(event) => setCategory(event.target.value)}
            className="field mt-1">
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
            <label className="text-[11px] font-bold text-muted">
              Day
            </label>
            <select
              value={dayId}
              onChange={(e) => setDayId(e.target.value as DayPresetId)}
              className="field mt-1"
            >
              <option value="today" className="text-zinc-900">Today</option>
              <option value="yesterday" className="text-zinc-900">Yesterday</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-muted">
              Time
            </label>
            <select
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value as SpendTimeSlot)}
              className="field mt-1"
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot.id} value={slot.id} className="text-zinc-900">
                  {slot.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="mt-3.5 block text-[11px] font-bold text-muted">
          Payment account
          <select value={accountId} onChange={(e) => setAccountChoice(e.target.value)}
            className="field mt-1">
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
          <label className="text-[11px] font-bold text-muted">
            Note (optional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Why did you buy this?"
            className="field mt-1"
          />
        </div>

        {error && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">{error}</p>}
        <button
          type="submit"
          disabled={!isValid || saving}
          className="btn btn-lg mt-5 w-full"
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
