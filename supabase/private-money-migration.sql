-- Create the owner in Supabase Authentication first, then paste their User UID below.
-- The account's exact email also works.
-- Run this migration in the SQL Editor against the existing Pocko database.
begin;

alter table public.pocko_workspaces
  add column if not exists owner_user_id uuid references auth.users(id) on delete set null;

do $$
declare
  owner_reference constant text := trim('GANTI_DENGAN_USER_UID_SUPABASE');
  uid_pattern constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  owner_id uuid;
begin
  if owner_reference ~* uid_pattern then
    select u.id into strict owner_id from auth.users u where u.id = owner_reference::uuid;
  elsif strpos(owner_reference, '@') > 0 then
    select u.id into strict owner_id from auth.users u where lower(u.email) = lower(owner_reference);
  else
    raise exception 'Paste the User UID or email from Authentication > Users into owner_reference.';
  end if;

  update public.pocko_workspaces set owner_user_id = owner_id where id = 'pocko-main';
  if not found then
    raise exception 'The pocko-main workspace does not exist';
  end if;
exception
  when no_data_found then
    raise exception 'No matching account in Authentication > Users for this Supabase project.'
      using hint = 'Open Authentication > Users in the same project as this SQL Editor. Create the owner if needed and copy their User UID.';
  when too_many_rows then
    raise exception 'Multiple accounts have this email. Paste the intended User UID instead.';
end;
$$;

alter table public.pocko_goals
  add column if not exists auto_save_weekly numeric not null default 250000 check (auto_save_weekly >= 0),
  add column if not exists round_up_enabled boolean not null default true;

alter table public.pocko_upcoming_bills
  add column if not exists reserved_amount numeric check (reserved_amount >= 0 and reserved_amount <= amount);

-- Install the key used by the app's upsert where existing data permits it.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.pocko_challenge_logs'::regclass
      and contype = 'u' and conkey = array[
        (select attnum from pg_attribute where attrelid = conrelid and attname = 'challenge_id'),
        (select attnum from pg_attribute where attrelid = conrelid and attname = 'day_index')
      ]
  ) then
    if exists (
      select 1 from public.pocko_challenge_logs
      group by challenge_id, day_index having count(*) > 1
    ) then
      raise notice 'Duplicate challenge logs exist. Resolve them manually before adding UNIQUE (challenge_id, day_index).';
    else
      alter table public.pocko_challenge_logs
        add constraint pocko_challenge_logs_challenge_day_unique unique (challenge_id, day_index);
    end if;
  end if;
end;
$$;

-- Replace all policies on the app tables, including the permissive demo policies.
do $$
declare
  app_table text;
  old_policy record;
  ownership text;
begin
  foreach app_table in array array[
    'pocko_workspaces', 'pocko_accounts', 'pocko_categories', 'pocko_transactions',
    'pocko_upcoming_bills', 'pocko_subscriptions', 'pocko_goals', 'pocko_challenges',
    'pocko_challenge_logs', 'pocko_goal_contributions', 'pocko_chat_messages'
  ] loop
    execute format('alter table public.%I enable row level security', app_table);
    execute format('revoke all on public.%I from public, anon, authenticated', app_table);

    for old_policy in
      select policyname from pg_policies where schemaname = 'public' and tablename = app_table
    loop
      execute format('drop policy %I on public.%I', old_policy.policyname, app_table);
    end loop;

    case app_table
      when 'pocko_workspaces' then
        ownership := 'owner_user_id = (select auth.uid())';
        grant select on public.pocko_workspaces to authenticated;
        grant update (daily_soft_limit, delivery_weekly_limit, safe_to_spend, payday_days)
          on public.pocko_workspaces to authenticated;
      when 'pocko_challenge_logs' then
        ownership := 'exists (select 1 from public.pocko_challenges c where c.id = challenge_id)';
      when 'pocko_goal_contributions' then
        ownership := 'exists (select 1 from public.pocko_goals g where g.id = goal_id)';
      else
        ownership := 'exists (select 1 from public.pocko_workspaces w where w.id = workspace_id)';
    end case;

    if app_table <> 'pocko_workspaces' then
      execute format('grant select, insert, update, delete on public.%I to authenticated', app_table);
    end if;
    execute format(
      'create policy pocko_owner_access on public.%I for all to authenticated using (%s) with check (%s)',
      app_table, ownership, ownership
    );
  end loop;

  if to_regclass('public.v_pocko_workspace_summary') is not null then
    revoke all on public.v_pocko_workspace_summary from public, anon, authenticated;
  end if;
end;
$$;

create or replace function public.pocko_update_everyday_account(
  p_workspace_id text, p_name text, p_institution text, p_last4 text,
  p_account_type text, p_balance numeric, p_expected_balance numeric
) returns numeric
language plpgsql security invoker set search_path = ''
as $$
declare
  previous_balance numeric;
  new_safe numeric;
begin
  perform 1 from public.pocko_workspaces where id = p_workspace_id for update;
  if not found then raise exception 'Workspace unavailable'; end if;

  select balance into previous_balance from public.pocko_accounts
  where id = 'acc-everyday' and workspace_id = p_workspace_id for update;
  if not found then raise exception 'Everyday account unavailable'; end if;
  if previous_balance is distinct from p_expected_balance then
    raise exception 'The balance changed. Refresh and try again.';
  end if;
  if p_balance < 0 then raise exception 'Balance cannot be negative'; end if;

  update public.pocko_accounts
  set name = p_name, institution = p_institution, last4 = p_last4,
      account_type = p_account_type, balance = p_balance
  where id = 'acc-everyday' and workspace_id = p_workspace_id;

  update public.pocko_workspaces
  set safe_to_spend = greatest(0, safe_to_spend + p_balance - previous_balance)
  where id = p_workspace_id returning safe_to_spend into new_safe;
  return new_safe;
