-- Run once in Supabase SQL Editor after income-and-salary, history-corrections, monthly-budgets
-- and scheduled-bills-and-budget-rollover. Uses the same owner policies as Pocko.
begin;

update public.pocko_goals set round_up_enabled = false where round_up_enabled;
alter table public.pocko_goals alter column round_up_enabled set default false;

create or replace function public.pocko_edit_bill(
  p_workspace_id text, p_id text, p_title text, p_amount numeric,
  p_due_on date, p_account_id text, p_label text
) returns numeric language plpgsql security invoker set search_path = ''
as $$
declare
  available numeric;
  reserved numeric;
  account_title text;
begin
  select safe_to_spend into strict available from public.pocko_workspaces where id = p_workspace_id for update;
  select reserved_amount into reserved from public.pocko_upcoming_bills
    where workspace_id = p_workspace_id and id = p_id for update;
  if not found then raise exception 'Bill already processed or removed. Refresh the page.'; end if;
  if nullif(btrim(p_title), '') is null or p_due_on is null or p_amount is null
    or p_amount <= 0 or trunc(p_amount) <> p_amount then raise exception 'Invalid bill.'; end if;
  select name into strict account_title from public.pocko_accounts
    where workspace_id = p_workspace_id and id = p_account_id;
  available := available + coalesce(reserved, 0);
  reserved := least(greatest(available, 0), p_amount);
  update public.pocko_upcoming_bills set title = btrim(p_title), amount = p_amount,
    account_id = p_account_id, account_name = account_title, due_label = p_label, due_on = p_due_on,
    due_in_days = greatest(0, p_due_on - (now() at time zone 'Asia/Jakarta')::date), reserved_amount = reserved
    where workspace_id = p_workspace_id and id = p_id;
  update public.pocko_workspaces set safe_to_spend = available - reserved where id = p_workspace_id;
  return available - reserved;
end;
$$;

-- The workspace lock serializes cron, manual saves and client retries.
-- Posting an expense and consuming its pending bill commit together.
create or replace function public.pocko_pay_due_bills(p_workspace_id text, p_expected text[] default '{}')
returns integer language plpgsql security invoker set search_path = ''
as $$
declare
  bill public.pocko_upcoming_bills%rowtype;
  today date := (now() at time zone 'Asia/Jakarta')::date;
  paid integer := 0;
begin
  perform 1 from public.pocko_workspaces where id = p_workspace_id for update;
  if not found then raise exception 'Workspace unavailable.'; end if;
  for bill in select b.* from public.pocko_upcoming_bills b
    where b.workspace_id = p_workspace_id and b.due_on <= today and b.account_id is not null
    order by b.due_on, b.id for update
  loop
    perform 1 from public.pocko_accounts a where a.workspace_id = p_workspace_id
      and a.id = bill.account_id and a.balance >= bill.amount and bill.amount > 0 for update;
    if not found then continue; end if;
    update public.pocko_workspaces set safe_to_spend = safe_to_spend + coalesce(bill.reserved_amount, 0)
      where id = p_workspace_id;
    perform public.pocko_record_spend(p_workspace_id, null, jsonb_build_object(
      'id', 'paid-' || bill.id, 'account_id', bill.account_id, 'merchant', bill.title,
      'date_time', to_char(today, 'YYYY-MM-DD'), 'category', 'Bills', 'amount', bill.amount,
      'note', 'Scheduled bill due ' || to_char(bill.due_on, 'YYYY-MM-DD'), 'icon_key', 'groceries'
    ));
    delete from public.pocko_upcoming_bills where id = bill.id and workspace_id = p_workspace_id;
    paid := paid + 1;
  end loop;
  -- Another device or cron may have paid a bill since this client last synced.
  if paid = 0 and exists (
    select 1 from unnest(p_expected) expected(id) where not exists (
      select 1 from public.pocko_upcoming_bills b where b.workspace_id = p_workspace_id and b.id = expected.id
    )
  ) then return -1; end if;
  return paid;
end;
$$;

