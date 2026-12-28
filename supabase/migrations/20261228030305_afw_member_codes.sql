begin;
-- AFW personal reference, independent of login_id/admin_number and access.
-- New table, no existing identifiers or roles updated.
create schema if not exists afriflow_private;
create or replace function afriflow_private.afw_member_code(p_serial bigint,p_year integer)
returns text language plpgsql immutable strict security invoker set search_path='' as $$
declare alphabet constant text:='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
 n numeric:=p_serial::numeric+478392; encoded text:='';
 check_value integer:=mod(p_year,100); check_chars text; i integer;
begin
 if p_serial<1 or p_year<2020 or p_year>2200 then raise exception 'Invalid member serial or year'; end if;
 while n>0 loop
  encoded:=substr(alphabet,mod(n,32)::integer+1,1)||encoded;
  n:=trunc(n/32);
 end loop;
 encoded:=lpad(encoded,greatest(4,length(encoded)),'2');
 for i in 1..length(encoded) loop
  check_value:=mod(check_value*33+strpos(alphabet,substr(encoded,i,1))-1,1024);
 end loop;
 check_chars:=substr(alphabet,check_value/32+1,1)||substr(alphabet,mod(check_value,32)+1,1);
 return 'AFW-'||right(p_year::text,2)||'-'||encoded||'-'||check_chars;
end $$;
revoke all on function afriflow_private.afw_member_code(bigint,integer) from public,anon,authenticated;
create table if not exists public.afriflow_professional_member_codes(
 user_id uuid primary key references auth.users(id) on delete cascade,
 code text not null unique check(code ~ '^AFW-[0-9]{2}-[2-9A-HJ-NP-Z]{4,}-[2-9A-HJ-NP-Z]{2}$'),
 issued_at timestamptz not null default now()
);
alter table public.afriflow_professional_member_codes enable row level security;
revoke all on public.afriflow_professional_member_codes from public,anon,authenticated;
grant select on public.afriflow_professional_member_codes to authenticated,service_role;
-- Owner or existing assured administrator authorization, no direct write grants.
drop policy if exists afw_member_code_own_or_admin_read on public.afriflow_professional_member_codes;
create policy afw_member_code_own_or_admin_read on public.afriflow_professional_member_codes
 for select to authenticated using ((select auth.uid())=user_id or (select public.af_is_admin()));
create or replace function afriflow_private.afw_assign_member_code(p_user uuid)
returns void language sql security definer set search_path='' as $$
 insert into public.afriflow_professional_member_codes(user_id,code)
 select i.user_id,afriflow_private.afw_member_code(i.serial_no,i.created_year)
 from public.afriflow_member_ids i
 join public.afriflow_market_profiles p on p.user_id=i.user_id
 join auth.users u on u.id=i.user_id
 where i.user_id=p_user and p.requested_role='shareholder' and p.access_mode='shareholder_approved'
 and u.email_confirmed_at is not null and lower(u.email)<>'afriflow.info@gmail.com'
 on conflict(user_id) do nothing;
$$;
revoke all on function afriflow_private.afw_assign_member_code(uuid) from public,anon,authenticated;
create or replace function afriflow_private.afw_profile_changed()
returns trigger language plpgsql security definer set search_path='' as $$
begin perform afriflow_private.afw_assign_member_code(new.user_id); return new; end $$;
revoke all on function afriflow_private.afw_profile_changed() from public,anon,authenticated;
drop trigger if exists afw_after_profile_approved on public.afriflow_market_profiles;
create trigger afw_after_profile_approved after insert or update of requested_role,access_mode
 on public.afriflow_market_profiles for each row execute function afriflow_private.afw_profile_changed();
drop trigger if exists afw_after_member_id_insert on public.afriflow_member_ids;
create trigger afw_after_member_id_insert after insert on public.afriflow_member_ids
 for each row execute function afriflow_private.afw_profile_changed();
-- Handles rare profile approval before confirmation without broadening membership.
create or replace function afriflow_private.afw_confirmation_changed()
returns trigger language plpgsql security definer set search_path='' as $$
begin perform afriflow_private.afw_assign_member_code(new.id); return new; end $$;
revoke all on function afriflow_private.afw_confirmation_changed() from public,anon,authenticated;
drop trigger if exists afw_after_email_confirmed on auth.users;
create trigger afw_after_email_confirmed after update of email_confirmed_at on auth.users
 for each row when (new.email_confirmed_at is not null) execute function afriflow_private.afw_confirmation_changed();
-- Issuance is one-time. Revocation does not reassign the reference.
insert into public.afriflow_professional_member_codes(user_id,code)
 select i.user_id,afriflow_private.afw_member_code(i.serial_no,i.created_year)
 from public.afriflow_member_ids i
 join public.afriflow_market_profiles p on p.user_id=i.user_id
 join auth.users u on u.id=i.user_id
 where p.requested_role='shareholder' and p.access_mode='shareholder_approved'
 and u.email_confirmed_at is not null and lower(u.email)<>'afriflow.info@gmail.com'
 on conflict(user_id) do nothing;
commit;
