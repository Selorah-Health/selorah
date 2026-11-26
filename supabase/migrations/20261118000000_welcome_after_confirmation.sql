-- Send the welcome email only after a user has confirmed their address.
--
-- The previous trigger fired on auth.users insert, which meant a new signup
-- received "Welcome to Selorah" before they had confirmed their email. The
-- confirmation email itself is sent by the auth-email-hook Send Email Hook.
-- This migration moves the welcome email to the confirmation transition and
-- still supports users created already-confirmed by an administrator.

create or replace function public.enqueue_welcome_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  if new.email is null or btrim(new.email) = '' then
    return new;
  end if;

  if new.email_confirmed_at is null then
    return new;
  end if;

  v_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'first_name'), ''),
    split_part(coalesce(new.email, ''), '@', 1)
  );

  perform public.enqueue_email(
    new.email,
    'welcome',
    'Welcome to Selorah',
    jsonb_build_object('first_name', v_name)
  );

  return new;
exception
  when others then
    return new;
end;
$$;

drop trigger if exists on_auth_user_created_welcome on auth.users;
drop trigger if exists on_auth_user_confirmed_welcome on auth.users;

-- Admin-created or OAuth users can arrive already confirmed.
create trigger on_auth_user_created_welcome
  after insert on auth.users
  for each row
  when (new.email_confirmed_at is not null)
  execute function public.enqueue_welcome_email();

-- Normal email signup: the confirmation endpoint sets email_confirmed_at.
create trigger on_auth_user_confirmed_welcome
  after update of email_confirmed_at on auth.users
  for each row
  when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function public.enqueue_welcome_email();
