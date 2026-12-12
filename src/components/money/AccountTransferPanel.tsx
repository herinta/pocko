import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowRight, ArrowRightLeft, Pencil, Trash2 } from 'lucide-react';
import { defaultSpendAccountId, usePockoStore } from '../../store/usePockoStore';
import type { AccountTransfer } from '../../types/pocko';
import { formatIDR } from '../../utils/currency';

const fieldClass = 'mt-1 w-full rounded-xl border border-zinc-900/10 bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/5 dark:text-white';
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export function AccountTransferPanel({ onAddAccount }: { onAddAccount: () => void }) {
  const accounts = usePockoStore((state) => state.accounts);
  const entries = usePockoStore((state) => state.accountTransfers);
  const transferBetweenAccounts = usePockoStore((state) => state.transferBetweenAccounts);
  const correctTransfer = usePockoStore((state) => state.correctTransfer);
  const saving = usePockoStore((state) => state.moneySaving);
  const [sourceId, setSourceId] = useState(defaultSpendAccountId(accounts) ?? '');
  const [destinationId, setDestinationId] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [correction, setCorrection] = useState<{ entry: AccountTransfer; deleting: boolean } | null>(null);
  const request = useRef<{ key: string; id: string }>(null);
  const source = accounts.find((account) => account.id === sourceId);
  const destination = accounts.find((account) => account.id === destinationId);

  function cancelCorrection() {
    setCorrection(null);
    setError('');
    setSourceId(defaultSpendAccountId(accounts) ?? '');
    setDestinationId('');
    setAmount('');
    setNote('');
  }

  function startCorrection(entry: AccountTransfer, deleting: boolean) {
    setCorrection({ entry, deleting });
    setError('');
    setSuccess('');
    setSourceId(entry.fromAccountId);
    setDestinationId(entry.toAccountId);
    setAmount(String(entry.amount));
    setNote(entry.note);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSuccess('');
    try {
      if (correction?.deleting) {
        await correctTransfer(correction.entry, null);
        cancelCorrection();
        setSuccess('Transfer dihapus dan saldo dikembalikan.');
        return;
      }
      if (!source || !destination) return;
      const input = {
        fromAccountId: source.id, toAccountId: destination.id, amount: Number(amount), note: note.trim(),
      };
      if (correction) {
        await correctTransfer(correction.entry, input);
        cancelCorrection();
        setSuccess('Transfer dan saldo diperbarui.');
        return;
      }
      const key = JSON.stringify(input);
      if (request.current?.key !== key) request.current = { key, id: crypto.randomUUID() };
      await transferBetweenAccounts(request.current.id, input);
      request.current = null;
      setSuccess(`${formatIDR(input.amount)} dipindahkan ke ${destination.name}.`);
      setAmount('');
      setNote('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Transfer belum bisa dicatat.');
    }
  }

  return (
    <>
      {success && <p role="status" className="mt-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">{success}</p>}
      {correction?.deleting ? (
        <form onSubmit={handleSubmit} className="mt-4">
          <fieldset disabled={saving} className="space-y-3 text-sm">
            <h4 className="font-extrabold">Hapus transfer?</h4>
            <p className="tabular-nums text-zinc-600 dark:text-zinc-300">
              {formatIDR(correction.entry.amount)} akan dikembalikan ke akun asal.
            </p>
            {error && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{error}</p>}
            <div className="flex gap-2">
              <button type="button" onClick={cancelCorrection} className="flex-1 cursor-pointer rounded-full bg-zinc-100 py-2.5 text-xs font-bold dark:bg-white/8">
                Batal
              </button>
              <button type="submit" className="flex-1 cursor-pointer rounded-full bg-rose-700 py-2.5 text-xs font-bold text-white disabled:opacity-60">
                {saving ? 'Menyimpan…' : 'Hapus transfer'}
              </button>
            </div>
          </fieldset>
        </form>
      ) : accounts.length < 2 ? (
        <div className="mt-4 space-y-3 text-sm">
          <p className="text-zinc-600 dark:text-zinc-300">Tambahkan akun tujuan, misalnya e-wallet GoPay.</p>
          <button type="button" onClick={onAddAccount}
            className="cursor-pointer rounded-full bg-blue-600 px-4 py-2 text-xs font-bold text-white">
            Tambah akun
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4">
          <fieldset disabled={saving} className="space-y-3 text-xs font-bold text-zinc-600 dark:text-zinc-300">
            {correction && <h4 className="text-sm font-extrabold">Edit transfer</h4>}
            <label className="block">
              Dari akun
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
              Ke akun
              <select className={fieldClass} value={destinationId} onChange={(event) => setDestinationId(event.target.value)} required>
                <option value="" className="text-zinc-900">Pilih akun tujuan</option>
                {accounts.filter((account) => account.id !== sourceId).map((account) => (
                  <option key={account.id} value={account.id} className="text-zinc-900">
                    {account.name} · {account.institution}{account.last4 && ` •• ${account.last4}`}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              Nominal (Rp)
              <input type="number" inputMode="numeric" min={1} max={Number.MAX_SAFE_INTEGER} step={1} required
                value={amount} onChange={(event) => setAmount(event.target.value)} className={fieldClass + ' tabular-nums'} />
            </label>
            <label className="block">
              Catatan (opsional)
              <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={140}
                placeholder="Contoh top up untuk pesan makan" className={fieldClass} />
            </label>
            {error && <p role="alert" className="text-rose-700 dark:text-rose-300">{error}</p>}
            <button type="submit" className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-blue-600 py-3 text-sm font-bold text-white disabled:opacity-60">
              <ArrowRightLeft aria-hidden="true" className="h-4 w-4" />
              {saving ? 'Menyimpan…' : correction ? 'Simpan perubahan' : 'Catat transfer'}
            </button>
            {correction && (
              <button type="button" onClick={cancelCorrection}
                className="w-full cursor-pointer rounded-full bg-zinc-100 py-2.5 text-xs font-bold dark:bg-white/8">Batal</button>
            )}
          </fieldset>
        </form>
      )}

      {!correction && entries.length > 0 && (
        <section className="mt-5 border-t border-zinc-900/8 pt-4 dark:border-white/10">
          <h4 className="text-xs font-extrabold">Transfer terbaru</h4>
          <ul className="mt-1 divide-y divide-zinc-900/6 dark:divide-white/8">
            {entries.slice(0, 20).map((entry) => (
              <li key={entry.id} className="flex items-start justify-between gap-3 py-3 text-xs">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-1 font-bold">
                    {accounts.find((account) => account.id === entry.fromAccountId)?.name ?? 'Akun asal'}
                    <ArrowRight aria-label="ke" className="h-3 w-3" />
                    {accounts.find((account) => account.id === entry.toAccountId)?.name ?? 'Akun tujuan'}
                  </p>
                  {entry.note && <p className="wrap-break-word text-zinc-600 dark:text-zinc-300">{entry.note}</p>}
                  <time dateTime={entry.createdAt} className="tabular-nums text-zinc-500">
                    {dateFormat.format(new Date(entry.createdAt))}
                  </time>
                </div>
                <div className="shrink-0 text-right">
                  <span className="tabular-nums font-extrabold">{formatIDR(entry.amount)}</span>
                  <div className="mt-1 flex justify-end gap-1">
                    <button type="button" aria-label={`Edit transfer ${entry.note || formatIDR(entry.amount)}`}
                      className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10"
                      onClick={() => startCorrection(entry, false)} disabled={saving}>
                      <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" aria-label={`Hapus transfer ${entry.note || formatIDR(entry.amount)}`}
                      className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10"
                      onClick={() => startCorrection(entry, true)} disabled={saving}>
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
