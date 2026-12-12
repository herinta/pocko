import { supabase } from '../../utils/supabase';
import { jakartaDate } from '../utils/expenseDate';
import type {
  AccountItem,
  AccountTransfer,
  AccountTransferInput,
  ChallengeDay,
  ChatMessage,
  ExpenseChanges,
  GoalBucket,
  GoalContribution,
  HabitChallenge,
  IncomeEntry,
  IncomeInput,
  ProjectionBar,
  ReactionType,
  ReviewTransaction,
  SalarySettings,
  SpendingBudget,
  SubscriptionItem,
  UpcomingBill,
} from '../types/pocko';

export const WORKSPACE_ID = 'pocko-main';
export const EVERYDAY_ACCOUNT_ID = 'acc-everyday';

export interface HydratedWorkspaceData {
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
  coffeeChallenge: HabitChallenge | null;
  lunchChallenge: HabitChallenge | null;
  goalBucket: GoalBucket | null;
  chatMessages: ChatMessage[];
}

interface DbWorkspaceRow {
  safe_to_spend: number;
}

interface DbAccountRow {
  id: string;
  name: string;
  institution: string;
  last4: string;
  account_type: AccountItem['accountType'];
  balance: number;
}

interface DbIncomeRow {
  id: string;
  account_id: string;
  title: string;
  amount: number;
  received_on: string;
  salary_cycle: string | null;
  created_at: string;
}

interface DbSalarySettingsRow {
  account_id: string | null;
  savings_account_id?: string | null;
  monthly_amount: number;
  savings_amount?: number;
  enabled: boolean;
  first_payday: string | null;
}

function readIncome(row: DbIncomeRow): IncomeEntry {
  return {
    id: row.id, accountId: row.account_id, title: row.title, amount: Number(row.amount),
    receivedOn: row.received_on, createdAt: row.created_at, salaryCycle: row.salary_cycle ?? undefined,
  };
}

function readSalarySettings(row: DbSalarySettingsRow): SalarySettings {
  return {
    accountId: row.account_id ?? undefined, savingsAccountId: row.savings_account_id ?? undefined,
    monthlyAmount: Number(row.monthly_amount), savingsAmount: row.savings_amount == null ? undefined : Number(row.savings_amount),
    enabled: row.enabled, firstPayday: row.first_payday ?? undefined,
  };
}

interface DbAccountTransferRow {
  id: string;
  from_account_id: string;
  to_account_id: string;
  amount: number;
  note: string;
  created_at: string;
  history_revision?: number;
}

interface DbTransactionRow {
  id: string;
  merchant: string;
  account_id: string | null;
  date_time: string;
  created_at: string;
  category: string;
  amount: number;
  note: string;
  icon_key: ReviewTransaction['iconKey'];
  reaction: ReactionType | null;
  history_revision?: number;
  account_debit?: number | null;
  budget_debit?: number | null;
}

interface DbBillRow {
  id: string;
  title: string;
  due_label: string;
  due_in_days: number;
  due_on?: string | null;
  account_id: string | null;
  account_name: string;
  amount: number;
}

interface DbSubscriptionRow {
  id: string;
  name: string;
  cadence: string;
  account_id: string | null;
  amount: number;
  active: boolean;
}

interface DbChallengeRow {
  id: string;
  title: string;
  current_day: number;
  total_days: number;
  kept_so_far: number;
  daily_saving: number;
  insight: string;
  acted_today: boolean;
  updated_at?: string;
  last_action_on?: string | null;
}

interface DbChallengeLogRow {
  challenge_id: string;
  day_index: number;
  day_label: string;
  status: ChallengeDay['status'];
}

interface DbGoalRow {
  id: string;
  title: string;
  saved_amount: number;
  target_amount: number;
  status: string;
  pace_note: string;
  target_date: string;
  auto_save_weekly?: number;
  round_up_enabled?: boolean;
}

interface DbContributionRow {
  id: string;
  source: string;
  subtitle: string;
  amount: number;
  icon_key: GoalContribution['iconKey'];
}

interface DbChatRow {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  follow_up_text: string | null;
  projection_json: {
    title: string;
    badge: string;
    bars: ProjectionBar[];
  } | null;
}

export function isSupabaseConfigured(): boolean {
  return supabase !== null;
}

