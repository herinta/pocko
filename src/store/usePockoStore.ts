import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { EMPTY_CHALLENGE, EMPTY_LUNCH_CHALLENGE } from '../data/emptyWorkspace';
import { categoryLabel, expenseCategoryKey as categoryKey, isExpenseCategory } from '../data/expenseCategories';
import { LUNCH_REMINDER } from '../data/lunchReminder';
import { showReminderNotification } from '../lib/reminderNotifications';
import {
  EVERYDAY_ACCOUNT_ID,
  correctExpenseInDb,
  correctTransferInDb,
  deleteUpcomingBillFromDb,
  fetchPockoWorkspace,
  insertSpendTransactionToDb,
  saveSubscriptionToDb,
  insertUpcomingBillToDb,
  isSupabaseConfigured,
  payDueBillsInDb,
  payBillsEarlyInDb,
  correctIncomeInDb,
  recordIncomeInDb,
  recordSavingHabitToDb,
  saveAccountToDb,
  saveSpendingBudgetToDb,
  setSalarySettingsInDb,
  syncChallengeToDb,
  syncChatMessagePairToDb,
  correctCheckpointInDb,
  deleteSubscriptionInDb,
  syncHabitDefinitionToDb,
  syncSubscriptionToDb,
  syncTransactionReactionToDb,
  transferBetweenAccountsToDb,
  updateUpcomingBillInDb,
} from '../lib/pockoSupabase';
import type {
  AccountInput,
  AccountItem,
  AccountTransfer,
  AccountTransferInput,
  BreakdownPeriodData,
  ChatMessage,
  DayPresetId,
  DaySnapshot,
  ExpenseChanges,
  ChallengeDayStatus,
  HabitChallenge,
  IncomeEntry,
  IncomeInput,
  MoneySubView,
  NewSpendInput,
  ProjectionBar,
  ReactionType,
  ReminderRule,
  ReminderScheduleType,
  ReviewTransaction,
  SavingHabit,
  SalarySettings,
  SpendReminderRule,
  SpendingBudget,
  SpendDateRange,
  SpendTimeSlot,
  SubscriptionItem,
  TabId,
  UpcomingBill,
} from '../types/pocko';
import { formatIDR, formatIDRCompact } from '../utils/currency';
import { addCalendarDays, calendarDayDifference, expenseDate, expenseHour, formatExpenseDate, isCalendarDate, jakartaDate, payCycleStart } from '../utils/expenseDate';

export type SupabaseStatus = 'connecting' | 'connected' | 'local';

interface PockoState {
  darkMode: boolean;
  activeTab: TabId;
  moneySubView: MoneySubView;
  selectedDay: DayPresetId;
  spendDateRange: SpendDateRange | null;
  safeToSpend: number;
  accounts: AccountItem[];
  incomeEntries: IncomeEntry[];
  salarySettings: SalarySettings | null;
  accountTransfers: AccountTransfer[];
  spendingBudgets: SpendingBudget[];
  upcomingBills: UpcomingBill[];
  subscriptions: SubscriptionItem[];
  reviewQueue: ReviewTransaction[];
  reviewedTransactions: ReviewTransaction[];
  coffeeChallenge: HabitChallenge;
  lunchChallenge: HabitChallenge;
  selectedSavingHabit: SavingHabit;
  aiOpen: boolean;
  quickAddSpendOpen: boolean;
  quickAddDraft: Partial<NewSpendInput> | null;
  reminderRules: ReminderRule[];
  activeReminder: ReminderRule | null;
  settingsOpen: boolean;
  chatMessages: ChatMessage[];
  supabaseStatus: SupabaseStatus;
  supabaseError: string | null;
  moneySaving: boolean;
  processDueBills: () => Promise<void>;
  payBillsEarly: (bills: UpcomingBill[]) => Promise<void>;
  billError: string | null;

  // Actions
  hydrateFromSupabase: () => Promise<void>;
  toggleDarkMode: () => void;
  setActiveTab: (tab: TabId) => void;
  setMoneySubView: (view: MoneySubView) => void;
  setSelectedDay: (day: DayPresetId) => void;
  setSpendDateRange: (range: SpendDateRange) => void;
  setQuickAddSpendOpen: (open: boolean) => void;
  openQuickAddWithDraft: (draft: Partial<NewSpendInput>) => void;
  addSpend: (input: NewSpendInput) => Promise<void>;
  setSettingsOpen: (open: boolean) => void;
  toggleReminderRule: (id: string) => void;
  updateReminderRuleTime: (id: string, hour: number, minute: number) => void;
  addReminderRule: (rule: {
    title: string;
    message: string;
    hour: number;
    minute: number;
    scheduleType: ReminderScheduleType;
    quickMerchant: string;
    quickCategory: string;
    quickAmount: number;
    timeSlot: SpendTimeSlot;
  }) => void;
  deleteReminderRule: (id: string) => void;
  triggerReminderPreview: (rule: ReminderRule) => void;
  dismissActiveReminder: () => void;
  checkScheduledReminders: () => void;
  setSavingHabit: (habit: SavingHabit) => void;
  openLunchReminder: () => void;
  saveAccount: (input: AccountInput, original?: AccountItem) => Promise<void>;
  correctIncome: (entry: IncomeEntry, changes: IncomeInput | null) => Promise<void>;
  addIncome: (id: string, input: IncomeInput) => Promise<void>;
  setSalaryCredit: (accountId: string, savingsAccountId: string, enabled: boolean) => Promise<void>;
  transferBetweenAccounts: (id: string, input: AccountTransferInput) => Promise<void>;
  correctTransfer: (transfer: AccountTransfer, changes: AccountTransferInput | null) => Promise<void>;
  correctExpense: (expense: ReviewTransaction, changes: ExpenseChanges | null) => Promise<void>;
  saveBudget: (input: Pick<SpendingBudget, 'category' | 'limit' | 'cycleStart'>, original?: SpendingBudget) => Promise<void>;
  removeBudget: (budget: SpendingBudget, cycleStart: string) => Promise<void>;
  addUpcomingBill: (input: Pick<UpcomingBill, 'title' | 'amount' | 'accountId'> & { dueOn: string }) => Promise<void>;
  updateUpcomingBill: (id: string, input: Pick<UpcomingBill, 'title' | 'amount' | 'accountId'> & { dueOn: string }) => Promise<void>;
  removeUpcomingBill: (id: string) => Promise<void>;
  toggleSubscription: (id: string) => Promise<void>;
  removeSubscription: (id: string) => Promise<void>;
  saveSubscription: (input: Pick<SubscriptionItem, 'name' | 'amount' | 'cadence' | 'accountId'>, id?: string) => Promise<void>;
  reviewTransaction: (id: string, reaction: ReactionType) => void;
  recordSavingHabit: (habit: SavingHabit, completed: boolean) => Promise<void>;
  correctCheckpoint: (habit: SavingHabit, index: number, status: ChallengeDayStatus) => Promise<void>;
  resetCoffeeChallenge: (habit?: SavingHabit) => Promise<void>;
  updateHabitChallenge: (patch: { title: string; dailySaving: number; resetCycle?: boolean; habit?: SavingHabit }) => Promise<void>;
  setAiOpen: (open: boolean) => void;
  sendAiMessage: (text: string) => void;
}

const TIME_SLOT_LABELS: Record<SpendTimeSlot, string> = {
  morning: 'Morning · 9:15 AM',
  afternoon: 'Afternoon · 2:10 PM',
  evening: 'Evening · 7:45 PM',
  late_night: 'Late-night · 10:20 PM',
};

