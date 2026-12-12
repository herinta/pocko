-- Apply after private-money-migration.sql. Existing records are preserved.
begin;

alter table public.pocko_challenges add column if not exists last_action_on date;

create table if not exists public.pocko_spending_budgets (
  id uuid primary key,
  workspace_id text not null references public.pocko_workspaces(id) on delete cascade,
  cycle_start date not null check (extract(day from cycle_start) = 16),
  category text not null check (char_length(btrim(category)) between 1 and 60),
  category_key text generated always as (lower(regexp_replace(btrim(category), '[[:space:]]+', ' ', 'g'))) stored,
  amount_limit numeric not null check (amount_limit > 0 and amount_limit <= 9007199254740991 and trunc(amount_limit) = amount_limit),
  unique (workspace_id, cycle_start, category_key)
);

alter table public.pocko_spending_budgets enable row level security;
revoke all on public.pocko_spending_budgets from public, anon, authenticated;
grant select, insert, delete on public.pocko_spending_budgets to authenticated;
grant update (amount_limit) on public.pocko_spending_budgets to authenticated;
drop policy if exists pocko_budget_owner_access on public.pocko_spending_budgets;
create policy pocko_budget_owner_access on public.pocko_spending_budgets
  for all to authenticated
  using (exists (select 1 from public.pocko_workspaces w where w.id = workspace_id and w.owner_user_id = (select auth.uid())))
  with check (exists (select 1 from public.pocko_workspaces w where w.id = workspace_id and w.owner_user_id = (select auth.uid())));

create or replace function public.pocko_record_saving_habit(
  p_workspace_id text, p_challenge_id text, p_completed boolean, p_goal_id text, p_contribution_id text
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  challenge public.pocko_challenges%rowtype;
  today date := (now() at time zone 'Asia/Jakarta')::date;
  next_day smallint;
  amount numeric;
  saved numeric;
  goal_status text;
begin
  perform 1 from public.pocko_workspaces where id = p_workspace_id for update;
  if not found then raise exception 'Workspace tidak tersedia.' using errcode = '42501'; end if;
  select c.* into challenge from public.pocko_challenges c
    where c.id = p_challenge_id and c.workspace_id = p_workspace_id for update;
  if not found then raise exception 'Tantangan tidak tersedia.'; end if;
  if coalesce(challenge.last_action_on, case when challenge.acted_today
    then (challenge.updated_at at time zone 'Asia/Jakarta')::date end) = today then
    raise exception 'Tantangan ini sudah dicatat hari ini.';
  end if;

  insert into public.pocko_challenge_logs (id, challenge_id, day_index, day_label, status)
  select case when p_challenge_id = 'habit-coffee' then 'log-coffee-' else 'log-' || p_challenge_id || '-' end || n,
    p_challenge_id, n, (array['Mo','Tu','We','Th','Fr','Sa','Su'])[n], 'upcoming'
  from generate_series(1, 7) n on conflict (challenge_id, day_index) do nothing;

  select min(day_index) into next_day from public.pocko_challenge_logs
    where challenge_id = p_challenge_id and status = 'upcoming';
  if next_day is null then raise exception 'Siklus ini sudah selesai.'; end if;
  amount := case when p_completed then challenge.daily_saving else 0 end;
  update public.pocko_challenge_logs set status = case when p_completed then 'done' else 'missed' end
    where challenge_id = p_challenge_id and day_index = next_day;
  update public.pocko_challenges set current_day = next_day, kept_so_far = kept_so_far + amount,
    acted_today = true, last_action_on = today, insight = 'Tantangan hari ini sudah dicatat.'
    where id = p_challenge_id and workspace_id = p_workspace_id
    returning * into challenge;

  if p_completed and p_goal_id is not null then
    update public.pocko_goals set saved_amount = saved_amount + amount,
      status = case when saved_amount + amount >= target_amount then 'Goal reached' else 'On track' end
      where id = p_goal_id and workspace_id = p_workspace_id returning saved_amount, status into saved, goal_status;
    if found then
      insert into public.pocko_goal_contributions (id, goal_id, challenge_id, source, subtitle, amount, icon_key)
      values (p_contribution_id, p_goal_id, p_challenge_id, challenge.title, 'Completed today', amount,
        case when p_challenge_id = 'habit-coffee' then 'coffee' else 'autosave' end);
    end if;
  end if;
  return jsonb_build_object('day_index', next_day, 'day', today, 'kept', challenge.kept_so_far,
    'amount', amount, 'goal_saved', saved, 'goal_status', goal_status);
end;
$$;

revoke all on function public.pocko_record_saving_habit(text, text, boolean, text, text) from public, anon;
grant execute on function public.pocko_record_saving_habit(text, text, boolean, text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
