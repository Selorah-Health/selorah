-- Queue product email for payment receipts, paid withdrawals, referral
-- rewards, and password/email security changes.
--
-- Every trigger is best effort. A mail failure must never block the payment,
-- payout, referral, or auth change that caused it.

-- ---------------------------------------------------------------------------
-- Payment receipt
-- ---------------------------------------------------------------------------
create or replace function public.enqueue_payment_receipt_email()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
  v_name text;
begin
  if new.status is distinct from 'paid' then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status is not distinct from 'paid' then
    return new;
  end if;

  select coalesce(
           nullif(btrim(u.email), ''),
           nullif(btrim(au.email), '')
         )
    into v_email
    from auth.users au
    left join public.users u on u.id = au.id
   where au.id = new.user_id;

  if v_email is null or btrim(v_email) = '' then
    return new;
  end if;

  select coalesce(
           nullif(btrim(au.raw_user_meta_data ->> 'first_name'), ''),
           split_part(coalesce(au.email, ''), '@', 1)
         )
    into v_name
    from auth.users au
   where au.id = new.user_id;

  perform public.enqueue_email(
    v_email,
    'payment_receipt',
    'Your Selorah payment receipt',
    jsonb_build_object(
      'first_name', coalesce(v_name, 'there'),
      'amount', '₦' || to_char(new.amount / 100.0, 'FM999,999,999.00'),
      'reference', new.reference,
      'time', coalesce(new.created_at, now())
    )
  );

  return new;
exception
  when others then
    return new;
end;
$$;

revoke all on function public.enqueue_payment_receipt_email() from public;

drop trigger if exists on_payment_paid_email on public.payments;
create trigger on_payment_paid_email
  after insert or update of status on public.payments
  for each row
  when (new.status = 'paid')
  execute function public.enqueue_payment_receipt_email();

-- ---------------------------------------------------------------------------
-- Withdrawal paid
-- ---------------------------------------------------------------------------
create or replace function public.enqueue_withdrawal_paid_email()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
  v_name text;
begin
  if new.status is distinct from 'paid' then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status is not distinct from 'paid' then
    return new;
  end if;

  select coalesce(
           nullif(btrim(u.email), ''),
           nullif(btrim(au.email), '')
         ),
         coalesce(
           nullif(btrim(pp.full_name), ''),
           nullif(btrim(au.raw_user_meta_data ->> 'first_name'), ''),
           split_part(coalesce(au.email, ''), '@', 1)
         )
    into v_email, v_name
    from public.patient_profiles pp
    join auth.users au on au.id = pp.user_id
    left join public.users u on u.id = pp.user_id
   where pp.id = new.patient_id;

  if v_email is null or btrim(v_email) = '' then
    return new;
  end if;

  perform public.enqueue_email(
    v_email,
    'withdrawal_paid',
    'Your Selorah withdrawal has been paid',
    jsonb_build_object(
      'first_name', coalesce(v_name, 'there'),
      'amount', '₦' || to_char(new.amount_local, 'FM999,999,999.00'),
      'bank', coalesce(new.bank_name, 'Saved bank account'),
      'reference', coalesce(new.reference, ''),
      'time', coalesce(new.processed_at, now())
    )
  );

  return new;
exception
  when others then
    return new;
end;
$$;

revoke all on function public.enqueue_withdrawal_paid_email() from public;

drop trigger if exists on_withdrawal_paid_email on public.withdrawals;
create trigger on_withdrawal_paid_email
  after update of status on public.withdrawals
  for each row
  when (new.status = 'paid')
  execute function public.enqueue_withdrawal_paid_email();

-- ---------------------------------------------------------------------------
-- Referral reward
-- ---------------------------------------------------------------------------
create or replace function public.enqueue_referral_reward_email()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
  v_name text;
begin
  if new.status is distinct from 'rewarded' then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status is not distinct from 'rewarded' then
    return new;
  end if;

  select coalesce(
           nullif(btrim(u.email), ''),
           nullif(btrim(au.email), '')
         ),
         coalesce(
           nullif(btrim(au.raw_user_meta_data ->> 'first_name'), ''),
           split_part(coalesce(au.email, ''), '@', 1)
         )
    into v_email, v_name
    from auth.users au
    left join public.users u on u.id = au.id
   where au.id = new.referrer_id;

  if v_email is null or btrim(v_email) = '' then
    return new;
  end if;

  perform public.enqueue_email(
    v_email,
    'referral_reward',
    'You earned a Selorah referral reward',
    jsonb_build_object(
      'first_name', coalesce(v_name, 'there'),
      'referral_code', coalesce(new.code, ''),
      'time', coalesce(new.rewarded_at, now())
    )
  );

  return new;
exception
  when others then
    return new;
end;
$$;

revoke all on function public.enqueue_referral_reward_email() from public;

drop trigger if exists on_referral_rewarded_email on public.referrals;
create trigger on_referral_rewarded_email
  after insert or update of status on public.referrals
  for each row
  when (new.status = 'rewarded')
  execute function public.enqueue_referral_reward_email();

-- ---------------------------------------------------------------------------
-- Password changed
-- ---------------------------------------------------------------------------
create or replace function public.enqueue_password_changed_email()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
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
    'password_reset_success',
    'Your Selorah password was changed',
    jsonb_build_object(
      'first_name', v_name,
      'time', now()
    )
  );

  return new;
exception
  when others then
    return new;
end;
$$;

revoke all on function public.enqueue_password_changed_email() from public;

drop trigger if exists on_auth_password_changed_email on auth.users;
create trigger on_auth_password_changed_email
  after update of encrypted_password on auth.users
  for each row
  when (old.encrypted_password is distinct from new.encrypted_password)
  execute function public.enqueue_password_changed_email();

-- ---------------------------------------------------------------------------
-- Email address changed
-- ---------------------------------------------------------------------------
create or replace function public.enqueue_email_changed_email()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name text;
begin
  if new.email is null or btrim(new.email) = '' then
    return new;
  end if;

  if new.email is not distinct from old.email then
    return new;
  end if;

  v_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'first_name'), ''),
    split_part(coalesce(new.email, ''), '@', 1)
  );

  perform public.enqueue_email(
    new.email,
    'security_alert',
    'Your Selorah email address was changed',
    jsonb_build_object(
      'first_name', v_name,
      'event', 'Email address changed',
      'time', now()
    )
  );

  return new;
exception
  when others then
    return new;
end;
$$;

revoke all on function public.enqueue_email_changed_email() from public;

drop trigger if exists on_auth_email_changed_email on auth.users;
create trigger on_auth_email_changed_email
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.enqueue_email_changed_email();
