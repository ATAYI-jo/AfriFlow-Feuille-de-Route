-- Separate, minimal media-presence log: never changes official pointage.
create table if not exists public.afriflow_meeting_media_events (
  event_id text primary key check (char_length(event_id) between 1 and 120),
  meeting_id text not null check (meeting_id ~ '^m[a-z0-9]{5,35}$'),
  room_sid text not null check (char_length(room_sid) between 1 and 120),
  participant_sid text not null check (char_length(participant_sid) between 1 and 120),
  user_id uuid not null,
  kind text not null check (kind in ('joined','left','aborted')),
  occurred_at timestamptz not null,
  received_at timestamptz not null default now()
);
create index if not exists afriflow_media_events_meeting_time
  on public.afriflow_meeting_media_events(meeting_id,occurred_at,event_id);
alter table public.afriflow_meeting_media_events enable row level security;
revoke all on public.afriflow_meeting_media_events from public, anon, authenticated;
grant select,insert on public.afriflow_meeting_media_events to service_role;

create or replace function public.af_meeting_media_history(
  p_meeting_id text, p_offset integer default 0, p_limit integer default 250
) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare
  v_uid uuid:=auth.uid();
  v_email text;
  v_meeting jsonb;
  v_rows jsonb;
  v_has_more boolean;
begin
  if v_uid is null or p_meeting_id is null or p_meeting_id !~ '^m[a-z0-9]{5,35}$'
     or p_offset is null or p_offset not between 0 and 10000
     or p_limit is null or p_limit not between 1 and 500 then
    raise exception 'Accès ou requête invalide' using errcode='42501';
  end if;
  select lower(email) into v_email
  from auth.users where id=v_uid and email_confirmed_at is not null;
  if v_email is null or v_email is distinct from public.af_email() then
    raise exception 'Accès réservé' using errcode='42501';
  end if;
  if coalesce(auth.jwt()->>'aal','')<>'aal2' and exists(
    select 1 from auth.mfa_factors where user_id=v_uid and status='verified' and factor_type='totp'
  ) then raise exception 'Double authentification requise' using errcode='42501';end if;
  if not public.af_is_admin() and not (
    public.af_is_meeting_scheduler() and exists(
      select 1 from public.afriflow_market_profiles where user_id=v_uid and access_mode in ('collaborator','shareholder_approved')
    )
  ) then raise exception 'Historique réservé à l’administration et aux censeurs autorisés' using errcode='42501';end if;
  select value into v_meeting from public.afriflow_state where key='meet:'||p_meeting_id;
  if v_meeting is null or v_meeting->>'mode' not in ('visio','audio') then
    raise exception 'Réunion AfriMeet indisponible' using errcode='P0002';
  end if;
  with selected as (
    select e.event_id,e.room_sid,e.participant_sid,e.user_id,e.kind,e.occurred_at,
      left(coalesce(nullif(btrim(d.display_name),''),
           nullif(btrim(concat_ws(' ',d.first_name,d.last_name)),''),
           nullif(u.raw_user_meta_data->>'full_name',''),'Membre'),100) as display_name
    from public.afriflow_meeting_media_events e
    join auth.users u on u.id=e.user_id and lower(u.email)<>'afriflow.info@gmail.com'
    left join public.afriflow_member_directory d on d.user_id=e.user_id
    where e.meeting_id=p_meeting_id
    order by e.occurred_at,e.event_id offset p_offset limit p_limit+1
  ), bounded as (
    select * from selected order by occurred_at,event_id limit p_limit
  )
  select coalesce((select jsonb_agg(to_jsonb(b) order by b.occurred_at,b.event_id) from bounded b),'[]'::jsonb),
    (select count(*)>p_limit from selected)
  into v_rows,v_has_more;
  return jsonb_build_object('rows',v_rows,'hasMore',v_has_more);
end;
$$;
revoke all on function public.af_meeting_media_history(text,integer,integer) from public, anon;
grant execute on function public.af_meeting_media_history(text,integer,integer) to authenticated;