function resolveIconKey(category: string): ReviewTransaction['iconKey'] {
  const lower = category.toLowerCase();
  if (lower.includes('coffee') || lower.includes('kopi')) return 'coffee';
  if (lower.includes('grocer') || lower.includes('market') || lower.includes('belanja')) return 'groceries';
  if (lower.includes('around') || lower.includes('ride') || lower.includes('transport')) return 'ride';
  if (lower === 'meals' || lower === 'makan' || lower.includes('late') || lower.includes('noodle') || lower.includes('delivery')) return 'noodles';
  return 'bakery';
}

export function defaultSpendAccountId(accounts: AccountItem[]) {
  return (accounts.find((account) => account.id === EVERYDAY_ACCOUNT_ID) ??
    accounts.find((account) => account.accountType === 'checking') ?? accounts[0])?.id;
}

export function identifySalaryAccounts(accounts: AccountItem[], settings: SalarySettings | null) {
  const only = (matches: AccountItem[]) => matches.length === 1 ? matches[0] : undefined;
  const namedSavings = /^(savings?|(?:rekening )?tabungan|rekening savings)$/i;
  const namedMain = /^(utama|rekening utama|main|rekening gaji|gaji|salary|everyday)$/i;
  const configuredMain = accounts.find((account) => account.id === settings?.accountId);
  const availableSavings = accounts.filter((account) => account.id !== configuredMain?.id);
  const savings = availableSavings.find((account) => account.id === settings?.savingsAccountId)
    ?? only(availableSavings.filter((account) => namedSavings.test(account.name.trim())))
    ?? only(availableSavings.filter((account) => account.accountType === 'savings'));
  const availableMain = accounts.filter((account) => account.id !== savings?.id);
  const main = configuredMain ?? only(availableMain.filter((account) => namedMain.test(account.name.trim())))
    ?? availableMain.find((account) => account.id === EVERYDAY_ACCOUNT_ID)
    ?? only(availableMain.filter((account) => account.accountType === 'checking'));
  return { accountId: main?.id, savingsAccountId: savings?.id };
}

const dayLabels: Record<DayPresetId, string> = {
  today: 'Today', yesterday: 'Yesterday',
};
const categoryColors = new Map([
  ['eating-out', '#F97362'], ['groceries', '#3B82F6'], ['getting-around', '#A855F7'],
  ['coffee', '#F59E0B'], ['shopping', '#EC4899'], ['late-night-food', '#6366F1'],
  ['meals', '#F97362'], ['snacks', '#E87916'], ['kopi', '#B7791F'], ['transport', '#A855F7'],
  ['belanja-harian', '#3B82F6'], ['skincare', '#0D9488'], ['makeup', '#DB2777'], ['savings', '#15803D'],
]);
const extraColors = ['#0EA5A4', '#8B5CF6', '#E76F51', '#64748B', '#3F8F60'];

type DatedExpense = { entry: ReviewTransaction; date: string; hour?: number };
function dateExpenses(transactions: ReviewTransaction[]): DatedExpense[] {
  return transactions.flatMap((entry) => {
    const date = expenseDate(entry);
    return date ? [{ entry, date, hour: expenseHour(entry.dateTime) }] : [];
  });
}

function budgetSettingsForCycle(budgets: SpendingBudget[], cycleStart: string) {
  const settings = new Map<string, SpendingBudget>();
  for (const budget of budgets) {
    if (budget.cycleStart > cycleStart) continue;
    const key = categoryKey(budget.category);
    const prior = settings.get(key);
    if (!prior || prior.cycleStart < budget.cycleStart) settings.set(key, budget);
  }
  return settings;
}

function upcomingBillDate(dueOn: string) {
  if (!isCalendarDate(dueOn)) throw new Error('Choose a valid due date.');
  return {
    dueOn,
    dueLabel: formatExpenseDate(dueOn),
    dueInDays: Math.max(0, calendarDayDifference(jakartaDate(), dueOn)),
  };
}

function buildSpendSnapshot(transactions: DatedExpense[], range: SpendDateRange, label: string): DaySnapshot {
  const days = calendarDayDifference(range.start, range.end) + 1;
  const totals = new Map<string, number>();
  let spentToday = 0;
  let spendsCount = 0;

  const periodLength = days <= 31 ? 10 : days <= 366 ? 7 : 4;
  if (days === 1) {
    for (let hour = 0; hour < 24; hour++) totals.set(`${String(hour).padStart(2, '0')}:00`, 0);
  } else if (days <= 31) {
    for (let index = 0; index < days; index++) totals.set(addCalendarDays(range.start, index), 0);
  }
  for (const { entry, date, hour } of transactions) {
    if (date < range.start || date > range.end) continue;
    const key = days === 1
      ? hour === undefined ? 'No time' : `${String(hour).padStart(2, '0')}:00`
      : date.slice(0, periodLength);
    totals.set(key, (totals.get(key) ?? 0) + entry.amount);
    spentToday += entry.amount;
    spendsCount++;
  }
  const max = Array.from(totals.values()).reduce((peak, amount) => Math.max(peak, amount), 0);
  const points = Array.from(totals.entries()).sort(([a], [b]) => a.localeCompare(b));
  const axisStep = Math.ceil(points.length / 4);
  const monthLabel = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'short', year: 'numeric' });
  return {
    label, spentToday, spendsCount,
    hourlyData: points.map(([key, amount], index) => {
      const hourLabel = days === 1 || periodLength === 4 ? key
        : periodLength === 10 ? formatExpenseDate(key)
        : monthLabel.format(new Date(`${key}-01T00:00:00Z`));
      const axisLabel = periodLength === 10 && days > 1 ? hourLabel.split(' ').slice(0, 2).join(' ') : hourLabel;
      const showTick = days === 1 ? index < 24 && index % 6 === 0 : index % axisStep === 0;
      return { amount, hourLabel, axisTick: showTick ? axisLabel : undefined, highlight: amount > 0 && amount === max };
    }),
  };
}

function buildDaySnapshots(transactions: DatedExpense[], today: string): Record<DayPresetId, DaySnapshot> {
  const yesterday = addCalendarDays(today, -1);
  return {
    today: buildSpendSnapshot(transactions, { start: today, end: today }, dayLabels.today),
    yesterday: buildSpendSnapshot(transactions, { start: yesterday, end: yesterday }, dayLabels.yesterday),
  };
}

function breakdownDateRange(period: 'week' | 'month', today: string) {
  const date = new Date(`${today}T00:00:00Z`);
  if (period === 'week') {
    const weekday = (date.getUTCDay() + 6) % 7;
    const start = addCalendarDays(today, -weekday);
    return { start, previousStart: addCalendarDays(start, -7), previousEnd: addCalendarDays(today, -7) };
  }
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const previousStart = new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10);
  const previousMonthLength = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: `${today.slice(0, 7)}-01`, previousStart,
    previousEnd: addCalendarDays(previousStart, Math.min(previousMonthLength, date.getUTCDate()) - 1),
  };
}

