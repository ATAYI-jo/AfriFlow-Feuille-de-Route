begin;
-- Additive phase 1 only: no Lark API, no new user privileges, no changes to
-- existing RLS or AFW identifiers. A reservation is NOT a live mailbox.
create table public.af_professional_onboarding_settings(singleton boolean primary key default true check(singleton),required boolean not null default false);
insert into public.af_professional_onboarding_settings default values;
create table public.af_professional_mail_requests(
 owner_id uuid primary key references auth.users(id) on delete restrict,
 prefix text unique not null check(length(prefix) between 3 and 40 and prefix ~ '^[a-z0-9]+([.-][a-z0-9]+)*$'),
 destination text not null,
 declared_function text not null check(declared_function=btrim(declared_function) and length(declared_function) between 2 and 120 and declared_function !~ '[[:cntrl:]]' and declared_function ~ '[[:alpha:]]'),
 consented_at timestamptz not null default now(),
 status text not null default 'pending' check(status in ('pending','mailbox_created')),
 function_validated_at timestamptz,
 function_validated_by uuid references auth.users(id),
 check((function_validated_at is null)=(function_validated_by is null))
);
alter table public.af_professional_onboarding_settings enable row level security;
alter table public.af_professional_mail_requests enable row level security;
revoke all on public.af_professional_onboarding_settings,public.af_professional_mail_requests from public,anon,authenticated;
grant select,update on public.af_professional_onboarding_settings to service_role;
grant select,insert,update on public.af_professional_mail_requests to service_role;
-- Only this RPC may expose the current verified owner's onboarding state.
create function public.af_professional_onboarding_status() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); info jsonb; required boolean;
begin
 select s.required into required from public.af_professional_onboarding_settings s where s.singleton;
 select jsonb_build_object('eligible',true,'required',required,'first',p.first_name,'last',p.last_name,'memberCode',c.code,
 'prefix',r.prefix,'declaredFunction',r.declared_function,'functionValidated',r.function_validated_at is not null,
 'status',case when r.prefix is null then null when lower(r.destination)<>lower(u.email) then 'destination_changed' when r.status='mailbox_created' and a.owner_id is null then 'mailbox_unverified' else r.status end,
 'existingPrefix',case when a.owner_id is not null then split_part(a.mailbox,'@',1) end,
 'censeur',exists(select 1 from public.afriflow_state x cross join lateral jsonb_array_elements_text(case when jsonb_typeof(x.value->'censeurs')='array' then x.value->'censeurs' else '[]'::jsonb end) z(email) where x.key='pub:meetcfg' and lower(btrim(z.email))=lower(u.email))) into info
 from auth.users u left join public.afriflow_market_profiles m on m.user_id=u.id
 left join public.afriflow_profiles p on p.user_id=u.id left join public.afriflow_professional_member_codes c on c.user_id=u.id
 left join public.af_professional_mail_requests r on r.owner_id=u.id
 left join public.afrimail_accounts a on a.owner_id=u.id and a.enabled and a.open_id is not null and a.tenant_key is not null and a.mailbox ~ '^[a-z0-9]+([.-][a-z0-9]+)*@afriflow\.cc\.cd$'
 where u.id=me and u.email_confirmed_at is not null and u.email is not null and lower(u.email)<>'afriflow.info@gmail.com' and lower(u.email) not like '%@afriflow.cc.cd'
 and ((m.requested_role='shareholder' and m.access_mode='shareholder_approved') or (a.owner_id is not null and exists(select 1 from public.afrimail_pilot_admins q where q.owner_id=u.id) and exists(select 1 from public.afriflow_admins d where lower(btrim(d.email))=lower(btrim(u.email)))));
 return coalesce(info,jsonb_build_object('eligible',false,'required',false));
end $$;
revoke all on function public.af_professional_onboarding_status() from public,anon,authenticated;
grant execute on function public.af_professional_onboarding_status() to authenticated,service_role;
create function public.af_professional_onboarding_reserve(p_prefix text,p_function text,p_consent boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); info jsonb; dest text; inserted text; stage text; part text;
 reserved constant text[]:=array['afriflow','contact','admin','administrator','support','info','postmaster','abuse','security','root','direction','secretariat','tresorerie','noreply','no-reply','webmaster','censeur'];
begin
 info:=public.af_professional_onboarding_status();
 if coalesce((info->>'eligible')::boolean,false)=false or p_consent is distinct from true or p_prefix is null or p_function is null then return null; end if;
 -- Normalize only ASCII email prefixes; custom aliases are case-insensitive.
 p_prefix:=lower(btrim(p_prefix));p_function:=btrim(p_function);
 if length(p_prefix) not between 3 and 40 or p_prefix !~ '^[a-z0-9]+([.-][a-z0-9]+)*$' or length(p_function) not between 2 and 120 or p_function ~ '[[:cntrl:]]' or p_function !~ '[[:alpha:]]' then return null;end if;
 if p_prefix=any(reserved) then return null; end if;
 foreach part in array regexp_split_to_array(p_prefix,'[.-]') loop
  if part=any(reserved) and part<>'censeur' then return null; end if;
 end loop;
 if p_prefix ~ '(^|[.-])censeur([.-]|$)' and (coalesce((info->>'censeur')::boolean,false)=false or p_prefix<>regexp_replace(lower(normalize(coalesce(info->>'first',''),NFD)),'[^a-z0-9]','','g')||'.'||regexp_replace(lower(normalize(coalesce(info->>'last',''),NFD)),'[^a-z0-9]','','g')||'.censeur') then return null;end if;
 -- Existing assigned addresses are immutable and can never be taken by another owner.
 if info->>'existingPrefix' is not null and p_prefix<>info->>'existingPrefix' then return null;end if;
 if exists(select 1 from public.afrimail_accounts a where lower(a.mailbox)=p_prefix||'@afriflow.cc.cd' and a.owner_id<>me) then return null;end if;
 if exists(select 1 from public.afrimail_accounts a where a.owner_id=me) and info->>'existingPrefix' is null then return null;end if;
 select lower(btrim(email)) into dest from auth.users where id=me and email_confirmed_at is not null;
 if dest is null then return null;end if;
 stage:=case when info->>'existingPrefix'=p_prefix then 'mailbox_created' else 'pending' end;
 insert into public.af_professional_mail_requests(owner_id,prefix,destination,declared_function,status) values(me,p_prefix,dest,p_function,stage) on conflict do nothing returning prefix into inserted;
 if inserted is null then
  if exists(select 1 from public.af_professional_mail_requests r where r.owner_id=me and r.prefix=p_prefix and r.declared_function=p_function and lower(r.destination)=dest) then return public.af_professional_onboarding_status(); end if;
  return null;
 end if;
 return public.af_professional_onboarding_status();
end $$;
revoke all on function public.af_professional_onboarding_reserve(text,text,boolean) from public,anon,authenticated;
grant execute on function public.af_professional_onboarding_reserve(text,text,boolean) to authenticated,service_role;
commit;
