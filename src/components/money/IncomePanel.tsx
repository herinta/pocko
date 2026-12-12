import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarClock, Plus } from 'lucide-react';
import { defaultSpendAccountId, identifySalaryAccounts, useJakartaToday, usePockoStore } from '../../store/usePockoStore';
import type { AccountItem } from '../../types/pocko';
import { formatIDR } from '../../utils/currency';
import { formatExpenseDate } from '../../utils/expenseDate';

const field = 'mt-1 w-full min-w-0 rounded-xl border border-zinc-900/10 bg-white px-3 py-2.5 text-sm text-zinc-900 dark:border-white/10 dark:bg-[#15222C] dark:text-white';
const primary = 'cursor-pointer rounded-full bg-blue-600 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-60';

function IncomeAccountPicker({ accounts, label, value, onChange }: {
  accounts: AccountItem[];
  label: string;
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <label className="block">
      {label}
      <select required className={field} value={value} onChange={(event) => onChange(event.target.value)}>
        <option className="text-zinc-900" value="">Pilih akun</option>
        {accounts.map((account) => (
          <option key={account.id} className="text-zinc-900" value={account.id}>
            {account.name} · {account.institution}{account.last4 && ` •• ${account.last4}`}
          </option>
        ))}
      </select>
    </label>
  );
}

