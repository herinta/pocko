-- ============================================================================
-- Pocko Personal Finance (IDR / Rupiah) — Relational ERD Schema
-- Target: Supabase (PostgreSQL 15+)
--
-- ERD Overview:
--   pocko_workspaces (1)
--     ├──< pocko_accounts (N)
--     ├──< pocko_categories (N)
--     ├──< pocko_transactions (N) >── pocko_accounts, pocko_categories
--     ├──< pocko_upcoming_bills (N) >── pocko_accounts
--     ├──< pocko_subscriptions (N) >── pocko_accounts
--     ├──< pocko_goals (N)
--     │      ├──< pocko_goal_contributions (N) >── pocko_challenges, pocko_accounts
--     │      └──< pocko_challenges (N)
--     │             └──< pocko_challenge_logs (7 days)
--     └──< pocko_chat_messages (N) >── pocko_goals
-- ============================================================================

-- Shared trigger function for updated_at timestamps
create or replace function public.pocko_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. Workspaces (Root User / Household Finance Context)
-- ----------------------------------------------------------------------------
create table if not exists public.pocko_workspaces (
  id text primary key,
  owner_name text not null default 'Pocko',
  currency_code text not null default 'IDR',
  daily_soft_limit integer not null default 200000 check (daily_soft_limit > 0),
  delivery_weekly_limit integer not null default 150000 check (delivery_weekly_limit > 0),
  payday_days integer not null default 0 check (payday_days >= 0),
  safe_to_spend numeric(14, 2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Bank Accounts
-- ----------------------------------------------------------------------------
create table if not exists public.pocko_accounts (
  id text primary key,
  workspace_id text not null references public.pocko_workspaces(id) on delete cascade,
  name text not null,
  institution text not null,
  last4 text not null,
  account_type text not null default 'checking' check (account_type in ('checking', 'savings')),
  balance numeric(14, 2) not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pocko_accounts_workspace
  on public.pocko_accounts(workspace_id, sort_order);

-- ----------------------------------------------------------------------------
-- 3. Spending Categories
-- ----------------------------------------------------------------------------
create table if not exists public.pocko_categories (
  id text primary key,
  workspace_id text not null references public.pocko_workspaces(id) on delete cascade,
  name text not null,
  color_hex text not null,
  icon_key text not null,
  sort_order integer not null default 0
);

create index if not exists idx_pocko_categories_workspace
  on public.pocko_categories(workspace_id, sort_order);

-- ----------------------------------------------------------------------------
-- 4. Transactions (Mindful Spend Review Deck & History)
-- ----------------------------------------------------------------------------
create table if not exists public.pocko_transactions (
  id text primary key,
  workspace_id text not null references public.pocko_workspaces(id) on delete cascade,
  account_id text references public.pocko_accounts(id) on delete set null,
  category_id text references public.pocko_categories(id) on delete set null,
  merchant text not null,
  date_time text not null,
  category text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  note text not null,
  icon_key text not null check (icon_key in ('noodles', 'coffee', 'groceries', 'ride', 'bakery')),
  reaction text check (reaction in ('regret', 'okay', 'worth_it')),
  sort_order integer not null default 0,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_pocko_transactions_workspace_review
  on public.pocko_transactions(workspace_id, reaction, sort_order);

-- ----------------------------------------------------------------------------
-- 5. Upcoming Bills
-- ----------------------------------------------------------------------------
create table if not exists public.pocko_upcoming_bills (
  id text primary key,
  workspace_id text not null references public.pocko_workspaces(id) on delete cascade,
  account_id text references public.pocko_accounts(id) on delete set null,
  title text not null,
  due_label text not null,
  due_in_days integer not null default 3 check (due_in_days >= 0),
  account_name text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  sort_order integer not null default 0
);

create index if not exists idx_pocko_upcoming_bills_workspace
  on public.pocko_upcoming_bills(workspace_id, sort_order);

-- ----------------------------------------------------------------------------
-- 6. Recurring Subscriptions
-- ----------------------------------------------------------------------------
create table if not exists public.pocko_subscriptions (
  id text primary key,
  workspace_id text not null references public.pocko_workspaces(id) on delete cascade,
  account_id text references public.pocko_accounts(id) on delete set null,
  name text not null,
  cadence text not null,
  amount numeric(14, 2) not null check (amount >= 0),
  active boolean not null default true,
  sort_order integer not null default 0
);

create index if not exists idx_pocko_subscriptions_workspace
  on public.pocko_subscriptions(workspace_id, sort_order);

-- ----------------------------------------------------------------------------
-- 7. Goal Buckets (e.g., Lisbon in July)
-- ----------------------------------------------------------------------------
create table if not exists public.pocko_goals (
  id text primary key,
  workspace_id text not null references public.pocko_workspaces(id) on delete cascade,
  title text not null,
  saved_amount numeric(14, 2) not null default 0 check (saved_amount >= 0),
  target_amount numeric(14, 2) not null default 10000000 check (target_amount > 0),
  status text not null default 'On track',
  pace_note text not null,
  target_date text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pocko_goals_workspace
  on public.pocko_goals(workspace_id);

-- ----------------------------------------------------------------------------
-- 8. Habit Challenges (Linked to a Goal Bucket)
-- ----------------------------------------------------------------------------
create table if not exists public.pocko_challenges (
  id text primary key,
  workspace_id text not null references public.pocko_workspaces(id) on delete cascade,
  linked_goal_id text references public.pocko_goals(id) on delete set null,
  title text not null,
  current_day integer not null default 4 check (current_day between 1 and 7),
  total_days integer not null default 7 check (total_days = 7),
  kept_so_far numeric(14, 2) not null default 0 check (kept_so_far >= 0),
  daily_saving numeric(14, 2) not null default 25000 check (daily_saving > 0),
  insight text not null,
  acted_today boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_pocko_challenges_workspace
  on public.pocko_challenges(workspace_id);

-- ----------------------------------------------------------------------------
-- 9. Habit Challenge Daily Logs (Normalized 7-day Streak Table)
-- ----------------------------------------------------------------------------
create table if not exists public.pocko_challenge_logs (
  id text primary key,
  challenge_id text not null references public.pocko_challenges(id) on delete cascade,
  day_index smallint not null check (day_index between 1 and 7),
  day_label text not null,
  status text not null check (status in ('done', 'missed', 'upcoming')),
  unique (challenge_id, day_index)
);

create index if not exists idx_pocko_challenge_logs_order
  on public.pocko_challenge_logs(challenge_id, day_index);

-- ----------------------------------------------------------------------------
-- 10. Goal Contributions Ledger
-- ----------------------------------------------------------------------------
create table if not exists public.pocko_goal_contributions (
  id text primary key,
  goal_id text not null references public.pocko_goals(id) on delete cascade,
  challenge_id text references public.pocko_challenges(id) on delete set null,
  source_account_id text references public.pocko_accounts(id) on delete set null,
  source text not null,
  subtitle text not null,
  amount numeric(14, 2) not null check (amount > 0),
  icon_key text not null check (icon_key in ('coffee', 'roundup', 'autosave', 'deposit')),
  created_at timestamptz not null default now()
);

create index if not exists idx_pocko_goal_contributions_goal
  on public.pocko_goal_contributions(goal_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 11. AI Financial Simulator Chat History
-- ----------------------------------------------------------------------------
create table if not exists public.pocko_chat_messages (
  id text primary key,
  workspace_id text not null references public.pocko_workspaces(id) on delete cascade,
  goal_id text references public.pocko_goals(id) on delete set null,
  role text not null check (role in ('user', 'assistant')),
  text text not null,
  follow_up_text text,
  projection_json jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_pocko_chat_messages_workspace
  on public.pocko_chat_messages(workspace_id, created_at asc);

-- ----------------------------------------------------------------------------
-- Triggers for updated_at
-- ----------------------------------------------------------------------------
drop trigger if exists trg_pocko_workspaces_updated_at on public.pocko_workspaces;
create trigger trg_pocko_workspaces_updated_at
  before update on public.pocko_workspaces
  for each row execute function public.pocko_set_updated_at();

drop trigger if exists trg_pocko_accounts_updated_at on public.pocko_accounts;
create trigger trg_pocko_accounts_updated_at
  before update on public.pocko_accounts
  for each row execute function public.pocko_set_updated_at();

drop trigger if exists trg_pocko_goals_updated_at on public.pocko_goals;
create trigger trg_pocko_goals_updated_at
  before update on public.pocko_goals
  for each row execute function public.pocko_set_updated_at();

drop trigger if exists trg_pocko_challenges_updated_at on public.pocko_challenges;
create trigger trg_pocko_challenges_updated_at
  before update on public.pocko_challenges
  for each row execute function public.pocko_set_updated_at();

-- ----------------------------------------------------------------------------
-- Analytical View: Net Worth & Safe-to-Spend Summary per Workspace
-- ----------------------------------------------------------------------------
create or replace view public.v_pocko_workspace_summary with (security_invoker = true) as
select
  w.id as workspace_id,
  w.owner_name,
  w.currency_code,
  w.daily_soft_limit,
  w.safe_to_spend,
  coalesce(sum(a.balance), 0) as total_balance,
  count(a.id) as account_count
from public.pocko_workspaces w
left join public.pocko_accounts a on a.workspace_id = w.id
group by w.id;

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS)
-- Apply private-money-migration.sql to assign the owner and enable authenticated access.
-- Direct API access stays closed until the owner migration is applied.
-- ----------------------------------------------------------------------------
alter table public.pocko_workspaces enable row level security;
alter table public.pocko_accounts enable row level security;
alter table public.pocko_categories enable row level security;
alter table public.pocko_transactions enable row level security;
alter table public.pocko_upcoming_bills enable row level security;
alter table public.pocko_subscriptions enable row level security;
alter table public.pocko_goals enable row level security;
alter table public.pocko_challenges enable row level security;
alter table public.pocko_challenge_logs enable row level security;
alter table public.pocko_goal_contributions enable row level security;
alter table public.pocko_chat_messages enable row level security;

drop policy if exists "pocko_workspaces_all" on public.pocko_workspaces;

drop policy if exists "pocko_accounts_all" on public.pocko_accounts;

drop policy if exists "pocko_categories_all" on public.pocko_categories;

drop policy if exists "pocko_transactions_all" on public.pocko_transactions;

drop policy if exists "pocko_upcoming_bills_all" on public.pocko_upcoming_bills;

drop policy if exists "pocko_subscriptions_all" on public.pocko_subscriptions;

drop policy if exists "pocko_goals_all" on public.pocko_goals;

drop policy if exists "pocko_challenges_all" on public.pocko_challenges;

drop policy if exists "pocko_challenge_logs_all" on public.pocko_challenge_logs;

drop policy if exists "pocko_goal_contributions_all" on public.pocko_goal_contributions;

drop policy if exists "pocko_chat_messages_all" on public.pocko_chat_messages;

-- ============================================================================
-- Initialize one empty workspace for the private owner migration.
-- ============================================================================

insert into public.pocko_workspaces (id, owner_name, payday_days, safe_to_spend)
values ('pocko-main', 'Pocko', 0, 0)
on conflict (id) do nothing;
