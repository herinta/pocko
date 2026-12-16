import { useState, type FormEvent } from 'react';
import { CalendarDays, ChevronDown, Plus } from 'lucide-react';
import { useJakartaToday, usePockoStore } from '../../store/usePockoStore';
import { formatExpenseDate } from '../../utils/expenseDate';
import type { UpcomingBill } from '../../types/pocko';
import { billMonthLabel, billTotal, groupBills } from '../../utils/bills';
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
  const [expanded, setExpanded] = useState<string>();
  const [draft, setDraft] = useState<Item>();
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deleting, setDeleting] = useState<Item>();
  const groups = bills ? groupBills(upcoming) : [];
  const [confirmAll, setConfirmAll] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const payBillsEarly = usePockoStore((s) => s.payBillsEarly);

  function expand(month?: string) {
    setExpanded(month);
    setConfirmAll(false);
    setDeleting(undefined);
    setError('');
    setPaymentError('');
    setNotice('');
  }

  async function pay(entries: UpcomingBill[]) {
    setPaymentError('');
    setNotice('');
    try {
      await payBillsEarly(entries);
      setConfirmAll(false);
      const label = entries.length === 1 ? entries[0].title : billMonthLabel(entries[0].dueOn!.slice(0, 7));
      setNotice(label + ' paid in full · ' + formatIDR(billTotal(entries)));
    } catch (failure) {
      setPaymentError(failure instanceof Error ? failure.message : 'Could not pay bills.');
    }
  }

  function open(item?: Item) {
    expand(expanded);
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
        expand(draft.schedule.slice(0, 7));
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
    <form onSubmit={save} className={bills ? 'pocko-card p-4 sm:p-5' : undefined}>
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

  function row(item: Item, bill?: UpcomingBill) {
    const account = accounts.find((acc) => acc.id === item.accountId);
    const early = bill && item.schedule > today;
    const insufficient = account && account.balance < item.amount;
    if (deleting?.id === item.id) return (
      <div key={item.id} className="flex flex-wrap items-center gap-3 py-4 text-xs font-bold">
        <p className="flex-1 wrap-anywhere">Delete {item.title}?</p>
        <button className="btn-secondary btn-sm" disabled={saving} onClick={() => setDeleting(undefined)}>Cancel</button>
        <button disabled={saving} onClick={() => void change(item, true)} className="btn-danger btn-sm">Delete</button>
      </div>
    );
    return (
      <SwipeRow key={item.id} label={item.title} disabled={saving || confirmAll}
        onEdit={() => open(item)} onDelete={() => { setPaymentError(''); setDeleting(item); }}>
        <div className="flex items-center justify-between gap-2 py-4">
          <div className="min-w-0">
            <p className="wrap-anywhere text-sm font-extrabold">{item.title}</p>
            <p className="text-xs text-muted wrap-anywhere">
              {bill ? item.schedule ? formatExpenseDate(item.schedule) : 'Set date' : item.schedule}
              {' · '}{account?.name ?? 'No account'}
            </p>
            {bill && item.schedule && (!account || insufficient || !early) && (
              <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                {!account ? 'Choose a payment account' : insufficient ? 'Insufficient funds' : 'Payment pending'}
              </p>
            )}
          </div>
          <div className="shrink-0 text-right text-xs font-bold">
            <p className="tabular-nums">{formatIDR(item.amount)}</p>
            {early && account && !confirmAll && (
              <button type="button" disabled={saving || insufficient} className="btn btn-sm mt-1.5"
                onClick={() => void pay([bill])}>Pay early</button>
            )}
            {!bill && <button disabled={saving} onClick={() => void change(item, false)}
              aria-pressed={item.active} className="btn-secondary btn-sm mt-1">
              {item.active ? 'Active' : 'Inactive'}
            </button>}
          </div>
        </div>
      </SwipeRow>
    );
  }

  const messages = (
    <>
      {bills && billError && <p role="alert" className="mt-3 text-xs text-rose-600">{billError}</p>}
      {notice && <p role="status" className="mt-3 text-xs tone-accent">{notice}</p>}
      {error && <p role="alert" className="mt-3 text-xs text-rose-600">{error}</p>}
    </>
  );

  if (!bills) return (
    <>
      <button className="btn" onClick={() => open()}><Plus className="h-4 w-4" /> Add subscription</button>
      {messages}
      {subscriptions.length === 0 && <p className="mt-5 text-sm text-muted">No subscriptions yet.</p>}
      <div className="mt-3 divide-y divide-zinc-900/10 dark:divide-white/10">
        {subscriptions.map((sub) => row({ ...sub, title: sub.name, schedule: sub.cadence }))}
      </div>
    </>
  );

  return (
    <>
      <section aria-label="Total outstanding" className="pocko-card mb-5 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="tone-accent text-sm font-bold">Total outstanding</h2>
          <span className="tint rounded-full px-2.5 py-1 text-xs font-bold">
            {upcoming.length} {upcoming.length === 1 ? 'bill' : 'bills'}
          </span>
        </div>
        <p className="tabular-nums mt-2 text-3xl font-extrabold tracking-tight wrap-anywhere">{formatIDR(billTotal(upcoming))}</p>
      </section>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-muted">By due month</span>
        <button className="btn btn-sm" onClick={() => open()}><Plus className="h-4 w-4" /> Add bill</button>
      </div>
      {messages}
      {groups.length === 0 && <p className="pocko-card text-muted mt-4 p-5 text-sm">No pending bills.</p>}
      <div className="mt-4 space-y-3">
        {groups.map(({ month, bills: entries, total }) => {
          const active = expanded === month;
          const current = month === today.slice(0, 7);
          const canPayAll = entries.length > 1 && entries.every((bill) => bill.dueOn && bill.dueOn > today &&
            accounts.some((account) => account.id === bill.accountId));
          return (
            <section key={month} className="pocko-card">
              <button type="button" aria-expanded={active} disabled={saving}
                onClick={() => expand(active ? undefined : month)}
                className="flex w-full items-center gap-3 rounded-[24px] p-4 text-left">
                <span className="icon-tile size-10"><CalendarDays aria-hidden className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 text-xs font-semibold text-muted">
                    {billMonthLabel(month)}
                    {current && <span className="tint rounded-full px-2 py-0.5 text-[10px] font-bold">This month</span>}
                  </span>
                  <span className="tabular-nums block text-lg font-extrabold">{formatIDR(total)}</span>
                </span>
                <span className="text-muted text-xs">{entries.length} {entries.length === 1 ? 'bill' : 'bills'}</span>
                <ChevronDown aria-hidden className={active ? 'size-4 rotate-180' : 'size-4'} />
              </button>
              {active && (
                <div className="mx-4 border-t border-[var(--line)] pb-2">
                  <div className="divide-y divide-[var(--line)]">
                    {entries.map((bill) => row({ ...bill, schedule: bill.dueOn ?? '' }, bill))}
                  </div>
                  {canPayAll && !deleting && <div className="mb-2">
                    {confirmAll ? (
                      <div className="inset-panel space-y-2 p-3 text-xs">
                        <strong>Pay {formatIDR(total)} in full?</strong>
                        {accounts.map((account) => {
                          const debit = billTotal(entries.filter((bill) => bill.accountId === account.id));
                          return debit > 0 && (
                            <div key={account.id} className="flex justify-between gap-2">
                              <span className="wrap-anywhere">{account.name}</span>
                              <span className="tabular-nums font-semibold">−{formatIDR(debit)}</span>
                            </div>
                          );
                        })}
                        <div className="flex flex-wrap justify-end gap-2 pt-2">
                          <button className="btn-secondary btn-sm" disabled={saving}
                            onClick={() => { setConfirmAll(false); setPaymentError(''); }}>Cancel</button>
                          <button className="btn btn-sm" disabled={saving} onClick={() => void pay(entries)}>Confirm payment</button>
                        </div>
                      </div>
                    ) : (
                      <button type="button" className="btn-secondary w-full" disabled={saving}
                        onClick={() => { setConfirmAll(true); setPaymentError(''); }}>Pay all early</button>
                    )}
                  </div>}
                  {paymentError && <p role="alert" className="mb-2 text-xs text-rose-700 dark:text-rose-300">{paymentError}</p>}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
