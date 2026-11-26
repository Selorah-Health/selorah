-- Queue a login alert email from record_login.
--
-- The in-app notification already exists. This adds an email so a new sign in
-- never goes unnoticed when the person is away from the app.
--
-- A ten-minute window keeps repeated page reloads or rapid sign-ins from
-- flooding the inbox. The message is transactional, so it is still delivered
-- when the address has opted out of product email.

create or replace function public.record_login(p_device text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
  v_email text;
  v_name text;
  v_device text := coalesce(nullif(btrim(p_device), ''), 'a new device');
  v_recent boolean := false;
begin
  v_id := public.create_self_notification(
    'security',
    'New sign in',
    'You signed in on ' || v_device || '. If this was not you, change your password.',
    '/dashboard/security',
    jsonb_build_object('event', 'login', 'device', v_device)
  );

  if v_user is null then
    return v_id;
  end if;

  select u.email,
         coalesce(
           nullif(btrim(u.raw_user_meta_data ->> 'first_name'), ''),
           split_part(coalesce(u.email, ''), '@', 1)
         )
    into v_email, v_name
    from auth.users u
   where u.id = v_user;

  if v_email is null or btrim(v_email) = '' then
    return v_id;
  end if;

  select exists (
    select 1
      from public.email_queue q
     where lower(q.to_email) = lower(v_email)
       and q.template = 'login_alert'
       and q.created_at > now() - interval '10 minutes'
  ) into v_recent;

  if not v_recent then
    perform public.enqueue_email(
      v_email,
      'login_alert',
      'New sign in to your Selorah account',
      jsonb_build_object(
        'first_name', v_name,
        'device', v_device,
        'time', now()
      )
    );
  end if;

  return v_id;
exception
  when others then
    return v_id;
end;
$$;

revoke all on function public.record_login(text) from public;
grant execute on function public.record_login(text) to authenticated;

comment on function public.record_login(text) is
  'Record a sign in for the current user, create an in-app alert, and queue a rate-limited login email.';
