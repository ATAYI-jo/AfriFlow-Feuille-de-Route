-- Draft: no production changes; financial impact is preview-only.
create schema if not exists afri_governance;
revoke all on schema afri_governance from public, anon, authenticated;
create table afri_governance.rules (
  id uuid primary key default gen_random_uuid(),
  effective_at timestamptz not null default clock_timestamp(),
  absence_bps integer not null check(absence_bps between 0 and 10000),
  manual_bps integer not null check(manual_bps between 0 and 10000),
  cap_bps integer not null check(cap_bps between 0 and 10000),
  justification_hours integer not null check(justification_hours between 24 and 720),
  reason text not null check(length(btrim(reason))>=10),
  actor_id uuid not null references auth.users(id)
);
create table afri_governance.sanctions (
  id uuid primary key,
  owner_id uuid not null references auth.users(id),
  created_at timestamptz not null default clock_timestamp(),
  rule_id uuid not null references afri_governance.rules(id),
  bps integer not null check(bps between 0 and 10000),
  reason text not null check(length(btrim(reason)) between 10 and 2000),
  actor_id uuid not null references auth.users(id)
);
create table afri_governance.reversals (
  sanction_id uuid primary key references afri_governance.sanctions(id),
  reason text not null check(length(btrim(reason)) between 10 and 2000),
  actor_id uuid not null references auth.users(id),
  created_at timestamptz not null default clock_timestamp()
);
create table afri_governance.installments (
  owner_id uuid not null references auth.users(id),
  installment_no integer not null check(installment_no between 1 and 200),
  due_date date not null,
  amount_xof bigint not null check(amount_xof>0),
  paid_xof bigint not null default 0 check(paid_xof between 0 and amount_xof),
  payment_reference text,
  primary key(owner_id,installment_no),
  check(paid_xof=0 or length(btrim(coalesce(payment_reference,'')))>=3)
);
create table afri_governance.audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null references auth.users(id),
  actor_id uuid not null references auth.users(id),
  changed_at timestamptz not null default clock_timestamp(),
  old_value jsonb, new_value jsonb not null
);
alter table afri_governance.rules enable row level security;
alter table afri_governance.sanctions enable row level security;
alter table afri_governance.reversals enable row level security;
alter table afri_governance.installments enable row level security;
alter table afri_governance.audit enable row level security;
revoke all on all tables in schema afri_governance from public,anon,authenticated,service_role;

create function afri_governance.active_member(p_owner uuid)
returns boolean language sql stable set search_path='' as $$
 select exists (select 1 from public.afriflow_market_profiles p join auth.users u on u.id=p.user_id
  where p.user_id=p_owner and p.access_mode='shareholder_approved'
  and u.email_confirmed_at is not null and u.deleted_at is null
  and (u.banned_until is null or u.banned_until<=now()))
$$;

