-- Apply after private-money-migration.sql and account-transfers-migration.sql.
begin;

alter table public.pocko_transactions
  add column if not exists history_revision integer not null default 0,
  add column if not exists account_debit numeric,
  add column if not exists budget_debit numeric;

alter table public.pocko_account_transfers
  add column if not exists history_revision integer not null default 0;

-- Record the amounts actually deducted. Older rows intentionally retain NULL
-- because balance floors make their original debits impossible to reconstruct.
create or replace function public.pocko_record_spend(p_workspace_id text, p_goal_id text, p_spend jsonb)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  spend_id text := p_spend->>'id';
  pay_account text := p_spend->>'account_id';
  spend_amount numeric := (p_spend->>'amount')::numeric;
  account_before numeric;
  account_balance numeric;
  budget_before numeric;
  budget_amount numeric;
  account_debit numeric := 0;
  budget_debit numeric;
  goal_saved numeric;
  goal_status text;
begin
  select w.safe_to_spend into budget_before from public.pocko_workspaces w
  where w.id = p_workspace_id for update;
  if not found then raise exception 'Workspace unavailable'; end if;
  if spend_amount is null or spend_amount <= 0 then raise exception 'Invalid spend amount'; end if;

  if pay_account is not null then
    select a.balance into account_before from public.pocko_accounts a
    where a.id = pay_account and a.workspace_id = p_workspace_id for update;
    if not found then raise exception 'Payment account unavailable'; end if;
    account_debit := least(greatest(account_before, 0), spend_amount);
    update public.pocko_accounts set balance = balance - account_debit
    where id = pay_account and workspace_id = p_workspace_id returning balance into account_balance;
  end if;

  budget_debit := least(greatest(budget_before, 0), spend_amount);
  update public.pocko_workspaces set safe_to_spend = safe_to_spend - budget_debit
  where id = p_workspace_id returning safe_to_spend into budget_amount;

  insert into public.pocko_transactions
    (id, workspace_id, account_id, merchant, date_time, category, amount, note, icon_key, account_debit, budget_debit)
  values (spend_id, p_workspace_id, pay_account, p_spend->>'merchant', p_spend->>'date_time',
    p_spend->>'category', spend_amount, p_spend->>'note', p_spend->>'icon_key', account_debit, budget_debit);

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
    'account_debit', account_debit, 'budget_debit', budget_debit,
    'goal_saved', goal_saved, 'goal_status', goal_status
  );
end;
$$;

