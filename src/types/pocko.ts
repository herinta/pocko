export type TabId = 'home' | 'money' | 'review' | 'challenges';

export type MoneySubView = 'overview' | 'breakdown' | 'budget';

export type ReactionType = 'regret' | 'okay' | 'worth_it';

export type DayPresetId = 'today' | 'yesterday';

export interface SpendDateRange {
  start: string;
  end: string;
}

export type SpendTimeSlot = 'morning' | 'afternoon' | 'evening' | 'late_night';

export interface NewSpendInput {
  amount: number;
  merchant: string;
  category: string;
  timeSlot: SpendTimeSlot;
  dayId: DayPresetId;
  accountId?: string | null;
  note?: string;
}

export type ReminderScheduleType = 'weekday' | 'weekend' | 'daily';

interface ReminderRuleBase {
  id: string;
  title: string;
  message: string;
  hour: number;
  minute: number;
  scheduleType: ReminderScheduleType;
  enabled: boolean;
  emoji: string;
}

export interface SpendReminderRule extends ReminderRuleBase {
  kind?: 'spend';
  quickMerchant: string;
  quickCategory: string;
  quickAmount: number;
  timeSlot: SpendTimeSlot;
}

export interface LunchReminderRule extends ReminderRuleBase {
  kind: 'saving_lunch';
}

export type ReminderRule = SpendReminderRule | LunchReminderRule;

export interface HourlySpendPoint {
  hourLabel: string;
  axisTick?: string;
  amount: number;
  highlight?: boolean;
}

export interface DaySnapshot {
  label: string;
  spentToday: number;
  spendsCount: number;
  hourlyData: HourlySpendPoint[];
}

export interface ReviewTransaction {
  id: string;
  merchant: string;
  accountId?: string;
  dateTime: string;
  createdAt?: string;
  category: string;
  amount: number;
  note: string;
  iconKey: 'noodles' | 'coffee' | 'groceries' | 'ride' | 'bakery';
  reaction?: ReactionType;
  revision?: number;
  balanceEffect?: { accountDebit: number; budgetDebit: number };
}

export type ExpenseChanges = Pick<ReviewTransaction, 'merchant' | 'category' | 'accountId' | 'amount' | 'note'>;

export interface AccountItem {
  id: string;
  name: string;
  institution: string;
  last4: string;
  accountType: 'checking' | 'savings' | 'e_wallet';
  balance: number;
}

export type AccountInput = Omit<AccountItem, 'id'>;

export interface IncomeInput {
  accountId: string;
  title: string;
  amount: number;
  receivedOn: string;
}

export interface IncomeEntry extends IncomeInput {
  id: string;
  createdAt: string;
  salaryCycle?: string;
}

export interface SalarySettings {
  accountId?: string;
  savingsAccountId?: string;
  monthlyAmount: number;
  savingsAmount?: number;
  enabled: boolean;
  firstPayday?: string;
}

export interface AccountTransferInput {
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  note: string;
}

export interface AccountTransfer extends AccountTransferInput {
  id: string;
  createdAt: string;
  revision?: number;
}

export interface UpcomingBill {
  id: string;
  title: string;
  dueLabel: string;
  dueInDays: number;
  dueOn?: string;
  reservedAmount?: number;
  accountId?: string;
  accountName: string;
  amount: number;
}

export interface SubscriptionItem {
  id: string;
  name: string;
  cadence: string;
  accountId?: string;
  amount: number;
  active: boolean;
}

export interface CategorySpend {
  id: string;
  name: string;
  percentage: number;
  amount: number;
  color: string;
}

export interface SpendingBudget {
  id: string;
  cycleStart: string;
  category: string;
  limit: number;
  paused?: boolean;
}

export interface BreakdownPeriodData {
  periodLabel: string;
  dateRange: string;
  totalSpent: number;
  deltaLabel: string;
  difference: number | null;
  categories: CategorySpend[];
}

export type ChallengeDayStatus = 'done' | 'missed' | 'upcoming';
export type SavingHabit = 'coffee' | 'lunch';

export interface ChallengeDay {
  dayLabel: string;
  status: ChallengeDayStatus;
}

export interface HabitChallenge {
  id: string;
  title: string;
  currentDay: number;
  totalDays: number;
  keptSoFar: number;
  dailySaving: number;
  insight: string;
  days: ChallengeDay[];
  actedToday: boolean;
  lastActionOn?: string;
}

export interface GoalContribution {
  id: string;
  source: string;
  subtitle: string;
  amount: number;
  iconKey: 'coffee' | 'roundup' | 'autosave' | 'deposit';
}

export interface GoalBucket {
  id: string;
  title: string;
  savedAmount: number;
  targetAmount: number;
  status: string;
  paceNote: string;
  targetDate: string;
  autoSaveWeekly: number;
  roundUpEnabled: boolean;
  contributions: GoalContribution[];
}

export interface ProjectionBar {
  week: string;
  projected: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  followUpText?: string;
  projection?: {
    title: string;
    badge: string;
    bars: ProjectionBar[];
  };
}
