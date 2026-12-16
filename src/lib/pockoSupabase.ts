import { supabase } from '../../utils/supabase';
import { jakartaDate } from '../utils/expenseDate';
import type {
  AccountItem,
  AccountTransfer,
  AccountTransferInput,
  ChallengeDay,
  ChatMessage,
  ExpenseChanges,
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

// Older RPCs can still return localized messages until they are replaced.
function databaseError(error: { message: string; code: string }) {
  const { message, code } = error;
  if (message.includes('enable-salary-cron.sql')) return new Error('Run enable-salary-cron.sql in Supabase to schedule salary deposits.');
  if (message.startsWith('Saldo akun')) return new Error('Insufficient account balance.');
  if (message.startsWith('Tantangan ini')) return new Error('This challenge was already logged today.');
  if (message.startsWith('Tantangan ')) return new Error('Challenge unavailable.');
  if (message.startsWith('Siklus ')) return new Error('This cycle is complete.');
  if (message.startsWith('Tanggal ')) return new Error('Check the due date and try again.');
  switch (code) {
    case '42501': return new Error('Access denied. Verify your account and workspace.');
    case '40001': return new Error('History changed. Refresh and try again.');
    case '23505': return new Error('This record already exists. Refresh and check your history.');
    case '22023': return new Error('Check the selected account and transaction details.');
    default: return new Error(message);
  }
}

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

function readTransaction(t: DbTransactionRow): ReviewTransaction {
  return {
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
  };
}

interface DbBillRow {
  id: string;
  title: string;
  due_label: string;
  due_in_days: number;
  reserved_amount?: number | null;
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
  saved_rate?: number | null;
  day_index: number;
  day_label: string;
  status: ChallengeDay['status'];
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

async function fetchHistory<Row>(client: NonNullable<typeof supabase>, table: string) {
  const pageSize = 200;
  const transactions: Row[] = [];
  while (true) {
    const offset = transactions.length;
    const { data, error, count } = await client.from(table)
      .select('*', { count: 'exact' })
      .eq('workspace_id', WORKSPACE_ID)
      .order('created_at', { ascending: false })
      .order('id')
      .range(offset, offset + pageSize - 1);
    if (error) return { data: [], error };
    transactions.push(...data as Row[]);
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
      chatRes,
    ] = await Promise.all([
      supabase.from('pocko_workspaces').select('safe_to_spend').eq('id', WORKSPACE_ID).maybeSingle(),
      supabase
        .from('pocko_accounts')
        .select('*')
        .eq('workspace_id', WORKSPACE_ID)
        .order('sort_order', { ascending: true }),
      fetchHistory<DbIncomeRow>(supabase, 'pocko_income_entries'),
      supabase.from('pocko_salary_settings').select('*')
        .eq('workspace_id', WORKSPACE_ID).maybeSingle(),
      fetchHistory<DbAccountTransferRow>(supabase, 'pocko_account_transfers'),
      supabase.from('pocko_spending_budgets').select('*')
        .eq('workspace_id', WORKSPACE_ID).order('cycle_start', { ascending: false }),
      fetchHistory<DbTransactionRow>(supabase, 'pocko_transactions'),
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
        .select('*')
        .in('challenge_id', ['habit-coffee', 'habit-lunch'])
        .order('day_index', { ascending: true }),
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

    const allTx = ((txRes.data ?? []) as DbTransactionRow[]).map(readTransaction);

    const reviewQueue = allTx.filter((t) => !t.reaction);
    const reviewedTransactions = allTx.filter((t) => Boolean(t.reaction));

    const upcomingBills = ((billsRes.data ?? []) as DbBillRow[]).map((b) => ({
      id: b.id,
      title: b.title,
      dueLabel: b.due_label,
      dueInDays: b.due_in_days,
      dueOn: b.due_on ?? undefined,
      reservedAmount: b.reserved_amount ?? undefined,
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
          title: chRow.title.replace(/^Saving Bekal$/i, 'Saving Lunch').replace(/^Saving Kopi$/i, 'Saving Coffee'),
          currentDay: chRow.current_day,
          totalDays: chRow.total_days,
          keptSoFar: Number(chRow.kept_so_far),
          dailySaving: Number(chRow.daily_saving),
          insight: chRow.insight,
          actedToday: Boolean(lastActionOn && lastActionOn === jakartaDate()),
          lastActionOn,
          days: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((dayLabel, index) => {
            const log = chLogs.find((entry) => entry.challenge_id === id && entry.day_index === index + 1);
            return { saving: log?.saved_rate ?? undefined, dayLabel: log?.day_label ?? dayLabel, status: log?.status ?? 'upcoming' };
          }),
        }
      : null;
    };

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

export async function correctIncomeInDb(entry: IncomeEntry, changes: IncomeInput | null) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_correct_income', {
    p_workspace_id: WORKSPACE_ID, p_id: entry.id, p_previous: entry, p_changes: changes,
  });
  if (error?.code === 'PGRST202') throw new Error('Run money-automation.sql in Supabase first.');
  if (error) throw databaseError(error);
  return data as Record<string, number>;
}

export async function recordIncomeInDb(id: string, input: IncomeInput) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_record_income', {
    p_workspace_id: WORKSPACE_ID, p_id: id, p_account_id: input.accountId,
    p_title: input.title, p_amount: input.amount, p_received_on: input.receivedOn,
  });
  if (error?.code === 'PGRST202') throw new Error('Run income-and-salary-migration.sql in Supabase.');
  if (error) throw databaseError(error);
  const result = data as { entry: DbIncomeRow; balance: number };
  return { entry: readIncome(result.entry), balance: Number(result.balance) };
}

