begin;
create table if not exists public.afrimail_provision_claims(
 owner_id uuid primary key references public.af_professional_mail_requests(owner_id) on delete restrict,
 claim_id uuid unique not null default gen_random_uuid(),
 prefix text not null,
 destination text not null,
 member_confirmed_at timestamptz not null,
 tenant_key text not null,
 status text not null check(status in ('claimed','contact_created','blocked','retryable','unknown','verified')),
 open_id text,
 failure_code text,
 claimed_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check (status not in ('contact_created','verified') or open_id is not null)
);
create unique index afrimail_provision_live_prefix on public.afrimail_provision_claims(prefix) where status<>'retryable';
alter table public.afrimail_provision_claims enable row level security;
revoke all on public.afrimail_provision_claims from public,anon,authenticated;
grant select on public.afrimail_provision_claims to service_role;
-- Central server-only eligibility: no service caller can override membership.
create function public.afrimail_provision_eligible(p_owner uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.users u
 left join public.afriflow_market_profiles p on p.user_id=u.id
 where u.id=p_owner and u.email_confirmed_at is not null and u.email is not null
 and lower(u.email)<>'afriflow.info@gmail.com' and lower(u.email) not like '%@afriflow.cc.cd'
 and u.deleted_at is null and not coalesce(u.is_anonymous,false)
 and (u.banned_until is null or u.banned_until<=now())
 and (p.access_mode in ('shareholder_approved','collaborator') or exists(
 select 1 from public.afriflow_admins d where lower(btrim(d.email))=lower(btrim(u.email)))));
$$;
-- Freeze the identity fields for ongoing/uncertain operations. The request's
-- unrelated administrative function-validation fields remain editable.
create function public.afrimail_lock_claimed_request()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.afrimail_provision_claims c where c.owner_id=old.owner_id and c.status<>'retryable') then
  if tg_op='DELETE' then raise exception 'professional request locked for provisioning' using errcode='23514';end if;
  if new.prefix is distinct from old.prefix or new.destination is distinct from old.destination or
  new.member_confirmed_at is distinct from old.member_confirmed_at
  then raise exception 'professional request locked for provisioning' using errcode='23514';end if;
 end if;
 if tg_op='DELETE' then return old;end if;
 return new;
end $$;
create trigger afrimail_lock_claimed_request before update or delete on public.af_professional_mail_requests
 for each row execute function public.afrimail_lock_claimed_request();