function buildSpendingBreakdown(transactions: DatedExpense[], period: 'week' | 'month', today: string): BreakdownPeriodData {
  const { start, previousStart, previousEnd } = breakdownDateRange(period, today);
  const categories = new Map<string, { name: string; amount: number }>();
  let totalSpent = 0;
  let previousTotal = 0;
  let previousCount = 0;
  for (const { entry, date } of transactions) {
    if (date >= previousStart && date <= previousEnd) {
      previousTotal += entry.amount;
      previousCount++;
    }
    if (date < start || date > today || entry.amount <= 0) continue;
    const name = categoryLabel(entry.category) || 'Uncategorized';
    const id = categoryKey(name);
    const group = categories.get(id);
    categories.set(id, { name: group?.name ?? name, amount: (group?.amount ?? 0) + entry.amount });
    totalSpent += entry.amount;
  }

  const difference = previousCount ? totalSpent - previousTotal : null;
  const comparison = period === 'week' ? 'last week' : 'last month';
  const deltaLabel = difference === null ? 'No previous data'
    : difference === 0 ? `Same as the equivalent period ${comparison}`
    : `${formatIDR(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'} than the equivalent period ${comparison}`;
  return {
    periodLabel: period === 'week' ? 'This week' : 'This month',
    dateRange: start === today ? formatExpenseDate(today) : `${formatExpenseDate(start)} – ${formatExpenseDate(today)}`,
    difference, totalSpent, deltaLabel,
    categories: [...categories].sort((a, b) => b[1].amount - a[1].amount || a[0].localeCompare(b[0]))
      .map(([id, group], index) => ({
        id, ...group, color: categoryColors.get(id.replace(/ /g, '-')) ?? extraColors[index % extraColors.length],
        percentage: Math.round((group.amount / totalSpent) * 1000) / 10,
      })),
  };
}

function debitAfterCorrection(previousDebit: number, previousAmount: number, nextAmount: number, available: number) {
  return nextAmount < previousAmount
    ? Math.min(previousDebit, nextAmount)
    : previousDebit + Math.min(nextAmount - previousAmount, Math.max(0, available));
}

function localExpenseCorrection(state: PockoState, expense: ReviewTransaction, changes: ExpenseChanges | null) {
  const balances: Record<string, number> = {};
  const effect = expense.balanceEffect;
  const nextAmount = changes?.amount ?? 0;
  const from = state.accounts.find((account) => account.id === expense.accountId);
  const to = state.accounts.find((account) => account.id === changes?.accountId);
  const accountDebit = !effect ? null : !to ? 0 : to.id !== from?.id
    ? Math.min(nextAmount, Math.max(0, to.balance))
    : debitAfterCorrection(effect.accountDebit, expense.amount, nextAmount, to.balance);
  const budgetDebit = !effect ? null : changes
    ? debitAfterCorrection(effect.budgetDebit, expense.amount, nextAmount, state.safeToSpend) : 0;
  if (effect && from) balances[from.id] = from.balance + effect.accountDebit;
  if (effect && to) balances[to.id] = (balances[to.id] ?? to.balance) - (accountDebit ?? 0);
  return {
    balances, account_debit: accountDebit, budget_debit: budgetDebit,
    safe_to_spend: state.safeToSpend + (effect?.budgetDebit ?? 0) - (budgetDebit ?? 0),
  };
}

function localTransferCorrection(accounts: AccountItem[], transfer: AccountTransfer, changes: AccountTransferInput | null) {
  const deltas = new Map<string, number>();
  const addDelta = (id: string, delta: number) => deltas.set(id, (deltas.get(id) ?? 0) + delta);
  addDelta(transfer.fromAccountId, transfer.amount);
  addDelta(transfer.toAccountId, -transfer.amount);
  if (changes) {
    addDelta(changes.fromAccountId, -changes.amount);
    addDelta(changes.toAccountId, changes.amount);
  }
  return Object.fromEntries([...deltas].map(([id, delta]) => {
    const account = accounts.find((item) => item.id === id);
    if (!account) throw new Error('An account is no longer available.');
    const balance = account.balance + delta;
    if (delta < 0 && balance < 0) throw new Error('Insufficient funds for this change.');
    return [id, balance];
  }));
}

function buildProjectionBars(startAmount: number, weeklyPace: number): ProjectionBar[] {
  return Array.from({ length: 10 }, (_, idx) => ({
    week: `W${idx + 1}`,
    projected: Math.round(startAmount + weeklyPace * idx),
  }));
}

function generateAssistantReply(
  prompt: string,
  state: Pick<PockoState, 'accounts' | 'salarySettings' | 'reviewQueue' | 'reviewedTransactions' | 'coffeeChallenge' | 'lunchChallenge'>
): ChatMessage {
  const reply: ChatMessage = { id: 'msg-' + crypto.randomUUID(), role: 'assistant', text: '' };
  const question = prompt.toLowerCase();
  if (/hari ini|pengeluaran|today/.test(question)) {
    const snapshot = buildDaySnapshots(dateExpenses([...state.reviewQueue, ...state.reviewedTransactions]), jakartaDate()).today;
    return { ...reply, text: 'You spent ' + formatIDR(snapshot.spentToday) + ' today across ' + snapshot.spendsCount + ' transactions.' };
  }

  const savingsId = identifySalaryAccounts(state.accounts, state.salarySettings).savingsAccountId;
  const account = state.accounts.find((entry) => entry.id === savingsId);
  const habit = /lunch|bekal/.test(question) ? state.lunchChallenge : state.coffeeChallenge;
  const weekly = habit.title && /coffee|lunch|skip|habit/.test(question) ? habit.dailySaving * 5 : 0;
  const text = account ? 'Your savings balance is ' + formatIDR(account.balance) + '.' : 'Choose a savings account in Settings.';
  if (!weekly || !account) return { ...reply, text };
  return {
    ...reply, text,
    followUpText: 'This estimate assumes five days of savings per week.',
    projection: {
      title: account.name, badge: formatIDRCompact(weekly) + ' per week',
      bars: buildProjectionBars(account.balance, weekly),
    },
  };
}

const LEGACY_REMINDER_RULES_STORAGE_KEY = 'pocko_reminder_rules_v1';
const REMINDER_RULES_STORAGE_KEY = 'pocko_reminder_rules_v2';
const TRIGGERED_REMINDERS_STORAGE_KEY = 'pocko_triggered_reminders_v1';
const jakartaReminderClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function loadReminderRules(): ReminderRule[] {
  if (typeof window === 'undefined') return [LUNCH_REMINDER];
  try {
    const raw = window.localStorage.getItem(REMINDER_RULES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ReminderRule[];
      if (Array.isArray(parsed)) return parsed.map((rule) => rule.kind === 'saving_lunch'
        ? { ...rule, title: LUNCH_REMINDER.title, message: LUNCH_REMINDER.message }
        : { ...rule, quickCategory: categoryLabel(rule.quickCategory) });
    }
    const previous = JSON.parse(window.localStorage.getItem(LEGACY_REMINDER_RULES_STORAGE_KEY) ?? '[]') as SpendReminderRule[];
    const rules = [LUNCH_REMINDER, ...(Array.isArray(previous) ? previous : [])];
    saveReminderRules(rules);
    return rules;
  } catch {
    return [LUNCH_REMINDER];
  }
}

function saveReminderRules(rules: ReminderRule[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(REMINDER_RULES_STORAGE_KEY, JSON.stringify(rules));
  } catch {
    // Ignore storage quota issues
  }
}