export async function setSalarySettingsInDb(accountId: string, savingsAccountId: string, enabled: boolean) {
  if (!supabase) throw new Error('Automatic salary requires Supabase.');
  const { data, error } = await supabase.rpc('pocko_set_salary_settings', {
    p_workspace_id: WORKSPACE_ID, p_account_id: accountId || null,
    p_savings_account_id: savingsAccountId || null, p_enabled: enabled,
  });
  if (error?.code === 'PGRST202') throw new Error('Run salary-split-migration.sql in Supabase.');
  if (error) throw databaseError(error);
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
    throw new Error('Run monthly-budgets-migration.sql in Supabase.');
  }
  if (error?.code === '23505') throw new Error('This category already has a budget this month.');
  if (error?.code === 'PGRST204' || error?.code === '42703') {
    throw new Error('Run scheduled-bills-and-budget-rollover-migration.sql in Supabase.');
  }
  if (error) throw databaseError(error);
}

export async function insertSpendTransactionToDb(tx: ReviewTransaction) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_record_spend', {
    p_workspace_id: WORKSPACE_ID,
    p_goal_id: null,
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
  if (error) throw databaseError(error);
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
  if (error?.code === 'PGRST202') throw new Error('Run history-corrections-migration.sql in Supabase.');
  if (error) throw databaseError(error);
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
    if (error) throw databaseError(error);
    return Number(data);
  }

  if (!existing) {
    const { error } = await supabase.from('pocko_accounts').insert({
      ...fields, id: account.id, workspace_id: WORKSPACE_ID,
      balance: account.balance, sort_order: sortOrder,
    }).select('id').single();
    if (error?.code === '23514' && account.accountType === 'e_wallet') {
      throw new Error('Run the account transfer migration in Supabase.');
    }
    if (error) throw databaseError(error);
    return;
  }

  const balanceChanged = existing.balance !== account.balance;
  const update = supabase.from('pocko_accounts')
    .update(balanceChanged ? { ...fields, balance: account.balance } : fields)
    .eq('workspace_id', WORKSPACE_ID).eq('id', account.id);
  if (balanceChanged) update.eq('balance', existing.balance);
  const { error } = await update.select('id').single();
  if (error?.code === '23514' && account.accountType === 'e_wallet') {
    throw new Error('Run the account transfer migration in Supabase.');
  }
  if (error?.code === 'PGRST116') throw new Error('This account changed. Refresh and try again.');
  if (error) throw databaseError(error);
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
    throw new Error('Run account-transfers-migration.sql in Supabase.');
  }
  if (error) throw databaseError(error);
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
  if (error?.code === 'PGRST202') throw new Error('Run history-corrections-migration.sql in Supabase.');
  if (error) throw databaseError(error);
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
    throw new Error('Run scheduled-bills-and-budget-rollover-migration.sql in Supabase.');
  }
  if (error) throw databaseError(error);
  return Number(data);
}

export async function updateUpcomingBillInDb(bill: UpcomingBill) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_edit_bill', {
    p_workspace_id: WORKSPACE_ID, p_id: bill.id, p_title: bill.title, p_amount: bill.amount,
    p_due_on: bill.dueOn, p_account_id: bill.accountId, p_label: bill.dueLabel,
  });
  if (error?.code === 'PGRST202') throw new Error('Run money-automation.sql in Supabase first.');
  if (error) throw databaseError(error);
  return Number(data);
}

