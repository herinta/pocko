import { useEffect, useMemo, useState } from 'react';
import { create } from 'zustand';
import { EMPTY_CHALLENGE, EMPTY_GOAL, EMPTY_LUNCH_CHALLENGE } from '../data/emptyWorkspace';
import { expenseCategoryKey as categoryKey, isExpenseCategory } from '../data/expenseCategories';
import { LUNCH_REMINDER } from '../data/lunchReminder';
import { showReminderNotification } from '../lib/reminderNotifications';
import {
  EVERYDAY_ACCOUNT_ID,
  correctExpenseInDb,
  correctTransferInDb,
  deleteUpcomingBillFromDb,
  fetchPockoWorkspace,
  insertSpendTransactionToDb,
  insertSubscriptionToDb,
  insertUpcomingBillToDb,
  isSupabaseConfigured,
  recordIncomeInDb,
  recordSavingHabitToDb,
  saveAccountToDb,
  saveSpendingBudgetToDb,
  setSalarySettingsInDb,
  syncChallengeToDb,
  syncChatMessagePairToDb,
  syncAccountAndBudgetToDb,
  syncGoalContributionToDb,
  syncGoalSettingsToDb,
  syncHabitDefinitionToDb,
  syncSubscriptionToDb,
  syncTransactionReactionToDb,
  transferBetweenAccountsToDb,
  updateUpcomingBillDateInDb,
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
  GoalBucket,
  GoalContribution,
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
  hasOnboarded: boolean;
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
  challengeSection: 'challenge' | 'goal';
  goalBucket: GoalBucket;
  aiOpen: boolean;
  quickAddSpendOpen: boolean;
  quickAddDraft: Partial<NewSpendInput> | null;
  reminderRules: ReminderRule[];
  activeReminder: ReminderRule | null;
  remindersModalOpen: boolean;
  chatMessages: ChatMessage[];
  supabaseStatus: SupabaseStatus;
  supabaseError: string | null;
  moneySaving: boolean;

  // Actions
  hydrateFromSupabase: () => Promise<void>;
  completeOnboarding: () => void;
  reopenOnboarding: () => void;
  toggleDarkMode: () => void;
  setActiveTab: (tab: TabId) => void;
  setMoneySubView: (view: MoneySubView) => void;
  setSelectedDay: (day: DayPresetId) => void;
  setSpendDateRange: (range: SpendDateRange) => void;
  setQuickAddSpendOpen: (open: boolean) => void;
  openQuickAddWithDraft: (draft: Partial<NewSpendInput>) => void;
  addSpend: (input: NewSpendInput) => Promise<void>;
  setRemindersModalOpen: (open: boolean) => void;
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
  setChallengeSection: (section: 'challenge' | 'goal') => void;
  openLunchReminder: () => void;
  saveAccount: (input: AccountInput, original?: AccountItem) => Promise<void>;
  addIncome: (id: string, input: IncomeInput) => Promise<void>;
  setSalaryCredit: (accountId: string, savingsAccountId: string, enabled: boolean) => Promise<void>;
  transferBetweenAccounts: (id: string, input: AccountTransferInput) => Promise<void>;
  correctTransfer: (transfer: AccountTransfer, changes: AccountTransferInput | null) => Promise<void>;
  correctExpense: (expense: ReviewTransaction, changes: ExpenseChanges | null) => Promise<void>;
  saveBudget: (input: Pick<SpendingBudget, 'category' | 'limit' | 'cycleStart'>, original?: SpendingBudget) => Promise<void>;
  removeBudget: (budget: SpendingBudget, cycleStart: string) => Promise<void>;
  addUpcomingBill: (input: Pick<UpcomingBill, 'title' | 'amount' | 'accountId'> & { dueOn: string }) => Promise<void>;
  updateUpcomingBillDate: (id: string, dueOn: string) => Promise<void>;
  removeUpcomingBill: (id: string) => Promise<void>;
  toggleSubscription: (id: string) => Promise<void>;
  addSubscription: (input: Pick<SubscriptionItem, 'name' | 'amount' | 'cadence' | 'accountId'>) => Promise<void>;
  reviewTransaction: (id: string, reaction: ReactionType) => void;
  recordSavingHabit: (habit: SavingHabit, completed: boolean) => Promise<void>;
  resetCoffeeChallenge: (habit?: SavingHabit) => void;
  updateHabitChallenge: (patch: { title: string; dailySaving: number; resetCycle?: boolean; habit?: SavingHabit }) => Promise<void>;
  addGoalMoney: (amount: number, label?: string) => void;
  updateGoalSettings: (patch: {
    title: string;
    targetAmount: number;
    targetDate: string;
    autoSaveWeekly: number;
    roundUpEnabled: boolean;
  }) => Promise<void>;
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
  if (lower === 'makan' || lower.includes('late') || lower.includes('noodle') || lower.includes('delivery')) return 'noodles';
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
  today: 'Hari ini', yesterday: 'Kemarin',
};
const categoryColors = new Map([
  ['eating-out', '#F97362'], ['groceries', '#3B82F6'], ['getting-around', '#A855F7'],
  ['coffee', '#F59E0B'], ['shopping', '#EC4899'], ['late-night-food', '#6366F1'],
  ['makan', '#F97362'], ['jajan', '#E87916'], ['kopi', '#B7791F'], ['transport', '#A855F7'],
  ['belanja-harian', '#3B82F6'], ['skincare', '#0D9488'], ['makeup', '#DB2777'], ['saving', '#15803D'],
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
  if (!isCalendarDate(dueOn)) throw new Error('Pilih tanggal jatuh tempo yang valid.');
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
      ? hour === undefined ? 'Tanpa jam' : `${String(hour).padStart(2, '0')}:00`
      : date.slice(0, periodLength);
    totals.set(key, (totals.get(key) ?? 0) + entry.amount);
    spentToday += entry.amount;
    spendsCount++;
  }
  const max = Array.from(totals.values()).reduce((peak, amount) => Math.max(peak, amount), 0);
  const points = Array.from(totals.entries()).sort(([a], [b]) => a.localeCompare(b));
  const axisStep = Math.ceil(points.length / 4);
  const monthLabel = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', month: 'short', year: 'numeric' });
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
    const name = entry.category.trim().replace(/\s+/g, ' ') || 'Tanpa kategori';
    const id = categoryKey(name);
    const group = categories.get(id);
    categories.set(id, { name: group?.name ?? name, amount: (group?.amount ?? 0) + entry.amount });
    totalSpent += entry.amount;
  }

  const difference = previousCount ? totalSpent - previousTotal : null;
  const comparison = period === 'week' ? 'minggu lalu' : 'bulan lalu';
  const deltaLabel = difference === null ? 'Belum ada pembanding'
    : difference === 0 ? `Sama dengan periode setara ${comparison}`
    : `${formatIDR(Math.abs(difference))} lebih ${difference > 0 ? 'banyak' : 'sedikit'} dari periode setara ${comparison}`;
  return {
    periodLabel: period === 'week' ? 'Minggu ini' : 'Bulan ini',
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
  const contribution = effect && !changes
    ? state.goalBucket.contributions.find((entry) => entry.id === `c-ru-${expense.id}`)
    : undefined;
  const goalSaved = contribution ? Math.max(0, state.goalBucket.savedAmount - contribution.amount) : null;
  return {
    balances, account_debit: accountDebit, budget_debit: budgetDebit,
    safe_to_spend: state.safeToSpend + (effect?.budgetDebit ?? 0) - (budgetDebit ?? 0),
    goal_saved: goalSaved,
    goal_status: goalSaved === null ? null : goalSaved >= state.goalBucket.targetAmount ? 'Goal reached' : 'On track',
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
    if (!account) throw new Error('Salah satu akun sudah tidak tersedia.');
    const balance = account.balance + delta;
    if (delta < 0 && balance < 0) throw new Error('Saldo akun tidak cukup untuk koreksi ini.');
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
  state: Pick<PockoState, 'goalBucket' | 'reviewQueue' | 'reviewedTransactions' | 'coffeeChallenge'>
): ChatMessage {
  const reply: ChatMessage = { id: 'msg-' + crypto.randomUUID(), role: 'assistant', text: '' };
  const question = prompt.toLowerCase();
  if (/hari ini|pengeluaran|today/.test(question)) {
    const snapshot = buildDaySnapshots(dateExpenses([...state.reviewQueue, ...state.reviewedTransactions]), jakartaDate()).today;
    return { ...reply, text: 'Pengeluaran hari ini ' + formatIDR(snapshot.spentToday) + ' dari ' + snapshot.spendsCount + ' transaksi.' };
  }

  const { goalBucket, coffeeChallenge } = state;
  if (!goalBucket.title) return { ...reply, text: 'Belum ada target tabungan. Buat target lewat tab Challenges.' };
  const remaining = Math.max(0, goalBucket.targetAmount - goalBucket.savedAmount);
  const extra = coffeeChallenge.title && /coffee|skip|habit/.test(question) ? coffeeChallenge.dailySaving * 5 : 0;
  const weekly = goalBucket.autoSaveWeekly + extra;
  const text = 'Tabungan untuk ' + goalBucket.title + ' tercatat ' + formatIDR(goalBucket.savedAmount) +
    '. Sisa menuju target ' + formatIDR(remaining) + '.';
  if (!weekly) return { ...reply, text };
  return {
    ...reply, text,
    followUpText: 'Proyeksi memakai rencana ' + formatIDR(weekly) + ' per minggu' +
      (extra ? ', termasuk skenario tantangan dilakukan lima kali seminggu.' : '.'),
    projection: {
      title: goalBucket.title, badge: formatIDRCompact(weekly) + ' / minggu',
      bars: buildProjectionBars(goalBucket.savedAmount, weekly),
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
      if (Array.isArray(parsed)) return parsed;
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
  'reviewedTransactions' | 'coffeeChallenge' | 'lunchChallenge' | 'goalBucket' | 'chatMessages'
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

  return {
  hasOnboarded: false,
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
  challengeSection: 'challenge',
  goalBucket: EMPTY_GOAL,
  aiOpen: false,
  quickAddSpendOpen: false,
  quickAddDraft: null,
  reminderRules: loadReminderRules(),
  activeReminder: null,
  remindersModalOpen: false,
  chatMessages: [],
  ...loadLocalWorkspace(),
  supabaseStatus: isSupabaseConfigured() ? 'connecting' : 'local',
  supabaseError: null,
  moneySaving: false,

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
      goalBucket: data.goalBucket ?? EMPTY_GOAL,
      chatMessages: data.chatMessages,
    });
  },

  completeOnboarding: () => set({ hasOnboarded: true }),

  reopenOnboarding: () => set({ hasOnboarded: false }),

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
    if (!isCalendarDate(range.start) || !isCalendarDate(range.end)) throw new Error('Pilih kedua tanggal.');
    if (range.start > range.end) throw new Error('Tanggal akhir harus sama dengan atau setelah tanggal awal.');
    if (range.end > jakartaDate()) throw new Error('Tanggal akhir maksimal hari ini.');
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

  setRemindersModalOpen: (open) => set({ remindersModalOpen: open }),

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
        title: input.title.trim() || 'Pengingat rutin',
        message: input.message.trim() || 'Ada pengeluaran baru? Catat biar tetap mindful.',
        hour: input.hour,
        minute: input.minute,
        scheduleType: input.scheduleType,
        enabled: true,
        quickMerchant: input.quickMerchant.trim() || input.title.trim(),
        quickCategory: input.quickCategory.trim() || 'Lainnya',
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
  setChallengeSection: (section) => set({ challengeSection: section }),

  openLunchReminder: () => set({
    activeTab: 'challenges', moneySubView: 'overview', selectedSavingHabit: 'lunch', challengeSection: 'challenge', activeReminder: null,
  }),

  checkScheduledReminders: () => {
    const state = get();
    if (!state.hasOnboarded) return;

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

    const remote = await insertSpendTransactionToDb(newTx, state.goalBucket.title ? state.goalBucket.id : null);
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

    // Optional round-up into Goal Bucket (e.g., Rp5.000 micro round-up)
    let nextGoal = state.goalBucket;
    if (remote ? remote.goal_saved !== null : state.goalBucket.roundUpEnabled) {
      const roundUp = 5000;
      const nextSaved = remote?.goal_saved ?? state.goalBucket.savedAmount + roundUp;
      const roundUpContribution: GoalContribution = {
        id: `c-ru-${newTx.id}`,
        source: 'Round-ups',
        subtitle: `From ${newTx.merchant}`,
        amount: roundUp,
        iconKey: 'roundup',
      };
      nextGoal = {
        ...state.goalBucket,
        savedAmount: nextSaved,
        status: remote?.goal_status ?? (nextSaved >= state.goalBucket.targetAmount ? 'Goal reached' : 'On track'),
        contributions: [roundUpContribution, ...state.goalBucket.contributions],
      };
    }

    set((current) => ({
      selectedDay: current.spendDateRange ? current.selectedDay : input.dayId,
      reviewQueue: [newTx, ...current.reviewQueue],
      accounts: state.accounts.map((acc) =>
        acc.id === accountId ? { ...acc, balance: nextAccountBalance } : acc
      ),
      safeToSpend: nextSafeToSpend,
      goalBucket: nextGoal,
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

  addIncome: (id, input) => saveMoney(async () => {
    const state = get();
    const account = state.accounts.find((item) => item.id === input.accountId);
    const title = input.title.trim();
    if (!account || !title || title.length > 80 || !Number.isSafeInteger(input.amount) || input.amount <= 0 ||
      !isCalendarDate(input.receivedOn) || input.receivedOn > jakartaDate()) {
      throw new Error('Periksa akun, nama, nominal, dan tanggal pemasukan.');
    }
    const existing = state.incomeEntries.find((entry) => entry.id === id);
    if (existing && (existing.accountId !== account.id || existing.title !== title ||
      existing.amount !== input.amount || existing.receivedOn !== input.receivedOn || existing.salaryCycle)) {
      throw new Error('Pemasukan ini sudah tercatat dengan detail berbeda.');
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
      throw new Error('Pilih rekening utama dan rekening savings yang berbeda.');
    }
    const salarySettings = await setSalarySettingsInDb(accountId, savingsAccountId, enabled);
    set({ salarySettings });
  }),

  transferBetweenAccounts: (id, input) => saveMoney(async () => {
    const state = get();
    const from = state.accounts.find((account) => account.id === input.fromAccountId);
    const to = state.accounts.find((account) => account.id === input.toAccountId);
    if (!from || !to || from.id === to.id) throw new Error('Pilih dua akun yang berbeda.');
    if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
      throw new Error('Masukkan nominal rupiah bulat yang lebih besar dari nol.');
    }
    const note = input.note.trim();
    if (note.length > 140) throw new Error('Catatan maksimal 140 karakter.');

    const existing = state.accountTransfers.find((entry) => entry.id === id);
    if (existing && (existing.fromAccountId !== from.id || existing.toAccountId !== to.id ||
      existing.amount !== input.amount || existing.note !== note)) {
      throw new Error('Transfer ini sudah tersimpan dengan detail berbeda.');
    }
    if (existing && !isSupabaseConfigured()) return;
    if (!isSupabaseConfigured() && from.balance < input.amount) {
      throw new Error('Saldo akun asal tidak mencukupi.');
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
      throw new Error('Riwayat sudah berubah. Buka ulang transaksi ini.');
    }
    const changes = input && {
      ...input, merchant: input.merchant.trim(), category: input.category.trim(), note: input.note.trim(),
      iconKey: resolveIconKey(input.category),
    };
    if (changes && (!changes.merchant || !changes.category || changes.amount < 0 ||
      (changes.amount !== expense.amount && !Number.isSafeInteger(changes.amount)))) {
      throw new Error('Periksa nama, kategori, dan nominal pengeluaran.');
    }
    if (changes?.accountId && !state.accounts.some((item) => item.id === changes.accountId)) {
      throw new Error('Akun yang dipilih sudah tidak tersedia.');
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
      const { goalBucket } = current;
      const contributionId = `c-ru-${expense.id}`;
      return {
        reviewQueue: updateEntries(current.reviewQueue),
        reviewedTransactions: updateEntries(current.reviewedTransactions),
        accounts: current.accounts.map((account) => Object.hasOwn(result.balances, account.id)
          ? { ...account, balance: result.balances[account.id] } : account),
        safeToSpend: result.safe_to_spend,
        goalBucket: result.goal_saved !== null ? {
          ...goalBucket, savedAmount: result.goal_saved, status: result.goal_status ?? goalBucket.status,
          contributions: goalBucket.contributions.filter((entry) => entry.id !== contributionId),
        } : changes && expense.balanceEffect ? {
          ...goalBucket,
          contributions: goalBucket.contributions.map((entry) => entry.id === contributionId
            ? { ...entry, subtitle: `From ${changes.merchant}` } : entry),
        } : goalBucket,
      };
    });
  }),

  correctTransfer: (original, input) => saveMoney(async () => {
    const { accounts, accountTransfers } = get();
    const transfer = accountTransfers.find((entry) => entry.id === original.id);
    if (!transfer || (transfer.revision ?? 0) !== (original.revision ?? 0)) {
      throw new Error('Riwayat sudah berubah. Buka ulang transfer ini.');
    }
    const changes = input && { ...input, note: input.note.trim() };
    if (changes && (changes.fromAccountId === changes.toAccountId ||
      !accounts.some((item) => item.id === changes.fromAccountId) ||
      !accounts.some((item) => item.id === changes.toAccountId))) {
      throw new Error('Pilih dua akun yang berbeda.');
    }
    if (changes && (!Number.isSafeInteger(changes.amount) || changes.amount <= 0 || changes.note.length > 140)) {
      throw new Error('Periksa nominal dan catatan transfer.');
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
      throw new Error('Buka ulang budget untuk memakai siklus gajian yang aktif.');
    }
    const name = (original?.category ?? category).trim().replace(/\s+/g, ' ');
    if (!original && !isExpenseCategory(name)) throw new Error('Pilih kategori budget dari daftar.');
    if (!name || name.length > 60 || !Number.isSafeInteger(limit) || limit <= 0) {
      throw new Error('Isi nama kategori dan batas budget rupiah yang lebih besar dari nol.');
    }
    const active = budgetSettingsForCycle(spendingBudgets, cycleStart).get(categoryKey(name));
    if (original && (active?.id !== original.id || active.paused)) {
      throw new Error('Budget ini sudah berubah. Buka ulang budget.');
    }
    if (!original && active && !active.paused) {
      throw new Error('Kategori ini sudah punya budget untuk siklus ini.');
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
      throw new Error('Buka ulang budget untuk memakai siklus gajian yang aktif.');
    }
    const { spendingBudgets } = get();
    const active = budgetSettingsForCycle(spendingBudgets, cycleStart).get(categoryKey(budget.category));
    if (active?.id !== budget.id || active.paused) {
      throw new Error('Budget ini sudah berubah. Buka ulang budget.');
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
      throw new Error('Isi nama dan nominal tagihan yang valid.');
    }
    if (input.accountId && !account) throw new Error('Choose an available account.');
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

  updateUpcomingBillDate: (id, dueOn) => saveMoney(async () => {
    const date = upcomingBillDate(dueOn);
    if (!get().upcomingBills.some((bill) => bill.id === id)) throw new Error('Tagihan sudah tidak tersedia.');
    await updateUpcomingBillDateInDb(id, date);
    set((state) => ({ upcomingBills: state.upcomingBills.map((bill) => bill.id === id ? { ...bill, ...date } : bill) }));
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

  addSubscription: (input) => saveMoney(async () => {
    const state = get();
    const name = input.name.trim();
    const cadence = input.cadence.trim();
    if (!name || !cadence || !Number.isSafeInteger(input.amount) || input.amount <= 0) {
      throw new Error('Enter a name, billing schedule, and positive whole rupiah amount.');
    }
    if (input.accountId && !state.accounts.some((item) => item.id === input.accountId)) {
      throw new Error('Choose an available account.');
    }
    const subscription: SubscriptionItem = {
      ...input, name, cadence, id: `sub-${crypto.randomUUID()}`, active: true,
    };
    await insertSubscriptionToDb(subscription, state.subscriptions.length);
    set((current) => ({ subscriptions: [...current.subscriptions, subscription] }));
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
      throw new Error('Tantangan ini sudah tercatat atau siklusnya selesai.');
    }
    const contributionId = 'c-habit-' + crypto.randomUUID();
    const goal = state.goalBucket;
    const remote = await recordSavingHabitToDb(challenge.id, completed, goal.title ? goal.id : null, contributionId);
    const index = remote ? remote.day_index - 1 : upcoming;
    const amount = remote?.amount ?? (completed ? challenge.dailySaving : 0);
    const newChallenge: HabitChallenge = {
      ...challenge,
      currentDay: index + 1,
      keptSoFar: remote?.kept ?? challenge.keptSoFar + amount,
      actedToday: true,
      lastActionOn: remote?.day ?? today,
      days: challenge.days.map((day, dayIndex) => dayIndex === index ? {
        ...day, status: completed ? 'done' : 'missed',
      } : day),
      insight: completed ? 'Hemat ' + formatIDR(amount) + ' hari ini.' : 'Hari ini dilewati.',
    };

    const saved = remote ? remote.goal_saved : completed && goal.title ? goal.savedAmount + amount : null;
    set({
      [key]: newChallenge,
      goalBucket: saved === null ? goal : {
        ...goal,
        savedAmount: saved,
        status: remote?.goal_status ?? (saved >= goal.targetAmount ? 'Goal reached' : 'On track'),
        contributions: [{
          id: contributionId, source: challenge.title, subtitle: 'Completed today', amount,
          iconKey: habit === 'coffee' ? 'coffee' : 'autosave',
        }, ...goal.contributions],
      },
    });
  }),

  resetCoffeeChallenge: (habit = 'coffee') => {
    const key = habit === 'lunch' ? 'lunchChallenge' : 'coffeeChallenge';
    const challenge = get()[key];
    const next = { ...EMPTY_CHALLENGE, id: challenge.id, title: challenge.title, dailySaving: challenge.dailySaving,
      lastActionOn: challenge.lastActionOn, actedToday: challenge.lastActionOn === jakartaDate() };
    set({ [key]: next });
    void syncChallengeToDb(next);
  },

  updateHabitChallenge: ({ title, dailySaving, resetCycle, habit = 'coffee' }) => saveMoney(async () => {
    const state = get();
    const key = habit === 'lunch' ? 'lunchChallenge' : 'coffeeChallenge';
    const ch = state[key];
    if (!title.trim() || !Number.isSafeInteger(dailySaving) || dailySaving < 5000) {
      throw new Error('Isi nama tantangan dan penghematan minimal Rp5.000.');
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

  addGoalMoney: (amount, label = 'Manual boost') => {
    if (amount <= 0) return;
    const state = get();
    const sourceId = defaultSpendAccountId(state.accounts);
    const sourceAccount = state.accounts.find((account) => account.id === sourceId);
    if (!state.goalBucket.title || !sourceAccount || sourceAccount.balance < amount) return;
    const nextSaved = Math.round(state.goalBucket.savedAmount + amount);
    const newContribution: GoalContribution = {
      id: `c-add-${Date.now()}`,
      source: label,
      subtitle: 'Added from ' + sourceAccount.name,
      amount,
      iconKey: 'deposit',
    };
    const nextGoal: GoalBucket = {
      ...state.goalBucket,
      savedAmount: nextSaved,
      status: nextSaved >= state.goalBucket.targetAmount ? 'Goal reached' : 'On track',
      contributions: [newContribution, ...state.goalBucket.contributions],
    };

    const nextBalance = sourceAccount.balance - amount;
    const nextSafeToSpend = Math.max(0, Math.round(state.safeToSpend - amount));

    set({
      goalBucket: nextGoal,
      accounts: state.accounts.map((acc) =>
        acc.id === sourceAccount.id ? { ...acc, balance: nextBalance } : acc
      ),
      safeToSpend: nextSafeToSpend,
    });

    void syncGoalContributionToDb(nextGoal, newContribution, sourceAccount.id);
    void syncAccountAndBudgetToDb(sourceAccount.id, nextBalance, nextSafeToSpend);
  },

  updateGoalSettings: ({ title, targetAmount, targetDate, autoSaveWeekly, roundUpEnabled }) => saveMoney(async () => {
    if (!title.trim() || !Number.isSafeInteger(targetAmount) || targetAmount < 100000 ||
        !Number.isSafeInteger(autoSaveWeekly) || autoSaveWeekly < 0) {
      throw new Error('Enter a goal of at least Rp100,000 and a valid weekly savings amount.');
    }
    const state = get();
    const cleanTarget = Math.max(100000, Math.round(targetAmount));
    const remaining = Math.max(0, cleanTarget - state.goalBucket.savedAmount);
    const weeklyNeeded = Math.max(50000, Math.ceil(remaining / 9 / 10000) * 10000);
    const nextGoal: GoalBucket = {
      ...state.goalBucket,
      title: title.trim() || state.goalBucket.title,
      targetAmount: cleanTarget,
      targetDate: targetDate.trim() || state.goalBucket.targetDate,
      autoSaveWeekly: Math.max(0, Math.round(autoSaveWeekly)),
      roundUpEnabled,
      status: state.goalBucket.savedAmount >= cleanTarget ? 'Goal reached' : 'On track',
      paceNote: `${formatIDR(weeklyNeeded)} a week gets you there by ${targetDate.trim() || state.goalBucket.targetDate}`,
    };

    await syncGoalSettingsToDb(nextGoal, !state.goalBucket.title);
    set((current) => ({
      goalBucket: {
        ...nextGoal,
        savedAmount: current.goalBucket.savedAmount,
        contributions: current.goalBucket.contributions,
      },
    }));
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
    void syncChatMessagePairToDb(userMsg, reply, state.goalBucket.title ? state.goalBucket.id : null);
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
    custom: range ? buildSpendSnapshot(transactions, range, 'Rentang tanggal') : null,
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
    }).sort((a, b) => a.category.localeCompare(b.category, 'id'));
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
      goalBucket: state.goalBucket,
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
