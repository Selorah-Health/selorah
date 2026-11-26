-- Check referral username availability while a member edits their profile.
-- set_referral_code remains the authoritative write path; this read-only helper
-- lets the UI warn about a collision before the member taps Save.

create or replace function public.check_username_available(p_username text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_code text := lower(btrim(coalesce(p_username, '')));
begin
  if v_user is null then
    return jsonb_build_object(
      'ok', false,
      'available', false,
      'message', 'Sign in first.'
    );
  end if;

  if v_code !~ '^[a-z0-9][a-z0-9_-]{2,19}$' then
    return jsonb_build_object(
      'ok', false,
      'available', false,
      'message', 'Use 3 to 20 lowercase letters, numbers, hyphens, or underscores.'
    );
  end if;

  if exists (
    select 1
      from public.usernames
     where lower(username) = v_code
       and user_id <> v_user
  ) then
    return jsonb_build_object(
      'ok', true,
      'available', false,
      'message', 'That username is already taken.'
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'available', true,
    'message', 'That username is available.'
  );
end;
$$;

revoke all on function public.check_username_available(text) from public;
grant execute on function public.check_username_available(text) to authenticated;