async function fetchTransactions(client: NonNullable<typeof supabase>) {
  const pageSize = 200;
  const transactions: DbTransactionRow[] = [];
  while (true) {
    const offset = transactions.length;
    const { data, error, count } = await client.from('pocko_transactions')
      .select('*', { count: 'exact' })
      .eq('workspace_id', WORKSPACE_ID)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false })
      .order('id')
      .range(offset, offset + pageSize - 1);
    if (error) return { data: [], error };
    transactions.push(...data as DbTransactionRow[]);
    if (data.length === 0 || transactions.length >= (count ?? offset + data.length)) {
      return { data: transactions, error: null };
    }
  }
}

export async function fetchPockoWorkspace(): Promise<{
  data: HydratedWorkspaceData | null;
  error: string | null;
}> {
  if (!supabase) {
    return { data: null, error: 'Missing Supabase env vars' };
  }

  try {
    const [
      workspaceRes,
      accountsRes,
      incomeRes,
      salaryRes,
      transfersRes,
      budgetsRes,
      txRes,
      billsRes,
      subsRes,
      challengeRes,
      challengeLogsRes,
      goalRes,
      contribRes,
      chatRes,
    ] = await Promise.all([
      supabase.from('pocko_workspaces').select('safe_to_spend').eq('id', WORKSPACE_ID).maybeSingle(),
      supabase
        .from('pocko_accounts')
        .select('*')
        .eq('workspace_id', WORKSPACE_ID)
        .order('sort_order', { ascending: true }),
      supabase.from('pocko_income_entries')
        .select('id, account_id, title, amount, received_on, salary_cycle, created_at')
        .eq('workspace_id', WORKSPACE_ID)
        .order('received_on', { ascending: false }).order('created_at', { ascending: false }).limit(100),
      supabase.from('pocko_salary_settings').select('*')
        .eq('workspace_id', WORKSPACE_ID).maybeSingle(),
      supabase
        .from('pocko_account_transfers')
        .select('*')
        .eq('workspace_id', WORKSPACE_ID)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase.from('pocko_spending_budgets').select('*')
        .eq('workspace_id', WORKSPACE_ID).order('cycle_start', { ascending: false }),
      fetchTransactions(supabase),
      supabase
        .from('pocko_upcoming_bills')
        .select('*')
        .eq('workspace_id', WORKSPACE_ID)
        .order('sort_order', { ascending: true }),
      supabase
        .from('pocko_subscriptions')
        .select('*')
        .eq('workspace_id', WORKSPACE_ID)
        .order('sort_order', { ascending: true }),
      supabase.from('pocko_challenges').select('*').eq('workspace_id', WORKSPACE_ID).in('id', ['habit-coffee', 'habit-lunch']),
      supabase
        .from('pocko_challenge_logs')
        .select('challenge_id, day_index, day_label, status')
        .in('challenge_id', ['habit-coffee', 'habit-lunch'])
        .order('day_index', { ascending: true }),
      supabase.from('pocko_goals').select('*').eq('id', 'goal-lisbon').maybeSingle(),
      supabase
        .from('pocko_goal_contributions')
        .select('*')
        .eq('goal_id', 'goal-lisbon')
        .order('created_at', { ascending: false }),
      supabase
        .from('pocko_chat_messages')
        .select('*')
        .eq('workspace_id', WORKSPACE_ID)
        .order('created_at', { ascending: true }),
    ]);

    const firstError = [
      workspaceRes.error,
      accountsRes.error,
      ['PGRST205', '42P01'].includes(incomeRes.error?.code ?? '') ? null : incomeRes.error,
      ['PGRST205', '42P01'].includes(salaryRes.error?.code ?? '') ? null : salaryRes.error,
      ['PGRST205', '42P01'].includes(transfersRes.error?.code ?? '') ? null : transfersRes.error,
      ['PGRST205', '42P01'].includes(budgetsRes.error?.code ?? '') ? null : budgetsRes.error,
      txRes.error,
      billsRes.error,
      subsRes.error,
      challengeRes.error,
      challengeLogsRes.error,
      goalRes.error,
      contribRes.error,
      chatRes.error,
    ].find(Boolean);

    if (firstError) {
      return { data: null, error: firstError.message };
    }

    const workspace = workspaceRes.data as DbWorkspaceRow | null;
    if (!workspace) {
      return { data: null, error: 'Workspace pocko-main is missing or inaccessible.' };
    }
    const accounts = ((accountsRes.data ?? []) as DbAccountRow[]).map((a) => ({
      id: a.id,
      name: a.name,
      institution: a.institution,
      last4: a.last4,
      accountType: a.account_type,
      balance: Number(a.balance),
    }));
    const accountTransfers = ((transfersRes.data ?? []) as DbAccountTransferRow[]).map((entry) => ({
      id: entry.id,
      fromAccountId: entry.from_account_id,
      toAccountId: entry.to_account_id,
      amount: Number(entry.amount),
      note: entry.note,
      createdAt: entry.created_at,
      revision: entry.history_revision ?? 0,
    }));

    const allTx = ((txRes.data ?? []) as DbTransactionRow[]).map((t) => ({
      id: t.id,
      merchant: t.merchant,
      accountId: t.account_id ?? undefined,
      dateTime: t.date_time,
      createdAt: t.created_at,
      category: t.category,
      amount: Number(t.amount),
      note: t.note,
      iconKey: t.icon_key,
      reaction: t.reaction ?? undefined,
      revision: t.history_revision ?? 0,
      balanceEffect: t.account_debit != null && t.budget_debit != null
        ? { accountDebit: Number(t.account_debit), budgetDebit: Number(t.budget_debit) }
        : undefined,
    }));

    const reviewQueue = allTx.filter((t) => !t.reaction);
    const reviewedTransactions = allTx.filter((t) => Boolean(t.reaction));

    const upcomingBills = ((billsRes.data ?? []) as DbBillRow[]).map((b) => ({
      id: b.id,
      title: b.title,
      dueLabel: b.due_label,
      dueInDays: b.due_in_days,
      dueOn: b.due_on ?? undefined,
      accountId: b.account_id ?? undefined,
      accountName: b.account_name,
      amount: Number(b.amount),
    }));

    const subscriptions = ((subsRes.data ?? []) as DbSubscriptionRow[]).map((s) => ({
      id: s.id,
      name: s.name,
      cadence: s.cadence,
      accountId: s.account_id ?? undefined,
      amount: Number(s.amount),
      active: s.active,
    }));

    const challenges = (challengeRes.data ?? []) as DbChallengeRow[];
    const chLogs = (challengeLogsRes.data ?? []) as DbChallengeLogRow[];
    const readChallenge = (id: string): HabitChallenge | null => {
      const chRow = challenges.find((row) => row.id === id);
      const lastActionOn = chRow?.last_action_on ?? (chRow?.acted_today && chRow.updated_at
        ? jakartaDate(new Date(chRow.updated_at)) : undefined);
      return chRow
      ? {
          id: chRow.id,
          title: chRow.title,
          currentDay: chRow.current_day,
          totalDays: chRow.total_days,
          keptSoFar: Number(chRow.kept_so_far),
          dailySaving: Number(chRow.daily_saving),
          insight: chRow.insight,
          actedToday: Boolean(lastActionOn && lastActionOn === jakartaDate()),
          lastActionOn,
          days: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((dayLabel, index) => {
            const log = chLogs.find((entry) => entry.challenge_id === id && entry.day_index === index + 1);
            return { dayLabel: log?.day_label ?? dayLabel, status: log?.status ?? 'upcoming' };
          }),
        }
      : null;
    };

    const goalRow = goalRes.data as DbGoalRow | null;
    const contributions = ((contribRes.data ?? []) as DbContributionRow[]).map((c) => ({
      id: c.id,
      source: c.source,
      subtitle: c.subtitle,
      amount: Number(c.amount),
      iconKey: c.icon_key,
    }));

    const goalBucket: GoalBucket | null = goalRow
      ? {
          id: goalRow.id,
          title: goalRow.title,
          savedAmount: Number(goalRow.saved_amount),
          targetAmount: Number(goalRow.target_amount),
          status: goalRow.status,
          paceNote: goalRow.pace_note,
          targetDate: goalRow.target_date,
          autoSaveWeekly: Number(goalRow.auto_save_weekly ?? 250000),
          roundUpEnabled: goalRow.round_up_enabled ?? true,
          contributions,
        }
      : null;

    const chatMessages = ((chatRes.data ?? []) as DbChatRow[]).map((m) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      followUpText: m.follow_up_text ?? undefined,
      projection: m.projection_json ?? undefined,
    }));

    return {
      data: {
        safeToSpend: Number(workspace.safe_to_spend),
        accounts,
        incomeEntries: ((incomeRes.data ?? []) as DbIncomeRow[]).map(readIncome),
        salarySettings: salaryRes.data ? readSalarySettings(salaryRes.data as DbSalarySettingsRow) : null,
        accountTransfers,
        spendingBudgets: (budgetsRes.data ?? []).map((budget) => ({
          id: budget.id as string, cycleStart: budget.cycle_start as string,
          category: budget.category as string, limit: Number(budget.amount_limit), paused: budget.is_paused === true,
        })),
        upcomingBills,
        subscriptions,
        reviewQueue,
        reviewedTransactions,
        coffeeChallenge: readChallenge('habit-coffee'),
        lunchChallenge: readChallenge('habit-lunch'),
        goalBucket,
        chatMessages,
      },
      error: null,
    };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : 'Failed to connect to Supabase',
    };
  }
}

