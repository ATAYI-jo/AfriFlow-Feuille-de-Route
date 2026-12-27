-- Read-only snapshot for an active, checked-in invitee. Never writes attendance.
create or replace function public.af_meeting_live_presence(p_meeting_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  uid_now uuid := auth.uid();
  email_now text;
  m jsonb;
  privileged boolean;
  snapshot jsonb;
begin
  if uid_now is null or p_meeting_id is null or p_meeting_id !~ '^m[a-z0-9]{5,35}$' then
    raise exception 'Accès réservé' using errcode='42501';
  end if;
  select lower(email) into email_now from auth.users
    where id=uid_now and email_confirmed_at is not null;
  if email_now is null or email_now is distinct from public.af_email()
    or (coalesce(auth.jwt()->>'aal','') <> 'aal2' and exists(
      select 1 from auth.mfa_factors where user_id=uid_now and factor_type='totp' and status='verified'
    )) then raise exception 'Session invalide' using errcode='42501'; end if;
  if not coalesce(public.af_is_admin(),false) and not exists(
    select 1 from public.afriflow_market_profiles where user_id=uid_now
      and access_mode in ('collaborator','shareholder_approved')
  ) then raise exception 'Accès réservé' using errcode='42501'; end if;

  select value into m from public.afriflow_state where key='meet:'||p_meeting_id;
  if not coalesce(m->>'mode' in ('audio','visio') and jsonb_typeof(m->'invitees')='array'
    and (m->'invitees' ? email_now) and jsonb_array_length(m->'invitees')<=300
    and extract(epoch from now())*1000 between (m->>'start')::numeric-900000
      and (m->>'start')::numeric+(m->>'dur')::numeric*60000
    and exists(select 1 from public.afriflow_state where key='att:'||p_meeting_id||':'||email_now
      and value->>'userId'=uid_now::text and value->>'meet'=p_meeting_id),false)
  then raise exception 'Salle indisponible' using errcode='42501'; end if;

  privileged := coalesce(public.af_is_admin(),false) or coalesce(public.af_is_meeting_scheduler(),false);
  with invited as (
    select distinct d.user_id
    from public.afriflow_member_directory d
    where m->'invitees' ? lower(d.email) and d.user_id is not null
      and lower(d.email)<>'afriflow.info@gmail.com'
  ), sessions as (
    select e.user_id,e.room_sid,e.participant_sid,
      min(e.occurred_at) filter(where kind='joined') as arrival,
      min(e.occurred_at) filter(where kind='left') as departure
    from public.afriflow_meeting_media_events e
    join invited i on i.user_id=e.user_id
    where e.meeting_id=p_meeting_id and e.kind in ('joined','left')
    group by e.user_id,e.room_sid,e.participant_sid
  ), people as (
    select i.user_id, count(s.participant_sid)>0 as seen,
      max(s.arrival)>=min(s.departure) and count(s.arrival)>1 as returned,
      case when privileged or i.user_id=uid_now then
        coalesce(jsonb_agg(jsonb_build_array(
          extract(epoch from s.arrival)*1000,extract(epoch from s.departure)*1000,
          case when s.departure is null then s.participant_sid end
        ) order by coalesce(s.arrival,s.departure)) filter(where s.participant_sid is not null),'[]'::jsonb)
      end as periods
    from invited i left join sessions s on s.user_id=i.user_id group by i.user_id
  )
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'identity',user_id,'seen',seen,'returned',coalesce(returned,false),'periods',periods
  ))),'[]'::jsonb) into snapshot from people;
  return snapshot;
end;
$$;
revoke all on function public.af_meeting_live_presence(text) from public,anon;
grant execute on function public.af_meeting_live_presence(text) to authenticated;
