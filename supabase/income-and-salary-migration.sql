-- Apply after private-money-migration.sql. All credits are Pocko ledger entries.
begin;

create table if not exists public.pocko_salary_settings (
  workspace_id text primary key references public.pocko_workspaces(id) on delete cascade,
  account_id text references public.pocko_accounts(id),
  monthly_amount numeric not null default 5999000
    check (monthly_amount > 0 and monthly_amount <= 9007199254740991 and trunc(monthly_amount) = monthly_amount),
  enabled boolean not null default false,
  first_payday date check (extract(day from first_payday) = 16),
  check (not enabled or (account_id is not null and first_payday is not null))
);

create table if not exists public.pocko_income_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_id text not null references public.pocko_workspaces(id) on delete cascade,
  account_id text not null references public.pocko_accounts(id),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  amount numeric not null check (amount > 0 and amount <= 9007199254740991 and trunc(amount) = amount),
  received_on date not null,
  salary_cycle date check (extract(day from salary_cycle) = 16),
  created_at timestamptz not null default now(),
  unique (workspace_id, salary_cycle)
);

create index if not exists pocko_income_entries_workspace_date
  on public.pocko_income_entries (workspace_id, received_on desc, created_at desc);

insert into public.pocko_salary_settings (workspace_id)
select id from public.pocko_workspaces where id = 'pocko-main'
on conflict (workspace_id) do nothing;

alter table public.pocko_income_entries enable row level security;
alter table public.pocko_salary_settings enable row level security;
revoke all on public.pocko_income_entries, public.pocko_salary_settings from public, anon, authenticated;
grant select on public.pocko_income_entries, public.pocko_salary_settings to authenticated;

drop policy if exists pocko_income_owner_read on public.pocko_income_entries;
create policy pocko_income_owner_read on public.pocko_income_entries for select to authenticated
  using (exists (select 1 from public.pocko_workspaces w
    where w.id = workspace_id and w.owner_user_id = (select auth.uid())));

drop policy if exists pocko_salary_owner_read on public.pocko_salary_settings;
create policy pocko_salary_owner_read on public.pocko_salary_settings for select to authenticated
  using (exists (select 1 from public.pocko_workspaces w
    where w.id = workspace_id and w.owner_user_id = (select auth.uid())));

create or replace function public.pocko_record_income(
  p_workspace_id text, p_id uuid, p_account_id text, p_title text, p_amount numeric, p_received_on date
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  entry public.pocko_income_entries%rowtype;
  next_balance numeric;
  income_title text := btrim(p_title);
begin
  perform 1 from public.pocko_workspaces
  where id = p_workspace_id and owner_user_id = (select auth.uid()) for update;
  if not found then raise exception 'Workspace tidak tersedia.' using errcode = '42501'; end if;
  if p_id is null or p_account_id is null or income_title is null or char_length(income_title) not between 1 and 80
    or p_amount is null or p_amount <= 0 or p_amount > 9007199254740991 or p_amount <> trunc(p_amount)
    or p_received_on is null or p_received_on > (now() at time zone 'Asia/Jakarta')::date then
    raise exception 'Periksa akun, nama, nominal, dan tanggal pemasukan.' using errcode = '22023';
  end if;

  select balance into next_balance from public.pocko_accounts
  where id = p_account_id and workspace_id = p_workspace_id for update;
  if not found then raise exception 'Akun tujuan tidak tersedia.' using errcode = '22023'; end if;

  insert into public.pocko_income_entries (id, workspace_id, account_id, title, amount, received_on)
  values (p_id, p_workspace_id, p_account_id, income_title, p_amount, p_received_on)
  on conflict (id) do nothing returning * into entry;
  if found then
    update public.pocko_accounts set balance = balance + p_amount
    where id = p_account_id and workspace_id = p_workspace_id returning balance into next_balance;
  else
    select * into entry from public.pocko_income_entries where id = p_id and workspace_id = p_workspace_id;
    if not found or entry.account_id is distinct from p_account_id or entry.title is distinct from income_title
      or entry.amount is distinct from p_amount or entry.received_on is distinct from p_received_on
      or entry.salary_cycle is not null then
      raise exception 'Pemasukan ini sudah tercatat dengan detail berbeda.' using errcode = '23505';
    end if;
  end if;
  return jsonb_build_object('entry', to_jsonb(entry), 'balance', next_balance);
end;
$$;

create or replace function public.pocko_set_salary_settings(
  p_workspace_id text, p_account_id text, p_enabled boolean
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
  if p_enabled and not exists (select 1 from public.pocko_accounts
    where id = p_account_id and workspace_id = p_workspace_id) then
    raise exception 'Pilih rekening tujuan gaji.' using errcode = '22023';
  end if;
  if p_enabled then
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
  credited integer := 0;
begin
  if today < payday then payday := (payday - interval '1 month')::date; end if;
  for workspace in
    select w.id
    from public.pocko_salary_settings s
    join public.pocko_workspaces w on w.id = s.workspace_id
    where s.enabled and s.first_payday <= payday and w.owner_user_id is not null
      and not exists (select 1 from public.pocko_income_entries i
        where i.workspace_id = s.workspace_id and i.salary_cycle = payday)
    for update of w skip locked
  loop
    select * into target from public.pocko_salary_settings
    where workspace_id = workspace.id and enabled and first_payday <= payday;
    if not found then continue; end if;
    perform 1 from public.pocko_accounts
    where id = target.account_id and workspace_id = target.workspace_id for update;
    if not found then continue; end if;
    insert into public.pocko_income_entries (workspace_id, account_id, title, amount, received_on, salary_cycle)
    values (target.workspace_id, target.account_id, 'Gaji bulanan', target.monthly_amount, payday, payday)
    on conflict (workspace_id, salary_cycle) do nothing;
    if found then
      update public.pocko_accounts set balance = balance + target.monthly_amount
      where id = target.account_id and workspace_id = target.workspace_id;
      credited := credited + 1;
    end if;
  end loop;
  return credited;
end;
$$;

revoke all on function public.pocko_record_income(text, uuid, text, text, numeric, date) from public, anon;
revoke all on function public.pocko_set_salary_settings(text, text, boolean) from public, anon;
revoke all on function public.pocko_credit_due_salaries() from public, anon, authenticated;
grant execute on function public.pocko_record_income(text, uuid, text, text, numeric, date) to authenticated;
grant execute on function public.pocko_set_salary_settings(text, text, boolean) to authenticated;

notify pgrst, 'reload schema';
commit;