-- Use the frozen invitee roster and server evidence. Missing pointage by
-- itself is only a provisional candidate, never a definitive absence.
create function afri_governance.absence_preview(p_owner uuid,p_from date,p_to date)
returns jsonb language sql stable set search_path='' as $$
 with member as (select lower(email) as email from auth.users where id=p_owner),
 meetings as (
 select s.value as m, substring(s.key from 6) as mid, u.email,
 to_timestamp((s.value->>'start')::numeric/1000) as started
 from public.afriflow_state s cross join member u
 where s.key like 'meet:m%' and jsonb_typeof(s.value->'invitees')='array'
 and (s.value->'invitees') @> jsonb_build_array(u.email)
 and (s.value->>'start') ~ '^[0-9]{10,15}$'
 and coalesce(s.value->>'dur','') ~ '^[0-9]{1,3}$'
 ), eligible as (
 select m.*, r.id as rule_id,r.absence_bps,r.cap_bps,
  m.started+make_interval(mins=>(m.m->>'dur')::int,hours=>r.justification_hours) as cutoff
 from meetings m
 cross join lateral (select * from afri_governance.rules r
 where r.effective_at<=m.started order by r.effective_at desc,r.id desc limit 1) r
 where m.started>=(p_from::timestamp at time zone 'UTC')
 and m.started<((p_to+1)::timestamp at time zone 'UTC')
 ), assessed as (
 select e.*, case
 when now()<e.cutoff then 'justification_open'
 when exists(select 1 from public.afriflow_state s where s.key='att:perm-'||e.mid||':'||e.email) then 'excused'
 when exists(select 1 from public.afriflow_state s where s.key='att:j-'||e.mid||':'||e.email)
 and not exists(select 1 from public.afriflow_state s where s.key='att:jd-'||e.mid||':'||e.email and s.value->>'ok'='false'
 and case when s.value->>'at' ~ '^[0-9]{10,15}$' then (s.value->>'at')::numeric end >= (select case when j.value->>'at' ~ '^[0-9]{10,15}$' then (j.value->>'at')::numeric end from public.afriflow_state j where j.key='att:j-'||e.mid||':'||e.email)) then 'justification_received'
 when exists(select 1 from public.afriflow_attendance_events a where a.meeting_id=e.mid and a.member_email=e.email and a.kind='request'
 and not exists(select 1 from public.afriflow_attendance_events d where d.request_id=a.id and d.kind='decision')) then 'under_review'
 when (select a.outcome from public.afriflow_attendance_events a where a.meeting_id=e.mid and a.member_email=e.email
 and a.kind='decision' and a.outcome in ('on_time','late','excused','absent') order by a.created_at desc,a.id desc limit 1)='absent' then 'confirmed_absence'
 when exists(select 1 from public.afriflow_attendance_events a where a.meeting_id=e.mid and a.member_email=e.email and a.kind='decision' and a.outcome in ('on_time','late','excused')) then 'verified'
 when exists(select 1 from public.afriflow_meeting_media_events a where a.meeting_id=e.mid and a.user_id=p_owner and a.kind='joined') then 'present'
 when exists(select 1 from public.afriflow_state s where s.key='att:'||e.mid||':'||e.email) then 'pointage_received'
 else 'unverified_absence' end as status
 from eligible e
 )
 select coalesce(jsonb_agg(jsonb_build_object('meeting_id',mid,'title',left(m->>'title',100),'start',started,'status',status,
 'basis_points',case when status in ('confirmed_absence','unverified_absence') then absence_bps else 0 end,
 'confirmed',status='confirmed_absence','rule_id',rule_id,'cap_bps',cap_bps) order by started),'[]'::jsonb) from assessed;
