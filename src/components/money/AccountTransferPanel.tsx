import { AmountInput } from '../shared/AmountInput';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { defaultSpendAccountId, usePockoStore } from '../../store/usePockoStore';
import type { AccountTransfer } from '../../types/pocko';
import { formatIDR } from '../../utils/currency';

const fieldClass = 'field mt-1';

interface TransferPanelProps {
  onAddAccount: () => void;
  correction?: { entry: AccountTransfer; deleting: boolean };
  onClose?: (message?: string) => void;
}

export function AccountTransferPanel({ onAddAccount, correction, onClose }: TransferPanelProps) {
  const accounts = usePockoStore((state) => state.accounts);
  const transferBetweenAccounts = usePockoStore((state) => state.transferBetweenAccounts);
  const correctTransfer = usePockoStore((state) => state.correctTransfer);
  const saving = usePockoStore((state) => state.moneySaving);
  const [sourceId, setSourceId] = useState(correction?.entry.fromAccountId ?? defaultSpendAccountId(accounts) ?? '');
  const [destinationId, setDestinationId] = useState(correction?.entry.toAccountId ?? '');
  const [amount, setAmount] = useState(correction ? String(correction.entry.amount) : '');
  const [note, setNote] = useState(correction?.entry.note ?? '');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const request = useRef<{ key: string; id: string }>(null);
  const source = accounts.find((account) => account.id === sourceId);
  const destination = accounts.find((account) => account.id === destinationId);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');
    try {
      if (correction?.deleting) {
        await correctTransfer(correction.entry, null);
        onClose?.('Transfer deleted and balances restored.');
        return;
      }
      if (!source || !destination) return;
      const input = {
        fromAccountId: source.id, toAccountId: destination.id, amount: Number(amount), note: note.trim(),
      };
      if (correction) {
        await correctTransfer(correction.entry, input);
        onClose?.('Transfer and balances updated.');
        return;
      }
      const key = JSON.stringify(input);
      if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
      await transferBetweenAccounts(request.current.id, input);
      request.current = null;
      setSuccess(`${formatIDR(input.amount)} transferred to ${destination.name}.`);
      setAmount('');
      setNote('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not record the transfer.');
    }
  }

  return (
    <>
      {success && <p role="status" className="mt-3 text-xs font-bold tone-accent">{success}</p>}
      {correction?.deleting ? (
        <form onSubmit={handleSubmit} className="mt-4">
          <fieldset disabled={saving} className="space-y-3 text-sm">
            <h4 className="font-extrabold">Delete transfer?</h4>
            <p className="tabular-nums text-muted">
              {formatIDR(correction.entry.amount)} will be returned to the source account.
            </p>
            {error && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
            <div className="flex gap-2">
              <button type="button" onClick={() => onClose?.()} className="btn-secondary flex-1">
                Cancel
              </button>
              <button type="submit" className="btn-danger flex-1">
                {saving ? 'Saving…' : 'Delete transfer'}
              </button>
            </div>
          </fieldset>
        </form>
      ) : accounts.length < 2 ? (
        <div className="mt-4 space-y-3 text-sm">
          <p className="text-muted">Add a destination account, such as a GoPay wallet.</p>
          <button type="button" onClick={onAddAccount}
            className="btn btn-sm">
            Add account
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4">
          <fieldset disabled={saving} className="space-y-3 text-xs font-bold text-muted">
            {correction && <h4 className="text-sm font-extrabold">Edit transfer</h4>}
            <label className="block">
              From account
              <select className={fieldClass} value={sourceId} required onChange={(event) => {
                const id = event.target.value;
                setSourceId(id);
                if (destinationId === id) setDestinationId('');
              }}>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id} className="text-zinc-900">
                    {account.name} · {formatIDR(account.balance)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              To account
              <select className={fieldClass} value={destinationId} onChange={(event) => setDestinationId(event.target.value)} required>
                <option value="" className="text-zinc-900">Select destination</option>
                {accounts.filter((account) => account.id !== sourceId).map((account) => (
                  <option key={account.id} value={account.id} className="text-zinc-900">
                    {account.name} · {account.institution}{account.last4 && ` •• ${account.last4}`}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              Amount (Rp)
              <AmountInput min={1} max={Number.MAX_SAFE_INTEGER} step={1} required
                value={amount} onValueChange={setAmount} className={fieldClass + ' tabular-nums'} />
            </label>
            <label className="block">
              Note (optional)
              <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={140}
                placeholder="e.g. Food delivery top-up" className={fieldClass} />
            </label>
            {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
            <button type="submit" className="btn w-full">
              <ArrowRightLeft aria-hidden="true" className="h-4 w-4" />
              {saving ? 'Saving…' : correction ? 'Save changes' : 'Record transfer'}
            </button>
            {correction && (
              <button type="button" onClick={() => onClose?.()}
                className="btn-secondary w-full">Cancel</button>
            )}
          </fieldset>
        </form>
      )}

    </>
  );
}
