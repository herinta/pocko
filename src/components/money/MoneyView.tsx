import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDownLeft, ArrowRightLeft, Banknote, CalendarClock, ChevronLeft, ChevronRight, List,
  PiggyBank, PieChart as PieChartIcon, Plus, Repeat, Search, Wallet,
} from 'lucide-react';
import { identifySalaryAccounts, totalAccountBalance, useJakartaToday, useMonthlyBudgets, usePockoStore } from '../../store/usePockoStore';
import type { AccountItem } from '../../types/pocko';
import { formatIDR } from '../../utils/currency';
import { SettingsButton } from '../shared/SettingsButton';
import { SwipeRow } from '../shared/SwipeRow';
import { AccountForm } from './AccountForm';
import { AccountTransferPanel } from './AccountTransferPanel';
import { IncomePanel } from './IncomePanel';
import { TransactionHistory } from './TransactionHistory';
import { ScheduledItems } from './ScheduledItems';

function AccountList({ preview = false, query = '' }: { preview?: boolean; query?: string }) {
  const accounts = usePockoStore((s) => s.accounts);
  const salarySettings = usePockoStore((s) => s.salarySettings);
  const salaryAccounts = identifySalaryAccounts(accounts, salarySettings);
  const setMoneySubView = usePockoStore((s) => s.setMoneySubView);
  const [editing, setEditing] = useState<AccountItem | 'new'>();
  const matches = accounts.filter((account) =>
    [account.name, account.institution, account.last4].some((text) => text.toLowerCase().includes(query.trim().toLowerCase()))
  );
  const preferred = [salaryAccounts.accountId, salaryAccounts.savingsAccountId];
  const visible = preview ? matches.sort((a, b) => Number(preferred.includes(b.id)) - Number(preferred.includes(a.id))).slice(0, 2) : matches;

  if (editing) return (
    <>
      <button type="button" className="text-action" onClick={() => setEditing(undefined)}>Cancel</button>
      <AccountForm account={editing === 'new' ? undefined : editing} onSaved={() => setEditing(undefined)} />
    </>
  );

  return (
    <>
      {!preview && <div className="mb-3 flex gap-2 text-xs font-bold">
        <button type="button" onClick={() => setMoneySubView('transfer')}
          className="btn-secondary btn-sm">
          <ArrowRightLeft aria-hidden className="h-4 w-4" /> Transfer
        </button>
        <button type="button" onClick={() => setEditing('new')}
          className="btn btn-sm">
          <Plus aria-hidden className="h-4 w-4" /> Add account
        </button>
      </div>}
      <div className="divide-y divide-zinc-900/6 dark:divide-white/8">
        {visible.length === 0 && <p className="py-2 text-xs text-muted">{query ? 'No matching accounts.' : 'No accounts yet.'}</p>}
        {visible.map((acc) => (
          <SwipeRow key={acc.id} label={acc.name} onEdit={() => setEditing(acc)}>
            <div className="flex items-center justify-between gap-2 py-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="solid-accent grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-extrabold">
                  {acc.accountType === 'e_wallet' ? <Wallet aria-hidden="true" className="h-4 w-4" /> : acc.institution.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 wrap-anywhere">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm font-bold text-zinc-900 dark:text-white">
                    {acc.name}
                    {acc.id === salaryAccounts.accountId && (
                      <span role="img" aria-label="Salary account" title="Salary account"
                        className="tint grid h-5 w-5 shrink-0 place-items-center rounded-full">
                        <Banknote aria-hidden="true" className="h-3 w-3" />
                      </span>
                    )}
                    {acc.id === salaryAccounts.savingsAccountId && (
                      <span role="img" aria-label="Savings account" title="Savings account"
                        className="tint grid h-5 w-5 shrink-0 place-items-center rounded-full">
                        <PiggyBank aria-hidden="true" className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                  <div className="tabular-nums text-[11px] font-medium text-muted">
                    {acc.institution}{acc.last4 && ` •• ${acc.last4}`}
                  </div>
                </div>
              </div>
              <div className="tabular-nums shrink-0 text-sm font-extrabold text-zinc-900 dark:text-white">
                {formatIDR(acc.balance)}
              </div>
            </div>
          </SwipeRow>
        ))}
      </div>
    </>
  );
}

const titles = {
  accounts: 'All accounts', subscriptions: 'Subscriptions', income: 'Income',
  transfer: 'Transfer between accounts', history: 'Transaction history', bills: 'Upcoming Bills',
};

export function MoneyPage({ view }: { view: keyof typeof titles }) {
  const go = usePockoStore((s) => s.setMoneySubView);
  return (
    <main className="mx-auto w-full max-w-xl px-4 pt-5 pb-36">
      <header className="mb-5 flex items-center gap-3">
        <button type="button" onClick={() => go(view === 'transfer' ? 'accounts' : 'overview')} aria-label="Back"
          className="icon-btn"><ChevronLeft className="h-5 w-5" /></button>
        <h1 className="text-xl font-extrabold">{titles[view]}</h1>
      </header>
      <section className="pocko-card p-4 sm:p-5">
        {view === 'accounts' && <AccountList />}
        {view === 'history' && <TransactionHistory />}
        {view === 'income' && <IncomePanel onAddAccount={() => go('accounts')} />}
        {view === 'transfer' && <AccountTransferPanel onAddAccount={() => go('accounts')} />}
        {(view === 'bills' || view === 'subscriptions') && <ScheduledItems key={view} bills={view === 'bills'} />}
      </section>
    </main>
  );
}

const monthFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' });

export function MoneyView({ embedded = false }: { embedded?: boolean }) {
  const accounts = usePockoStore((s) => s.accounts);
  const transactionCount = usePockoStore((s) => s.reviewedTransactions.length + s.reviewQueue.length + s.incomeEntries.length + s.accountTransfers.length);
  const budgets = useMonthlyBudgets();
  const today = useJakartaToday();
  const monthLabel = monthFormat.format(new Date(today));
  const monthTotal = usePockoStore((s) => s.upcomingBills.reduce((sum, bill) =>
    bill.dueOn?.startsWith(today.slice(0, 7)) ? sum + bill.amount : sum, 0));
  const totalBalance = totalAccountBalance(accounts);
  const activeSubs = usePockoStore((s) => s.subscriptions).filter((sub) => sub.active);
  const setMoneySubView = usePockoStore((s) => s.setMoneySubView);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const shortcuts = [
    {
      title: 'Subscriptions', description: `${activeSubs.length} active`, Icon: Repeat,
      onClick: () => setMoneySubView('subscriptions'),
    },
    {
      title: 'Monthly budget', description: budgets.length ? `${budgets.length} categories this cycle` : 'Set category limits',
      Icon: Wallet, onClick: () => setMoneySubView('budget'),
    },
    {
      title: 'Transaction history', description: `${transactionCount} ${transactionCount === 1 ? 'transaction' : 'transactions'}`, Icon: List,
      onClick: () => setMoneySubView('history'),
    },
    {
      title: 'Income', description: 'Record money received',
      Icon: ArrowDownLeft, onClick: () => setMoneySubView('income'),
    },
  ];
  return (
    <div className={embedded ? 'money-panel min-w-0 w-full' : 'mx-auto flex w-full max-w-[430px] flex-col px-4 pt-4 pb-28'}>
      {/* Mobile Header */}
      {!embedded && (
        <header className="relative z-10 flex items-center justify-between">
          <h1 className="text-[26px] font-extrabold tracking-tight text-zinc-900 dark:text-white">
            Money
          </h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Search accounts"
              onClick={() => setSearchOpen((v) => !v)}
              className="icon-btn"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Open spending breakdown"
              onClick={() => setMoneySubView('breakdown')}
              className="icon-btn"
            >
              <PieChartIcon className="h-4 w-4" />
            </button>
            <SettingsButton />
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
              placeholder="Search accounts…"
              className="field"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hero Total Balance */}
      <div className={`relative z-10 flex flex-col items-center text-center ${embedded ? 'pt-1' : 'mt-4'}`}>
        <span className="text-xs font-semibold text-muted">
          Across {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}
        </span>
        <div className="tabular-nums mt-0.5 text-[34px] font-extrabold leading-none tracking-tight text-zinc-900 sm:text-[38px] dark:text-white">
          {formatIDR(totalBalance)}
        </div>
      </div>

      {/* Accounts + Safe to Spend Card */}
      <div className="pocko-card relative z-10 mt-5 p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-extrabold">Accounts</h2>
          <button type="button" onClick={() => setMoneySubView('accounts')} className="text-action">
            View all accounts
          </button>
        </div>
        <AccountList preview query={searchOpen ? searchQuery : ''} />
      </div>

      <button type="button" onClick={() => setMoneySubView('bills')}
        className="pocko-card relative z-10 mt-3.5 flex w-full cursor-pointer items-center gap-3 p-4 text-left">
        <span className="icon-tile h-10 w-10">
          <CalendarClock aria-hidden className="h-5 w-5" />
        </span>
        <span className="flex-1">
          <span className="block text-xs font-semibold text-muted">Upcoming Bills · {monthLabel}</span>
          <span className="tabular-nums text-lg font-extrabold">{formatIDR(monthTotal)}</span>
        </span>
        <ChevronRight aria-hidden className="h-4 w-4 text-zinc-400" />
      </button>

      <section aria-label="Money menu" className="relative z-10 mt-3.5 grid grid-cols-2 gap-2.5">
        {shortcuts.map(({ title, description, Icon, onClick }) => (
          <button key={title} type="button" onClick={onClick}
            className="pocko-card flex min-w-0 flex-col items-start p-4 text-left">
            <span className="icon-tile h-9 w-9">
              <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
            </span>
            <span className="mt-2.5 text-[13px] font-bold">{title}</span>
            <span className="text-muted tabular-nums mt-0.5 text-[11px] font-medium">{description}</span>
          </button>
        ))}
      </section>

    </div>
  );
}