$$;
-- All writes are locked behind existing server-side admin/censor authorization.
-- No RPC updates or subtracts any dividend, and no existing payment is inferred.
create function public.af_shareholder_governance(p_action text,p_payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 uid uuid:=auth.uid(); target uuid; adm boolean; reviewer boolean; rule afri_governance.rules;
 start_date date; end_date date; result jsonb; old_data jsonb; entry jsonb; share_row public.afriflow_private_participation;
 rev text; current_rev text; audit_revision bigint; sum_due bigint; sum_other_shares bigint; sum_other_capital bigint;
begin
 if uid is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(
  select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null and u.deleted_at is null
  and (u.banned_until is null or u.banned_until<=now()) and lower(u.email)=public.af_email()
 ) then raise insufficient_privilege; end if;
 adm:=public.af_is_admin() is true;
 reviewer:=adm or (public.af_is_meeting_scheduler() is true and exists(
 select 1 from public.afriflow_market_profiles where user_id=uid and access_mode in ('collaborator','shareholder_approved')));
 if reviewer and exists(select 1 from auth.mfa_factors where user_id=uid and factor_type='totp' and status='verified')
 and coalesce(auth.jwt()->>'aal','')<>'aal2' then raise insufficient_privilege; end if;
 if not (adm or reviewer or afri_governance.active_member(uid)) then raise insufficient_privilege; end if;
 select * into rule from afri_governance.rules order by effective_at desc,id desc limit 1;
 if p_action='members' then
  if not reviewer then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'name',coalesce(nullif(d.display_name,''),nullif(trim(concat_ws(' ',d.first_name,d.last_name)),''),'Membre '||left(u.id::text,8))) order by d.display_name,u.id),'[]'::jsonb)
  into result from auth.users u left join public.afriflow_member_directory d on d.user_id=u.id where afri_governance.active_member(u.id);
  return jsonb_build_object('members',result,'admin',adm,'rule',to_jsonb(rule));
 end if;
 if p_action='configure' then
  if not adm then raise insufficient_privilege; end if;
  insert into afri_governance.rules(absence_bps,manual_bps,cap_bps,justification_hours,reason,actor_id)
  values((p_payload->>'absence_bps')::int,(p_payload->>'manual_bps')::int,(p_payload->>'cap_bps')::int,
  (p_payload->>'justification_hours')::int,p_payload->>'reason',uid) returning * into rule;
  return to_jsonb(rule);
 end if;
 target:=case when p_action='self' then uid else (p_payload->>'owner_id')::uuid end;
 if not (afri_governance.active_member(target) or (adm and target=uid and p_action='self')) then raise insufficient_privilege; end if;
 if p_action in ('self','member','review') then
  if p_action='member' and not adm or p_action='review' and not reviewer then raise insufficient_privilege; end if;
  start_date:=coalesce((p_payload->>'from')::date,date_trunc('year',now() at time zone 'UTC')::date);
  end_date:=coalesce((p_payload->>'to')::date,(now() at time zone 'UTC')::date);
  if end_date<start_date or end_date-start_date>366 then raise exception 'Période invalide';end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'reason',s.reason,'created_at',s.created_at,'basis_points',s.bps,
    'reversed',r.sanction_id is not null,'reversal_reason',r.reason,'cap_bps',rules.cap_bps) order by s.created_at),'[]'::jsonb)
  into result from afri_governance.sanctions s join afri_governance.rules rules on rules.id=s.rule_id
  left join afri_governance.reversals r on r.sanction_id=s.id where s.owner_id=target and (s.created_at at time zone 'UTC')::date between start_date and end_date;
  return jsonb_build_object('rule',to_jsonb(rule)-'actor_id','sanctions',result,
  'absences',afri_governance.absence_preview(target,start_date,end_date),
  'audit_revision',case when p_action='member' then (select max(a.id) from afri_governance.audit a where a.owner_id=target) else null end,
  'participation',case when p_action='review' then null else (select to_jsonb(p) from public.afriflow_private_participation p where p.owner_id=target) end,
  'installments',case when p_action='review' then '[]'::jsonb else (select coalesce(jsonb_agg(to_jsonb(i)-'owner_id' order by installment_no),'[]'::jsonb) from afri_governance.installments i where i.owner_id=target) end);
 end if;
 if p_action='sanction' then
  if not reviewer or target=uid or rule.id is null then raise insufficient_privilege;end if;
  insert into afri_governance.sanctions(id,owner_id,rule_id,bps,reason,actor_id)
  values((p_payload->>'id')::uuid,target,rule.id,rule.manual_bps,p_payload->>'reason',uid) on conflict(id) do nothing;
  return jsonb_build_object('ok',true,'preview_only',true);
 end if;
 if p_action='reverse' then
  if not adm then raise insufficient_privilege;end if;
  insert into afri_governance.reversals(sanction_id,reason,actor_id)
  select s.id,p_payload->>'reason',uid from afri_governance.sanctions s where s.id=(p_payload->>'id')::uuid and s.owner_id=target
  on conflict(sanction_id) do nothing;
  return jsonb_build_object('ok',true);
 end if;
 if p_action='save_finance' then
  if not adm or p_payload->>'confirm' is distinct from 'verified_registry' then raise insufficient_privilege; end if;
  -- Serialize verified registry changes and use optimistic revision controls.
  perform pg_advisory_xact_lock(612311751);
  select * into share_row from public.afriflow_private_participation where owner_id=target for update;
  current_rev:=share_row.source_revision;
  select max(id) into audit_revision from afri_governance.audit where owner_id=target;
  if audit_revision is distinct from nullif(p_payload->>'audit_revision','')::bigint then raise exception 'Données modifiées, actualisez';end if;
  if current_rev is distinct from nullif(p_payload->>'previous_revision','') then raise exception 'Données modifiées, actualisez';end if;
  old_data:=jsonb_build_object('participation',to_jsonb(share_row),'installments',(select coalesce(jsonb_agg(to_jsonb(i)),'[]'::jsonb) from afri_governance.installments i where owner_id=target));
  rev:=nullif(btrim(p_payload->>'source_revision'),'');
  if rev is null or length(rev)>200 or jsonb_typeof(p_payload->'installments') is distinct from 'array' or jsonb_array_length(p_payload->'installments')>200 then raise exception 'Source ou tranches invalides';end if;
  if exists(select 1 from public.afriflow_private_participation where owner_id<>target and
  (total_shares<>(p_payload->>'total_shares')::int or total_capital_xof<>(p_payload->>'total_capital_xof')::bigint)) then
   raise exception 'Le capital global doit être réconcilié avant modification';
  end if;
  select coalesce(sum(shares),0),coalesce(sum(subscription_xof),0) into sum_other_shares,sum_other_capital from public.afriflow_private_participation where owner_id<>target;
  if sum_other_shares+(p_payload->>'shares')::int>(p_payload->>'total_shares')::int
  or sum_other_capital+(p_payload->>'subscription_xof')::bigint>(p_payload->>'total_capital_xof')::bigint then raise exception 'Capital dépassé';end if;
  insert into public.afriflow_private_participation(owner_id,shares,subscription_xof,total_shares,total_capital_xof,source_date,source_revision)
  values(target,(p_payload->>'shares')::int,(p_payload->>'subscription_xof')::bigint,(p_payload->>'total_shares')::int,
  (p_payload->>'total_capital_xof')::bigint,(p_payload->>'source_date')::date,rev)
  on conflict(owner_id) do update set shares=excluded.shares,subscription_xof=excluded.subscription_xof,
  total_shares=excluded.total_shares,total_capital_xof=excluded.total_capital_xof,source_date=excluded.source_date,source_revision=excluded.source_revision;
  delete from afri_governance.installments where owner_id=target;
  for entry in select value from jsonb_array_elements(p_payload->'installments') loop
   insert into afri_governance.installments(owner_id,installment_no,due_date,amount_xof,paid_xof,payment_reference)
   values(target,(entry->>'installment_no')::int,(entry->>'due_date')::date,(entry->>'amount_xof')::bigint,(entry->>'paid_xof')::bigint,nullif(btrim(entry->>'payment_reference'),''));
  end loop;
  select coalesce(sum(amount_xof),0) into sum_due from afri_governance.installments where owner_id=target;
  if sum_due>(p_payload->>'subscription_xof')::bigint then raise exception 'Les tranches dépassent la souscription';end if;
  insert into afri_governance.audit(owner_id,actor_id,old_value,new_value)
  values(target,uid,old_data,jsonb_build_object('participation',(select to_jsonb(p) from public.afriflow_private_participation p where owner_id=target),
  'installments',(select coalesce(jsonb_agg(to_jsonb(i)),'[]'::jsonb) from afri_governance.installments i where owner_id=target)));
  return jsonb_build_object('ok',true);
 end if;
 raise exception 'Action inconnue';
end;
$$;
revoke all on function public.af_shareholder_governance(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.af_shareholder_governance(text,jsonb) to authenticated;
revoke all on all functions in schema afri_governance from public,anon,authenticated,service_role;