export async function payBillsEarlyInDb(bills: UpcomingBill[]) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_pay_bills_early', {
    p_workspace_id: WORKSPACE_ID,
    p_month: bills.length > 1 ? bills[0].dueOn?.slice(0, 7) : null,
    p_bills: bills.map(({ id, title, amount, accountId, dueOn }) => ({
      id, title, amount, account_id: accountId, due_on: dueOn,
    })),
  });
  if (error?.code === 'PGRST202') throw new Error('Run pay-bills-early.sql in Supabase to enable early payments.');
  if (error) throw databaseError(error);
  const result = data as { balances: Record<string, number>; payments: DbTransactionRow[]; safe_to_spend: number };
  return {
    balances: result.balances, transactions: result.payments.map(readTransaction), safeToSpend: Number(result.safe_to_spend),
  };
}

export async function payDueBillsInDb(expected: string[]) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_pay_due_bills', { p_workspace_id: WORKSPACE_ID, p_expected: expected });
  if (error?.code === 'PGRST202') throw new Error('Run money-automation.sql in Supabase to enable scheduled bills.');
  if (error) throw databaseError(error);
  return Number(data);
}

export async function deleteUpcomingBillFromDb(id: string) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_remove_bill', {
    p_workspace_id: WORKSPACE_ID, p_bill_id: id,
  });
  if (error?.code === 'PGRST202') {
    throw new Error('Run the Pocko Money migration in Supabase to remove bills.');
  }
  if (error) throw databaseError(error);
  return Number(data);
}

export async function saveSubscriptionToDb(sub: SubscriptionItem, sortOrder?: number) {
  if (!supabase) return;
  const values = { account_id: sub.accountId ?? null, name: sub.name, cadence: sub.cadence, amount: sub.amount };
  const table = supabase.from('pocko_subscriptions');
  const query = sortOrder === undefined
    ? table.update(values).eq('workspace_id', WORKSPACE_ID).eq('id', sub.id)
    : table.insert({ ...values, id: sub.id, workspace_id: WORKSPACE_ID, active: sub.active, sort_order: sortOrder });
  const { error } = await query.select('id').single();
  if (error) throw databaseError(error);
}

export async function deleteSubscriptionInDb(id: string) {
  if (!supabase) return;
  const { error } = await supabase.from('pocko_subscriptions').delete()
    .eq('workspace_id', WORKSPACE_ID).eq('id', id).select('id').single();
  if (error) throw databaseError(error);
}

export async function correctCheckpointInDb(challenge: HabitChallenge, index: number, status: ChallengeDay['status']) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_correct_checkpoint', {
    p_workspace_id: WORKSPACE_ID, p_challenge_id: challenge.id, p_index: index + 1,
    p_previous: challenge.days[index].status, p_status: status, p_last: challenge.lastActionOn ?? null,
  });
  if (error?.code === 'PGRST202') throw new Error('Run money-automation.sql in Supabase first.');
  if (error) throw databaseError(error);
  return Number(data);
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
  if (error) throw databaseError(error);
}

export async function recordSavingHabitToDb(challengeId: string, completed: boolean) {
  if (!supabase) return;
  const { data, error } = await supabase.rpc('pocko_record_saving_habit', {
    p_workspace_id: WORKSPACE_ID, p_challenge_id: challengeId, p_completed: completed,
    p_goal_id: null, p_contribution_id: null,
  });
  if (error?.code === 'PGRST202') {
    throw new Error('Run monthly-budgets-migration.sql in Supabase.');
  }
  if (error) throw databaseError(error);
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
  if (error) throw databaseError(error);
}

export async function syncChallengeToDb(challenge: HabitChallenge) {
  if (!supabase) return;
  const update = {
    current_day: challenge.currentDay,
    kept_so_far: challenge.keptSoFar,
    insight: challenge.insight,
    acted_today: challenge.actedToday,
  };
  const [, logs] = await Promise.all([
    (async () => {
      const { error } = await supabase.from('pocko_challenges')
        .update({ ...update, last_action_on: challenge.lastActionOn ?? null })
        .eq('workspace_id', WORKSPACE_ID).eq('id', challenge.id);
      if (error?.code === 'PGRST204' || error?.code === '42703') {
        const fallback = await supabase.from('pocko_challenges').update(update).eq('workspace_id', WORKSPACE_ID).eq('id', challenge.id);
        if (fallback.error) throw databaseError(fallback.error);
      } else if (error) throw databaseError(error);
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
  if (logs.error) throw databaseError(logs.error);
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
