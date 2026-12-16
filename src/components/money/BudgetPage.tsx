import { SwipeRow } from '../shared/SwipeRow';
import { AmountInput } from '../shared/AmountInput';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronLeft, Plus } from 'lucide-react';
import { categoryLabel, EXPENSE_CATEGORIES, expenseCategoryKey } from '../../data/expenseCategories';
import { summarizeBudgets, useMonthlyBudgets, usePayCycle, usePockoStore } from '../../store/usePockoStore';
import type { SpendingBudget } from '../../types/pocko';
import { formatIDR } from '../../utils/currency';
import { payCycleLabel } from '../../utils/expenseDate';

const field = 'field mt-1';

export function BudgetPage({ onBack }: { onBack: () => void }) {
  const [offset, setOffset] = useState(0);
  const cycleStart = usePayCycle(offset);
  const budgets = useMonthlyBudgets('today', offset);
  const saveBudget = usePockoStore((state) => state.saveBudget);
  const removeBudget = usePockoStore((state) => state.removeBudget);
  const saving = usePockoStore((state) => state.moneySaving);
  const [editing, setEditing] = useState<SpendingBudget | 'new' | null>(null);
  const [deleting, setDeleting] = useState<SpendingBudget>();
  const [category, setCategory] = useState('');
  const [limit, setLimit] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const summary = summarizeBudgets(budgets);
  const percentUsed = summary.limit > 0 ? Math.min(100, summary.spent / summary.limit * 100) : 0;

  useEffect(() => {
    const heading = headingRef.current;
    if (heading?.getClientRects().length) heading.focus();
  }, []);

  useEffect(() => {
    const form = formRef.current;
    if (form?.getClientRects().length) form.querySelector<HTMLElement>('select, input, button')?.focus();
  }, [editing, deleting]);

  function openForm(budget?: SpendingBudget) {
    setError('');
    setNotice('');
    setEditing(budget ?? 'new');
    setCategory(budget?.category ?? '');
    setLimit(budget ? String(budget.limit) : '');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      if (deleting) {
        await removeBudget(deleting, cycleStart);
        setDeleting(undefined);
        setNotice('Budget stopped.');
      } else if (editing) {
        await saveBudget({ category, limit: Number(limit), cycleStart }, editing === 'new' ? undefined : editing);
        setEditing(null);
        setNotice('Budget saved.');
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save changes.');
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-4 pt-5 pb-28 lg:px-0 lg:pt-2 lg:pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack} aria-label="Back to Money"
            className="icon-btn">
            <ChevronLeft aria-hidden="true" className="h-5 w-5" />
          </button>
          <h1 tabIndex={-1} ref={headingRef} className="text-xl font-extrabold outline-none sm:text-2xl">Monthly budget</h1>
        </div>
        <div className="segments w-full sm:w-auto">
          {['Previous', 'This cycle', 'Next'].map((label, index) => (
            <button key={label} type="button" aria-pressed={offset === index - 1} disabled={saving}
              onClick={() => { setOffset(index - 1); setEditing(null); setDeleting(undefined); setError(''); setNotice(''); }}
              className="tabular-nums">{label}</button>
          ))}
        </div>
      </header>

      <section aria-label="Budget summary" className="pocko-card mt-4 px-4 py-5 sm:px-6">
        <p className="tone-accent tabular-nums text-xs font-bold">{payCycleLabel(cycleStart)}</p>
        <p className={`mt-4 text-xs font-bold ${summary.remaining < 0 ? 'text-rose-800 dark:text-rose-200' : 'tone-accent'}`}>
          {summary.remaining < 0 ? 'Over budget' : 'Remaining budget'}
        </p>
        <p className="tabular-nums mt-0.5 text-3xl font-extrabold tracking-tight sm:text-4xl">{formatIDR(Math.abs(summary.remaining))}</p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--panel-inset)]" aria-hidden="true">
          <div className={`h-full rounded-full ${summary.remaining < 0 ? 'bg-rose-600' : 'bg-[var(--pine)]'}`}
            style={{ width: `${percentUsed}%` }} />
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <dt className="text-xs text-muted">Total budget</dt>
            <dd className="tabular-nums font-bold">{formatIDR(summary.limit)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Spent</dt>
            <dd className="tabular-nums font-bold">{formatIDR(summary.spent)}</dd>
          </div>
        </dl>
        {summary.overBudgetCount > 0 && (
          <p className="tabular-nums mt-3 text-xs font-semibold text-rose-800 dark:text-rose-200">
            {summary.overBudgetCount} categories over budget
          </p>
        )}
      </section>

      <div className="mt-5 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold sm:text-base">Category budgets</h2>
          <p className="mt-0.5 text-xs text-muted">Limits carry over to the next cycle.</p>
        </div>
        {offset >= 0 && !editing && !deleting && (
          <button type="button" onClick={() => openForm()} className="btn btn-sm shrink-0">
            <Plus aria-hidden="true" className="h-3.5 w-3.5" /> Add budget
          </button>
        )}
      </div>
      {notice && <p role="status" className="mt-2 text-xs font-bold tone-accent">{notice}</p>}

      {(editing || deleting) && (
        <form ref={formRef} onSubmit={submit} className="pocko-card mt-3 p-4">
          <fieldset disabled={saving} className="space-y-3 text-xs font-bold">
            {deleting ? (
              <p>Stop budget {categoryLabel(deleting.category)} from this cycle? Your expense history will be kept.</p>
            ) : (
              <>
                {editing === 'new' ? (
                  <label className="block">Category
                    <select className={field} required value={category} onChange={(event) => setCategory(event.target.value)}>
                      <option className="text-zinc-900" value="">Choose category</option>
                      {EXPENSE_CATEGORIES.map((option) => (
                        <option className="text-zinc-900" key={option} value={option} disabled={budgets.some(
                          (budget) => expenseCategoryKey(budget.category) === expenseCategoryKey(option)
                        )}>{option}</option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <p className="text-sm font-extrabold">{categoryLabel(category)}</p>
                )}
                <label className="block">Monthly limit (Rp)
                  <AmountInput className={field + ' tabular-nums'} required min={1}
                    max={Number.MAX_SAFE_INTEGER} step={1} value={limit} onValueChange={setLimit} />
                </label>
              </>
            )}
            {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary btn-sm" onClick={() => { setEditing(null); setDeleting(undefined); setError(''); }}>Cancel</button>
              <button type="submit" className={deleting ? 'btn-danger btn-sm' : 'btn btn-sm'}>
                {saving ? 'Saving…' : deleting ? 'Stop budget' : 'Save budget'}
              </button>
            </div>
          </fieldset>
        </form>
      )}

      {budgets.length === 0 ? (
        !editing && <p className="pocko-card text-muted mt-4 p-4 text-sm">No budgets for this cycle.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {budgets.map((budget) => (
            <li key={budget.id} className="pocko-card p-4">
              <SwipeRow label={`budget ${categoryLabel(budget.category)}`} disabled={saving}
                onEdit={offset < 0 ? undefined : () => { setDeleting(undefined); openForm(budget); }}
                onDelete={offset < 0 ? undefined : () => { setEditing(null); setError(''); setNotice(''); setDeleting(budget); formRef.current?.scrollIntoView(); }}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="wrap-break-word text-sm font-extrabold">{categoryLabel(budget.category)}</p>
                  <p className="tabular-nums text-xs text-muted">{formatIDR(budget.spent)} of {formatIDR(budget.limit)}</p>
                </div>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--panel-inset)]" aria-hidden="true">
                <div className={`h-full rounded-full ${budget.remaining < 0 ? 'bg-rose-500' : 'bg-[var(--pine)]'}`}
                  style={{ width: `${Math.min(100, budget.spent / budget.limit * 100)}%` }} />
              </div>
              <p className={`tabular-nums mt-1.5 text-xs font-bold ${budget.remaining < 0
                ? 'text-rose-700 dark:text-rose-300' : 'tone-accent'}`}>
                {budget.remaining < 0 ? 'Over budget' : 'Remaining'} {formatIDR(Math.abs(budget.remaining))}
              </p>
              </SwipeRow>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
