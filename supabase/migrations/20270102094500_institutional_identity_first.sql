begin;
-- Institutional identity first: once a member's Lark mailbox is verified,
-- @afriflow.cc.cd is their AfriFlow identity (directory, invitations,
-- display). The personal address remains only the hidden Auth login and
-- recovery key: no Auth record is changed, nobody loses access, and the
-- alias login (20270101010000) keeps resolving pro -> personal server-side.
create or replace view public.afriflow_active_member_directory
with (security_invoker=true) as
select d.user_id,d.email,d.first_name,d.last_name,d.display_name,d.avatar_kind,d.avatar_value,d.job_title,d.department,d.organization,d.country,d.city,d.bio,d.updated_at,
afriflow_private.verified_professional_email(d.user_id) as professional_email,
coalesce(afriflow_private.verified_professional_email(d.user_id),d.email) as identity_email
from public.afriflow_member_directory d
where afriflow_private.active_directory_member(d.user_id);
revoke all on public.afriflow_active_member_directory from public,anon,authenticated;
grant select on public.afriflow_active_member_directory to authenticated;
commit;