export async function recordIncomeInDb(id: string, input: IncomeInput) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_record_income', {
    p_workspace_id: WORKSPACE_ID, p_id: id, p_account_id: input.accountId,
    p_title: input.title, p_amount: input.amount, p_received_on: input.receivedOn,
  });
  if (error?.code === 'PGRST202') throw new Error('Jalankan income-and-salary-migration.sql di Supabase untuk mencatat pemasukan.');
  if (error) throw new Error(error.message);
  const result = data as { entry: DbIncomeRow; balance: number };
  return { entry: readIncome(result.entry), balance: Number(result.balance) };
}

export async function setSalarySettingsInDb(accountId: string, savingsAccountId: string, enabled: boolean) {
  if (!supabase) throw new Error('Gaji otomatis memerlukan Supabase.');
  const { data, error } = await supabase.rpc('pocko_set_salary_settings', {
    p_workspace_id: WORKSPACE_ID, p_account_id: accountId || null,
    p_savings_account_id: savingsAccountId || null, p_enabled: enabled,
  });
  if (error?.code === 'PGRST202') throw new Error('Jalankan salary-split-migration.sql di Supabase untuk membagi gaji otomatis.');
  if (error) throw new Error(error.message);
  return readSalarySettings(data as DbSalarySettingsRow);
}

