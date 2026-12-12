import { useState } from 'react';
import type { FormEvent } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { EXPENSE_CATEGORIES, isExpenseCategory } from '../../data/expenseCategories';
import { usePockoStore } from '../../store/usePockoStore';
import type { IncomeEntry, ReviewTransaction, SpendDateRange } from '../../types/pocko';
import { formatIDR } from '../../utils/currency';
import { expenseDate, formatExpenseDate } from '../../utils/expenseDate';

const pageSize = 25;
const unassigned = '#unassigned';
const fieldClass = 'mt-1 w-full rounded-xl border border-zinc-900/10 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 focus:border-blue-500 dark:border-white/10 dark:bg-white/5 dark:text-white';
const actionClass = 'grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-white/10 dark:hover:text-white';

function ExpenseCorrection({ entry, deleting, onClose }: {
  entry: ReviewTransaction;
  deleting: boolean;
  onClose: (message?: string) => void;
}) {
  const accounts = usePockoStore((state) => state.accounts);
  const correctExpense = usePockoStore((state) => state.correctExpense);
  const saving = usePockoStore((state) => state.moneySaving);
  const [merchant, setMerchant] = useState(entry.merchant);
  const [category, setCategory] = useState(entry.category);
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
      onClose(deleting ? 'Pengeluaran dihapus.' : 'Pengeluaran diperbarui.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Perubahan belum bisa disimpan.');
    }
  }

  return (
    <form className="mt-4" onSubmit={submit}>
      <fieldset disabled={saving} className="space-y-3 text-sm">
        <h4 className="font-extrabold">{deleting ? `Hapus ${entry.merchant}?` : 'Edit pengeluaran'}</h4>
        {deleting ? (
          <p className="tabular-nums text-zinc-600 dark:text-zinc-300">
            Pengeluaran {formatIDR(entry.amount)} akan dihapus dari riwayat dan Review.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 text-xs font-bold text-zinc-600 dark:text-zinc-300">
            <label>
              Merchant
              <input className={fieldClass} required value={merchant} onChange={(event) => setMerchant(event.target.value)} />
            </label>
            <label>
              Kategori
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
              Nominal (Rp)
              <input className={fieldClass + ' tabular-nums'} required type="number" min={0}
                step={Number.isInteger(entry.amount) ? 1 : 'any'} value={amount} onChange={(event) => setAmount(event.target.value)} />
            </label>
            <label>
              Akun
              <select className={fieldClass} value={accountId} onChange={(event) => setAccountId(event.target.value)}>
                <option className="text-zinc-900" value="">Tanpa akun</option>
                {accounts.map((account) => <option className="text-zinc-900" key={account.id} value={account.id}>{account.name}</option>)}
              </select>
            </label>
            <label className="col-span-2">
              Catatan
              <textarea className={fieldClass} rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
            </label>
          </div>
        )}
        <p className="rounded-xl bg-zinc-50 px-3 py-2 text-xs text-zinc-600 dark:bg-white/5 dark:text-zinc-300">
          {entry.balanceEffect
            ? deleting ? 'Saldo yang dipotong akan dikembalikan.' : 'Perubahan nominal atau akun akan menyesuaikan saldo.'
            : 'Rincian debit transaksi lama ini tidak tercatat. Koreksi berlaku pada riwayat saja.'}
        </p>
        {error && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={() => onClose()}
            className="flex-1 cursor-pointer rounded-full bg-zinc-100 py-2.5 text-xs font-bold dark:bg-white/8">Batal</button>
          <button type="submit" className={`flex-1 cursor-pointer rounded-full py-2.5 text-xs font-bold text-white disabled:opacity-60 ${deleting ? 'bg-rose-700' : 'bg-blue-600'}`}>
            {saving ? 'Menyimpan…' : deleting ? 'Hapus pengeluaran' : 'Simpan perubahan'}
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
} & ({ kind: 'expense'; entry: ReviewTransaction } | { kind: 'income'; entry: IncomeEntry });

export function TransactionHistory({ expenseRange }: { expenseRange?: SpendDateRange }) {
  const accounts = usePockoStore((state) => state.accounts);
  const queue = usePockoStore((state) => state.reviewQueue);
  const reviewed = usePockoStore((state) => state.reviewedTransactions);
  const income = usePockoStore((state) => expenseRange ? undefined : state.incomeEntries);
  const [query, setQuery] = useState('');
  const [accountId, setAccountId] = useState('');
  const [limit, setLimit] = useState(pageSize);
  const [correction, setCorrection] = useState<{ entry: ReviewTransaction; deleting: boolean } | null>(null);
  const [notice, setNotice] = useState('');

  const search = query.trim().toLowerCase();
  const accountNames = new Map(accounts.map((account) => [account.id, account.name]));
  const expenseRows = [...queue, ...reviewed].map((entry): HistoryRow => ({
    kind: 'expense', entry, title: entry.merchant, details: entry.category, day: expenseDate(entry),
  }));
  const incomeRows = (income ?? []).map((entry): HistoryRow => ({
    kind: 'income', entry, title: entry.title, details: entry.salaryCycle ? 'Pemasukan otomatis' : 'Pemasukan',
    day: entry.receivedOn,
  }));
  const entries = [...expenseRows, ...incomeRows]
    .filter(({ day }) => !expenseRange || (day && day >= expenseRange.start && day <= expenseRange.end))
    .filter(({ entry }) => !accountId || (entry.accountId ?? unassigned) === accountId)
    .filter(({ title, details }) => `${title} ${details}`.toLowerCase().includes(search))
    .sort((a, b) => (b.day ?? '').localeCompare(a.day ?? '') ||
      (b.entry.createdAt ?? '').localeCompare(a.entry.createdAt ?? ''));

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
          Cari transaksi
          <input type="search" value={query} className={fieldClass}
            onChange={(event) => { setQuery(event.target.value); setLimit(pageSize); }}
            placeholder="Nama atau kategori" />
        </label>
        <label>
          Akun
          <select value={accountId} className={fieldClass}
            onChange={(event) => { setAccountId(event.target.value); setLimit(pageSize); }}>
            <option value="" className="text-zinc-900">Semua akun</option>
            <option value={unassigned} className="text-zinc-900">Tanpa akun</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id} className="text-zinc-900">{account.name}</option>
            ))}
          </select>
        </label>
      </div>}
      {entries.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-zinc-50 p-4 text-sm text-zinc-600 dark:bg-white/5 dark:text-zinc-300">
          {expenseRange ? 'Belum ada pengeluaran di tanggal yang dipilih.'
            : search || accountId ? 'Tidak ada transaksi yang cocok.' : 'Belum ada transaksi tercatat.'}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-zinc-900/6 dark:divide-white/8">
          {entries.slice(0, limit).map(({ entry, day, kind, title, details }) => (
            <li key={`${kind}:${entry.id}`} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="wrap-break-word text-sm font-extrabold">{title}</p>
                <p className="wrap-break-word text-xs text-zinc-600 dark:text-zinc-300">
                  {details} · {accountNames.get(entry.accountId ?? '') ?? 'Tanpa akun'}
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
                  {kind === 'income' ? `+${formatIDR(entry.amount)}` : formatIDR(-entry.amount)}
                </span>
                {kind === 'expense' && <div className="mt-1 flex justify-end gap-0.5">
                  <button type="button" className={actionClass} aria-label={`Edit ${entry.merchant}`}
                    onClick={() => setCorrection({ entry, deleting: false })}>
                    <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" className={actionClass} aria-label={`Hapus ${entry.merchant}`}
                    onClick={() => setCorrection({ entry, deleting: true })}>
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                  </button>
                </div>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {entries.length > limit && (
        <button type="button" onClick={() => setLimit((count) => count + pageSize)}
          className="mt-2 w-full cursor-pointer rounded-full bg-zinc-100 py-2 text-xs font-bold dark:bg-white/8">
          Tampilkan lebih banyak
        </button>
      )}
    </section>
  );
}
