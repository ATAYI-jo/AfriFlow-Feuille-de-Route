begin;
-- Draft: no existing Auth records are changed. Alias resolution is service-only,
-- and only a provider-verified, still-authorized mailbox can resolve.
create function public.afrimail_login_owner(p_alias text)
returns uuid language sql stable security definer set search_path='' as $$
 select a.owner_id from public.afrimail_accounts a
 join auth.users u on u.id=a.owner_id
 where p_alias ~ '^[a-z0-9]+([.-][a-z0-9]+)*@afriflow[.]cc[.]cd$'
 and length(p_alias)<=55 and lower(a.mailbox)=p_alias
 and a.mailbox=p_alias and a.enabled and nullif(btrim(a.tenant_key),'') is not null and nullif(btrim(a.open_id),'') is not null
 and u.email_confirmed_at is not null and u.email is not null and lower(btrim(u.email))<>'afriflow.info@gmail.com'
 and lower(btrim(u.email)) not like '%@afriflow.cc.cd' and u.deleted_at is null and not coalesce(u.is_anonymous,false)
 and (u.banned_until is null or u.banned_until<=now())
 and not exists(select 1 from auth.users x where lower(btrim(x.email))=p_alias)
 and (select count(*) from public.afrimail_accounts x where lower(x.mailbox)=p_alias)=1
 and ((a.pilot_admin and exists(select 1 from public.afrimail_pilot_admins p where p.owner_id=a.owner_id)
       and exists(select 1 from public.afriflow_admins d where lower(btrim(d.email))=lower(btrim(u.email))))
   or (not a.pilot_admin and exists(select 1 from public.afriflow_market_profiles p where p.user_id=a.owner_id and p.access_mode in ('shareholder_approved','collaborator'))
       and exists(select 1 from public.afrimail_provision_claims c join public.af_professional_mail_requests r on r.owner_id=c.owner_id
         where c.owner_id=a.owner_id and c.status='verified' and c.prefix||'@afriflow.cc.cd'=a.mailbox
         and c.tenant_key=a.tenant_key and c.open_id=a.open_id and r.status='mailbox_created' and r.prefix=c.prefix
         and r.member_confirmed_at is not null and r.member_confirmed_at=c.member_confirmed_at
         and lower(btrim(r.destination))=lower(btrim(u.email)) and lower(btrim(c.destination))=lower(btrim(u.email))))
   or (not a.pilot_admin and exists(select 1 from public.afriflow_admins d where lower(btrim(d.email))=lower(btrim(u.email)))
       and exists(select 1 from public.afrimail_provision_claims c join public.af_professional_mail_requests r on r.owner_id=c.owner_id
         where c.owner_id=a.owner_id and c.status='verified' and c.prefix||'@afriflow.cc.cd'=a.mailbox
         and c.tenant_key=a.tenant_key and c.open_id=a.open_id and r.status='mailbox_created' and r.prefix=c.prefix
         and r.member_confirmed_at is not null and r.member_confirmed_at=c.member_confirmed_at
         and lower(btrim(r.destination))=lower(btrim(u.email)) and lower(btrim(c.destination))=lower(btrim(u.email)))));
$$;
revoke all on function public.afrimail_login_owner(text) from public,anon,authenticated;
grant execute on function public.afrimail_login_owner(text) to service_role;
-- Count in-flight attempts as well as failures. Sorted advisory locks make
-- simultaneous aliases and the legacy AF ID share one account-level budget.
create function public.afrimail_login_attempt_begin(p_keys text[])
returns bigint[] language plpgsql security definer set search_path='' as $$
declare k text; keys text[]; inserted bigint; result bigint[]:='{}';
begin
 if p_keys is null or cardinality(p_keys) not between 1 and 2 or exists(select 1 from unnest(p_keys) x where x is null or x !~ '^[a-f0-9]{64}$') then return null;end if;
 select array_agg(distinct x order by x) into keys from unnest(p_keys) x;
 foreach k in array keys loop perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(k,0));end loop;
 foreach k in array keys loop
  if (select count(*) from public.afriflow_login_attempts where login_key=k and attempted_at>=now()-interval '15 minutes')>=10 then return null;end if;
 end loop;
 foreach k in array keys loop insert into public.afriflow_login_attempts(login_key) values(k) returning id into inserted; result:=array_append(result,inserted);end loop;
 return result;
end $$;
create function public.afrimail_login_attempt_success(p_ids bigint[]) returns void language sql security definer set search_path='' as $$
 delete from public.afriflow_login_attempts where id=any(p_ids) and attempted_at>=now()-interval '15 minutes';
$$;
revoke all on function public.afrimail_login_attempt_begin(text[]),public.afrimail_login_attempt_success(bigint[]) from public,anon,authenticated;
grant execute on function public.afrimail_login_attempt_begin(text[]),public.afrimail_login_attempt_success(bigint[]) to service_role;
-- The managed domain is an alias namespace, not a second Auth identity.
-- This guard blocks direct signup/OAuth creation and email change as well as UI
-- signup. It does not update or delete any user; old unchanged emails are left alone.
create function public.afrimail_prevent_duplicate_auth_email() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.email is not distinct from old.email then return new;end if;
 if lower(btrim(coalesce(new.email,''))) like '%@afriflow.cc.cd' then
  raise exception 'Professional AfriMail addresses are login aliases only' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function public.afrimail_prevent_duplicate_auth_email() from public,anon,authenticated;
create trigger afrimail_auth_email_alias_only before insert or update of email on auth.users for each row execute function public.afrimail_prevent_duplicate_auth_email();
commit;
