import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowRightLeft,
  Banknote,
  CalendarClock,
  ChevronRight,
  List,
  Pencil,
  PiggyBank,
  PieChart as PieChartIcon,
  Plus,
  Repeat,
  Search,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { identifySalaryAccounts, totalAccountBalance, useJakartaToday, useMonthlyBudgets, usePockoStore, useSpendingBreakdown } from '../../store/usePockoStore';
import type { AccountItem, UpcomingBill } from '../../types/pocko';
import { formatIDR } from '../../utils/currency';
import { formatExpenseDate } from '../../utils/expenseDate';
import { AccountForm } from './AccountForm';
import { AccountTransferPanel } from './AccountTransferPanel';
import { ExpenseHistory } from './ExpenseHistory';
import { IncomePanel } from './IncomePanel';

interface MoneyViewProps {
  embedded?: boolean;
}

type ShortcutModalType = 'subscriptions' | 'recap' | 'account_form' | 'add_bill' | 'bill_date'
  | 'transfer' | 'expense_history' | 'income' | null;
const billMonthFormat = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', month: 'long', year: 'numeric' });

function AccountPicker({ accounts, value, onChange }: {
  accounts: AccountItem[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <label className="block text-[11px] font-bold text-zinc-500">
      Payment account
      <select value={value} onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-xl bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 dark:bg-white/5 dark:text-white">
        <option value="" className="text-zinc-900">No account</option>
        {accounts.map((account) => (
          <option key={account.id} value={account.id} className="text-zinc-900">
            {account.name} · {account.institution}{account.last4 && ` •• ${account.last4}`}
          </option>
        ))}
      </select>
    </label>
  );
}

export const MoneyView: React.FC<MoneyViewProps> = ({ embedded = false }) => {
  const titleId = React.useId();
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const accounts = usePockoStore((s) => s.accounts);
  const salarySettings = usePockoStore((s) => s.salarySettings);
  const salaryAccounts = identifySalaryAccounts(accounts, salarySettings);
  const incomeCount = usePockoStore((s) => s.incomeEntries.length);
  const saving = usePockoStore((s) => s.moneySaving);
  const reviewed = usePockoStore((s) => s.reviewedTransactions);
  const pendingReviewCount = usePockoStore((s) => s.reviewQueue.length);
  const breakdown = useSpendingBreakdown('month');
  const budgets = useMonthlyBudgets();
  const today = useJakartaToday();
  const totalBalance = totalAccountBalance(accounts);
  const upcomingBills = usePockoStore((s) => s.upcomingBills);
  const addUpcomingBill = usePockoStore((s) => s.addUpcomingBill);
  const updateUpcomingBillDate = usePockoStore((s) => s.updateUpcomingBillDate);
  const removeUpcomingBill = usePockoStore((s) => s.removeUpcomingBill);
  const subscriptions = usePockoStore((s) => s.subscriptions);
  const toggleSubscription = usePockoStore((s) => s.toggleSubscription);
  const addSubscription = usePockoStore((s) => s.addSubscription);
  const setMoneySubView = usePockoStore((s) => s.setMoneySubView);

  const [activeModal, setActiveModal] = useState<ShortcutModalType>(null);
  const [editingAccount, setEditingAccount] = useState<AccountItem>();
  const [formError, setFormError] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Form states for modal inputs
  const [newBillTitle, setNewBillTitle] = useState('');
  const [newBillAmount, setNewBillAmount] = useState('');
  const [newBillDue, setNewBillDue] = useState('');
  const [billAccount, setBillAccount] = useState('');
  const [billMonth, setBillMonth] = useState('');
  const [editingBill, setEditingBill] = useState<UpcomingBill>();
  const [editedBillDate, setEditedBillDate] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newSubAmount, setNewSubAmount] = useState('');
  const [newSubCadence, setNewSubCadence] = useState('');
  const [subAccount, setSubAccount] = useState('');

  React.useEffect(() => {
    if (!activeModal) return;
    const trigger = document.activeElement;
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLElement>('input, button')?.focus();
    return () => {
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, [activeModal]);

  const activeSubs = subscriptions.filter((s) => s.active);
  const query = searchOpen ? searchQuery.trim().toLowerCase() : '';
  const filteredAccounts = accounts.filter((a) =>
    [a.name, a.institution, a.last4].some((field) => field.toLowerCase().includes(query))
  );

  const billMonths = [...new Set(upcomingBills.flatMap((bill) => bill.dueOn ? [bill.dueOn.slice(0, 7)] : []))].sort();
  const selectedBillMonth = billMonths.includes(billMonth) ? billMonth : '';
  const filteredBills = upcomingBills
    .filter((bill) => bill.title.toLowerCase().includes(query) &&
      (!selectedBillMonth || bill.dueOn?.startsWith(selectedBillMonth)))
    .sort((a, b) => (a.dueOn ?? '9999-12-31').localeCompare(b.dueOn ?? '9999-12-31'));

  const openModal = (modal: ShortcutModalType) => {
    setFormError('');
    setActiveModal(modal);
  };

  const editAccount = (account?: AccountItem) => {
    setEditingAccount(account);
    openModal('account_form');
  };

  const saveChange = async (action: () => Promise<void>) => {
    setFormError('');
    try {
      await action();
      return true;
    } catch (failure) {
      setFormError(failure instanceof Error ? failure.message : 'Could not save changes.');
      return false;
    }
  };

  const handleAddBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!await saveChange(() => addUpcomingBill({
      title: newBillTitle, amount: Number(newBillAmount), dueOn: newBillDue,
      accountId: billAccount || undefined,
    }))) return;
    setNewBillTitle('');
    setNewBillAmount('');
    if (selectedBillMonth) setBillMonth(newBillDue.slice(0, 7));
    setNewBillDue('');
    setBillAccount('');
    openModal(null);
  };

  const editBillDate = (bill: UpcomingBill) => {
    setEditingBill(bill);
    setEditedBillDate(bill.dueOn ?? '');
    openModal('bill_date');
  };

  const handleBillDate = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingBill || !await saveChange(() => updateUpcomingBillDate(editingBill.id, editedBillDate))) return;
    if (selectedBillMonth) setBillMonth(editedBillDate.slice(0, 7));
    openModal(null);
  };

  const handleAddSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!await saveChange(() => addSubscription({
      name: newSubName, amount: Number(newSubAmount), cadence: newSubCadence,
      accountId: subAccount || undefined,
    }))) return;
    setNewSubName('');
    setNewSubAmount('');
    setNewSubCadence('');
    setSubAccount('');
  };

  return (
    <div className={embedded ? 'w-full' : 'mx-auto flex w-full max-w-[430px] flex-col px-4 pt-4 pb-28'}>
      {/* Mobile Header */}
      {!embedded && (
        <header className="relative z-10 flex items-center justify-between">
          <h1 className="text-[26px] font-extrabold tracking-tight text-zinc-900 dark:text-white">
            Money
          </h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Search accounts and bills"
              onClick={() => setSearchOpen((v) => !v)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/80 text-zinc-800 shadow-xs backdrop-blur-md transition hover:bg-white dark:bg-white/10 dark:text-zinc-100"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Open spending breakdown"
              onClick={() => setMoneySubView('breakdown')}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/80 text-zinc-800 shadow-xs backdrop-blur-md transition hover:bg-white dark:bg-white/10 dark:text-zinc-100"
            >
              <PieChartIcon className="h-4 w-4" />
            </button>
          </div>
        </header>
      )}

      {/* Optional Quick Search */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="relative z-10 mt-3 overflow-hidden"
          >
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter accounts and bills…"
              className="w-full rounded-2xl border border-zinc-900/10 bg-white px-4 py-2.5 text-sm text-zinc-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#15222C] dark:text-white"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Total Balance */}
      <div className={`relative z-10 flex flex-col items-center text-center ${embedded ? 'pt-1' : 'mt-4'}`}>
        <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
          Across {accounts.length} accounts
        </span>
        <div className="tabular-nums mt-0.5 text-[34px] font-extrabold leading-none tracking-tight text-zinc-900 sm:text-[38px] dark:text-white">
          {formatIDR(totalBalance)}
        </div>
      </div>

      {/* Accounts + Safe to Spend Card */}
      <div className="pocko-card relative z-10 mt-5 rounded-[28px] p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-extrabold">Accounts</h2>
          <div className="flex flex-wrap justify-end gap-1.5">
            <button type="button" onClick={() => openModal('transfer')}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-bold dark:bg-white/8">
              <ArrowRightLeft aria-hidden="true" className="h-3.5 w-3.5" /> Transfer
            </button>
            <button type="button" onClick={() => editAccount()}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">
              <Plus className="h-3.5 w-3.5" /> Add account
            </button>
          </div>
        </div>
        <div className="divide-y divide-zinc-900/6 dark:divide-white/8">
          {filteredAccounts.length === 0 && <p className="py-2 text-xs text-zinc-500">{query ? 'No matching accounts.' : 'No accounts yet.'}</p>}
          {filteredAccounts.map((acc) => (
            <button
              key={acc.id}
              type="button"
              aria-label={`Edit ${acc.name}`}
              onClick={() => editAccount(acc)}
              className="flex w-full cursor-pointer items-center justify-between py-2.5 text-left transition first:pt-1 hover:opacity-80"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#13293D] text-sm font-extrabold text-white shadow-xs">
                  {acc.accountType === 'e_wallet' ? <Wallet aria-hidden="true" className="h-4 w-4" /> : acc.institution.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-bold text-zinc-900 dark:text-white">
                    {acc.name}
                    {acc.id === salaryAccounts.accountId && (
                      <span role="img" aria-label="Rekening gaji" title="Rekening gaji"
                        className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-200">
                        <Banknote aria-hidden="true" className="h-3 w-3" />
                      </span>
                    )}
                    {acc.id === salaryAccounts.savingsAccountId && (
                      <span role="img" aria-label="Rekening savings" title="Rekening savings"
                        className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                        <PiggyBank aria-hidden="true" className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div className="tabular-nums text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {acc.institution}{acc.last4 && ` •• ${acc.last4}`}
                  </div>
                </div>
              </div>
              <div className="tabular-nums text-sm font-extrabold text-zinc-900 dark:text-white">
                {formatIDR(acc.balance)}
              </div>
            </button>
          ))}
        </div>

      </div>

      {/* Shortcuts */}
      <div className="relative z-10 mt-3.5 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => openModal('subscriptions')}
          className="pocko-card flex cursor-pointer flex-col items-start rounded-2xl p-3 text-left transition hover:-translate-y-0.5 active:scale-[0.98]"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            <Repeat className="h-3.5 w-3.5" />
          </span>
          <span className="mt-2.5 text-xs font-bold text-zinc-900 dark:text-white">
            Subscriptions
          </span>
          <span className="tabular-nums text-[10px] font-semibold text-zinc-500 dark:text-zinc-400">
            {activeSubs.length} active
          </span>
        </button>

        <button
          type="button"
          onClick={() => openModal('recap')}
          className="pocko-card flex cursor-pointer flex-col items-start rounded-2xl p-3 text-left transition hover:-translate-y-0.5 active:scale-[0.98]"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <span className="mt-2.5 text-xs font-bold text-zinc-900 dark:text-white">
            Review recap
          </span>
          <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
            {reviewed.length} reviewed
          </span>
        </button>


      </div>

      <button type="button" onClick={() => setMoneySubView('budget')}
        className="pocko-card relative z-10 mt-3.5 flex w-full cursor-pointer items-center justify-between gap-3 rounded-[22px] px-4 py-3 text-left">
        <span className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            <Wallet aria-hidden="true" className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-xs font-extrabold">Budget bulanan</span>
            <span className="tabular-nums block text-[11px] text-zinc-500">
              {budgets.length ? `${budgets.length} kategori siklus ini` : 'Atur batas per kategori'}
            </span>
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-400" />
      </button>

      <button type="button" onClick={() => openModal('expense_history')}
        className="pocko-card relative z-10 mt-3.5 flex w-full cursor-pointer items-center justify-between gap-3 rounded-[22px] px-4 py-3 text-left">
        <span className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
            <List aria-hidden="true" className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-xs font-extrabold">Riwayat pengeluaran</span>
            <span className="tabular-nums block text-[11px] text-zinc-500">{reviewed.length + pendingReviewCount} transaksi</span>
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-400" />
      </button>

      <button type="button" onClick={() => openModal('income')}
        className="pocko-card relative z-10 mt-3.5 flex w-full cursor-pointer items-center justify-between gap-3 rounded-[22px] px-4 py-3 text-left">
        <span className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            <ArrowDownLeft aria-hidden="true" className="h-4 w-4" />
          </span>
          <span>
            <span className="block text-xs font-extrabold">Pemasukan</span>
            <span className="tabular-nums block text-[11px] text-zinc-500">
              {incomeCount ? `${incomeCount} catatan terbaru` : 'Catat pemasukan dan atur gaji otomatis'}
            </span>
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-400" />
      </button>

      {/* Coming up */}
      <div className="relative z-10 mt-5">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white">Upcoming Bills</h2>
          <button
            type="button"
            onClick={() => openModal('add_bill')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-bold text-blue-600 shadow-xs transition hover:bg-white dark:bg-white/10 dark:text-blue-300"
          >
            <Plus className="h-3 w-3" />
            Add bill
          </button>
        </div>
        {billMonths.length > 0 && (
          <label className="mb-2 flex items-center gap-2 px-1 text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
            Bulan jatuh tempo
            <select value={selectedBillMonth} onChange={(event) => setBillMonth(event.target.value)}
              className="rounded-full border border-zinc-900/8 bg-white px-2.5 py-1 text-xs text-zinc-900 dark:border-white/10 dark:bg-[#15222C] dark:text-white">
              <option value="">Semua bulan</option>
              {billMonths.map((month) => (
                <option key={month} value={month}>{billMonthFormat.format(new Date(`${month}-01T00:00:00Z`))}</option>
              ))}
            </select>
          </label>
        )}

        <div className="pocko-card divide-y divide-zinc-900/6 overflow-hidden rounded-[24px] dark:divide-white/8">
          {filteredBills.length === 0 && <p className="p-4 text-xs text-zinc-500">{query || selectedBillMonth ? 'Tidak ada tagihan yang cocok.' : 'Belum ada tagihan.'}</p>}
          {filteredBills.map((bill) => (
            <div key={bill.id} className="flex items-center justify-between px-4 py-3.5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                  <CalendarClock className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-bold text-zinc-900 dark:text-white">
                    {bill.title}
                  </div>
                  <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {bill.dueOn ? <time dateTime={bill.dueOn}>{formatExpenseDate(bill.dueOn)}</time> : bill.dueLabel}
                    {' · '}{accounts.find((account) => account.id === bill.accountId)?.name ?? bill.accountName}
                    {bill.dueOn && bill.dueOn < today && <span className="block text-rose-700 dark:text-rose-300">Lewat jatuh tempo</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="tabular-nums text-xs font-extrabold text-zinc-900 dark:text-white">
                  {formatIDR(-bill.amount)}
                </span>
                <button type="button" aria-label={`Ubah tanggal ${bill.title}`} disabled={saving}
                  onClick={() => editBillDate(bill)}
                  className="cursor-pointer rounded-full p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-blue-600 dark:hover:bg-white/10">
                  <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${bill.title}`}
                  disabled={saving}
                  onClick={() => void saveChange(() => removeUpcomingBill(bill.id))}
                  className="cursor-pointer rounded-full p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-rose-500 dark:hover:bg-white/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
        {!activeModal && formError && <p role="alert" className="mt-2 text-xs text-rose-700 dark:text-rose-300">{formError}</p>}
      </div>

      {/* Quick link to April Breakdown on Mobile */}
      {!embedded && (
        <button
          type="button"
          onClick={() => setMoneySubView('breakdown')}
          className="pocko-card relative z-10 mt-3.5 flex cursor-pointer items-center justify-between rounded-[22px] px-4 py-3.5 text-left transition hover:scale-[1.01]"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
              <PieChartIcon className="h-4 w-4" />
            </span>
            <div>
              <div className="text-xs font-bold text-zinc-900 dark:text-white">
                Spending Breakdown
              </div>
              <div className="tabular-nums text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {breakdown.periodLabel} · {formatIDR(breakdown.totalSpent)}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-zinc-400" />
        </button>
      )}

      {createPortal(<AnimatePresence>
        {activeModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-xs sm:items-center"
            onClick={() => { if (!saving) openModal(null); }}
          >
            <motion.div
              initial={{ y: 24, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 16, opacity: 0, scale: 0.97 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              ref={dialogRef}
              aria-modal="true"
              aria-labelledby={titleId}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && !saving) openModal(null);
                if (event.key !== 'Tab') return;
                const controls = event.currentTarget.querySelectorAll<HTMLElement>(
                  'button:enabled, input:enabled, select:enabled, textarea:enabled'
                );
                const first = controls[0];
                const last = controls[controls.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                  event.preventDefault();
                  last?.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                  event.preventDefault();
                  first?.focus();
                }
              }}
              className="pocko-card max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-[28px] p-5"
            >
              <div className="flex items-center justify-between">
                <h3 id={titleId} className="text-base font-extrabold text-zinc-900 dark:text-white">
                  {activeModal === 'subscriptions' && 'Recurring Subscriptions'}
                  {activeModal === 'recap' && 'Spending Review Recap'}
                  {activeModal === 'account_form' && (editingAccount ? 'Edit account' : 'Add account')}
                  {activeModal === 'add_bill' && 'Add Upcoming Bill'}
                  {activeModal === 'bill_date' && 'Ubah tanggal tagihan'}
                  {activeModal === 'transfer' && 'Transfer antar akun'}
                  {activeModal === 'expense_history' && 'Riwayat pengeluaran'}
                  {activeModal === 'income' && 'Pemasukan'}
                </h3>
                <button
                  type="button"
                  aria-label="Close"
                  disabled={saving}
                  onClick={() => openModal(null)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-white/10 dark:text-zinc-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {formError && <p role="alert" className="mt-3 text-xs text-rose-700 dark:text-rose-300">{formError}</p>}

              {activeModal === 'account_form' && (
                <AccountForm key={editingAccount?.id ?? 'new'} account={editingAccount} onSaved={() => openModal(null)} />
              )}
              {activeModal === 'transfer' && <AccountTransferPanel onAddAccount={() => editAccount()} />}
              {activeModal === 'expense_history' && <ExpenseHistory />}
              {activeModal === 'income' && <IncomePanel onAddAccount={() => editAccount()} />}

              {activeModal === 'subscriptions' && (
                <div className="mt-4 space-y-2.5">
                  {subscriptions.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between rounded-2xl bg-zinc-50 px-3.5 py-3 dark:bg-white/5"
                    >
                      <div>
                        <div className={`text-sm font-bold ${sub.active ? 'text-zinc-900 dark:text-white' : 'text-zinc-400 line-through'}`}>
                          {sub.name}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {sub.cadence}
                          {sub.accountId && accounts.some((account) => account.id === sub.accountId) &&
                            ` · ${accounts.find((account) => account.id === sub.accountId)?.name}`}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="tabular-nums text-sm font-bold text-zinc-900 dark:text-white">
                          {formatIDR(sub.amount)}
                        </span>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void saveChange(() => toggleSubscription(sub.id))}
                          className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                            sub.active
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                              : 'bg-zinc-200 text-zinc-600 dark:bg-white/10 dark:text-zinc-400'
                          }`}
                        >
                          {sub.active ? 'Active' : 'Paused'}
                        </button>
                      </div>
                    </div>
                  ))}

                  <form
                    onSubmit={handleAddSubscription}
                    className="mt-3 space-y-2 rounded-2xl border border-zinc-900/8 p-3 dark:border-white/10"
                  >
                    <div className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400">
                      + Add subscription
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={newSubName}
                        aria-label="Subscription name"
                        required
                        onChange={(e) => setNewSubName(e.target.value)}
                        placeholder="e.g. YouTube Premium"
                        className="min-w-0 flex-1 rounded-xl bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none dark:bg-white/5 dark:text-white"
                      />
                      <input
                        type="number"
                        min="1"
                        step="1"
                        aria-label="Subscription amount (Rp)"
                        required
                        value={newSubAmount}
                        onChange={(e) => setNewSubAmount(e.target.value)}
                        placeholder="Rp"
                        className="tabular-nums w-24 rounded-xl bg-zinc-50 px-3 py-2 text-xs font-bold text-zinc-900 outline-none dark:bg-white/5 dark:text-white"
                      />
                    </div>
                    <label className="block text-[11px] font-bold text-zinc-500">
                      Billing schedule
                      <input value={newSubCadence} onChange={(event) => setNewSubCadence(event.target.value)}
                        required placeholder="e.g. Monthly · 14th"
                        className="mt-1 w-full rounded-xl bg-zinc-50 px-3 py-2.5 text-sm text-zinc-900 dark:bg-white/5 dark:text-white" />
                    </label>
                    <AccountPicker accounts={accounts} value={subAccount} onChange={setSubAccount} />
                    <button type="submit" disabled={saving} className="w-full cursor-pointer rounded-full bg-blue-600 py-2.5 text-xs font-bold text-white disabled:opacity-60">
                      {saving ? 'Saving…' : 'Add subscription'}
                    </button>
                  </form>
                </div>
              )}

              {activeModal === 'recap' && (
                <div className="mt-4 space-y-3 text-sm">
                  {reviewed.length === 0 ? (
                    <p className="text-zinc-500">Review a spend to see your recap here.</p>
                  ) : (
                    <dl className="divide-y divide-zinc-900/6 rounded-2xl bg-zinc-50 px-4 dark:divide-white/8 dark:bg-white/5">
                      {([
                        ['worth_it', 'Worth it'], ['okay', 'Okay'], ['regret', 'Regret'],
                      ] as const).map(([reaction, label]) => {
                        const matches = reviewed.filter((transaction) => transaction.reaction === reaction);
                        return (
                          <div key={reaction} className="flex justify-between gap-2 py-3">
                            <dt>{label}</dt>
                            <dd className="tabular-nums font-bold">
                              {matches.length} · {formatIDR(matches.reduce((sum, transaction) => sum + transaction.amount, 0))}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  )}
                </div>
              )}
              {activeModal === 'add_bill' && (
                <form onSubmit={handleAddBill} className="mt-4 space-y-3">
                  <div>
                    <label htmlFor={`${titleId}-bill-name`} className="text-[11px] font-bold text-zinc-500">Nama tagihan</label>
                    <input
                      id={`${titleId}-bill-name`}
                      type="text"
                      required
                      value={newBillTitle}
                      onChange={(e) => setNewBillTitle(e.target.value)}
                      placeholder="e.g. Listrik PLN, Cicilan Motor"
                      className="mt-1 w-full rounded-2xl bg-zinc-50 px-3.5 py-2.5 text-sm font-medium text-zinc-900 outline-none dark:bg-white/5 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor={`${titleId}-bill-amount`} className="text-[11px] font-bold text-zinc-500">Nominal (Rp)</label>
                    <input
                      id={`${titleId}-bill-amount`}
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={newBillAmount}
                      onChange={(e) => setNewBillAmount(e.target.value)}
                      placeholder="450000"
                      className="tabular-nums mt-1 w-full rounded-2xl bg-zinc-50 px-3.5 py-2.5 text-sm font-bold text-zinc-900 outline-none dark:bg-white/5 dark:text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor={`${titleId}-bill-due`} className="text-[11px] font-bold text-zinc-500">Tanggal jatuh tempo</label>
                    <input
                      id={`${titleId}-bill-due`}
                      type="date"
                      required
                      value={newBillDue}
                      onChange={(e) => setNewBillDue(e.target.value)}
                      className="mt-1 w-full rounded-2xl bg-zinc-50 px-3.5 py-2.5 text-xs font-medium text-zinc-900 outline-none dark:bg-white/5 dark:text-white"
                    />
                  </div>
                  <AccountPicker accounts={accounts} value={billAccount} onChange={setBillAccount} />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full cursor-pointer rounded-full bg-blue-600 py-3 text-xs font-bold text-white disabled:opacity-60"
                  >
                    {saving ? 'Saving…' : 'Save upcoming bill'}
                  </button>
                </form>
              )}
              {activeModal === 'bill_date' && editingBill && (
                <form onSubmit={handleBillDate} className="mt-4 space-y-3">
                  <p className="text-sm font-bold">{editingBill.title}</p>
                  <label className="block text-[11px] font-bold text-zinc-500">
                    Tanggal jatuh tempo
                    <input type="date" required value={editedBillDate}
                      onChange={(event) => setEditedBillDate(event.target.value)}
                      className="mt-1 w-full rounded-2xl bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-900 dark:bg-white/5 dark:text-white" />
                  </label>
                  <button type="submit" disabled={saving}
                    className="w-full cursor-pointer rounded-full bg-blue-600 py-3 text-xs font-bold text-white disabled:opacity-60">
                    {saving ? 'Menyimpan…' : 'Simpan tanggal'}
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </div>
  );
};