function loadTriggeredKeys(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(TRIGGERED_REMINDERS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function saveTriggeredKeys(keys: string[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRIGGERED_REMINDERS_STORAGE_KEY, JSON.stringify(keys.slice(-40)));
  } catch {
    // Ignore storage quota issues
  }
}

const LOCAL_WORKSPACE_KEY = 'pocko-local-workspace-v1';
type LocalWorkspace = Pick<PockoState,
  'accounts' | 'incomeEntries' | 'accountTransfers' | 'spendingBudgets' | 'upcomingBills' | 'subscriptions' | 'safeToSpend' |
  'reviewQueue' |
  'reviewedTransactions' | 'coffeeChallenge' | 'lunchChallenge' | 'chatMessages'
>;

function loadLocalWorkspace(): Partial<LocalWorkspace> {
  if (isSupabaseConfigured() || typeof window === 'undefined') return {};
  try {
    const cached = window.localStorage.getItem(LOCAL_WORKSPACE_KEY);
    return cached ? JSON.parse(cached) as Partial<LocalWorkspace> : {};
  } catch {
    return {};
  }
}

export const usePockoStore = create<PockoState>((set, get) => {
  let hydrating = false;

  async function saveMoney(work: () => Promise<void>) {
    const state = get();
    if (state.moneySaving) throw new Error('Another change is being saved. Try again in a moment.');
    if (isSupabaseConfigured() && state.supabaseStatus !== 'connected') {
      throw new Error('Connect to Supabase before saving changes.');
    }
    set({ moneySaving: true });
    try {
      await work();
    } finally {
      set({ moneySaving: false });
    }
  }

  function payLocalBills(bills: UpcomingBill[], today: string, early: boolean) {
    const state = get();
    const accounts = state.accounts.map((account) => ({ ...account }));
    const transactions: ReviewTransaction[] = [];
    const paid = new Set<string>();
    let safe = state.safeToSpend;
    for (const bill of bills) {
      const account = accounts.find((item) => item.id === bill.accountId);
      if (!account || account.balance < bill.amount) {
        if (early) throw new Error('Insufficient funds. No bills were paid.');
        continue;
      }
      account.balance -= bill.amount;
      paid.add(bill.id);
      safe += bill.reservedAmount ?? 0;
      const budgetDebit = Math.min(Math.max(safe, 0), bill.amount);
      safe -= budgetDebit;
      transactions.push({
        id: 'paid-' + bill.id, accountId: account.id, merchant: bill.title, amount: bill.amount,
        category: 'Bills', dateTime: today, createdAt: new Date().toISOString(), iconKey: 'groceries',
        note: early ? 'Paid early. Due ' + bill.dueOn : 'Scheduled bill',
        balanceEffect: { accountDebit: bill.amount, budgetDebit },
      });
    }
    if (paid.size) set({ accounts, safeToSpend: safe, reviewQueue: [...transactions, ...state.reviewQueue],
      upcomingBills: state.upcomingBills.filter((bill) => !paid.has(bill.id)) });
  }

  return {
  darkMode: false,
  activeTab: 'home',
  moneySubView: 'overview',
  selectedDay: 'today',
  spendDateRange: null,
  safeToSpend: 0,
  accounts: [],
  incomeEntries: [],
  salarySettings: null,
  accountTransfers: [],
  spendingBudgets: [],
  upcomingBills: [],
  subscriptions: [],
  reviewQueue: [],
  reviewedTransactions: [],
  coffeeChallenge: EMPTY_CHALLENGE,
  lunchChallenge: EMPTY_LUNCH_CHALLENGE,
  selectedSavingHabit: 'coffee',
  aiOpen: false,
  quickAddSpendOpen: false,
  quickAddDraft: null,
  reminderRules: loadReminderRules(),
  activeReminder: null,
  settingsOpen: false,
  chatMessages: [],
  ...loadLocalWorkspace(),
  supabaseStatus: isSupabaseConfigured() ? 'connecting' : 'local',
  supabaseError: null,
  moneySaving: false,
  billError: null,
  payBillsEarly: (bills) => saveMoney(async () => {
    const { upcomingBills } = get();
    const today = jakartaDate();
    const ids = new Set(bills.map((bill) => bill.id));
    const month = bills[0]?.dueOn?.slice(0, 7);
    if (!month || ids.size !== bills.length || bills.some((bill) =>
      !upcomingBills.includes(bill) || !bill.accountId || !bill.dueOn || bill.dueOn <= today ||
      bill.dueOn.slice(0, 7) !== month || bill.amount <= 0) ||
      (bills.length > 1 && upcomingBills.filter((bill) => bill.dueOn?.startsWith(month)).length !== bills.length)) {
      throw new Error('Bills changed. Reopen the month and try again.');
    }
    const receipt = await payBillsEarlyInDb(bills);
    if (!receipt) {
      payLocalBills(bills, today, true);
      return;
    }
    set((state) => ({
      accounts: state.accounts.map((account) => Object.hasOwn(receipt.balances, account.id)
        ? { ...account, balance: Number(receipt.balances[account.id]) } : account),
      safeToSpend: receipt.safeToSpend,
      upcomingBills: state.upcomingBills.filter((bill) => !ids.has(bill.id)),
      reviewQueue: [...receipt.transactions, ...state.reviewQueue],
    }));
  }),

  processDueBills: async () => {
    const state = get();
    if (state.moneySaving || hydrating || !state.upcomingBills.length) return;
    const today = jakartaDate();
    const due = state.upcomingBills.filter((bill) => bill.accountId && bill.dueOn && bill.dueOn <= today)
      .sort((a, b) => a.dueOn!.localeCompare(b.dueOn!) || a.id.localeCompare(b.id));
    if (!due.length) return;
    if (isSupabaseConfigured()) {
      if (state.supabaseStatus !== 'connected') return;
      set({ moneySaving: true });
      try {
        const paid = await payDueBillsInDb(due.map((bill) => bill.id));
        set({ billError: null, moneySaving: false });
        if (paid) await get().hydrateFromSupabase();
      } catch (error) {
        set({ moneySaving: false, billError: error instanceof Error ? error.message : 'Could not process bills.' });
      }
      return;
    }
    payLocalBills(due, today, false);
  },

  hydrateFromSupabase: async () => {
    if (!isSupabaseConfigured() || hydrating || get().moneySaving) return;
    hydrating = true;
    set({ supabaseStatus: 'connecting' });
    const { data, error } = await fetchPockoWorkspace().finally(() => { hydrating = false; });
    if (!data || error) {
      set({
        supabaseStatus: 'local',
        supabaseError: error ?? 'Could not sync the workspace',
      });
      return;
    }

    set({
      supabaseStatus: 'connected',
      supabaseError: null,
      safeToSpend: data.safeToSpend,
      accounts: data.accounts,
      incomeEntries: data.incomeEntries,
      salarySettings: data.salarySettings,
      accountTransfers: data.accountTransfers,
      spendingBudgets: data.spendingBudgets,
      upcomingBills: data.upcomingBills,
      subscriptions: data.subscriptions,
      reviewQueue: data.reviewQueue,
      reviewedTransactions: data.reviewedTransactions,
      coffeeChallenge: data.coffeeChallenge ?? EMPTY_CHALLENGE,
      lunchChallenge: data.lunchChallenge ?? EMPTY_LUNCH_CHALLENGE,
      chatMessages: data.chatMessages,
    });
  },

  toggleDarkMode: () =>
    set((state) => {
      const next = !state.darkMode;
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', next);
      }
      return { darkMode: next };
    }),

  setActiveTab: (tab) => set({ activeTab: tab, moneySubView: 'overview' }),

  setMoneySubView: (view) => set({ activeTab: 'money', moneySubView: view }),

  setSelectedDay: (day) => set({ selectedDay: day, spendDateRange: null }),
  setSpendDateRange: (range) => {
    if (!isCalendarDate(range.start) || !isCalendarDate(range.end)) throw new Error('Select both dates.');
    if (range.start > range.end) throw new Error('The end date must be on or after the start date.');
    if (range.end > jakartaDate()) throw new Error('The latest end date is today.');
    set({ spendDateRange: range });
  },

  setQuickAddSpendOpen: (open) =>
    set((state) => ({
      quickAddSpendOpen: open,
      quickAddDraft: open ? state.quickAddDraft : null,
    })),

  openQuickAddWithDraft: (draft) =>
    set({
      quickAddDraft: draft,
      quickAddSpendOpen: true,
      activeReminder: null,
    }),

  setSettingsOpen: (open) => set({ settingsOpen: open }),

  toggleReminderRule: (id) =>
    set((state) => {
      const next = state.reminderRules.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      );
      saveReminderRules(next);
      return { reminderRules: next };
    }),

  updateReminderRuleTime: (id, hour, minute) =>
    set((state) => {
      const next = state.reminderRules.map((r) =>
        r.id === id ? { ...r, hour, minute } : r
      );
      saveReminderRules(next);
      return { reminderRules: next };
    }),

  addReminderRule: (input) =>
    set((state) => {
      const newRule: SpendReminderRule = {
        id: `rem-${Date.now()}`,
        title: input.title.trim() || 'Recurring reminder',
        message: input.message.trim() || 'Any new expenses to log?',
        hour: input.hour,
        minute: input.minute,
        scheduleType: input.scheduleType,
        enabled: true,
        quickMerchant: input.quickMerchant.trim() || input.title.trim(),
        quickCategory: input.quickCategory.trim() || 'Other',
        quickAmount: Math.max(5000, Math.round(input.quickAmount || 25000)),
        timeSlot: input.timeSlot,
        emoji: '🔔',
      };
      const next = [...state.reminderRules, newRule];
      saveReminderRules(next);
      return { reminderRules: next };
    }),

  deleteReminderRule: (id) =>
    set((state) => {
      const next = state.reminderRules.filter((r) => r.id !== id);
      saveReminderRules(next);
      return {
        reminderRules: next,
        activeReminder: state.activeReminder?.id === id ? null : state.activeReminder,
      };
    }),

  triggerReminderPreview: (rule) => {
    set({ activeReminder: rule });
    void showReminderNotification(rule, `${rule.id}-preview`);
  },

  dismissActiveReminder: () => set({ activeReminder: null }),

  setSavingHabit: (habit) => set({ selectedSavingHabit: habit }),

  openLunchReminder: () => set({
    settingsOpen: false, activeTab: 'challenges', moneySubView: 'overview', selectedSavingHabit: 'lunch', activeReminder: null,
  }),

  checkScheduledReminders: () => {
    const state = get();
    const now = new Date();
    const localDay = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const localMinutes = now.getHours() * 60 + now.getMinutes();
    const jakartaDay = jakartaDate(now);
    const [hour, minute] = jakartaReminderClock.format(now).split(':').map(Number);
    const jakartaMinutes = hour * 60 + minute;
    const dayOfWeek = now.getDay();
    const localWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const triggered = loadTriggeredKeys();

    const candidate = state.reminderRules.find((rule) => {
      const lunch = rule.kind === 'saving_lunch';
      if (!rule.enabled || (state.activeReminder && (!lunch || state.activeReminder.id === rule.id))) return false;
      if (!lunch && ((rule.scheduleType === 'weekday' && localWeekend) ||
        (rule.scheduleType === 'weekend' && !localWeekend))) return false;
      const elapsed = (lunch ? jakartaMinutes : localMinutes) - (rule.hour * 60 + rule.minute);
      return elapsed >= 0 && elapsed <= 150 && !triggered.includes(`${rule.id}-${lunch ? jakartaDay : localDay}`);
    });

    if (!candidate) return;

    const key = `${candidate.id}-${candidate.kind === 'saving_lunch' ? jakartaDay : localDay}`;
    saveTriggeredKeys([...triggered, key]);
    set({ activeReminder: candidate });
    void showReminderNotification(candidate, key);
  },

  addSpend: (input) => saveMoney(async () => {
    const amount = Math.round(input.amount);
    if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Enter a positive whole rupiah amount.');

    const state = get();
    const accountId = input.accountId === undefined ? defaultSpendAccountId(state.accounts) : input.accountId;
    const account = state.accounts.find((item) => item.id === accountId);
    if (accountId && !account) throw new Error('Choose an available account.');
    const now = new Date();
    const date = addCalendarDays(jakartaDate(now), input.dayId === 'yesterday' ? -1 : 0);
    const newTx: ReviewTransaction = {
      id: `tx-${crypto.randomUUID()}`,
      accountId: account?.id,
      merchant: input.merchant.trim() || 'Quick spend',
      dateTime: `${date} · ${TIME_SLOT_LABELS[input.timeSlot]}`,
      createdAt: now.toISOString(),
      category: input.category.trim() || 'Lainnya',
      amount,
      note:
        input.note?.trim() ||
        `Logged manually for ${input.category.trim() || 'spending'}. Was this worth it?`,
      iconKey: resolveIconKey(input.category),
      revision: 0,
    };

    const remote = await insertSpendTransactionToDb(newTx);
    const nextAccountBalance = remote?.account_balance ?? Math.max(0, (account?.balance ?? 0) - amount);
    const nextSafeToSpend = remote?.safe_to_spend ?? Math.max(0, state.safeToSpend - amount);
    if (!remote) {
      newTx.balanceEffect = {
        accountDebit: Math.min(amount, Math.max(0, account?.balance ?? 0)),
        budgetDebit: Math.min(amount, Math.max(0, state.safeToSpend)),
      };
    } else if (remote.account_debit != null && remote.budget_debit != null) {
      newTx.balanceEffect = { accountDebit: remote.account_debit, budgetDebit: remote.budget_debit };
    }

    set((current) => ({
      selectedDay: current.spendDateRange ? current.selectedDay : input.dayId,
      reviewQueue: [newTx, ...current.reviewQueue],
      accounts: state.accounts.map((acc) =>
        acc.id === accountId ? { ...acc, balance: nextAccountBalance } : acc
      ),
      safeToSpend: nextSafeToSpend,
    }));

  }),

  saveAccount: (input, original) => saveMoney(async () => {
    const { accounts } = get();
    const existing = accounts.find((account) => account.id === original?.id);
    const name = input.name.trim();
    const institution = input.institution.trim();
    const last4 = input.last4.trim();
    if (!name || !institution) throw new Error('Enter an account name and institution.');
    if ((input.accountType !== 'e_wallet' || last4) && !/^\d{4}$/.test(last4)) {
      throw new Error('Enter exactly four digits for the account number.');
    }
    if (input.balance !== original?.balance && (!Number.isSafeInteger(input.balance) || input.balance < 0)) {
      throw new Error('Enter a whole rupiah amount of zero or more.');
    }
    if (original && !existing) throw new Error('This account is no longer available.');
    const balanceChanged = original?.balance !== input.balance;
    if (balanceChanged && existing && existing.balance !== original?.balance) {
      throw new Error('The balance changed while this form was open. Reopen the account and try again.');
    }

    const account: AccountItem = {
      id: existing?.id ?? `acc-${crypto.randomUUID()}`,
      name, institution, last4, accountType: input.accountType,
      balance: balanceChanged ? input.balance : existing?.balance ?? input.balance,
    };
    const remoteSafe = await saveAccountToDb(account, existing, accounts.length);
    set((state) => ({
      accounts: existing
        ? state.accounts.map((item) => item.id === account.id ? account : item)
        : [...state.accounts, account],
      safeToSpend: remoteSafe ?? (existing?.id === EVERYDAY_ACCOUNT_ID
        ? Math.max(0, state.safeToSpend + account.balance - existing.balance)
        : state.safeToSpend),
    }));
  }),

  correctIncome: (entry, changes) => saveMoney(async () => {
    const { accounts, incomeEntries } = get();
    if (entry.salaryCycle || !incomeEntries.includes(entry)) throw new Error('This income cannot be changed.');
    if (changes && (!changes.title.trim() || !Number.isSafeInteger(changes.amount) || changes.amount <= 0 ||
      !isCalendarDate(changes.receivedOn) || changes.receivedOn > jakartaDate() ||
      !accounts.some((account) => account.id === changes.accountId))) {
      throw new Error('Check the account, title, amount and date.');
    }
    const balances = await correctIncomeInDb(entry, changes);
    const updated = accounts.map((account) => {
      const balance = balances?.[account.id] ?? account.balance
        - (account.id === entry.accountId ? entry.amount : 0)
        + (account.id === changes?.accountId ? changes.amount : 0);
      if (balance < 0 && account.id === entry.accountId) throw new Error('Insufficient funds for this change.');
      return { ...account, balance };
    });
    set({ accounts: updated, incomeEntries: changes
      ? incomeEntries.map((item) => item.id === entry.id ? { ...entry, ...changes } : item)
      : incomeEntries.filter((item) => item.id !== entry.id) });
  }),

  addIncome: (id, input) => saveMoney(async () => {
    const state = get();
    const account = state.accounts.find((item) => item.id === input.accountId);
    const title = input.title.trim();
    if (!account || !title || title.length > 80 || !Number.isSafeInteger(input.amount) || input.amount <= 0 ||
      !isCalendarDate(input.receivedOn) || input.receivedOn > jakartaDate()) {
      throw new Error('Check the account, title, amount and date.');
    }
    const existing = state.incomeEntries.find((entry) => entry.id === id);
    if (existing && (existing.accountId !== account.id || existing.title !== title ||
      existing.amount !== input.amount || existing.receivedOn !== input.receivedOn || existing.salaryCycle)) {
      throw new Error('This income was already recorded with different details.');
    }
    if (existing && !isSupabaseConfigured()) return;
    const remote = await recordIncomeInDb(id, { ...input, title });
    const entry = remote?.entry ?? { ...input, title, id, createdAt: new Date().toISOString() };
    const balance = remote?.balance ?? account.balance + input.amount;
    set((current) => ({
      accounts: current.accounts.map((item) => item.id === account.id ? { ...item, balance } : item),
      incomeEntries: existing ? current.incomeEntries : [entry, ...current.incomeEntries]
        .sort((a, b) => b.receivedOn.localeCompare(a.receivedOn) || b.createdAt.localeCompare(a.createdAt)),
    }));
  }),

  setSalaryCredit: (accountId, savingsAccountId, enabled) => saveMoney(async () => {
    const { accounts } = get();
    if (enabled && (accountId === savingsAccountId
      || !accounts.some((account) => account.id === accountId)
      || !accounts.some((account) => account.id === savingsAccountId))) {
      throw new Error('Choose different checking and savings accounts.');
    }
    const salarySettings = await setSalarySettingsInDb(accountId, savingsAccountId, enabled);
    set({ salarySettings });
  }),

  transferBetweenAccounts: (id, input) => saveMoney(async () => {
    const state = get();
    const from = state.accounts.find((account) => account.id === input.fromAccountId);
    const to = state.accounts.find((account) => account.id === input.toAccountId);
    if (!from || !to || from.id === to.id) throw new Error('Choose two different accounts.');
    if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
      throw new Error('Enter a positive whole rupiah amount.');
    }
    const note = input.note.trim();
    if (note.length > 140) throw new Error('Use up to 140 characters for your note.');

    const existing = state.accountTransfers.find((entry) => entry.id === id);
    if (existing && (existing.fromAccountId !== from.id || existing.toAccountId !== to.id ||
      existing.amount !== input.amount || existing.note !== note)) {
      throw new Error('This transfer was already saved with different details.');
    }
    if (existing && !isSupabaseConfigured()) return;
    if (!isSupabaseConfigured() && from.balance < input.amount) {
      throw new Error('Insufficient funds in the source account.');
    }

    const remote = await transferBetweenAccountsToDb(id, { ...input, note });
    const transfer = { ...input, id, note, createdAt: remote?.createdAt ?? new Date().toISOString() };
    const fromBalance = remote?.fromBalance ?? from.balance - input.amount;
    const toBalance = remote?.toBalance ?? to.balance + input.amount;
    set((current) => ({
      accounts: current.accounts.map((account) => {
        if (account.id === from.id) return { ...account, balance: fromBalance };
        if (account.id === to.id) return { ...account, balance: toBalance };
        return account;
      }),
      accountTransfers: existing ? current.accountTransfers : [transfer, ...current.accountTransfers],
    }));
  }),

  correctExpense: (original, input) => saveMoney(async () => {
    const state = get();
    const expense = [...state.reviewQueue, ...state.reviewedTransactions].find((entry) => entry.id === original.id);
    if (!expense || (expense.revision ?? 0) !== (original.revision ?? 0)) {
      throw new Error('History changed. Reopen this transaction.');
    }
    const changes = input && {
      ...input, merchant: input.merchant.trim(), category: input.category.trim(), note: input.note.trim(),
      iconKey: resolveIconKey(input.category),
    };
    if (changes && (!changes.merchant || !changes.category || changes.amount < 0 ||
      (changes.amount !== expense.amount && !Number.isSafeInteger(changes.amount)))) {
      throw new Error('Check the merchant, category and amount.');
    }
    if (changes?.accountId && !state.accounts.some((item) => item.id === changes.accountId)) {
      throw new Error('The selected account is no longer available.');
    }

    const result = await correctExpenseInDb(expense, changes) ?? localExpenseCorrection(state, expense, changes);
    const updateEntries = (entries: ReviewTransaction[]) => changes
      ? entries.map((entry) => entry.id !== expense.id ? entry : {
          ...entry, ...changes, revision: (expense.revision ?? 0) + 1,
          balanceEffect: result.account_debit !== null && result.budget_debit !== null
            ? { accountDebit: result.account_debit, budgetDebit: result.budget_debit } : undefined,
        })
      : entries.filter((entry) => entry.id !== expense.id);
    set((current) => {
      return {
        reviewQueue: updateEntries(current.reviewQueue),
        reviewedTransactions: updateEntries(current.reviewedTransactions),
        accounts: current.accounts.map((account) => Object.hasOwn(result.balances, account.id)
          ? { ...account, balance: result.balances[account.id] } : account),
        safeToSpend: result.safe_to_spend,
      };
    });
  }),

  correctTransfer: (original, input) => saveMoney(async () => {
    const { accounts, accountTransfers } = get();
    const transfer = accountTransfers.find((entry) => entry.id === original.id);
    if (!transfer || (transfer.revision ?? 0) !== (original.revision ?? 0)) {
      throw new Error('History changed. Reopen this transfer.');
    }
    const changes = input && { ...input, note: input.note.trim() };
    if (changes && (changes.fromAccountId === changes.toAccountId ||
      !accounts.some((item) => item.id === changes.fromAccountId) ||
      !accounts.some((item) => item.id === changes.toAccountId))) {
      throw new Error('Choose two different accounts.');
    }
    if (changes && (!Number.isSafeInteger(changes.amount) || changes.amount <= 0 || changes.note.length > 140)) {
      throw new Error('Check the amount and transfer note.');
    }

    const balances = await correctTransferInDb(transfer, changes) ?? localTransferCorrection(accounts, transfer, changes);
    set((current) => ({
      accounts: current.accounts.map((account) => Object.hasOwn(balances, account.id)
        ? { ...account, balance: balances[account.id] } : account),
      accountTransfers: changes
        ? current.accountTransfers.map((entry) => entry.id === transfer.id
            ? { ...entry, ...changes, revision: (transfer.revision ?? 0) + 1 } : entry)
        : current.accountTransfers.filter((entry) => entry.id !== transfer.id),
    }));
  }),

  saveBudget: ({ category, limit, cycleStart }, original) => saveMoney(async () => {
    const { spendingBudgets } = get();
    const today = jakartaDate();
    if (![payCycleStart(today), payCycleStart(today, 1)].includes(cycleStart)) {
      throw new Error('Reopen budgets to use the current pay cycle.');
    }
    const name = (original?.category ?? category).trim().replace(/\s+/g, ' ');
    if (!original && !isExpenseCategory(name)) throw new Error('Select a budget category.');
    if (!name || name.length > 60 || !Number.isSafeInteger(limit) || limit <= 0) {
      throw new Error('Enter a category and a positive limit.');
    }
    const active = budgetSettingsForCycle(spendingBudgets, cycleStart).get(categoryKey(name));
    if (original && (active?.id !== original.id || active.paused)) {
      throw new Error('This budget has changed. Reopen it to continue.');
    }
    if (!original && active && !active.paused) {
      throw new Error('This category already has a budget for this cycle.');
    }
    const current = active?.cycleStart === cycleStart ? active : undefined;
    const next = { id: current?.id ?? crypto.randomUUID(), cycleStart, category: current?.category ?? name, limit,
      paused: current?.paused ? false : undefined };
    await saveSpendingBudgetToDb(next, Boolean(current));
    set({ spendingBudgets: current
      ? spendingBudgets.map((budget) => budget.id === current.id ? next : budget)
      : [...spendingBudgets, next] });
  }),

  removeBudget: (budget, cycleStart) => saveMoney(async () => {
    const today = jakartaDate();
    if (![payCycleStart(today), payCycleStart(today, 1)].includes(cycleStart)) {
      throw new Error('Reopen budgets to use the current pay cycle.');
    }
    const { spendingBudgets } = get();
    const active = budgetSettingsForCycle(spendingBudgets, cycleStart).get(categoryKey(budget.category));
    if (active?.id !== budget.id || active.paused) {
      throw new Error('This budget has changed. Reopen it to continue.');
    }
    const current = active.cycleStart === cycleStart;
    const paused = { ...active, id: current ? active.id : crypto.randomUUID(), cycleStart, paused: true };
    await saveSpendingBudgetToDb(paused, current);
    set({ spendingBudgets: current
      ? spendingBudgets.map((entry) => entry.id === paused.id ? paused : entry)
      : [...spendingBudgets, paused] });
  }),

  addUpcomingBill: (input) => saveMoney(async () => {
    const state = get();
    const account = state.accounts.find((item) => item.id === input.accountId);
    const title = input.title.trim();
    if (!title || !Number.isSafeInteger(input.amount) || input.amount <= 0) {
      throw new Error('Enter a valid bill name and amount.');
    }
    if (!account) throw new Error('Choose a payment account.');
    const bill = {
      ...input, title, id: `bill-${crypto.randomUUID()}`,
      ...upcomingBillDate(input.dueOn),
      accountName: account?.name ?? 'No account',
      reservedAmount: Math.min(Math.max(0, state.safeToSpend), input.amount),
    };
    const remoteSafe = await insertUpcomingBillToDb(bill, state.upcomingBills.length);
    set((current) => ({
      upcomingBills: [...current.upcomingBills, bill],
      safeToSpend: remoteSafe ?? current.safeToSpend - (bill.reservedAmount ?? bill.amount),
    }));
  }),

  updateUpcomingBill: (id, input) => saveMoney(async () => {
    const state = get();
    const previous = state.upcomingBills.find((bill) => bill.id === id);
    const account = state.accounts.find((item) => item.id === input.accountId);
    if (!previous || !account || !input.title.trim() || !Number.isSafeInteger(input.amount) || input.amount <= 0) {
      throw new Error('Check the bill, amount and payment account.');
    }
    const available = state.safeToSpend + (previous.reservedAmount ?? 0);
    const bill = {
      ...input, id, title: input.title.trim(), accountName: account.name, ...upcomingBillDate(input.dueOn),
      reservedAmount: Math.min(Math.max(available, 0), input.amount),
    };
    const safe = await updateUpcomingBillInDb(bill);
    set({ upcomingBills: state.upcomingBills.map((item) => item.id === id ? bill : item),
      safeToSpend: safe ?? available - bill.reservedAmount });
  }),

  removeUpcomingBill: (id) => saveMoney(async () => {
    const bill = get().upcomingBills.find((item) => item.id === id);
    if (!bill) return;
    const remoteSafe = await deleteUpcomingBillFromDb(id);
    set((state) => ({
      upcomingBills: state.upcomingBills.filter((item) => item.id !== id),
      safeToSpend: remoteSafe ?? state.safeToSpend + (bill.reservedAmount ?? bill.amount),
    }));
  }),

  toggleSubscription: (id) => saveMoney(async () => {
    const current = get().subscriptions.find((item) => item.id === id);
    if (!current) return;
    const active = !current.active;
    await syncSubscriptionToDb(id, active);
    set((state) => ({
      subscriptions: state.subscriptions.map((item) => item.id === id ? { ...item, active } : item),
    }));
  }),

  removeSubscription: (id) => saveMoney(async () => {
    await deleteSubscriptionInDb(id);
    set((state) => ({ subscriptions: state.subscriptions.filter((sub) => sub.id !== id) }));
  }),

  saveSubscription: (input, id) => saveMoney(async () => {
    const state = get();
    const name = input.name.trim();
    const cadence = input.cadence.trim();
    if (!name || !cadence || !Number.isSafeInteger(input.amount) || input.amount <= 0) {
      throw new Error('Enter a name, billing schedule, and positive whole rupiah amount.');
    }
    if (input.accountId && !state.accounts.some((item) => item.id === input.accountId)) {
      throw new Error('Choose an available account.');
    }
    const existing = state.subscriptions.find((sub) => sub.id === id);
    if (id && !existing) throw new Error('Subscription no longer exists.');
    const subscription: SubscriptionItem = {
      ...input, name, cadence, id: id ?? `sub-${crypto.randomUUID()}`, active: existing?.active ?? true,
    };
    await saveSubscriptionToDb(subscription, existing ? undefined : state.subscriptions.length);
    set({ subscriptions: existing
      ? state.subscriptions.map((sub) => sub.id === id ? subscription : sub)
      : [...state.subscriptions, subscription] });
  }),
  reviewTransaction: (id, reaction) => {
    const target = get().reviewQueue.find((tx) => tx.id === id);
    if (!target) return;
    set((state) => ({
      reviewQueue: state.reviewQueue.filter((tx) => tx.id !== id),
      reviewedTransactions: [{ ...target, reaction }, ...state.reviewedTransactions],
    }));
    void syncTransactionReactionToDb(id, reaction);
  },

  recordSavingHabit: (habit, completed) => saveMoney(async () => {
    const state = get();
    const key = habit === 'lunch' ? 'lunchChallenge' : 'coffeeChallenge';
    const challenge = state[key];
    const today = jakartaDate();
    const upcoming = challenge.days.findIndex((day) => day.status === 'upcoming');
    if (!challenge.title || upcoming < 0 || challenge.lastActionOn === today) {
      throw new Error('You already logged today or completed this cycle.');
    }
    const remote = await recordSavingHabitToDb(challenge.id, completed);
    const index = remote ? remote.day_index - 1 : upcoming;
    const amount = remote?.amount ?? (completed ? challenge.dailySaving : 0);
    const newChallenge: HabitChallenge = {
      ...challenge,
      currentDay: index + 1,
      keptSoFar: remote?.kept ?? challenge.keptSoFar + amount,
      actedToday: true,
      lastActionOn: remote?.day ?? today,
      days: challenge.days.map((day, dayIndex) => dayIndex === index ? {
        ...day, status: completed ? 'done' : 'missed', saving: challenge.dailySaving,
      } : day),
      insight: completed ? 'Saved ' + formatIDR(amount) + ' today.' : 'Skipped today.',
    };

    set({ [key]: newChallenge });
  }),

  correctCheckpoint: (habit, index, status) => saveMoney(async () => {
    const key = habit === 'lunch' ? 'lunchChallenge' : 'coffeeChallenge';
    const challenge = get()[key];
    const previous = challenge.days[index];
    if (!previous || previous.status === 'upcoming' || previous.status === status) return;
    const undo = status === 'upcoming';
    if (undo && index !== challenge.currentDay - 1) throw new Error('Only the latest day can be undone.');
    const remote = await correctCheckpointInDb(challenge, index, status);
    const amount = previous.saving ?? challenge.dailySaving;
    const delta = (status === 'done' ? amount : 0) - (previous.status === 'done' ? amount : 0);
    const lastActionOn = undo ? undefined : challenge.lastActionOn;
    const next: HabitChallenge = {
      ...challenge, lastActionOn, actedToday: lastActionOn === jakartaDate(),
      currentDay: undo ? Math.max(1, index) : challenge.currentDay,
      keptSoFar: remote ?? Math.max(0, challenge.keptSoFar + delta),
      days: challenge.days.map((day, i) => i === index ? { ...day, status, saving: undo ? undefined : amount } : day),
    };
    set({ [key]: next });
  }),

  resetCoffeeChallenge: (habit = 'coffee') => saveMoney(async () => {
    const key = habit === 'lunch' ? 'lunchChallenge' : 'coffeeChallenge';
    const challenge = get()[key];
    const next = { ...EMPTY_CHALLENGE, id: challenge.id, title: challenge.title, dailySaving: challenge.dailySaving,
      lastActionOn: challenge.lastActionOn, actedToday: challenge.lastActionOn === jakartaDate() };
    await syncChallengeToDb(next);
    set({ [key]: next });
  }),

  updateHabitChallenge: ({ title, dailySaving, resetCycle, habit = 'coffee' }) => saveMoney(async () => {
    const state = get();
    const key = habit === 'lunch' ? 'lunchChallenge' : 'coffeeChallenge';
    const ch = state[key];
    if (!title.trim() || !Number.isSafeInteger(dailySaving) || dailySaving < 5000) {
      throw new Error('Enter a challenge name and daily savings of at least Rp5.000.');
    }
    const freshCycle = resetCycle || !ch.title;
    const nextChallenge: HabitChallenge = {
      ...ch,
      title: title.trim() || ch.title,
      dailySaving,
      ...(freshCycle
        ? {
            currentDay: 1,
            keptSoFar: 0,
            actedToday: ch.lastActionOn === jakartaDate(),
            days: EMPTY_CHALLENGE.days,
            insight: '',
          }
        : {}),
    };

    await syncHabitDefinitionToDb(nextChallenge, !ch.title);
    if (freshCycle) await syncChallengeToDb(nextChallenge);
    set({ [key]: nextChallenge });
  }),

  setAiOpen: (open) => set({ aiOpen: open }),

  sendAiMessage: (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const state = get();
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const reply = generateAssistantReply(trimmed, state);
    set({
      chatMessages: [...state.chatMessages, userMsg, reply],
    });
    void syncChatMessagePairToDb(userMsg, reply, null);
  },
  };
});

