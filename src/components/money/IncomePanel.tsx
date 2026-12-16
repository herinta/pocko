import { AmountInput } from '../shared/AmountInput';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { CalendarClock, Plus } from 'lucide-react';
import { defaultSpendAccountId, identifySalaryAccounts, useJakartaToday, usePockoStore } from '../../store/usePockoStore';
import type { AccountItem, IncomeEntry } from '../../types/pocko';
import { formatIDR } from '../../utils/currency';
import { formatExpenseDate } from '../../utils/expenseDate';

const field = 'field mt-1';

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
        <option className="text-zinc-900" value="">Choose account</option>
        {accounts.map((account) => (
          <option key={account.id} className="text-zinc-900" value={account.id}>
            {account.name} · {account.institution}{account.last4 && ` •• ${account.last4}`}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SalarySettings() {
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
      setNotice(enabled ? 'Salary schedule saved.' : 'Automatic salary paused.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save salary settings.');
    }
  }

  return (
    <form className="pocko-card mt-4 p-4"
      onSubmit={(event) => { event.preventDefault(); void save(true); }}>
      <fieldset disabled={saving} className="space-y-2.5 text-xs font-bold">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h4 className="flex items-center gap-1.5 text-sm font-extrabold">
              <CalendarClock aria-hidden="true" className="h-4 w-4 tone-accent" /> Automatic salary
            </h4>
            <p className="tabular-nums mt-1 font-medium text-muted">
              {settings ? `${formatIDR(settings.monthlyAmount)} · ` : ''}On the 16th, Jakarta time
            </p>
          </div>
          {configured && (
            <span className="tint rounded-full px-2 py-1">
              Active
            </span>
          )}
        </div>
        {configured && settings?.firstPayday && (
          <p className="tabular-nums font-medium text-muted">
            Starting {formatExpenseDate(settings.firstPayday)}
          </p>
        )}
        {accounts.length < 2 && (
          <p className="font-medium text-muted">
            Add a primary account and a savings account to split your salary.
          </p>
        )}
        {accounts.length >= 2 && (
          <>
            <IncomeAccountPicker accounts={accounts} label={`Primary account${mainAmount === undefined ? '' : ` · ${formatIDR(mainAmount)}`}`}
              value={accountId} onChange={(id) => {
                setAccountChoice(id);
                if (savingsAccountId === id) setSavingsChoice('');
              }} />
            <IncomeAccountPicker accounts={eligibleSavings} label={`Savings account${savingsAmount === undefined ? '' : ` · ${formatIDR(savingsAmount)}`}`}
              value={savingsAccountId === accountId ? '' : savingsAccountId} onChange={setSavingsChoice} />
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn" disabled={!validAccounts || unchanged}>
                {configured ? 'Save accounts' : 'Enable automatic salary'}
              </button>
              {settings?.enabled && (
                <button type="button" onClick={() => void save(false)}
                  className="btn-secondary">
                  Disable
                </button>
              )}
            </div>
          </>
        )}
        {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
        {notice && <p role="status" className="tone-accent">{notice}</p>}
      </fieldset>
    </form>
  );
}

export function IncomePanel({ onAddAccount, correction, onClose }: {
  onAddAccount: () => void;
  correction?: { entry: IncomeEntry; deleting: boolean };
  onClose?: (message?: string) => void;
}) {
  const correctIncome = usePockoStore((state) => state.correctIncome);
  const accounts = usePockoStore((state) => state.accounts);
  const salaryAccountId = usePockoStore((state) => state.salarySettings?.accountId);
  const addIncome = usePockoStore((state) => state.addIncome);
  const saving = usePockoStore((state) => state.moneySaving);
  const today = useJakartaToday();
  const [accountChoice, setAccountChoice] = useState<string>();
  const [title, setTitle] = useState(correction?.entry.title ?? '');
  const [amount, setAmount] = useState(correction ? String(correction.entry.amount) : '');
  const [receivedOn, setReceivedOn] = useState(correction?.entry.receivedOn ?? '');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const request = useRef<{ key: string; id: string }>(null);
  const accountId = accountChoice ?? correction?.entry.accountId ?? salaryAccountId ?? defaultSpendAccountId(accounts) ?? '';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    const input = { accountId, title: title.trim(), amount: Number(amount), receivedOn: receivedOn || today };
    const key = JSON.stringify(input);
    if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
    try {
      if (correction) {
        await correctIncome(correction.entry, correction.deleting ? null : input);
        onClose?.(correction.deleting ? 'Income deleted and balance updated.' : 'Income and balance updated.');
        return;
      }
      await addIncome(request.current.id, input);
      request.current = null;
      setTitle('');
      setAmount('');
      setReceivedOn('');
      setNotice('Income recorded and balance updated.');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not record income.');
    }
  }

  return (
    <>
      {accounts.length === 0 ? (
        <div className="mt-4 space-y-2">
          <p className="text-sm text-muted">Add an account to receive income.</p>
          <button type="button" onClick={onAddAccount} className="btn">Add account</button>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-4">
          <fieldset disabled={saving} className="space-y-2.5 text-xs font-bold">
            {correction?.deleting ? (
              <p>Delete {title} and deduct {formatIDR(correction.entry.amount)} from the account?</p>
            ) : <>
            {correction && <h4 className="text-sm font-extrabold">Edit income</h4>}
            <IncomeAccountPicker accounts={accounts} label="Destination account" value={accountId} onChange={setAccountChoice} />
            <label className="block">Income name
              <input required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)}
                className={field} placeholder="e.g. Bonus or freelance work" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label>Amount (Rp)
                <AmountInput required min={1} max={Number.MAX_SAFE_INTEGER} step={1} value={amount}
                  onValueChange={setAmount} className={field + ' tabular-nums'} />
              </label>
              <label>Date received
                <input required type="date" max={today} value={receivedOn || today}
                  onChange={(event) => setReceivedOn(event.target.value)} className={field + ' tabular-nums'} />
              </label>
            </div>
            </>}
            {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
            {notice && <p role="status" className="tone-accent">{notice}</p>}
            <button type="submit" className={correction?.deleting ? 'btn-danger w-full' : 'btn w-full'}>
              {correction ? correction.deleting ? 'Delete income' : 'Save changes'
                : <><Plus aria-hidden="true" className="h-3.5 w-3.5" /> Record income</>}
            </button>
            {correction && <button type="button" className="btn-secondary w-full" onClick={() => onClose?.()}>Cancel</button>}
          </fieldset>
        </form>
      )}

    </>
  );
}
