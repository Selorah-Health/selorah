-- An unsubscribe choice is about product and marketing email. It must never
-- suppress a receipt, a payment update, or a security alert.
--
-- Keep this list in sync with ESSENTIAL_TEMPLATES in
-- supabase/functions/send-email/index.ts.

create or replace function public.suppress_queued_email(p_email text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.email_queue
  set status = 'suppressed', error = 'Unsubscribed'
  where status = 'queued'
    and lower(to_email) = lower(coalesce(p_email, ''))
    and template not in (
      'payment_receipt',
      'withdrawal_paid',
      'security_alert',
      'login_alert',
      'upgrade'
    );
$$;

revoke all on function public.suppress_queued_email(text) from public;
grant execute on function public.suppress_queued_email(text) to service_role;

comment on function public.suppress_queued_email(text) is
  'Suppress queued marketing and product email only. Security and billing email is always delivered.';
