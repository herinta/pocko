-- Apply after income-and-salary-migration.sql in Supabase SQL Editor as postgres.
begin;
do $$
begin
  if to_regprocedure('public.pocko_credit_due_salaries()') is null then
    raise exception 'Jalankan income-and-salary-migration.sql terlebih dahulu.';
  end if;
end;
$$;

create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;

-- The worker uses Asia/Jakarta internally and credits each cycle at most once.
-- Hourly retries also cover a delayed run or a workspace briefly locked by a save.
select cron.schedule('pocko-salary-credit', '5 * * * *', 'select public.pocko_credit_due_salaries();');
commit;
