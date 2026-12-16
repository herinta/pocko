import { AmountInput } from '../shared/AmountInput';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { SwipeRow } from '../shared/SwipeRow';
import { IncomePanel } from './IncomePanel';
import { AccountTransferPanel } from './AccountTransferPanel';
import { categoryLabel, EXPENSE_CATEGORIES, isExpenseCategory } from '../../data/expenseCategories';
import { usePockoStore } from '../../store/usePockoStore';
import type { AccountTransfer, IncomeEntry, ReviewTransaction, SpendDateRange } from '../../types/pocko';
import { formatIDR } from '../../utils/currency';
import { jakartaDate, expenseDate, formatExpenseDate } from '../../utils/expenseDate';

const pageSize = 25;
const unassigned = '#unassigned';
const fieldClass = 'mt-1 w-full rounded-xl border border-zinc-900/10 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 dark:border-white/10 dark:bg-white/5 dark:text-white';

function ExpenseCorrection({ entry, deleting, onClose }: {
  entry: ReviewTransaction;
  deleting: boolean;
  onClose: (message?: string) => void;
}) {
  const accounts = usePockoStore((state) => state.accounts);
  const correctExpense = usePockoStore((state) => state.correctExpense);
  const saving = usePockoStore((state) => state.moneySaving);
  const [merchant, setMerchant] = useState(entry.merchant);
  const [category, setCategory] = useState(categoryLabel(entry.category));
  const [accountId, setAccountId] = useState(entry.accountId ?? '');
  const [amount, setAmount] = useState(String(entry.amount));
  const [note, setNote] = useState(entry.note);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      await correctExpense(entry, deleting ? null : {
        merchant, category, accountId: accountId || undefined, amount: Number(amount), note,
      });
      onClose(deleting ? 'Expense deleted.' : 'Expense updated.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save changes.');
    }
  }

  return (
    <form className="mt-4" onSubmit={submit}>
      <fieldset disabled={saving} className="space-y-3 text-sm">
        <h4 className="font-extrabold">{deleting ? `Delete ${entry.merchant}?` : 'Edit expense'}</h4>
        {deleting ? (
          <p className="tabular-nums text-zinc-600 dark:text-zinc-300">
            Spending {formatIDR(entry.amount)} will be deleted from history and Review.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 text-xs font-bold text-zinc-600 dark:text-zinc-300">
            <label>
              Merchant
              <input className={fieldClass} required value={merchant} onChange={(event) => setMerchant(event.target.value)} />
            </label>
            <label>
              Category
              <select className={fieldClass} required value={category} onChange={(event) => setCategory(event.target.value)}>
                {entry.category && !isExpenseCategory(entry.category) && (
                  <option className="text-zinc-900" value={entry.category}>{entry.category}</option>
                )}
                {EXPENSE_CATEGORIES.map((option) => (
                  <option className="text-zinc-900" key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
            <label>
              Amount (Rp)
              <AmountInput className={fieldClass + ' tabular-nums'} required min={0}
                step={Number.isInteger(entry.amount) ? 1 : 'any'} value={amount} onValueChange={setAmount} />
            </label>
            <label>
              Account
              <select className={fieldClass} value={accountId} onChange={(event) => setAccountId(event.target.value)}>
                <option className="text-zinc-900" value="">No account</option>
                {accounts.map((account) => <option className="text-zinc-900" key={account.id} value={account.id}>{account.name}</option>)}
              </select>
            </label>
            <label className="col-span-2">
              Note
              <textarea className={fieldClass} rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
            </label>
          </div>
        )}
        <p className="rounded-xl bg-zinc-50 px-3 py-2 text-xs text-zinc-600 dark:bg-white/5 dark:text-zinc-300">
          {entry.balanceEffect
            ? deleting ? 'The original debit will be refunded.' : 'Changing the amount or account updates the balance.'
            : 'The original debit is unknown. Changes only affect the history.'}
        </p>
        {error && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={() => onClose()}
            className="flex-1 cursor-pointer rounded-full bg-zinc-100 py-2.5 text-xs font-bold dark:bg-white/8">Cancel</button>
          <button type="submit" className={`flex-1 cursor-pointer rounded-full py-2.5 text-xs font-bold text-white disabled:opacity-60 ${deleting ? 'bg-rose-700' : 'bg-blue-600'}`}>
            {saving ? 'Saving…' : deleting ? 'Delete expense' : 'Save changes'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

type HistoryRow = {
  title: string;
  details: string;
  day: string | undefined;
} & ({ kind: 'expense'; entry: ReviewTransaction } | { kind: 'income'; entry: IncomeEntry }
  | { kind: 'transfer'; entry: AccountTransfer });

export function TransactionHistory({ expenseRange }: { expenseRange?: SpendDateRange }) {
  const accounts = usePockoStore((state) => state.accounts);
  const queue = usePockoStore((state) => state.reviewQueue);
  const reviewed = usePockoStore((state) => state.reviewedTransactions);
  const income = usePockoStore((state) => expenseRange ? undefined : state.incomeEntries);
  const transfers = usePockoStore((state) => expenseRange ? undefined : state.accountTransfers);
  const [incomeCorrection, setIncomeCorrection] = useState<{ entry: IncomeEntry; deleting: boolean }>();
  const [transferCorrection, setTransferCorrection] = useState<{ entry: AccountTransfer; deleting: boolean }>();
  const [query, setQuery] = useState('');
  const [accountId, setAccountId] = useState('');
  const [limit, setLimit] = useState(pageSize);
  const [correction, setCorrection] = useState<{ entry: ReviewTransaction; deleting: boolean } | null>(null);
  const [notice, setNotice] = useState('');

  const search = query.trim().toLowerCase();
  const accountNames = new Map(accounts.map((account) => [account.id, account.name]));
  const expenseRows = [...queue, ...reviewed].map((entry): HistoryRow => ({
    kind: 'expense', entry, title: entry.merchant, details: categoryLabel(entry.category), day: expenseDate(entry),
  }));
  const incomeRows = (income ?? []).map((entry): HistoryRow => ({
    kind: 'income', entry, title: entry.salaryCycle
      ? entry.title.replace('Gaji bulanan', 'Monthly salary').replace('Gaji · Rekening utama', 'Salary · Main').replace('Gaji · Savings', 'Salary · Savings')
      : entry.title, details: entry.salaryCycle ? 'Automatic income' : 'Income',
    day: entry.receivedOn,
  }));
  const transferRows = (transfers ?? []).map((entry): HistoryRow => ({
    kind: 'transfer', entry, day: jakartaDate(new Date(entry.createdAt)),
    title: `${accountNames.get(entry.fromAccountId) ?? 'Source account'} → ${accountNames.get(entry.toAccountId) ?? 'Destination account'}`,
    details: entry.note ? `Transfer · ${entry.note}` : 'Transfer',
  }));
  const entries = [...expenseRows, ...incomeRows, ...transferRows]
    .filter(({ day }) => !expenseRange || (day && day >= expenseRange.start && day <= expenseRange.end))
    .filter(({ kind, entry }) => !accountId || (kind === 'transfer'
      ? entry.fromAccountId === accountId || entry.toAccountId === accountId
      : (entry.accountId ?? unassigned) === accountId))
    .filter(({ title, details }) => `${title} ${details}`.toLowerCase().includes(search))
    .sort((a, b) => (b.day ?? '').localeCompare(a.day ?? '') ||
      (b.entry.createdAt ?? '').localeCompare(a.entry.createdAt ?? ''));

  function actions(row: HistoryRow) {
    if (row.kind === 'income' && row.entry.salaryCycle) return {};
    function open(deleting: boolean) {
      if (row.kind === 'income') setIncomeCorrection({ entry: row.entry, deleting });
      else if (row.kind === 'transfer') setTransferCorrection({ entry: row.entry, deleting });
      else setCorrection({ entry: row.entry, deleting });
    }
    return { onEdit: () => open(false), onDelete: () => open(true) };
  }

  if (incomeCorrection) {
    return <IncomePanel correction={incomeCorrection}
      onAddAccount={() => usePockoStore.getState().setMoneySubView('accounts')}
      onClose={(message) => { setIncomeCorrection(undefined); setNotice(message ?? ''); }} />;
  }
  if (transferCorrection) {
    return <AccountTransferPanel correction={transferCorrection}
      onAddAccount={() => usePockoStore.getState().setMoneySubView('accounts')}
      onClose={(message) => { setTransferCorrection(undefined); setNotice(message ?? ''); }} />;
  }
  if (correction) {
    return <ExpenseCorrection entry={correction.entry} deleting={correction.deleting} onClose={(message) => {
      setCorrection(null);
      setNotice(message ?? '');
    }} />;
  }

  return (
    <section className="mt-4">
      {notice && <p role="status" className="mb-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">{notice}</p>}
      {!expenseRange && <div className="grid grid-cols-2 gap-2 text-xs font-bold text-zinc-600 dark:text-zinc-300">
        <label>
          Search transactions
          <input type="search" value={query} className={fieldClass}
            onChange={(event) => { setQuery(event.target.value); setLimit(pageSize); }}
            placeholder="Name or category" />
        </label>
        <label>
          Account
          <select value={accountId} className={fieldClass}
            onChange={(event) => { setAccountId(event.target.value); setLimit(pageSize); }}>
            <option value="" className="text-zinc-900">All accounts</option>
            <option value={unassigned} className="text-zinc-900">No account</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id} className="text-zinc-900">{account.name}</option>
            ))}
          </select>
        </label>
      </div>}
      {entries.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-zinc-50 p-4 text-sm text-zinc-600 dark:bg-white/5 dark:text-zinc-300">
          {expenseRange ? 'No expenses for the selected dates.'
            : search || accountId ? 'No matching transactions.' : 'No transactions yet.'}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-zinc-900/6 dark:divide-white/8">
          {entries.slice(0, limit).map((row) => {
            const { entry, day, kind, title, details } = row;
            return (
              <li key={`${kind}:${entry.id}`} className="py-1">
                <SwipeRow label={title} {...actions(row)}>
                  <div className="flex items-start justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="wrap-break-word text-sm font-extrabold">{title}</p>
                      <p className="wrap-break-word text-xs text-zinc-600 dark:text-zinc-300">
                        {details}{kind !== 'transfer' && ` · ${accountNames.get(entry.accountId ?? '') ?? 'No account'}`}
                      </p>
                      {day ? (
                        <time dateTime={day} className="tabular-nums text-[11px] text-zinc-500">
                          {formatExpenseDate(day)}
                        </time>
                      ) : kind === 'expense' && (
                        <p className="text-[11px] text-zinc-500">{entry.dateTime}</p>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <span className={`tabular-nums text-sm font-extrabold ${kind === 'income' ? 'text-emerald-700 dark:text-emerald-300' : ''}`}>
                        {kind === 'income' ? `+${formatIDR(entry.amount)}` : formatIDR(kind === 'transfer' ? entry.amount : -entry.amount)}
                      </span>
                    </div>
                  </div>
                </SwipeRow>
              </li>
            );
          })}
        </ul>
      )}
      {entries.length > limit && (
        <button type="button" onClick={() => setLimit((count) => count + pageSize)}
          className="mt-2 w-full cursor-pointer rounded-full bg-zinc-100 py-2 text-xs font-bold dark:bg-white/8">
          Show more
        </button>
      )}
    </section>
  );
}