create or replace function public.pocko_correct_expense(
  p_workspace_id text, p_id text, p_revision integer, p_changes jsonb
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  entry public.pocko_transactions%rowtype;
  deleting boolean := coalesce(jsonb_typeof(p_changes), 'null') = 'null';
  next_account text := p_changes->>'account_id';
  next_amount numeric := (p_changes->>'amount')::numeric;
  amount_delta numeric;
  next_account_debit numeric;
  next_budget_debit numeric;
  budget numeric;
  available numeric;
  balances jsonb;
  contribution_goal text;
  contribution_amount numeric;
  goal_saved numeric;
  goal_status text;
begin
  select w.safe_to_spend into budget from public.pocko_workspaces w
  where w.id = p_workspace_id for update;
  if not found then raise exception 'Workspace tidak tersedia.' using errcode = '42501'; end if;

  select t.* into entry from public.pocko_transactions t
  where t.id = p_id and t.workspace_id = p_workspace_id for update;
  if not found or entry.history_revision is distinct from p_revision then
    raise exception 'Riwayat sudah berubah. Muat ulang lalu coba lagi.' using errcode = '40001';
  end if;

  if not deleting then
    if nullif(btrim(p_changes->>'merchant'), '') is null or nullif(btrim(p_changes->>'category'), '') is null
      or next_amount is null or next_amount < 0 or next_amount > 9007199254740991
      or (next_amount <> entry.amount and trunc(next_amount) <> next_amount) then
      raise exception 'Periksa nama, kategori, dan nominal pengeluaran.' using errcode = '22023';
    end if;
    if next_account is not null and not exists (
      select 1 from public.pocko_accounts a where a.id = next_account and a.workspace_id = p_workspace_id
    ) then
      raise exception 'Akun tujuan tidak tersedia.' using errcode = '22023';
    end if;
  end if;

  if entry.account_debit is not null and entry.budget_debit is not null then
    perform 1 from public.pocko_accounts a where a.workspace_id = p_workspace_id
      and a.id in (entry.account_id, next_account) order by a.id for update;
    amount_delta := coalesce(next_amount, 0) - entry.amount;

    if deleting then
      next_account_debit := 0;
      next_budget_debit := 0;
    else
      select a.balance into available from public.pocko_accounts a
      where a.id = next_account and a.workspace_id = p_workspace_id;
      next_account_debit := case
        when next_account is null then 0
        when next_account is distinct from entry.account_id then least(next_amount, greatest(available, 0))
        when amount_delta < 0 then least(entry.account_debit, next_amount)
        else entry.account_debit + least(amount_delta, greatest(available, 0))
      end;
      next_budget_debit := case
        when amount_delta < 0 then least(entry.budget_debit, next_amount)
        else entry.budget_debit + least(amount_delta, greatest(budget, 0))
      end;
    end if;

    update public.pocko_accounts a
    set balance = a.balance
      + case when a.id = entry.account_id then entry.account_debit else 0 end
      - case when a.id = next_account then next_account_debit else 0 end
    where a.workspace_id = p_workspace_id and a.id in (entry.account_id, next_account);

    update public.pocko_workspaces
    set safe_to_spend = safe_to_spend + entry.budget_debit - next_budget_debit
    where id = p_workspace_id returning safe_to_spend into budget;

    if deleting then
      delete from public.pocko_goal_contributions c using public.pocko_goals g
      where c.goal_id = g.id and g.workspace_id = p_workspace_id and c.id = 'c-ru-' || entry.id
      returning c.goal_id, c.amount into contribution_goal, contribution_amount;

      if found then
        update public.pocko_goals
        set saved_amount = greatest(0, saved_amount - contribution_amount),
            status = case when saved_amount - contribution_amount >= target_amount then 'Goal reached' else 'On track' end
        where id = contribution_goal and workspace_id = p_workspace_id
        returning saved_amount, status into goal_saved, goal_status;
      end if;
    elsif entry.merchant is distinct from p_changes->>'merchant' then
      update public.pocko_goal_contributions c set subtitle = 'From ' || (p_changes->>'merchant')
      from public.pocko_goals g where c.goal_id = g.id and g.workspace_id = p_workspace_id
        and c.id = 'c-ru-' || entry.id;
    end if;
  end if;

  if deleting then
    delete from public.pocko_transactions where id = entry.id and workspace_id = p_workspace_id;
  else
    update public.pocko_transactions
    set merchant = btrim(p_changes->>'merchant'), category = btrim(p_changes->>'category'),
        amount = next_amount, account_id = next_account, note = coalesce(p_changes->>'note',''),
        icon_key = p_changes->>'icon_key', history_revision = history_revision + 1,
        account_debit = next_account_debit, budget_debit = next_budget_debit
    where id = entry.id and workspace_id = p_workspace_id;
  end if;

  select coalesce(jsonb_object_agg(a.id, a.balance), '{}'::jsonb) into balances from public.pocko_accounts a
  where a.workspace_id = p_workspace_id and a.id in (entry.account_id, next_account);
  return jsonb_build_object(
    'balances', balances, 'safe_to_spend', budget,
    'account_debit', next_account_debit, 'budget_debit', next_budget_debit,
    'goal_saved', goal_saved, 'goal_status', goal_status
  );
end;
$$;

revoke all on function public.pocko_correct_expense(text, text, integer, jsonb) from public, anon;
grant execute on function public.pocko_correct_expense(text, text, integer, jsonb) to authenticated;

-- Transfer rows are writable only by guarded RPCs. Check ownership again before
-- touching either account, and apply the net difference against current balances.
create or replace function public.pocko_correct_transfer(
  p_workspace_id text, p_id uuid, p_revision integer, p_changes jsonb
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  entry public.pocko_account_transfers%rowtype;
  deleting boolean := coalesce(jsonb_typeof(p_changes), 'null') = 'null';
  next_source text := p_changes->>'from_account_id';
  next_destination text := p_changes->>'to_account_id';
  next_amount numeric := (p_changes->>'amount')::numeric;
  next_note text := btrim(coalesce(p_changes->>'note', ''));
  deltas jsonb;
  balances jsonb;
begin
  perform 1 from public.pocko_workspaces w
  where w.id = p_workspace_id and w.owner_user_id = (select auth.uid()) for update;
  if not found then raise exception 'Workspace tidak tersedia.' using errcode = '42501'; end if;

  select t.* into entry from public.pocko_account_transfers t
  where t.id = p_id and t.workspace_id = p_workspace_id for update;
  if not found or entry.history_revision is distinct from p_revision then
    raise exception 'Riwayat sudah berubah. Muat ulang lalu coba lagi.' using errcode = '40001';
  end if;

  if not deleting then
    if next_source is null or next_destination is null or next_source = next_destination then
      raise exception 'Pilih dua akun yang berbeda.' using errcode = '22023';
    end if;
    if next_amount is null or next_amount <= 0 or next_amount > 9007199254740991
      or trunc(next_amount) <> next_amount or char_length(next_note) > 140 then
      raise exception 'Periksa nominal dan catatan transfer.' using errcode = '22023';
    end if;
  end if;

  select jsonb_object_agg(change.account_id, change.delta) into deltas
  from (
    select v.account_id, sum(v.delta) as delta
    from (values (entry.from_account_id, entry.amount), (entry.to_account_id, -entry.amount),
      (next_source, -next_amount), (next_destination, next_amount)) v(account_id, delta)
    where v.account_id is not null group by v.account_id
  ) change;

  perform 1 from public.pocko_accounts a
  where a.workspace_id = p_workspace_id and deltas ? a.id order by a.id for update;

  if exists (
    select 1 from jsonb_each_text(deltas) d
    left join public.pocko_accounts a on a.id = d.key and a.workspace_id = p_workspace_id
    where a.id is null
  ) then
    raise exception 'Salah satu akun sudah tidak tersedia.' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_each_text(deltas) d
    join public.pocko_accounts a on a.id = d.key and a.workspace_id = p_workspace_id
    where d.value::numeric < 0 and a.balance + d.value::numeric < 0
  ) then
    raise exception 'Saldo akun tidak cukup untuk koreksi ini.' using errcode = '22023';
  end if;

  update public.pocko_accounts a set balance = a.balance + d.value::numeric
  from jsonb_each_text(deltas) d where a.id = d.key and a.workspace_id = p_workspace_id and d.value::numeric <> 0;

  if deleting then
    delete from public.pocko_account_transfers where id = entry.id and workspace_id = p_workspace_id;
  else
    update public.pocko_account_transfers
    set from_account_id = next_source, to_account_id = next_destination, amount = next_amount,
        note = next_note, history_revision = history_revision + 1
    where id = entry.id and workspace_id = p_workspace_id;
  end if;

  select coalesce(jsonb_object_agg(a.id, a.balance), '{}'::jsonb) into balances from public.pocko_accounts a
  where a.workspace_id = p_workspace_id and deltas ? a.id;
  return balances;
end;
$$;

revoke all on function public.pocko_correct_transfer(text, uuid, integer, jsonb) from public, anon;
grant execute on function public.pocko_correct_transfer(text, uuid, integer, jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;
