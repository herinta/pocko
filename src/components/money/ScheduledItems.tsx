import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useJakartaToday, usePockoStore } from '../../store/usePockoStore';
import { formatExpenseDate } from '../../utils/expenseDate';
import { formatIDR } from '../../utils/currency';
import { SwipeRow } from '../shared/SwipeRow';
import { AmountInput } from '../shared/AmountInput';

const field = 'field mt-1 block';

interface Item {
  id: string;
  title: string;
  amount: number;
  accountId?: string;
  schedule: string;
  active?: boolean;
}

export function ScheduledItems({ bills }: { bills: boolean }) {
  const today = useJakartaToday();
  const accounts = usePockoStore((s) => s.accounts);
  const upcoming = usePockoStore((s) => s.upcomingBills);
  const subscriptions = usePockoStore((s) => s.subscriptions);
  const billError = usePockoStore((s) => s.billError);
  const saving = usePockoStore((s) => s.moneySaving);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [draft, setDraft] = useState<Item>();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deleting, setDeleting] = useState<Item>();
  const items: Item[] = bills
    ? upcoming.filter((bill) => !month || bill.dueOn?.startsWith(month))
      .map((bill) => ({ ...bill, schedule: bill.dueOn ?? '' }))
      .sort((a, b) => a.schedule.localeCompare(b.schedule))
    : subscriptions.map((sub) => ({ ...sub, title: sub.name, schedule: sub.cadence }));

  function open(item?: Item) {
    setError('');
    setNotice('');
    setAmount(item ? String(item.amount) : '');
    setDraft(item ?? {
      id: '', title: '', amount: 0, schedule: '', accountId: bills ? accounts[0]?.id : undefined,
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || saving) return;
    setError('');
    const store = usePockoStore.getState();
    const common = { amount: Number(amount), accountId: draft.accountId || undefined };
    try {
      if (bills) {
        const input = { ...common, title: draft.title, dueOn: draft.schedule };
        if (draft.id) await store.updateUpcomingBill(draft.id, input);
        else await store.addUpcomingBill(input);
        setMonth(draft.schedule.slice(0, 7));
      } else {
        await store.saveSubscription({ ...common, name: draft.title, cadence: draft.schedule }, draft.id || undefined);
      }
      setNotice('Changes saved.');
      setDraft(undefined);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not save changes.');
    }
  }

  async function change(item: Item, remove: boolean) {
    setError('');
    setNotice('');
    const store = usePockoStore.getState();
    try {
      if (!remove) await store.toggleSubscription(item.id);
      else if (bills) await store.removeUpcomingBill(item.id);
      else await store.removeSubscription(item.id);
      setDeleting(undefined);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Change failed.');
    }
  }

  if (draft) return (
    <form onSubmit={save}>
      <fieldset disabled={saving} className="space-y-3 text-xs font-bold">
        <h2 className="text-base">{draft.id ? 'Edit' : 'Add'} {bills ? 'bill' : 'subscription'}</h2>
        <label className="block">Name
          <input className={field} required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </label>
        <label className="block">Amount (Rp)
          <AmountInput className={field + ' tabular-nums'} min={1} required value={amount} onValueChange={setAmount} />
        </label>
        <label className="block">{bills ? 'Due date' : 'Billing schedule'}
          <input type={bills ? 'date' : 'text'} required value={draft.schedule} className={field}
            onChange={(e) => setDraft({ ...draft, schedule: e.target.value })} placeholder="Monthly on the 10th" />
        </label>
        <label className="block">Payment account
          <select className={field} required={bills} value={draft.accountId ?? ''}
            onChange={(e) => setDraft({ ...draft, accountId: e.target.value })}>
            <option value="">{bills ? 'Choose account' : 'No account'}</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
          </select>
        </label>
        {bills && <p className="font-medium text-muted">Pocko deducts the balance on the due date. Past-due bills are processed when saved.</p>}
        {error && <p role="alert" className="text-rose-600">{error}</p>}
        <div className="flex justify-end gap-4">
          <button type="button" className="btn-secondary" onClick={() => { setDraft(undefined); setError(''); }}>Cancel</button>
          <button type="submit" className="btn">Save</button>
        </div>
      </fieldset>
    </form>
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-2">
        {bills && <label className="min-w-0 text-xs font-bold">Due month
          <input type="month" className={field} value={month} onChange={(e) => setMonth(e.target.value)} />
        </label>}
        <button className="btn" onClick={() => open()}><Plus className="h-4 w-4" /> Add {bills ? 'bill' : 'subscription'}</button>
      </div>
      {bills && <button className="text-action mt-2"
        onClick={() => setMonth(month ? '' : today.slice(0, 7))}>{month ? 'All months' : 'This month'}</button>}
      {bills && billError && <p role="alert" className="mt-3 text-xs text-rose-600">{billError}</p>}
      {notice && <p role="status" className="mt-3 text-xs tone-accent">{notice}</p>}
      {error && <p role="alert" className="mt-3 text-xs text-rose-600">{error}</p>}
      {items.length === 0 && <p className="mt-5 text-sm text-muted">{bills ? 'No pending bills for these dates.' : 'No subscriptions yet.'}</p>}
      <div className="mt-3 divide-y divide-zinc-900/10 dark:divide-white/10">
        {items.map((item) => {
          const account = accounts.find((acc) => acc.id === item.accountId);
          if (deleting?.id === item.id) return (
            <div key={item.id} className="flex flex-wrap items-center gap-3 py-4 text-xs font-bold">
              <p className="flex-1">Delete {item.title}?</p>
              <button className="btn-secondary btn-sm" disabled={saving} onClick={() => setDeleting(undefined)}>Cancel</button>
              <button disabled={saving} onClick={() => void change(item, true)} className="btn-danger btn-sm">Delete</button>
            </div>
          );
          return (
            <SwipeRow key={item.id} label={item.title} disabled={saving} onEdit={() => open(item)} onDelete={() => setDeleting(item)}>
              <div className="flex items-center justify-between gap-2 py-4">
                <div className="min-w-0">
                  <p className="wrap-break-word text-sm font-extrabold">{item.title}</p>
                  <p className="text-xs text-muted">
                    {bills ? item.schedule ? formatExpenseDate(item.schedule) : 'Set date' : item.schedule}
                    {' · '}{account?.name ?? 'No account'}
                  </p>
                  {bills && item.schedule && item.schedule <= today && <p className="text-xs text-amber-700 dark:text-amber-300">
                    {!account ? 'Choose a payment account' : account.balance < item.amount ? 'Insufficient funds' : 'Payment pending'}
                  </p>}
                </div>
                <div className="shrink-0 text-right text-xs font-bold">
                  <p className="tabular-nums">{formatIDR(item.amount)}</p>
                  {!bills && <button disabled={saving} onClick={() => void change(item, false)}
                    aria-pressed={item.active} className="btn-secondary btn-sm mt-1">
                    {item.active ? 'Active' : 'Inactive'}
                  </button>}
                </div>
              </div>
            </SwipeRow>
          );
        })}
      </div>
    </>
  );
}
