CREATE OR REPLACE FUNCTION public.af_meeting_checkin_write(p_meeting_id text, p_user_id uuid, p_received_at timestamp with time zone, p_source text DEFAULT 'home'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_now timestamptz:=clock_timestamp(); v_email text; v_name text; v_admin boolean;
  v_meeting jsonb; v_record jsonb; v_saved jsonb; v_key text;
  v_start numeric; v_duration numeric; v_grace numeric; v_at bigint; v_end numeric;
  v_link text; v_existing boolean;
begin
  if p_meeting_id !~ '^m[a-z0-9]{5,35}$' or p_meeting_id is null then
    raise exception 'Réunion invalide' using errcode='22023';
  end if;
  if p_received_at is null or p_received_at<v_now-interval '5 minutes' or p_received_at>v_now+interval '10 seconds' then
    raise exception 'Horodatage serveur invalide' using errcode='22023';
  end if;
  select lower(email),left(coalesce(raw_user_meta_data->>'full_name',email),120)
    into v_email,v_name from auth.users where id=p_user_id and email_confirmed_at is not null;
  if v_email is null then raise exception 'Session invalide' using errcode='42501'; end if;
  select exists(select 1 from public.afriflow_admins where lower(email)=v_email) into v_admin;
  if not v_admin and not exists(select 1 from public.afriflow_market_profiles
      where user_id=p_user_id and access_mode in ('collaborator','shareholder_approved')) then
    raise exception 'Cette réunion est réservée aux membres autorisés' using errcode='42501';
  end if;
  select value into v_meeting from public.afriflow_state where key='meet:'||p_meeting_id for share;
  if v_meeting is null then raise exception 'Réunion introuvable' using errcode='P0002'; end if;
  if jsonb_typeof(v_meeting->'invitees')='array' and not v_admin
     and not exists(select 1 from jsonb_array_elements_text(v_meeting->'invitees') e(email) where lower(btrim(e.email))=v_email) then
    raise exception 'Vous ne faites pas partie des personnes invitées' using errcode='42501';
  end if;
  v_start:=(v_meeting->>'start')::numeric;
  v_duration:=coalesce((v_meeting->>'dur')::numeric,60);
  v_grace:=coalesce((v_meeting->>'grace')::numeric,5);
  if v_start is null or v_duration not between 5 and 600 or v_grace not between 0 and 120 then
    raise exception 'Horaire de réunion invalide' using errcode='22023';
  end if;
  v_at:=floor(extract(epoch from p_received_at)*1000)::bigint;
  v_end:=v_start+v_duration*60000;
  if v_at<v_start-15*60000 or v_at>v_end then
    raise exception 'Le pointage ouvre 15 minutes avant le début et ferme à la fin de la réunion' using errcode='22023';
  end if;
  v_link:=nullif(btrim(v_meeting->>'link'),'');
  case coalesce(v_meeting->>'mode','teams')
    when 'teams' then
      if v_link is null then select nullif(btrim(value->>'link'),'') into v_link from public.afriflow_state where key='pub:meetcfg'; end if;
      if v_link !~ '^https://teams[.](microsoft[.]com|live[.]com|microsoft[.]us)/' then v_link:=null; end if;
    when 'meet' then
      if v_link !~ '^https://meet[.]google[.]com/[a-zA-Z0-9_-]+' then v_link:=null; end if;
    when 'zoom' then
      if v_link !~ '^https://([a-z0-9-]+[.])*zoom[.](us|com)/(j|my|wc|s)/.+' then v_link:=null; end if;
    when 'visio','audio','onsite' then v_link:='';
    else v_link:=null;
  end case;
  if v_link is null then raise exception 'Accès à la réunion invalide' using errcode='22023'; end if;
  v_key:='att:'||p_meeting_id||':'||v_email;
  v_record:=jsonb_build_object('meet',p_meeting_id,'email',v_email,'name',v_name,
    'at',v_at,'userId',p_user_id,'schemaVersion',2,'evidence','afriflow_join_request',
    'source',case when p_source in ('home','alert','desktop','android','push') then p_source else 'home' end,
    'scheduledStart',v_start,'graceMinutes',v_grace,'scheduledEnd',v_end);
  insert into public.afriflow_state as old(key,value,updated_at)
    values(v_key,v_record,p_received_at)
    on conflict(key) do update set value=excluded.value,updated_at=excluded.updated_at
      where old.value->>'schemaVersion'='2' and (old.value->>'at')::numeric>(excluded.value->>'at')::numeric
    returning value into v_saved;
  if v_saved is null then select value into v_saved from public.afriflow_state where key=v_key; end if;
  if v_saved is null then raise exception 'Pointage indisponible'; end if;
  return jsonb_build_object('ok',true,'record',v_saved,'serverNow',floor(extract(epoch from v_now)*1000),
    'meeting',jsonb_build_object('id',p_meeting_id,'title',v_meeting->>'title','start',v_start,'dur',v_duration,'grace',v_grace,'link',v_link,'mode',coalesce(v_meeting->>'mode','teams')));
end;
$function$
;

CREATE OR REPLACE FUNCTION public.af_meeting_preview(p_meeting_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare v_meeting jsonb; v_link text; v_now timestamptz:=clock_timestamp();
begin
 if auth.uid() is null or public.af_email() is null then raise exception 'Connexion requise' using errcode='42501'; end if;
 if p_meeting_id is null or p_meeting_id !~ '^m[a-z0-9]{5,35}$' then raise exception 'Réunion invalide' using errcode='22023'; end if;
 select value into v_meeting from public.afriflow_state where key='meet:'||p_meeting_id;
 if v_meeting is null then raise exception 'Cette réunion est indisponible ou votre compte n’est pas invité' using errcode='P0002'; end if;
 v_link:=nullif(btrim(v_meeting->>'link'),'');
 if v_link is null and coalesce(v_meeting->>'mode','teams')='teams' then select nullif(btrim(value->>'link'),'') into v_link from public.afriflow_state where key='pub:meetcfg'; end if;
 return jsonb_build_object('meeting',v_meeting||jsonb_build_object('link',coalesce(v_link,'')),'serverNow',floor(extract(epoch from v_now)*1000));
end;
$function$
;

-- Historical meetings without an explicit mode retain their Teams behavior.
create or replace function public.af_guard_meeting_mode() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and old.key=new.key and old.value->>'mode' is not distinct from new.value->>'mode'
     and old.value->>'link' is not distinct from new.value->>'link' then return new; end if;
  if not exists (
    select 1 from public.afriflow_state s, lateral jsonb_array_elements_text(s.value->'censeurs') c(email)
    where s.key='pub:meetcfg' and lower(btrim(c.email))=lower(public.af_email())
  ) then raise exception 'Seul le Censeur choisit le mode de réunion' using errcode='42501'; end if;
  return new;
end $$;
revoke all on function public.af_guard_meeting_mode() from public,anon,authenticated;
create trigger af_guard_meeting_mode before insert or update on public.afriflow_state
for each row when (new.key like 'meet:%') execute function public.af_guard_meeting_mode();