function SalarySettings() {
  const accounts = usePockoStore((state) => state.accounts);
  const settings = usePockoStore((state) => state.salarySettings);
  const setSalaryCredit = usePockoStore((state) => state.setSalaryCredit);
  const saving = usePockoStore((state) => state.moneySaving);
  const [accountChoice, setAccountChoice] = useState<string>();
  const [savingsChoice, setSavingsChoice] = useState<string>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const suggested = identifySalaryAccounts(accounts, settings);
  const accountId = accountChoice ?? suggested.accountId ?? '';
  const eligibleSavings = accounts.filter((account) => account.id !== accountId);
  const savingsSuggestions = eligibleSavings.filter((account) => account.accountType === 'savings');
  const savingsAccountId = savingsChoice ?? suggested.savingsAccountId
    ?? (savingsSuggestions.length === 1 ? savingsSuggestions[0].id : '');
  const configured = Boolean(settings?.enabled && settings.accountId && settings.savingsAccountId);
  const unchanged = configured && accountId === settings?.accountId && savingsAccountId === settings?.savingsAccountId;
  const validAccounts = accountId && savingsAccountId && accountId !== savingsAccountId;
  const savingsAmount = settings?.savingsAmount;
  const mainAmount = settings && savingsAmount !== undefined ? settings.monthlyAmount - savingsAmount : undefined;

  async function save(enabled: boolean) {
    setError('');
    setNotice('');
    try {
      await setSalaryCredit(accountId, savingsAccountId, enabled);
      setNotice(enabled ? 'Jadwal gaji disimpan.' : 'Gaji otomatis dihentikan.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Jadwal gaji belum bisa disimpan.');
    }
  }

  return (
    <form className="mt-4 rounded-2xl bg-blue-50 p-3 dark:bg-blue-500/10"
      onSubmit={(event) => { event.preventDefault(); void save(true); }}>
      <fieldset disabled={saving} className="space-y-2.5 text-xs font-bold">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-extrabold">
              <CalendarClock aria-hidden="true" className="h-4 w-4 text-blue-600 dark:text-blue-300" /> Gaji otomatis
            </h4>
            <p className="tabular-nums mt-1 font-medium text-zinc-600 dark:text-zinc-300">
              {settings ? `${formatIDR(settings.monthlyAmount)} · ` : ''}Tanggal 16 WIB
            </p>
          </div>
          {configured && (
            <span className="rounded-full bg-emerald-100 px-2 py-1 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
              Aktif
            </span>
          )}
        </div>
        {configured && settings?.firstPayday && (
          <p className="tabular-nums font-medium text-zinc-600 dark:text-zinc-300">
            Mulai {formatExpenseDate(settings.firstPayday)}
          </p>
        )}
        {accounts.length < 2 && (
          <p className="font-medium text-zinc-600 dark:text-zinc-300">
            Tambahkan satu rekening utama dan satu rekening savings untuk membagi gaji.
          </p>
        )}
        {accounts.length >= 2 && (
          <>
            <IncomeAccountPicker accounts={accounts} label={`Rekening utama${mainAmount === undefined ? '' : ` · ${formatIDR(mainAmount)}`}`}
              value={accountId} onChange={(id) => {
                setAccountChoice(id);
                if (savingsAccountId === id) setSavingsChoice('');
              }} />
            <IncomeAccountPicker accounts={eligibleSavings} label={`Rekening savings${savingsAmount === undefined ? '' : ` · ${formatIDR(savingsAmount)}`}`}
              value={savingsAccountId === accountId ? '' : savingsAccountId} onChange={setSavingsChoice} />
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={primary} disabled={!validAccounts || unchanged}>
                {configured ? 'Simpan rekening' : 'Aktifkan gaji otomatis'}
              </button>
              {settings?.enabled && (
                <button type="button" onClick={() => void save(false)}
                  className="cursor-pointer rounded-full bg-white px-3.5 py-2 text-xs font-bold dark:bg-white/10">
                  Nonaktifkan
                </button>
              )}
            </div>
          </>
        )}
        {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
        {notice && <p role="status" className="text-emerald-700 dark:text-emerald-300">{notice}</p>}
      </fieldset>
    </form>
  );
}

export function IncomePanel({ onAddAccount }: { onAddAccount: () => void }) {
  const accounts = usePockoStore((state) => state.accounts);
  const entries = usePockoStore((state) => state.incomeEntries);
  const salaryAccountId = usePockoStore((state) => state.salarySettings?.accountId);
  const addIncome = usePockoStore((state) => state.addIncome);
  const saving = usePockoStore((state) => state.moneySaving);
  const today = useJakartaToday();
  const [accountChoice, setAccountChoice] = useState<string>();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [receivedOn, setReceivedOn] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const request = useRef<{ key: string; id: string }>(null);
  const names = new Map(accounts.map((account) => [account.id, account.name]));
  const accountId = accountChoice ?? salaryAccountId ?? defaultSpendAccountId(accounts) ?? '';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    const input = { accountId, title: title.trim(), amount: Number(amount), receivedOn: receivedOn || today };
    const key = JSON.stringify(input);
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
    try {
      await addIncome(request.current.id, input);
      request.current = null;
      setTitle('');
      setAmount('');
      setReceivedOn('');
      setNotice('Pemasukan dicatat dan saldo diperbarui.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Pemasukan belum bisa dicatat.');
    }
  }

  return (
    <>
      {accounts.length === 0 ? (
        <div className="mt-4 space-y-2">
          <p className="text-sm text-zinc-600 dark:text-zinc-300">Tambahkan akun untuk menerima pemasukan.</p>
          <button type="button" onClick={onAddAccount} className={primary}>Tambah akun</button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4">
          <fieldset disabled={saving} className="space-y-2.5 text-xs font-bold">
            <IncomeAccountPicker accounts={accounts} label="Akun tujuan" value={accountId} onChange={setAccountChoice} />
            <label className="block">Nama pemasukan
              <input required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)}
                className={field} placeholder="Contoh bonus atau freelance" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label>Nominal (Rp)
                <input required type="number" min={1} max={Number.MAX_SAFE_INTEGER} step={1} value={amount}
                  onChange={(event) => setAmount(event.target.value)} className={field + ' tabular-nums'} />
              </label>
              <label>Tanggal diterima
                <input required type="date" max={today} value={receivedOn || today}
                  onChange={(event) => setReceivedOn(event.target.value)} className={field + ' tabular-nums'} />
              </label>
            </div>
            {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
            {notice && <p role="status" className="text-emerald-700 dark:text-emerald-300">{notice}</p>}
            <button type="submit" className={`${primary} flex w-full items-center justify-center gap-1.5`}>
              <Plus aria-hidden="true" className="h-3.5 w-3.5" /> Catat pemasukan
            </button>
          </fieldset>
        </form>
      )}
      <SalarySettings />
      <section className="mt-5 border-t border-zinc-900/8 pt-4 dark:border-white/10">
        <h4 className="text-sm font-extrabold">Riwayat pemasukan</h4>
        {entries.length === 0 ? (
          <p className="mt-2 text-xs text-zinc-500">Belum ada pemasukan tercatat.</p>
        ) : (
          <ul className="mt-1 divide-y divide-zinc-900/8 dark:divide-white/10">
            {entries.map((entry) => (
              <li key={entry.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="wrap-break-word text-sm font-bold">{entry.title}</p>
                  <p className="tabular-nums text-xs text-zinc-600 dark:text-zinc-300">
                    <time dateTime={entry.receivedOn}>{formatExpenseDate(entry.receivedOn)}</time>
                    {' · '}{names.get(entry.accountId) ?? 'Akun'}{entry.salaryCycle && ' · Otomatis'}
                  </p>
                </div>
                <span className="tabular-nums shrink-0 text-sm font-bold text-emerald-700 dark:text-emerald-300">+{formatIDR(entry.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