-- Manual credits can be corrected. Scheduled salary rows retain their unique payday.
create or replace function public.pocko_correct_income(
  p_workspace_id text, p_id uuid, p_previous jsonb, p_changes jsonb
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  old_entry public.pocko_income_entries%rowtype;
  destination text := p_changes->>'accountId';
  credit numeric := (p_changes->>'amount')::numeric;
  received date := (p_changes->>'receivedOn')::date;
  balances jsonb;
begin
  perform 1 from public.pocko_workspaces where id = p_workspace_id and owner_user_id = auth.uid() for update;
  if not found then raise exception 'Workspace unavailable.' using errcode = '42501'; end if;
  select * into old_entry from public.pocko_income_entries
    where id = p_id and workspace_id = p_workspace_id and salary_cycle is null for update;
  if not found or old_entry.title is distinct from (p_previous->>'title')
    or old_entry.amount is distinct from (p_previous->>'amount')::numeric
    or old_entry.account_id is distinct from (p_previous->>'accountId')
    or old_entry.received_on is distinct from (p_previous->>'receivedOn')::date
    then raise exception 'Income changed. Refresh and try again.'; end if;
  if p_changes is not null then
    if received is null or received > (now() at time zone 'Asia/Jakarta')::date
      or credit is null or credit <= 0 or credit <> trunc(credit)
      or nullif(btrim(p_changes->>'title'), '') is null then raise exception 'Invalid income.'; end if;
    perform 1 from public.pocko_accounts where id = destination and workspace_id = p_workspace_id for update;
    if not found then raise exception 'Account unavailable.'; end if;
  end if;
  update public.pocko_accounts set balance = balance - old_entry.amount
      + case when id = destination then credit else 0 end
    where id = old_entry.account_id and workspace_id = p_workspace_id
      and balance + case when id = destination then credit else 0 end >= old_entry.amount;
  if not found then raise exception 'Insufficient funds for this change.'; end if;
  if p_changes is null then
    delete from public.pocko_income_entries where id = p_id;
  else
    if destination <> old_entry.account_id then
      update public.pocko_accounts set balance = balance + credit
        where id = destination and workspace_id = p_workspace_id;
    end if;
    update public.pocko_income_entries set title = btrim(p_changes->>'title'), amount = credit,
      account_id = destination, received_on = received where id = p_id;
  end if;
  select jsonb_object_agg(id, balance) into balances from public.pocko_accounts
    where workspace_id = p_workspace_id and id in (old_entry.account_id, destination);
  return balances;
end;
$$;

revoke all on function public.pocko_correct_income(text,uuid,jsonb,jsonb) from public, anon;
grant execute on function public.pocko_correct_income(text,uuid,jsonb,jsonb) to authenticated;

-- Remember the saving rate when a checkpoint is first recorded.
alter table public.pocko_challenge_logs add column if not exists saved_rate numeric;
update public.pocko_challenge_logs l set saved_rate = c.daily_saving
  from public.pocko_challenges c where c.id = l.challenge_id and l.status <> 'upcoming' and l.saved_rate is null;

create or replace function public.pocko_checkpoint_rate()
returns trigger language plpgsql security invoker set search_path = ''
as $$
begin
  if new.status = 'upcoming' then new.saved_rate := null;
  elsif new.saved_rate is null then
    select daily_saving into new.saved_rate from public.pocko_challenges where id = new.challenge_id;
  end if;
  return new;
end;
$$;
drop trigger if exists pocko_checkpoint_rate on public.pocko_challenge_logs;
create trigger pocko_checkpoint_rate before insert or update of status on public.pocko_challenge_logs
  for each row execute function public.pocko_checkpoint_rate();

create or replace function public.pocko_correct_checkpoint(
  p_workspace_id text, p_challenge_id text, p_index integer, p_previous text, p_status text, p_last date
) returns numeric language plpgsql security invoker set search_path = ''
as $$
declare
  challenge public.pocko_challenges%rowtype;
  checkpoint public.pocko_challenge_logs%rowtype;
  rate numeric;
  kept numeric;
begin
  perform 1 from public.pocko_workspaces where id = p_workspace_id for update;
  if not found then raise exception 'Workspace unavailable.'; end if;
  select * into strict challenge from public.pocko_challenges
    where workspace_id = p_workspace_id and id = p_challenge_id for update;
  select * into strict checkpoint from public.pocko_challenge_logs
    where challenge_id = p_challenge_id and day_index = p_index for update;
  if checkpoint.status = 'upcoming' or checkpoint.status is distinct from p_previous
    or coalesce(challenge.last_action_on, case when challenge.acted_today then
      (challenge.updated_at at time zone 'Asia/Jakarta')::date end) is distinct from p_last
    or (p_status = 'upcoming' and p_index <> challenge.current_day)
    then raise exception 'Checkpoint changed. Refresh and try again.'; end if;
  rate := coalesce(checkpoint.saved_rate, challenge.daily_saving);
  kept := greatest(0, challenge.kept_so_far
    + case when p_status = 'done' then rate else 0 end
    - case when checkpoint.status = 'done' then rate else 0 end);
  update public.pocko_challenge_logs set status = p_status where id = checkpoint.id;
  update public.pocko_challenges set kept_so_far = kept,
    current_day = case when p_status = 'upcoming' then greatest(1, p_index - 1) else current_day end,
    last_action_on = case when p_status = 'upcoming' then null else p_last end,
    acted_today = p_status <> 'upcoming' and coalesce(p_last = (now() at time zone 'Asia/Jakarta')::date, false)
    where id = p_challenge_id and workspace_id = p_workspace_id;
  return kept;
end;
$$;

revoke all on function public.pocko_edit_bill(text,text,text,numeric,date,text,text),
  public.pocko_pay_due_bills(text,text[]), public.pocko_correct_checkpoint(text,text,integer,text,text,date)
  from public, anon;
grant execute on function public.pocko_edit_bill(text,text,text,numeric,date,text,text),
  public.pocko_pay_due_bills(text,text[]), public.pocko_correct_checkpoint(text,text,integer,text,text,date)
  to authenticated;

create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('pocko-pay-bills', '*/5 * * * *', $job$
  select public.pocko_pay_due_bills(w.id) from public.pocko_workspaces w
    where exists (select 1 from public.pocko_upcoming_bills b where b.workspace_id = w.id
      and b.due_on <= (now() at time zone 'Asia/Jakarta')::date and b.account_id is not null)
    order by w.id;
$job$);
notify pgrst, 'reload schema';
commit;
