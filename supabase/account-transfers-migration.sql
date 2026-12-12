-- Apply after private-money-migration.sql. No account data is reset.
begin;

alter table public.pocko_accounts drop constraint if exists pocko_accounts_account_type_check;
alter table public.pocko_accounts add constraint pocko_accounts_account_type_check
  check (account_type in ('checking', 'savings', 'e_wallet'));

create table if not exists public.pocko_account_transfers (
  id uuid primary key,
  workspace_id text not null references public.pocko_workspaces(id),
  from_account_id text not null references public.pocko_accounts(id),
  to_account_id text not null references public.pocko_accounts(id),
  amount numeric not null check (amount > 0 and amount <= 9007199254740991 and trunc(amount) = amount),
  note text not null default '' check (char_length(note) <= 140),
  created_at timestamptz not null default now(),
  check (from_account_id <> to_account_id)
);

create index if not exists pocko_account_transfers_workspace_created
  on public.pocko_account_transfers (workspace_id, created_at desc);

alter table public.pocko_account_transfers enable row level security;
revoke all on public.pocko_account_transfers from public, anon, authenticated;
grant select on public.pocko_account_transfers to authenticated;

drop policy if exists pocko_transfers_read_owner on public.pocko_account_transfers;
create policy pocko_transfers_read_owner on public.pocko_account_transfers
  for select to authenticated
  using (exists (
    select 1 from public.pocko_workspaces w
    where w.id = workspace_id and w.owner_user_id = (select auth.uid())
  ));

-- Record and apply the transfer together. Only the workspace owner can call this
-- successfully, and the client cannot insert history rows directly.
create or replace function public.pocko_transfer_between_accounts(
  p_workspace_id text, p_transfer_id uuid, p_from_account_id text, p_to_account_id text,
  p_amount numeric, p_note text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  source_balance numeric;
  destination_balance numeric;
  entry public.pocko_account_transfers%rowtype;
  transfer_note text := btrim(coalesce(p_note, ''));
  already_recorded boolean;
begin
  perform 1 from public.pocko_workspaces w
  where w.id = p_workspace_id and w.owner_user_id = (select auth.uid())
  for update;
  if not found then
    raise exception 'Workspace tidak tersedia.' using errcode = '42501';
  end if;

  if p_transfer_id is null or p_from_account_id is null or p_to_account_id is null
    or p_from_account_id = p_to_account_id then
    raise exception 'Pilih dua akun yang berbeda.' using errcode = '22023';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 9007199254740991 or trunc(p_amount) <> p_amount then
    raise exception 'Masukkan nominal rupiah bulat yang lebih besar dari nol.' using errcode = '22023';
  end if;
  if char_length(transfer_note) > 140 then
    raise exception 'Catatan maksimal 140 karakter.' using errcode = '22023';
  end if;

  select t.* into entry from public.pocko_account_transfers t
  where t.workspace_id = p_workspace_id and t.id = p_transfer_id;
  already_recorded := found;
  if already_recorded and (
    entry.from_account_id <> p_from_account_id or entry.to_account_id <> p_to_account_id
    or entry.amount <> p_amount or entry.note <> transfer_note
  ) then
    raise exception 'Transfer ini sudah tersimpan dengan detail berbeda.' using errcode = '23505';
  end if;

  perform 1 from public.pocko_accounts a
  where a.workspace_id = p_workspace_id and a.id in (p_from_account_id, p_to_account_id)
  order by a.id for update;

  select a.balance into source_balance from public.pocko_accounts a
  where a.workspace_id = p_workspace_id and a.id = p_from_account_id;
  select a.balance into destination_balance from public.pocko_accounts a
  where a.workspace_id = p_workspace_id and a.id = p_to_account_id;
  if source_balance is null or destination_balance is null then
    raise exception 'Salah satu akun sudah tidak tersedia.' using errcode = '22023';
  end if;

  if not already_recorded then
    if source_balance < p_amount then
      raise exception 'Saldo akun asal tidak mencukupi.' using errcode = '22023';
    end if;
    source_balance := source_balance - p_amount;
    destination_balance := destination_balance + p_amount;

    update public.pocko_accounts
    set balance = case when id = p_from_account_id then source_balance else destination_balance end
    where workspace_id = p_workspace_id and id in (p_from_account_id, p_to_account_id);

    insert into public.pocko_account_transfers
      (id, workspace_id, from_account_id, to_account_id, amount, note)
    values
      (p_transfer_id, p_workspace_id, p_from_account_id, p_to_account_id, p_amount, transfer_note)
    returning * into entry;
  end if;

  return jsonb_build_object(
    'created_at', entry.created_at, 'from_balance', source_balance, 'to_balance', destination_balance
  );
end;
$$;

revoke all on function public.pocko_transfer_between_accounts(text, uuid, text, text, numeric, text)
  from public, anon;
grant execute on function public.pocko_transfer_between_accounts(text, uuid, text, text, numeric, text)
  to authenticated;

notify pgrst, 'reload schema';
commit;