export async function saveSpendingBudgetToDb(budget: SpendingBudget, existing: boolean) {
  if (!supabase) return;
  const changes = { amount_limit: budget.limit, ...(budget.paused === undefined ? {} : { is_paused: budget.paused }) };
  const { error } = existing
    ? await supabase.from('pocko_spending_budgets').update(changes)
        .eq('id', budget.id).eq('workspace_id', WORKSPACE_ID).select('id').single()
    : await supabase.from('pocko_spending_budgets').insert({
        id: budget.id, workspace_id: WORKSPACE_ID, category: budget.category,
        cycle_start: budget.cycleStart, ...changes,
      }).select('id').single();
  if (error?.code === 'PGRST205' || error?.code === '42P01') {
    throw new Error('Jalankan monthly-budgets-migration.sql di Supabase untuk mulai budgeting.');
  }
  if (error?.code === '23505') throw new Error('Kategori ini sudah punya budget untuk bulan ini.');
  if (error?.code === 'PGRST204' || error?.code === '42703') {
    throw new Error('Jalankan scheduled-bills-and-budget-rollover-migration.sql di Supabase.');
  }
  if (error) throw new Error(error.message);
}

async function syncSettingsToDb(patch: { safe_to_spend: number }) {
  if (!supabase) return;
  await supabase.from('pocko_workspaces').update(patch).eq('id', WORKSPACE_ID);
}

export async function insertSpendTransactionToDb(tx: ReviewTransaction, goalId: string | null) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_record_spend', {
    p_workspace_id: WORKSPACE_ID,
    p_goal_id: goalId,
    p_spend: {
      id: tx.id,
      account_id: tx.accountId ?? null,
      merchant: tx.merchant,
      date_time: tx.dateTime,
      category: tx.category,
      amount: tx.amount,
      note: tx.note,
      icon_key: tx.iconKey,
    },
  });
  if (error) throw new Error(error.message);
  return data as {
    account_balance: number | null;
    safe_to_spend: number;
    account_debit?: number;
    budget_debit?: number;
    goal_saved: number | null;
    goal_status: string | null;
  };
}

