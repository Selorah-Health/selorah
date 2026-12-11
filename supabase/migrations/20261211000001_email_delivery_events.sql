-- Resend delivery tracking.
--
-- Resend accepting a message only means the API request succeeded. These
-- columns and the email_events table let us distinguish accepted, delivered,
-- delayed, bounced, and complained messages.

alter table public.email_queue
  add column if not exists provider_id text,
  add column if not exists provider_status text,
  add column if not exists delivered_at timestamptz,
  add column if not exists bounced_at timestamptz,
  add column if not exists last_event_at timestamptz;

create index if not exists email_queue_provider_id_idx
  on public.email_queue (provider_id)
  where provider_id is not null;

create table if not exists public.email_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'resend',
  provider_id text not null,
  event_type text not null,
  recipient text,
  subject text,
  source text,
  kind text,
  occurred_at timestamptz not null default now(),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Resend can retry a webhook. Keep the same event idempotent.
create unique index if not exists email_events_unique_event_idx
  on public.email_events (provider_id, event_type, occurred_at);

create index if not exists email_events_provider_id_idx
  on public.email_events (provider_id);

create index if not exists email_events_occurred_at_idx
  on public.email_events (occurred_at desc);

alter table public.email_events enable row level security;

-- Only the service-role webhook function may read or write delivery events.
revoke all on public.email_events from public;
revoke all on public.email_events from anon;
revoke all on public.email_events from authenticated;
grant all on public.email_events to service_role;

comment on table public.email_events is
  'Resend delivery events for product and auth email. Service-role only.';