create function public.afrimail_claim_provision(p_owner uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.af_professional_mail_requests; c public.afrimail_provision_claims; auth_email text; member_name text; tk text; tenant_count int; pilot_open text;
begin
 -- Serialize contact writes. A crash leaves a durable claim for reconciliation.
 perform pg_catalog.pg_advisory_xact_lock(615745170::bigint);
 select * into r from public.af_professional_mail_requests where owner_id=p_owner for update;
 if not found or r.status<>'pending' or r.member_confirmed_at is null or not public.afrimail_provision_eligible(p_owner) then return null;end if;
 if exists(select 1 from public.afrimail_provision_claims where (owner_id=p_owner and status<>'retryable') or status='claimed') then return null;end if;
 if exists(select 1 from public.afrimail_accounts where owner_id=p_owner or lower(mailbox)=r.prefix||'@afriflow.cc.cd') then return null;end if;
 select lower(btrim(u.email)),btrim(concat_ws(' ',p.first_name,p.last_name)) into auth_email,member_name
 from auth.users u left join public.afriflow_profiles p on p.user_id=u.id where u.id=p_owner;
 if auth_email is distinct from lower(btrim(r.destination)) or member_name is null or length(member_name) not between 1 and 64 then return null;end if;
 select count(distinct tenant_key),min(tenant_key) into tenant_count,tk from public.afrimail_accounts where enabled and open_id is not null and tenant_key is not null;
 if tenant_count<>1 then return null;end if;
 select open_id into pilot_open from public.afrimail_accounts where enabled and tenant_key=tk and open_id is not null order by pilot_admin desc limit 1;
 if pilot_open is null then return null;end if;
 insert into public.afrimail_provision_claims(owner_id,prefix,destination,member_confirmed_at,tenant_key,status)
 values(p_owner,r.prefix,auth_email,r.member_confirmed_at,tk,'claimed')
 on conflict(owner_id) do update set claim_id=gen_random_uuid(),prefix=excluded.prefix,destination=excluded.destination,
 member_confirmed_at=excluded.member_confirmed_at,tenant_key=excluded.tenant_key,status='claimed',open_id=null,failure_code=null,claimed_at=now(),updated_at=now()
 where afrimail_provision_claims.status='retryable' returning * into c;
 if c.claim_id is null then return null;end if;
 return jsonb_build_object('owner_id',p_owner,'claim_id',c.claim_id,'prefix',r.prefix,'destination',auth_email,
 'auth_email',auth_email,'name',member_name,'member_confirmed_at',r.member_confirmed_at,'status','pending',
 'eligible',true,'auth_email_verified',true,'mapping_exists',false,'tenant_key',tk,'pilot_open_id',pilot_open);
end $$;

create function public.afrimail_provision_result(p_owner uuid,p_claim uuid,p_status text,p_open_id text default null,p_failure text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare c public.afrimail_provision_claims;
begin
 select * into c from public.afrimail_provision_claims where owner_id=p_owner and claim_id=p_claim and status='claimed' for update;
 if not found or p_status not in ('contact_created','unknown','blocked','retryable') then return false;end if;
 if p_status='contact_created' then
 if p_open_id is null or p_open_id !~ '^ou_[A-Za-z0-9]+$' or not public.afrimail_provision_eligible(p_owner)
 or not exists(select 1 from public.af_professional_mail_requests r join auth.users u on u.id=r.owner_id
 where r.owner_id=p_owner and r.status='pending' and r.prefix=c.prefix and r.member_confirmed_at=c.member_confirmed_at
 and lower(btrim(u.email))=c.destination and lower(btrim(r.destination))=c.destination) then return false;end if;
 -- Pending, disabled mapping supports existing OAuth state foreign key. Never
 -- exposed by directory or standard actions; no token until verification.
 insert into public.afrimail_accounts(owner_id,mailbox,tenant_key,open_id,enabled,pilot_admin)
 values(p_owner,c.prefix||'@afriflow.cc.cd',c.tenant_key,p_open_id,false,false);
 end if;
 update public.afrimail_provision_claims set status=p_status,open_id=p_open_id,failure_code=left(p_failure,64),updated_at=now() where owner_id=p_owner and claim_id=p_claim;
 return true;
end $$;

create function public.afrimail_verify_provision(p_owner uuid,p_mailbox text,p_tenant text,p_open_id text,p_nonce text,p_access_enc text,p_refresh_enc text,p_access_expires timestamptz,p_refresh_expires timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
declare c public.afrimail_provision_claims; r public.af_professional_mail_requests; affected int;
begin
 select * into c from public.afrimail_provision_claims where owner_id=p_owner and status='contact_created' for update;
 if not found or not public.afrimail_provision_eligible(p_owner) or c.tenant_key<>p_tenant or c.open_id<>p_open_id
 or c.prefix||'@afriflow.cc.cd'<>p_mailbox or p_access_enc is null or p_access_expires<=now() then return false;end if;
 select * into r from public.af_professional_mail_requests where owner_id=p_owner for update;
 if not found or r.status<>'pending' or r.member_confirmed_at is distinct from c.member_confirmed_at or r.prefix<>c.prefix
 or lower(btrim(r.destination))<>c.destination or not exists(select 1 from auth.users u where u.id=p_owner and lower(btrim(u.email))=c.destination) then return false;end if;
 update public.afrimail_accounts set enabled=true,access_enc=p_access_enc,refresh_enc=p_refresh_enc,access_expires_at=p_access_expires,refresh_expires_at=p_refresh_expires
 where owner_id=p_owner and not enabled and not pilot_admin and mailbox=p_mailbox and tenant_key=p_tenant and open_id=p_open_id and connection_nonce=p_nonce and access_enc is null;
 get diagnostics affected=row_count;
 if affected<>1 then return false;end if;
 update public.af_professional_mail_requests set status='mailbox_created' where owner_id=p_owner;
 update public.afrimail_provision_claims set status='verified',updated_at=now() where owner_id=p_owner;
 return true;
end $$;

revoke all on function public.afrimail_provision_eligible(uuid) from public,anon,authenticated;
revoke all on function public.afrimail_lock_claimed_request() from public,anon,authenticated;
revoke all on function public.afrimail_claim_provision(uuid) from public,anon,authenticated;
revoke all on function public.afrimail_provision_result(uuid,uuid,text,text,text) from public,anon,authenticated;
revoke all on function public.afrimail_verify_provision(uuid,text,text,text,text,text,text,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.afrimail_provision_eligible(uuid) to service_role;
grant execute on function public.afrimail_claim_provision(uuid) to service_role;
grant execute on function public.afrimail_provision_result(uuid,uuid,text,text,text) to service_role;
grant execute on function public.afrimail_verify_provision(uuid,text,text,text,text,text,text,timestamptz,timestamptz) to service_role;
commit;