export async function correctExpenseInDb(
  expense: ReviewTransaction,
  changes: (ExpenseChanges & Pick<ReviewTransaction, 'iconKey'>) | null
) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_correct_expense', {
    p_workspace_id: WORKSPACE_ID,
    p_id: expense.id,
    p_revision: expense.revision ?? 0,
    p_changes: changes ? {
      merchant: changes.merchant, category: changes.category, amount: changes.amount,
      account_id: changes.accountId ?? null, note: changes.note, icon_key: changes.iconKey,
    } : null,
  });
  if (error?.code === 'PGRST202') throw new Error('Jalankan history-corrections-migration.sql di Supabase untuk mengedit riwayat.');
  if (error) throw new Error(error.message);
  return data as {
    balances: Record<string, number>;
    safe_to_spend: number;
    account_debit: number | null;
    budget_debit: number | null;
    goal_saved: number | null;
    goal_status: string | null;
  };
}

export async function saveAccountToDb(
  account: AccountItem,
  existing: AccountItem | undefined,
  sortOrder: number
): Promise<number | undefined> {
  if (!supabase) return;
  const fields = {
    name: account.name,
    institution: account.institution,
    last4: account.last4,
    account_type: account.accountType,
  };

  if (existing?.id === EVERYDAY_ACCOUNT_ID && account.balance !== existing.balance) {
    const { data, error } = await supabase.rpc('pocko_update_everyday_account', {
      p_workspace_id: WORKSPACE_ID,
      p_name: fields.name,
      p_institution: fields.institution,
      p_last4: fields.last4,
      p_account_type: fields.account_type,
      p_balance: account.balance,
      p_expected_balance: existing.balance,
    });
    if (error?.code === 'PGRST202') {
      throw new Error('Run the Pocko Money migration in Supabase to edit the Everyday balance.');
    }
    if (error) throw new Error(error.message);
    return Number(data);
  }

  if (!existing) {
    const { error } = await supabase.from('pocko_accounts').insert({
      ...fields, id: account.id, workspace_id: WORKSPACE_ID,
      balance: account.balance, sort_order: sortOrder,
    }).select('id').single();
    if (error?.code === '23514' && account.accountType === 'e_wallet') {
      throw new Error('Jalankan migrasi transfer di Supabase untuk menambah e-wallet.');
    }
    if (error) throw new Error(error.message);
    return;
  }

  const balanceChanged = existing.balance !== account.balance;
  const update = supabase.from('pocko_accounts')
    .update(balanceChanged ? { ...fields, balance: account.balance } : fields)
    .eq('workspace_id', WORKSPACE_ID).eq('id', account.id);
  if (balanceChanged) update.eq('balance', existing.balance);
  const { error } = await update.select('id').single();
  if (error?.code === '23514' && account.accountType === 'e_wallet') {
    throw new Error('Jalankan migrasi transfer di Supabase untuk memakai tipe e-wallet.');
  }
  if (error?.code === 'PGRST116') throw new Error('This account changed. Refresh and try again.');
  if (error) throw new Error(error.message);
}

export async function transferBetweenAccountsToDb(id: string, transfer: AccountTransferInput) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_transfer_between_accounts', {
    p_workspace_id: WORKSPACE_ID,
    p_transfer_id: id,
    p_from_account_id: transfer.fromAccountId,
    p_to_account_id: transfer.toAccountId,
    p_amount: transfer.amount,
    p_note: transfer.note,
  });
  if (error?.code === 'PGRST202') {
    throw new Error('Jalankan account-transfers-migration.sql di Supabase untuk mengaktifkan transfer.');
  }
  if (error) throw new Error(error.message);
  return {
    createdAt: data.created_at as string,
    fromBalance: Number(data.from_balance),
    toBalance: Number(data.to_balance),
  };
}

