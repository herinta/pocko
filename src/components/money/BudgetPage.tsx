import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ChevronLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import { EXPENSE_CATEGORIES, expenseCategoryKey } from '../../data/expenseCategories';
import { summarizeBudgets, useMonthlyBudgets, usePayCycle, usePockoStore } from '../../store/usePockoStore';
import type { SpendingBudget } from '../../types/pocko';
import { formatIDR } from '../../utils/currency';
import { payCycleLabel } from '../../utils/expenseDate';

const field = 'mt-1 w-full rounded-xl border border-zinc-900/10 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 dark:border-white/10 dark:bg-white/5 dark:text-white';
const action = 'grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10';
const primary = 'cursor-pointer rounded-full bg-blue-600 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-60';
const cancel = 'cursor-pointer rounded-full bg-zinc-100 px-3.5 py-2 text-xs font-bold dark:bg-white/10';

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
        setNotice('Budget dihentikan.');
      } else if (editing) {
        await saveBudget({ category, limit: Number(limit), cycleStart }, editing === 'new' ? undefined : editing);
        setEditing(null);
        setNotice('Budget disimpan.');
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Perubahan belum bisa disimpan.');
    }
  }

  return (
    <section className="mx-auto w-full max-w-3xl px-4 pt-5 pb-28 lg:px-0 lg:pt-2 lg:pb-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack} aria-label="Kembali ke Money"
            className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full border border-zinc-900/8 bg-white dark:border-white/10 dark:bg-white/10">
            <ChevronLeft aria-hidden="true" className="h-5 w-5" />
          </button>
          <h1 tabIndex={-1} ref={headingRef} className="text-xl font-extrabold outline-none sm:text-2xl">Budget bulanan</h1>
        </div>
        <div className="flex flex-wrap gap-1 rounded-full border border-zinc-900/8 bg-white p-1 dark:border-white/10 dark:bg-white/8">
          {['Sebelumnya', 'Siklus ini', 'Berikutnya'].map((label, index) => (
            <button key={label} type="button" aria-pressed={offset === index - 1} disabled={saving}
              onClick={() => { setOffset(index - 1); setEditing(null); setDeleting(undefined); setError(''); setNotice(''); }}
              className={`cursor-pointer rounded-full px-2.5 py-1.5 text-xs font-bold ${offset === index - 1
                ? 'bg-blue-600 text-white' : 'text-zinc-600 dark:text-zinc-300'}`}>{label}</button>
          ))}
        </div>
      </header>

      <section aria-label="Ringkasan budget" className="mt-4 rounded-[28px] border border-blue-700/10 bg-blue-50 px-4 py-5 sm:px-6 dark:border-blue-300/15 dark:bg-[#122641]">
        <p className="tabular-nums text-xs font-bold text-blue-900 dark:text-blue-200">{payCycleLabel(cycleStart)}</p>
        <p className={`mt-4 text-xs font-bold ${summary.remaining < 0 ? 'text-rose-800 dark:text-rose-200' : 'text-blue-900 dark:text-blue-200'}`}>
          {summary.remaining < 0 ? 'Lewat budget total' : 'Sisa budget'}
        </p>
        <p className="tabular-nums mt-0.5 text-3xl font-extrabold tracking-tight sm:text-4xl">{formatIDR(Math.abs(summary.remaining))}</p>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-blue-100 dark:bg-blue-300/15" aria-hidden="true">
          <div className={`h-full rounded-full ${summary.remaining < 0 ? 'bg-rose-600' : 'bg-blue-600'}`}
            style={{ width: `${percentUsed}%` }} />
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <dt className="text-xs text-zinc-600 dark:text-zinc-300">Total budget</dt>
            <dd className="tabular-nums font-bold">{formatIDR(summary.limit)}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-600 dark:text-zinc-300">Terpakai</dt>
            <dd className="tabular-nums font-bold">{formatIDR(summary.spent)}</dd>
          </div>
        </dl>
        {summary.overBudgetCount > 0 && (
          <p className="tabular-nums mt-3 text-xs font-semibold text-rose-800 dark:text-rose-200">
            {summary.overBudgetCount} kategori lewat budget
          </p>
        )}
      </section>

      <div className="mt-5 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-extrabold sm:text-base">Budget per kategori</h2>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">Batas otomatis dibawa ke siklus berikutnya.</p>
        </div>
        {offset >= 0 && !editing && !deleting && (
          <button type="button" onClick={() => openForm()} className={`${primary} inline-flex items-center gap-1.5`}>
            <Plus aria-hidden="true" className="h-3.5 w-3.5" /> Tambah budget
          </button>
        )}
      </div>
      {notice && <p role="status" className="mt-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">{notice}</p>}

      {(editing || deleting) && (
        <form ref={formRef} onSubmit={submit} className="pocko-card mt-3 rounded-2xl p-4">
          <fieldset disabled={saving} className="space-y-3 text-xs font-bold">
            {deleting ? (
              <p>Hentikan budget {deleting.category} mulai siklus ini? Riwayat pengeluarannya tetap tersimpan.</p>
            ) : (
              <>
                {editing === 'new' ? (
                  <label className="block">Kategori
                    <select className={field} required value={category} onChange={(event) => setCategory(event.target.value)}>
                      <option className="text-zinc-900" value="">Pilih kategori</option>
                      {EXPENSE_CATEGORIES.map((option) => (
                        <option className="text-zinc-900" key={option} value={option} disabled={budgets.some(
                          (budget) => expenseCategoryKey(budget.category) === expenseCategoryKey(option)
                        )}>{option}</option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <p className="text-sm font-extrabold">{category}</p>
                )}
                <label className="block">Batas bulanan (Rp)
                  <input className={field + ' tabular-nums'} type="number" inputMode="numeric" required min={1}
                    max={Number.MAX_SAFE_INTEGER} step={1} value={limit} onChange={(event) => setLimit(event.target.value)} />
                </label>
              </>
            )}
            {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className={cancel} onClick={() => { setEditing(null); setDeleting(undefined); setError(''); }}>Batal</button>
              <button type="submit" className={deleting ? primary.replace('bg-blue-600', 'bg-rose-700') : primary}>
                {saving ? 'Menyimpan…' : deleting ? 'Hentikan budget' : 'Simpan budget'}
              </button>
            </div>
          </fieldset>
        </form>
      )}

      {budgets.length === 0 ? (
        !editing && <p className="mt-4 rounded-2xl bg-zinc-50 p-4 text-sm text-zinc-600 dark:bg-white/5 dark:text-zinc-300">Belum ada budget di siklus ini.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {budgets.map((budget) => (
            <li key={budget.id} className="pocko-card rounded-2xl p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="wrap-break-word text-sm font-extrabold">{budget.category}</p>
                  <p className="tabular-nums text-xs text-zinc-600 dark:text-zinc-300">{formatIDR(budget.spent)} dari {formatIDR(budget.limit)}</p>
                </div>
                {offset >= 0 && <div className="flex gap-1">
                  <button type="button" className={action} aria-label={`Edit budget ${budget.category}`} disabled={saving} onClick={() => { setDeleting(undefined); openForm(budget); }}><Pencil className="h-3.5 w-3.5" /></button>
                  <button type="button" className={action} aria-label={`Hentikan budget ${budget.category}`} disabled={saving} onClick={() => { setEditing(null); setError(''); setNotice(''); setDeleting(budget); }}><Trash2 className="h-3.5 w-3.5" /></button>
                </div>}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10" aria-hidden="true">
                <div className={`h-full rounded-full ${budget.remaining < 0 ? 'bg-rose-500' : 'bg-blue-600'}`}
                  style={{ width: `${Math.min(100, budget.spent / budget.limit * 100)}%` }} />
              </div>
              <p className={`tabular-nums mt-1.5 text-xs font-bold ${budget.remaining < 0
                ? 'text-rose-700 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
                {budget.remaining < 0 ? 'Lewat budget' : 'Sisa'} {formatIDR(Math.abs(budget.remaining))}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
