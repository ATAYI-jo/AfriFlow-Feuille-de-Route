begin;
-- Keep the existing reservation API and all user IDs, authentication emails and message keys intact.
-- The gate remains separately controlled by af_professional_onboarding_settings.required.
create or replace function public.af_professional_onboarding_status()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); info jsonb; required boolean;
begin
 select s.required into required from public.af_professional_onboarding_settings s where s.singleton;
 select jsonb_build_object('eligible',true,'required',coalesce(required,false),'first',p.first_name,'last',p.last_name,'memberCode',c.code,
 'prefix',r.prefix,'declaredFunction',r.declared_function,'functionValidated',r.function_validated_at is not null,
 'status',case when r.prefix is null then null when lower(r.destination)<>lower(u.email) then 'destination_changed' when r.status='mailbox_created' and a.owner_id is null then 'mailbox_unverified' else r.status end,
 'existingPrefix',case when a.owner_id is not null then split_part(a.mailbox,'@',1) end,
 'censeur',exists(select 1 from public.afriflow_state x cross join lateral jsonb_array_elements_text(case when jsonb_typeof(x.value->'censeurs')='array' then x.value->'censeurs' else '[]'::jsonb end) z(email) where x.key='pub:meetcfg' and lower(btrim(z.email))=lower(u.email))) into info
 from auth.users u left join public.afriflow_market_profiles m on m.user_id=u.id
 left join public.afriflow_profiles p on p.user_id=u.id left join public.afriflow_professional_member_codes c on c.user_id=u.id
 left join public.af_professional_mail_requests r on r.owner_id=u.id
 left join public.afrimail_accounts a on a.owner_id=u.id and a.enabled and a.open_id is not null and a.tenant_key is not null and a.mailbox ~ '^[a-z0-9]+([.-][a-z0-9]+)*@afriflow[.]cc[.]cd$'
 where u.id=me and u.email_confirmed_at is not null and u.email is not null and lower(u.email)<>'afriflow.info@gmail.com' and lower(u.email) not like '%@afriflow.cc.cd'
 and u.deleted_at is null and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=now())
 and (m.access_mode in ('shareholder_approved','collaborator') or exists(select 1 from public.afriflow_admins d where lower(btrim(d.email))=lower(btrim(u.email))));
 return coalesce(info,jsonb_build_object('eligible',false,'required',false));
end $$;
revoke all on function public.af_professional_onboarding_status() from public,anon;
grant execute on function public.af_professional_onboarding_status() to authenticated;

-- Only an active internal member may read verified institutional identities of other active members.
-- No login address, token, private mapping metadata or unverified reservation is returned here.
create or replace function afriflow_private.verified_professional_email(p_user uuid)
returns text language sql stable security definer set search_path='' as $$
 select a.mailbox from public.afrimail_accounts a where a.owner_id=p_user and a.enabled
 and a.open_id is not null and a.tenant_key is not null
 and a.mailbox ~ '^[a-z0-9]+([.-][a-z0-9]+)*@afriflow[.]cc[.]cd$'
 and afriflow_private.active_directory_member((select auth.uid()))
 and afriflow_private.active_directory_member(p_user)
$$;
revoke all on function afriflow_private.verified_professional_email(uuid) from public,anon,authenticated;
grant execute on function afriflow_private.verified_professional_email(uuid) to authenticated;
create or replace view public.afriflow_active_member_directory
with (security_invoker=true) as
select d.user_id,d.email,d.first_name,d.last_name,d.display_name,d.avatar_kind,d.avatar_value,d.job_title,d.department,d.organization,d.country,d.city,d.bio,d.updated_at,
afriflow_private.verified_professional_email(d.user_id) as professional_email
from public.afriflow_member_directory d
where afriflow_private.active_directory_member(d.user_id);
revoke all on public.afriflow_active_member_directory from public,anon,authenticated;
grant select on public.afriflow_active_member_directory to authenticated;
-- Do not activate the gate until the new frontend has been published and verified.
commit;
