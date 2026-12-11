-- Harden the email queue entry point.
--
-- public.enqueue_email is SECURITY DEFINER and writes directly to
-- public.email_queue. Supabase's default privileges had also granted EXECUTE
-- to the anon and authenticated roles, which would let a client enqueue
-- arbitrary email jobs.
--
-- Only trusted server-side callers need this function. The existing
-- SECURITY DEFINER triggers and RPCs (welcome trigger, record_login, waitlist,
-- billing, sharing) execute as the function owner and keep working.

revoke all on function public.enqueue_email(text, text, text, jsonb) from public;
revoke all on function public.enqueue_email(text, text, text, jsonb) from anon;
revoke all on function public.enqueue_email(text, text, text, jsonb) from authenticated;
grant execute on function public.enqueue_email(text, text, text, jsonb) to service_role;
