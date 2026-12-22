alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin','operator','payroll','ctal_viewer','dispatch_editor','dispatch_viewer'));

-- Restrict only dispatch accounts on legacy tables open to all signed-in users.
do $$
declare t text;
begin
  foreach t in array array['customers','orders','materials','trucks','job_orders'] loop
    execute format($policy$
      create policy exclude_dispatch_accounts on public.%I as restrictive
      for all to authenticated using (not exists (
        select 1 from public.profiles where id = (select auth.uid())
        and role in ('dispatch_editor','dispatch_viewer')
      ))
    $policy$, t);
  end loop;
end $$;

CREATE OR REPLACE FUNCTION public.next_ticket_number()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  candidate text;
BEGIN
  IF public.is_ctal_viewer() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('dispatch_editor','dispatch_viewer')) THEN
    RAISE insufficient_privilege USING MESSAGE = 'Restricted accounts cannot allocate ticket numbers';
  END IF;
  LOOP
    candidate := nextval('public.ticket_number_seq')::text;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.orders WHERE ticket_key = candidate);
  END LOOP;
  RETURN candidate;
END;
$$;

-- A quote and its scheduled job share a record, including the route and rates.
create table public.dispatch_jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('direct','delivery','haul','general')),
  quote_date date,
  work_date date not null,
  customer text not null check (length(trim(customer)) between 1 and 250),
  status text not null check (status in ('Scheduled','Dispatched','Completed','Cancelled')),
  details jsonb not null check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now(),
  revision integer not null default 1,
  check ((kind = 'direct') = (quote_date is null))
);
create index dispatch_day on public.dispatch_jobs(work_date, created_at);
create index dispatch_quotes on public.dispatch_jobs(kind, quote_date desc, created_at desc);
alter table public.dispatch_jobs enable row level security;
revoke all on public.dispatch_jobs from anon, authenticated, public;
grant select, insert, update on public.dispatch_jobs to authenticated;

create policy dispatch_read on public.dispatch_jobs for select to authenticated
using ((select role from public.profiles where id = (select auth.uid())) in ('admin','dispatch_editor','dispatch_viewer'));
create policy dispatch_insert on public.dispatch_jobs for insert to authenticated
with check ((select role from public.profiles where id = (select auth.uid())) in ('admin','dispatch_editor'));
create policy dispatch_update on public.dispatch_jobs for update to authenticated
using ((select role from public.profiles where id = (select auth.uid())) in ('admin','dispatch_editor'));
