begin;
-- Disabled until explicit activation after frontend + function smoke tests.
create table public.afrimail_notification_settings (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false
);
insert into public.afrimail_notification_settings(singleton,enabled) values(true,false);
alter table public.afrimail_notification_settings enable row level security;
revoke all on public.afrimail_notification_settings from public,anon,authenticated;
grant select,update on public.afrimail_notification_settings to service_role;
create table public.afrimail_notification_claims (
 message_key text primary key,
 sender_id uuid not null,
 fingerprint text not null,
 state text not null default 'pending' check(state in ('pending','claimed','sent','unknown','rejected','fallback')),
 created_at timestamptz not null default now(),
 settled_at timestamptz
);
alter table public.afrimail_notification_claims enable row level security;
revoke all on public.afrimail_notification_claims from public,anon,authenticated;
grant select,update on public.afrimail_notification_claims to service_role;

-- Bind only stable values in the exact manual message; recipient's read flag can later change.
create function afriflow_private.mail_notice_fingerprint(v jsonb)
returns text language sql immutable set search_path='' as $$
 select encode(sha256(convert_to(jsonb_build_object('from',v->'from','to',v->'to','subject',v->'subject','body',v->'body','ts',v->'ts','att',v->'att','nf',v->'nf','urgent',v->'urgent','manual',v->'notification_route')::text,'UTF8')),'hex')
$$;
revoke all on function afriflow_private.mail_notice_fingerprint(jsonb) from public,anon,authenticated;
create function afriflow_private.capture_mail_notice()
returns trigger language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); addr text; recipient text:=lower(btrim(coalesce(new.value->>'to',''))); prefix text:='msg:'||recipient||':';
begin
 if new.value->>'notification_route' is distinct from 'professional'
 or uid is null or auth.role() is distinct from 'authenticated'
 or new.value ? 'quoteKey' or new.value ? 'orderId'
 or recipient !~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+$'
 or not starts_with(new.key,prefix)
 or substring(new.key from length(prefix)+1) !~ '^[0-9]{10,17}:[a-z0-9]{1,16}$'
 or not exists(select 1 from public.afrimail_notification_settings where singleton and enabled) then return new; end if;
 select lower(btrim(u.email)) into addr from auth.users u where u.id=uid and u.email_confirmed_at is not null and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now());
 if addr is null or addr='afriflow.info@gmail.com' or addr is distinct from new.value->>'from' then return new;end if;
 -- Keep the same MFA guarantee as afrimail.user(). Never infer authorization from a client field.
 if exists(select 1 from auth.mfa_factors f where f.user_id=uid and f.status='verified') and auth.jwt()->>'aal' is distinct from 'aal2' then return new;end if;
 insert into public.afrimail_notification_claims(message_key,sender_id,fingerprint)
 values(new.key,uid,afriflow_private.mail_notice_fingerprint(new.value)) on conflict do nothing;
 return new;
exception when others then
 -- Notification proof failures must not roll back an otherwise successful internal send.
 raise warning 'AfriMail notification proof unavailable';
 return new;
end $$;
revoke all on function afriflow_private.capture_mail_notice() from public,anon,authenticated;
create trigger afrimail_capture_manual_notice after insert on public.afriflow_state for each row
when (new.key like 'msg:%' and new.value->>'notification_route'='professional')
execute function afriflow_private.capture_mail_notice();

create function public.af_claim_mail_notice(p_key text,p_value jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare found_owner uuid; existing record;
begin
 if not exists(select 1 from public.afrimail_notification_settings where singleton and enabled) then return jsonb_build_object('status','disabled');end if;
 update public.afrimail_notification_claims set state='claimed'
 where message_key=p_key and state='pending' and fingerprint=afriflow_private.mail_notice_fingerprint(p_value)
 and created_at>=now()-interval '10 minutes' returning sender_id into found_owner;
 if found_owner is not null then return jsonb_build_object('status','claimed','owner',found_owner);end if;
 select state,fingerprint into existing from public.afrimail_notification_claims where message_key=p_key;
 if existing.state is not null and existing.fingerprint=afriflow_private.mail_notice_fingerprint(p_value) then return jsonb_build_object('status','already_handled');end if;
 return jsonb_build_object('status','unverified');
end $$;
revoke all on function public.af_claim_mail_notice(text,jsonb) from public,anon,authenticated;
grant execute on function public.af_claim_mail_notice(text,jsonb) to service_role;
commit;
