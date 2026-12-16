-- Run after money-automation.sql. This only adds an RPC, it never pays bills on installation.
begin;

create or replace function public.pocko_pay_bills_early(
  p_workspace_id text, p_bills jsonb, p_month text default null
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  requested jsonb;
  bill public.pocko_upcoming_bills%rowtype;
  today date := (now() at time zone 'Asia/Jakarta')::date;
  receipt jsonb;
  balances jsonb := '{}';
  payments jsonb := '[]';
  expense jsonb;
begin
  -- Use the same lock order as pocko_pay_due_bills. A retry after payment
  -- cannot find the consumed bill, even if the original response was lost.
  perform 1 from public.pocko_workspaces where id = p_workspace_id for update;
  if not found then raise exception 'Workspace unavailable.'; end if;
  if jsonb_typeof(p_bills) is distinct from 'array' or jsonb_array_length(p_bills) = 0 then
    raise exception 'Select a bill.';
  end if;
  if p_month is null then
    if jsonb_array_length(p_bills) <> 1 then raise exception 'Select one bill.'; end if;
  elsif (select count(*) from public.pocko_upcoming_bills
    where workspace_id = p_workspace_id and to_char(due_on, 'YYYY-MM') = p_month) <> jsonb_array_length(p_bills)
  then raise exception 'Monthly bills changed. Refresh and try again.';
  end if;

  for requested in select value from jsonb_array_elements(p_bills)
  loop
    select * into bill from public.pocko_upcoming_bills b
      where b.workspace_id = p_workspace_id and b.id = requested->>'id' for update;
    if not found or bill.account_id is null or bill.due_on is null or bill.due_on <= today
      or (p_month is not null and to_char(bill.due_on, 'YYYY-MM') <> p_month)
      or bill.account_id is distinct from (requested->>'account_id')
      or bill.title is distinct from (requested->>'title')
      or bill.amount is distinct from (requested->>'amount')::numeric
      or bill.due_on is distinct from (requested->>'due_on')::date
    then raise exception 'Bill changed or already processed. Refresh and try again.'; end if;

    -- An exception rolls back the whole batch, including earlier entries on the same account.
    perform 1 from public.pocko_accounts where workspace_id = p_workspace_id
      and id = bill.account_id and balance >= bill.amount and bill.amount > 0 for update;
    if not found then raise exception 'Insufficient funds. No bills were paid.'; end if;

    update public.pocko_workspaces set safe_to_spend = safe_to_spend + coalesce(bill.reserved_amount, 0)
      where id = p_workspace_id;
    receipt := public.pocko_record_spend(p_workspace_id, null, jsonb_build_object(
      'id', 'paid-' || bill.id, 'account_id', bill.account_id, 'merchant', bill.title,
      'date_time', to_char(today, 'YYYY-MM-DD'), 'category', 'Bills', 'amount', bill.amount,
      'note', 'Paid early. Due ' || to_char(bill.due_on, 'YYYY-MM-DD'), 'icon_key', 'groceries'
    ));
    select to_jsonb(t) into strict expense from public.pocko_transactions t
      where t.id = 'paid-' || bill.id and t.workspace_id = p_workspace_id;
    payments := payments || jsonb_build_array(expense);
    balances := balances || jsonb_build_object(bill.account_id, receipt->'account_balance');
    delete from public.pocko_upcoming_bills where workspace_id = p_workspace_id and id = bill.id;
  end loop;
  return jsonb_build_object('balances', balances, 'payments', payments, 'safe_to_spend', receipt->'safe_to_spend');
end;
$$;

revoke all on function public.pocko_pay_bills_early(text,jsonb,text) from public, anon;
grant execute on function public.pocko_pay_bills_early(text,jsonb,text) to authenticated;
notify pgrst, 'reload schema';
commit;