export function useJakartaToday() {
  const [today, setToday] = useState(jakartaDate);
  useEffect(() => {
    const refreshDate = () => setToday(jakartaDate());
    const timer = window.setInterval(refreshDate, 60_000);
    window.addEventListener('focus', refreshDate);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refreshDate);
    };
  }, []);
  return today;
}

function useDatedExpenses() {
  const queue = usePockoStore((state) => state.reviewQueue);
  const reviewed = usePockoStore((state) => state.reviewedTransactions);
  const today = useJakartaToday();
  const transactions = useMemo(() => dateExpenses([...queue, ...reviewed]), [queue, reviewed]);
  return { today, transactions };
}

export function useDaySnapshots() {
  const { today, transactions } = useDatedExpenses();
  const range = usePockoStore((state) => state.spendDateRange);
  return useMemo(() => ({
    ...buildDaySnapshots(transactions, today),
    custom: range ? buildSpendSnapshot(transactions, range, 'Date range') : null,
  }), [transactions, today, range]);
}

export function useSpendingBreakdown(period: 'week' | 'month') {
  const { today, transactions } = useDatedExpenses();
  return useMemo(() => buildSpendingBreakdown(transactions, period, today), [transactions, period, today]);
}

export function usePayCycle(offset = 0) {
  return payCycleStart(useJakartaToday(), offset);
}

