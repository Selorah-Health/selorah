-- Opt-out list for Selorah email. The public unsubscribe function writes here,
-- and send-email checks it before draining a queued message.
create table if not exists public.email_unsubscribes (
  email text primary key,
  source text not null default 'email_link',
  created_at timestamptz not null default now()
);

alter table public.email_unsubscribes enable row level security;

revoke all on public.email_unsubscribes from anon, authenticated;
grant select, insert, update, delete on public.email_unsubscribes to service_role;

comment on table public.email_unsubscribes is
  'Addresses that opted out of Selorah email. Managed by the unsubscribe Edge Function.';

create or replace function public.suppress_queued_email(p_email text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.email_queue
  set status = 'suppressed', error = 'Unsubscribed'
  where status = 'queued'
    and lower(to_email) = lower(coalesce(p_email, ''));
$$;

revoke all on function public.suppress_queued_email(text) from public;
grant execute on function public.suppress_queued_email(text) to service_role;
