import { AmountInput } from '../shared/AmountInput';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { usePockoStore } from '../../store/usePockoStore';
import type { AccountItem } from '../../types/pocko';

interface AccountFormProps {
  account?: AccountItem;
  onSaved: () => void;
}

const fieldClass = 'mt-1 w-full rounded-2xl border border-zinc-900/10 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/5 dark:text-white';

export function AccountForm({ account, onSaved }: AccountFormProps) {
  const saveAccount = usePockoStore((s) => s.saveAccount);
  const saving = usePockoStore((s) => s.moneySaving);
  const [name, setName] = useState(account?.name ?? '');
  const [institution, setInstitution] = useState(account?.institution ?? '');
  const [last4, setLast4] = useState(account?.last4 ?? '');
  const [accountType, setAccountType] = useState(account?.accountType ?? 'checking');
  const [balance, setBalance] = useState(account ? String(account.balance) : '0');
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      await saveAccount({ name, institution, last4, accountType, balance: Number(balance) }, account);
      onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save this account.');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4">
      <fieldset disabled={saving} className="space-y-3 text-xs font-bold text-zinc-600 dark:text-zinc-300">
        <label className="block">
          Account name
          <input className={fieldClass} value={name} onChange={(event) => setName(event.target.value)} maxLength={60} required />
        </label>
        <label className="block">
          Bank or institution
          <input className={fieldClass} value={institution} onChange={(event) => setInstitution(event.target.value)} maxLength={60} required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            {accountType === 'e_wallet' ? 'Last four digits (optional)' : 'Last four digits'}
            <input className={fieldClass + ' tabular-nums'} inputMode="numeric" pattern="[0-9]{4}" maxLength={4}
              value={last4} onChange={(event) => setLast4(event.target.value.replace(/\D/g, ''))} required={accountType !== 'e_wallet'} />
          </label>
          <label className="block">
            Account type
            <select className={fieldClass} value={accountType}
              onChange={(event) => setAccountType(event.target.value as AccountItem['accountType'])}>
              <option value="checking" className="text-zinc-900">Checking</option>
              <option value="savings" className="text-zinc-900">Savings</option>
              <option value="e_wallet" className="text-zinc-900">E-wallet</option>
            </select>
          </label>
        </div>
        <label className="block">
          Balance (Rp)
          <AmountInput className={fieldClass + ' tabular-nums'} min={0} step={account && !Number.isInteger(account.balance) ? 'any' : 1}
            value={balance} onValueChange={setBalance} required />
        </label>
        {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
        <button type="submit"
          className="w-full cursor-pointer rounded-full bg-blue-600 py-3 text-sm font-bold text-white disabled:opacity-60">
          {saving ? 'Saving…' : account ? 'Save changes' : 'Add account'}
        </button>
      </fieldset>
    </form>
  );
}
