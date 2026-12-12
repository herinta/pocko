-- Apply after income-and-salary-migration.sql. Existing salary credits are preserved.
begin;

alter table public.pocko_salary_settings
  add column if not exists savings_account_id text references public.pocko_accounts(id),
  add column if not exists savings_amount numeric not null default 3000000
    check (savings_amount > 0 and savings_amount <= 9007199254740991 and trunc(savings_amount) = savings_amount);

update public.pocko_salary_settings
set monthly_amount = 5999000, savings_amount = 3000000
where workspace_id = 'pocko-main';

alter table public.pocko_income_entries
  add column if not exists salary_part text not null default 'main' check (salary_part in ('main', 'savings')),
  drop constraint if exists pocko_income_entries_workspace_id_salary_cycle_key;

create unique index if not exists pocko_income_entries_salary_part_once
  on public.pocko_income_entries (workspace_id, salary_cycle, salary_part)
  where salary_cycle is not null;

drop function if exists public.pocko_set_salary_settings(text, text, boolean);

create or replace function public.pocko_set_salary_settings(
  p_workspace_id text, p_account_id text, p_savings_account_id text, p_enabled boolean
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Jakarta')::date;
  first_due date := date_trunc('month', today::timestamp)::date + 15;
  settings public.pocko_salary_settings%rowtype;
  scheduled boolean := false;
begin
  perform 1 from public.pocko_workspaces
  where id = p_workspace_id and owner_user_id = (select auth.uid()) for update;
  if not found then raise exception 'Workspace tidak tersedia.' using errcode = '42501'; end if;
  if p_enabled is null then raise exception 'Status gaji otomatis wajib diisi.' using errcode = '22023'; end if;
  if p_enabled then
    if p_account_id is null or p_savings_account_id is null or p_account_id = p_savings_account_id
      or (select count(*) from public.pocko_accounts a
          where a.workspace_id = p_workspace_id and a.id in (p_account_id, p_savings_account_id)) <> 2 then
      raise exception 'Pilih rekening utama dan rekening savings yang berbeda.' using errcode = '22023';
    end if;
    if to_regclass('cron.job') is not null then
      execute 'select exists (select 1 from cron.job where jobname = $1 and active)'
        into scheduled using 'pocko-salary-credit';
    end if;
    if not scheduled then
      raise exception 'Jalankan enable-salary-cron.sql di Supabase untuk mengaktifkan jadwal gaji.';
    end if;
  end if;

  if first_due < today then first_due := (first_due + interval '1 month')::date; end if;
  insert into public.pocko_salary_settings (workspace_id)
  values (p_workspace_id) on conflict (workspace_id) do nothing;

  update public.pocko_salary_settings s
  set account_id = case when p_enabled then p_account_id else s.account_id end,
      savings_account_id = case when p_enabled then p_savings_account_id else s.savings_account_id end,
      enabled = p_enabled,
      first_payday = case when not p_enabled or s.enabled then s.first_payday else first_due end
  where s.workspace_id = p_workspace_id returning s.* into settings;
  return to_jsonb(settings);
end;
$$;

create or replace function public.pocko_credit_due_salaries()
returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Jakarta')::date;
  payday date := date_trunc('month', today::timestamp)::date + 15;
  workspace record;
  target public.pocko_salary_settings%rowtype;
  locked_accounts integer;
  credited integer := 0;
begin
  if today < payday then payday := (payday - interval '1 month')::date; end if;
  for workspace in
    select w.id
    from public.pocko_salary_settings s
    join public.pocko_workspaces w on w.id = s.workspace_id
    where s.enabled and s.first_payday <= payday and w.owner_user_id is not null
      and s.savings_account_id is not null
      and not exists (select 1 from public.pocko_income_entries i
        where i.workspace_id = s.workspace_id and i.salary_cycle = payday)
    for update of w skip locked
  loop
    select * into target from public.pocko_salary_settings
    where workspace_id = workspace.id and enabled and first_payday <= payday
      and account_id <> savings_account_id and savings_amount < monthly_amount;
    if not found or exists (
      select 1 from public.pocko_income_entries i
      where i.workspace_id = workspace.id and i.salary_cycle = payday
    ) then continue; end if;

    perform 1 from public.pocko_accounts a
    where a.workspace_id = workspace.id and a.id in (target.account_id, target.savings_account_id)
    order by a.id for update;
    get diagnostics locked_accounts = row_count;
    if locked_accounts <> 2 then continue; end if;

    insert into public.pocko_income_entries
      (workspace_id, account_id, title, amount, received_on, salary_cycle, salary_part)
    values
      (workspace.id, target.account_id, 'Gaji · Rekening utama',
        target.monthly_amount - target.savings_amount, payday, payday, 'main'),
      (workspace.id, target.savings_account_id, 'Gaji · Savings',
        target.savings_amount, payday, payday, 'savings');

    update public.pocko_accounts a set balance = a.balance + case
      when a.id = target.account_id then target.monthly_amount - target.savings_amount
      else target.savings_amount end
    where a.workspace_id = workspace.id and a.id in (target.account_id, target.savings_account_id);
    credited := credited + 1;
  end loop;
  return credited;
end;
$$;

revoke all on function public.pocko_set_salary_settings(text, text, text, boolean) from public, anon;
grant execute on function public.pocko_set_salary_settings(text, text, text, boolean) to authenticated;
revoke all on function public.pocko_credit_due_salaries() from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;
