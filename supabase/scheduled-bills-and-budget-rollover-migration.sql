-- Apply after private-money-migration.sql and monthly-budgets-migration.sql.
begin;

alter table public.pocko_upcoming_bills
  add column if not exists due_on date;

alter table public.pocko_spending_budgets
  add column if not exists is_paused boolean not null default false;

grant update (is_paused) on public.pocko_spending_budgets to authenticated;

create or replace function public.pocko_add_scheduled_bill(p_workspace_id text, p_bill jsonb, p_due_on date)
returns numeric
language plpgsql security invoker set search_path = ''
as $$
declare
  current_safe numeric;
begin
  if p_due_on is null then raise exception 'Tanggal jatuh tempo wajib diisi.'; end if;

  current_safe := public.pocko_add_bill(p_workspace_id, p_bill);
  update public.pocko_upcoming_bills
  set due_on = p_due_on
  where id = p_bill->>'id' and workspace_id = p_workspace_id;
  if not found then raise exception 'Tanggal tagihan belum bisa disimpan.'; end if;
  return current_safe;
end;
$$;

revoke all on function public.pocko_add_scheduled_bill(text, jsonb, date) from public, anon;
grant execute on function public.pocko_add_scheduled_bill(text, jsonb, date) to authenticated;

notify pgrst, 'reload schema';
commit;
