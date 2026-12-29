begin;
-- Active internal roster only. Preserve the existing directory and history.
create or replace function afriflow_private.active_directory_member(p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select (select auth.uid()) is not null and exists (
   select 1 from auth.users u
   where u.id=p_user and u.email_confirmed_at is not null and u.deleted_at is null
     and coalesce(u.is_anonymous,false)=false
     and (u.banned_until is null or u.banned_until<=now())
     and (
       exists(select 1 from public.afriflow_market_profiles p where p.user_id=u.id and p.access_mode in ('shareholder_approved','collaborator'))
       or exists(select 1 from public.afriflow_admins a where lower(a.email)=lower(u.email))
     )
 );
$$;
revoke all on function afriflow_private.active_directory_member(uuid) from public,anon,authenticated;
grant execute on function afriflow_private.active_directory_member(uuid) to authenticated;
create or replace view public.afriflow_active_member_directory
with (security_invoker=true) as
select d.user_id,d.email,d.first_name,d.last_name,d.display_name,d.avatar_kind,d.avatar_value,d.job_title,d.department,d.organization,d.country,d.city,d.bio,d.updated_at
from public.afriflow_member_directory d
where afriflow_private.active_directory_member(d.user_id);
revoke all on public.afriflow_active_member_directory from public,anon,authenticated;
grant select on public.afriflow_active_member_directory to authenticated;
commit;