end;
$$;

create or replace function public.pocko_add_bill(p_workspace_id text, p_bill jsonb)
returns numeric
language plpgsql security invoker set search_path = ''
as $$
declare
  current_safe numeric;
  bill_amount numeric := (p_bill->>'amount')::numeric;
  reserved numeric;
  pay_account text := p_bill->>'account_id';
  pay_account_name text := 'No account';
begin
  select safe_to_spend into current_safe from public.pocko_workspaces
  where id = p_workspace_id for update;
  if not found then raise exception 'Workspace unavailable'; end if;
  if bill_amount is null or bill_amount <= 0 then raise exception 'Invalid bill amount'; end if;

  if pay_account is not null then
    select name into pay_account_name from public.pocko_accounts
    where id = pay_account and workspace_id = p_workspace_id;
    if not found then raise exception 'Payment account unavailable'; end if;
  end if;

  reserved := least(greatest(0, current_safe), bill_amount);
  insert into public.pocko_upcoming_bills
    (id, workspace_id, account_id, title, due_label, due_in_days, account_name, amount, sort_order, reserved_amount)
  values (
    p_bill->>'id', p_workspace_id, pay_account, p_bill->>'title', p_bill->>'due_label',
    (p_bill->>'due_in_days')::integer, pay_account_name, bill_amount,
    (p_bill->>'sort_order')::integer, reserved
  );

  update public.pocko_workspaces set safe_to_spend = safe_to_spend - reserved
  where id = p_workspace_id returning safe_to_spend into current_safe;
  return current_safe;
end;
$$;

create or replace function public.pocko_remove_bill(p_workspace_id text, p_bill_id text)
returns numeric
language plpgsql security invoker set search_path = ''
as $$
declare
  current_safe numeric;
  reserved numeric;
begin
  select safe_to_spend into current_safe from public.pocko_workspaces
  where id = p_workspace_id for update;
  if not found then raise exception 'Workspace unavailable'; end if;

  delete from public.pocko_upcoming_bills
  where id = p_bill_id and workspace_id = p_workspace_id
  returning coalesce(reserved_amount, amount) into reserved;
  if not found then return current_safe; end if;

  update public.pocko_workspaces set safe_to_spend = safe_to_spend + reserved
  where id = p_workspace_id returning safe_to_spend into current_safe;
  return current_safe;
end;
$$;

create or replace function public.pocko_record_spend(p_workspace_id text, p_goal_id text, p_spend jsonb)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  spend_id text := p_spend->>'id';
  pay_account text := p_spend->>'account_id';
  spend_amount numeric := (p_spend->>'amount')::numeric;
  account_balance numeric;
  budget_amount numeric;
  goal_saved numeric;
  goal_status text;
begin
  perform 1 from public.pocko_workspaces where id = p_workspace_id for update;
  if not found then raise exception 'Workspace unavailable'; end if;
  if spend_amount is null or spend_amount <= 0 then raise exception 'Invalid spend amount'; end if;

  if pay_account is not null then
    update public.pocko_accounts set balance = greatest(0, balance - spend_amount)
    where id = pay_account and workspace_id = p_workspace_id returning balance into account_balance;
    if not found then raise exception 'Payment account unavailable'; end if;
  end if;

  insert into public.pocko_transactions
    (id, workspace_id, account_id, merchant, date_time, category, amount, note, icon_key)
  values (spend_id, p_workspace_id, pay_account, p_spend->>'merchant', p_spend->>'date_time',
    p_spend->>'category', spend_amount, p_spend->>'note', p_spend->>'icon_key');

  update public.pocko_workspaces set safe_to_spend = greatest(0, safe_to_spend - spend_amount)
  where id = p_workspace_id returning safe_to_spend into budget_amount;

  update public.pocko_goals
  set saved_amount = saved_amount + 5000,
      status = case when saved_amount + 5000 >= target_amount then 'Goal reached' else 'On track' end
  where id = p_goal_id and workspace_id = p_workspace_id and round_up_enabled
  returning saved_amount, status into goal_saved, goal_status;

  if found then
    insert into public.pocko_goal_contributions (id, goal_id, source, subtitle, amount, icon_key)
    values ('c-ru-' || spend_id, p_goal_id, 'Round-ups', 'From ' || (p_spend->>'merchant'), 5000, 'roundup');
  end if;

  return jsonb_build_object(
    'account_balance', account_balance, 'safe_to_spend', budget_amount,
    'goal_saved', goal_saved, 'goal_status', goal_status
  );
end;
$$;

revoke all on function public.pocko_update_everyday_account(text, text, text, text, text, numeric, numeric)
  from public, anon;
revoke all on function public.pocko_add_bill(text, jsonb) from public, anon;
revoke all on function public.pocko_remove_bill(text, text) from public, anon;
revoke all on function public.pocko_record_spend(text, text, jsonb) from public, anon;
grant execute on function public.pocko_update_everyday_account(text, text, text, text, text, numeric, numeric)
  to authenticated;
grant execute on function public.pocko_add_bill(text, jsonb) to authenticated;
grant execute on function public.pocko_remove_bill(text, text) to authenticated;
grant execute on function public.pocko_record_spend(text, text, jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;