export async function correctTransferInDb(transfer: AccountTransfer, changes: AccountTransferInput | null) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_correct_transfer', {
    p_workspace_id: WORKSPACE_ID,
    p_id: transfer.id,
    p_revision: transfer.revision ?? 0,
    p_changes: changes ? {
      from_account_id: changes.fromAccountId, to_account_id: changes.toAccountId,
      amount: changes.amount, note: changes.note,
    } : null,
  });
  if (error?.code === 'PGRST202') throw new Error('Jalankan history-corrections-migration.sql di Supabase untuk mengedit riwayat.');
  if (error) throw new Error(error.message);
  return data as Record<string, number>;
}

export async function insertUpcomingBillToDb(bill: UpcomingBill & { dueOn: string }, sortOrder: number) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_add_scheduled_bill', {
    p_workspace_id: WORKSPACE_ID,
    p_due_on: bill.dueOn,
    p_bill: {
      id: bill.id,
      account_id: bill.accountId ?? null,
      title: bill.title,
      due_label: bill.dueLabel,
      due_in_days: bill.dueInDays,
      amount: bill.amount,
      sort_order: sortOrder,
    },
  });
  if (error?.code === 'PGRST202') {
    throw new Error('Jalankan scheduled-bills-and-budget-rollover-migration.sql di Supabase untuk menyimpan tanggal tagihan.');
  }
  if (error) throw new Error(error.message);
  return Number(data);
}

export async function updateUpcomingBillDateInDb(id: string, date: { dueOn: string; dueLabel: string; dueInDays: number }) {
  if (!supabase) return;
  const { error } = await supabase.from('pocko_upcoming_bills')
    .update({ due_on: date.dueOn, due_label: date.dueLabel, due_in_days: date.dueInDays })
    .eq('workspace_id', WORKSPACE_ID).eq('id', id).select('id').single();
  if (error?.code === 'PGRST204' || error?.code === '42703') {
    throw new Error('Jalankan scheduled-bills-and-budget-rollover-migration.sql di Supabase untuk menyimpan tanggal tagihan.');
  }
  if (error) throw new Error(error.message);
}

export async function deleteUpcomingBillFromDb(id: string) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_remove_bill', {
    p_workspace_id: WORKSPACE_ID, p_bill_id: id,
  });
  if (error?.code === 'PGRST202') {
    throw new Error('Run the Pocko Money migration in Supabase to remove bills.');
  }
  if (error) throw new Error(error.message);
  return Number(data);
}

export async function insertSubscriptionToDb(sub: SubscriptionItem, sortOrder: number) {
  if (!supabase) return;
  const { error } = await supabase.from('pocko_subscriptions').insert({
    id: sub.id,
    workspace_id: WORKSPACE_ID,
    account_id: sub.accountId ?? null,
    name: sub.name,
    cadence: sub.cadence,
    amount: sub.amount,
    active: sub.active,
    sort_order: sortOrder,
  }).select('id').single();
  if (error) throw new Error(error.message);
}

export async function syncGoalSettingsToDb(goal: GoalBucket, create: boolean) {
  if (!supabase) return;
  const values = {
      title: goal.title,
      target_amount: goal.targetAmount,
      target_date: goal.targetDate,
      pace_note: goal.paceNote,
      status: goal.status,
      auto_save_weekly: goal.autoSaveWeekly,
      round_up_enabled: goal.roundUpEnabled,
  };
  const { error } = create
    ? await supabase.from('pocko_goals').upsert({ ...values, id: goal.id, workspace_id: WORKSPACE_ID }).select('id').single()
    : await supabase.from('pocko_goals').update(values).eq('workspace_id', WORKSPACE_ID).eq('id', goal.id).select('id').single();
  if (error?.code === 'PGRST204' || error?.code === '42703') {
    throw new Error('Run the Pocko Money migration in Supabase to save goal settings.');
  }
  if (error) throw new Error(error.message);
}

export async function syncHabitDefinitionToDb(challenge: HabitChallenge, create: boolean) {
  if (!supabase) return;
  const values = {
      title: challenge.title,
      daily_saving: challenge.dailySaving,
      current_day: challenge.currentDay,
      kept_so_far: challenge.keptSoFar,
      insight: challenge.insight,
      acted_today: challenge.actedToday,
  };
  const { error } = create
    ? await supabase.from('pocko_challenges').upsert({
        ...values, id: challenge.id, workspace_id: WORKSPACE_ID, total_days: challenge.totalDays,
      }).select('id').single()
    : await supabase.from('pocko_challenges').update(values).eq('workspace_id', WORKSPACE_ID)
        .eq('id', challenge.id).select('id').single();
  if (error) throw new Error(error.message);
}