export function useMonthlyBudgets(day: DayPresetId = 'today', offset = 0) {
  const budgets = usePockoStore((state) => state.spendingBudgets);
  const { today, transactions } = useDatedExpenses();
  const cycleStart = payCycleStart(addCalendarDays(today, day === 'yesterday' ? -1 : 0), offset);
  const nextCycle = payCycleStart(cycleStart, 1);
  return useMemo(() => {
    const spentByCategory = new Map<string, number>();
    for (const { entry, date } of transactions) {
      if (date < cycleStart || date >= nextCycle || date > today) continue;
      const key = categoryKey(entry.category);
      spentByCategory.set(key, (spentByCategory.get(key) ?? 0) + entry.amount);
    }
    return [...budgetSettingsForCycle(budgets, cycleStart).values()].filter((budget) => !budget.paused).map((budget) => {
      const spent = spentByCategory.get(categoryKey(budget.category)) ?? 0;
      return { ...budget, spent, remaining: budget.limit - spent };
    }).sort((a, b) => a.category.localeCompare(b.category, 'en'));
  }, [budgets, cycleStart, nextCycle, today, transactions]);
}

export function totalAccountBalance(accounts: AccountItem[]) {
  return accounts.reduce((sum, account) => sum + account.balance, 0);
}

export function summarizeBudgets(budgets: { limit: number; spent: number }[]) {
  let limit = 0;
  let spent = 0;
  let overBudgetCount = 0;
  for (const budget of budgets) {
    limit += budget.limit;
    spent += budget.spent;
    if (budget.spent > budget.limit) overBudgetCount++;
  }
  return { limit, spent, remaining: limit - spent, overBudgetCount };
}

if (!isSupabaseConfigured() && typeof window !== 'undefined') {
  usePockoStore.subscribe((state, previous) => {
    const workspace: LocalWorkspace = {
      accounts: state.accounts,
      incomeEntries: state.incomeEntries,
      accountTransfers: state.accountTransfers,
      spendingBudgets: state.spendingBudgets,
      upcomingBills: state.upcomingBills,
      subscriptions: state.subscriptions,
      safeToSpend: state.safeToSpend,
      reviewQueue: state.reviewQueue,
      reviewedTransactions: state.reviewedTransactions,
      coffeeChallenge: state.coffeeChallenge,
      lunchChallenge: state.lunchChallenge,
      chatMessages: state.chatMessages,
    };
    if (!(Object.keys(workspace) as (keyof LocalWorkspace)[]).some((key) => state[key] !== previous[key])) return;
    try {
      window.localStorage.setItem(LOCAL_WORKSPACE_KEY, JSON.stringify(workspace));
    } catch {
      // Keep using the in-memory workspace when storage is unavailable.
    }
  });
}
