-- Keep the shared-record payload small enough for a slow mobile connection.
--
-- The previous reader returned whole medical_records rows. A single embedded
-- HEIF image was 2.76 MB, so the RPC took tens of seconds and the shared page
-- appeared broken. Return only the fields the page uses, strip oversized
-- data: URLs, and expose a boolean instead so the UI can still show that a
-- document exists.

create or replace function public.get_shared_record(share_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  link_row public.shared_links%rowtype;
  profile_row public.patient_profiles%rowtype;
  records_json jsonb := '[]'::jsonb;
  patient_json jsonb := null;
begin
  select * into link_row
    from public.shared_links
   where token = share_token;

  if not found then
    select * into profile_row
      from public.patient_profiles
     where permanent_qr_token = share_token
     limit 1;

    if not found then
      return jsonb_build_object('status', 'not_found');
    end if;

    link_row.user_id := profile_row.user_id;
    link_row.patient_id := profile_row.id;
    link_row.token := share_token;
    link_row.is_active := true;
    link_row.expires_at := null;
    link_row.is_permanent := true;
    link_row.record_id := null;
  else
    if not link_row.is_active then
      return jsonb_build_object('status', 'revoked');
    end if;

    if link_row.expires_at is not null and link_row.expires_at <= now() then
      return jsonb_build_object('status', 'expired');
    end if;

    select * into profile_row
      from public.patient_profiles
     where user_id = link_row.user_id
     limit 1;
  end if;

  if profile_row.id is not null then
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', record_row.id,
          'title', record_row.title,
          'record_type', record_row.record_type,
          'notes', left(record_row.notes, 20000),
          'ocr_text', left(record_row.ocr_text, 20000),
          'created_at', record_row.created_at,
          'file_url',
            case
              when record_row.file_url is null then null
              when record_row.file_url like 'data:%'
                   and length(record_row.file_url) > 12000 then null
              else record_row.file_url
            end,
          'has_file', record_row.file_url is not null
            and btrim(record_row.file_url) <> ''
        )
        order by record_row.created_at desc
      ),
      '[]'::jsonb
    )
    into records_json
    from (
      select * from public.medical_records
       where patient_id = profile_row.id
         and (link_row.record_id is null or id = link_row.record_id)
    ) as record_row;

    patient_json := jsonb_build_object(
      'id', profile_row.id,
      'full_name', profile_row.full_name,
      'date_of_birth', profile_row.date_of_birth,
      'gender', profile_row.gender,
      'height', profile_row.height,
      'weight', profile_row.weight,
      'blood_group', profile_row.blood_group,
      'genotype', profile_row.genotype,
      'allergies', profile_row.allergies,
      'emergency_contacts', profile_row.emergency_contacts,
      'avatar_url',
        case
          when profile_row.avatar_url like 'data:%'
               and length(profile_row.avatar_url) > 40000 then null
          else profile_row.avatar_url
        end
    );
  end if;

  return jsonb_build_object(
    'status', 'ok',
    'link', jsonb_build_object(
      'user_id', link_row.user_id,
      'record_id', link_row.record_id,
      'expires_at', link_row.expires_at,
      'is_permanent', link_row.is_permanent
    ),
    'patient', patient_json,
    'records', records_json
  );
end;
$$;

revoke all on function public.get_shared_record(uuid) from public;
grant execute on function public.get_shared_record(uuid) to anon, authenticated;