export async function recordSavingHabitToDb(challengeId: string, completed: boolean, goalId: string | null, contributionId: string) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_record_saving_habit', {
    p_workspace_id: WORKSPACE_ID, p_challenge_id: challengeId, p_completed: completed,
    p_goal_id: goalId, p_contribution_id: contributionId,
  });
  if (error?.code === 'PGRST202') {
    throw new Error('Jalankan monthly-budgets-migration.sql di Supabase untuk mencatat tantangan.');
  }
  if (error) throw new Error(error.message);
  return data as { day_index: number; day: string; kept: number; amount: number; goal_saved: number | null; goal_status: string | null };
}

export async function syncTransactionReactionToDb(id: string, reaction: ReactionType) {
  if (!supabase) return;
  await supabase
    .from('pocko_transactions')
    .update({ reaction, reviewed_at: new Date().toISOString() })
    .eq('id', id);
}

export async function syncSubscriptionToDb(id: string, active: boolean) {
  if (!supabase) return;
  const { error } = await supabase.from('pocko_subscriptions').update({ active })
    .eq('workspace_id', WORKSPACE_ID).eq('id', id).select('id').single();
  if (error) throw new Error(error.message);
}

export async function syncChallengeToDb(challenge: HabitChallenge) {
  if (!supabase) return;
  const update = {
    current_day: challenge.currentDay,
    kept_so_far: challenge.keptSoFar,
    insight: challenge.insight,
    acted_today: challenge.actedToday,
  };
  await Promise.all([
    (async () => {
      const { error } = await supabase.from('pocko_challenges')
        .update({ ...update, last_action_on: challenge.lastActionOn ?? null })
        .eq('workspace_id', WORKSPACE_ID).eq('id', challenge.id);
      if (error?.code === 'PGRST204' || error?.code === '42703') {
        await supabase.from('pocko_challenges').update(update).eq('workspace_id', WORKSPACE_ID).eq('id', challenge.id);
      }
    })(),
    supabase.from('pocko_challenge_logs').upsert(
      challenge.days.map((d, idx) => ({
        id: `${challenge.id === 'habit-coffee' ? 'log-coffee' : `log-${challenge.id}`}-${idx + 1}`,
        challenge_id: challenge.id,
        day_index: idx + 1,
        day_label: d.dayLabel,
        status: d.status,
      })),
      { onConflict: 'challenge_id,day_index' }
    ),
  ]);
}

export async function syncGoalContributionToDb(
  goal: GoalBucket,
  newContribution: GoalContribution,
  sourceAccountId: string
) {
  if (!supabase) return;
  await Promise.all([
    supabase
      .from('pocko_goals')
      .update({
        saved_amount: goal.savedAmount,
        status: goal.status,
      })
      .eq('id', goal.id),
    supabase.from('pocko_goal_contributions').insert({
      id: newContribution.id,
      goal_id: goal.id,
      source_account_id: sourceAccountId,
      source: newContribution.source,
      subtitle: newContribution.subtitle,
      amount: newContribution.amount,
      icon_key: newContribution.iconKey,
    }),
  ]);
}

export async function syncAccountAndBudgetToDb(id: string, balance: number, safeToSpend: number) {
  if (!supabase) return;
  await Promise.all([
    supabase.from('pocko_accounts').update({ balance }).eq('workspace_id', WORKSPACE_ID).eq('id', id),
    syncSettingsToDb({ safe_to_spend: safeToSpend }),
  ]);
}

export async function syncChatMessagePairToDb(userMsg: ChatMessage, aiMsg: ChatMessage, goalId: string | null) {
  if (!supabase) return;
  await supabase.from('pocko_chat_messages').insert([
    {
      id: userMsg.id,
      workspace_id: WORKSPACE_ID,
      goal_id: goalId,
      role: userMsg.role,
      text: userMsg.text,
      follow_up_text: null,
      projection_json: null,
    },
    {
      id: aiMsg.id,
      workspace_id: WORKSPACE_ID,
      goal_id: goalId,
      role: aiMsg.role,
      text: aiMsg.text,
      follow_up_text: aiMsg.followUpText ?? null,
      projection_json: aiMsg.projection ?? null,
    },
  ]);
}
