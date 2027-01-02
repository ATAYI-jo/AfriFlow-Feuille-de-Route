-- URGENT 2027-01-02: "infinite recursion detected in policy for relation
-- afriflow_market_profiles" blocks every session.
-- Repo policies are non-recursive (own row OR public.af_is_admin(), a
-- SECURITY DEFINER function reading afriflow_admins, not this table).
-- The live DB diverged (columns display_location/institutional_role seen
-- in dashboard exist in no repo migration): a policy applied live must
-- reference this same table, and/or FORCE RLS makes SECURITY DEFINER
-- helpers (active_directory_member, af_connection_history) re-enter it.
-- Fix: restore the exact repo policy set, drop any extra live policy,
-- and remove FORCE so definer helpers bypass RLS as designed.
-- Security unchanged for clients: authenticated sees own row, admin all;
-- insert own non-collaborator; update own or admin. No anon access.
begin;
alter table public.afriflow_market_profiles enable row level security;
alter table public.afriflow_market_profiles no force row level security;
do $$
declare p record;
begin
  for p in select policyname from pg_policies
           where schemaname='public' and tablename='afriflow_market_profiles'
  loop
    execute format('drop policy %I on public.afriflow_market_profiles', p.policyname);
  end loop;
end $$;
create policy "af_market_profiles_own_or_admin_read" on public.afriflow_market_profiles
  for select to authenticated
  using ((select auth.uid()) = user_id or (select public.af_is_admin()));
create policy "af_market_profiles_own_insert" on public.afriflow_market_profiles
  for insert to authenticated
  with check ((select auth.uid()) = user_id and access_mode <> 'collaborator');
create policy "af_market_profiles_own_or_admin_update" on public.afriflow_market_profiles
  for update to authenticated
  using ((select auth.uid()) = user_id or (select public.af_is_admin()))
  with check ((select auth.uid()) = user_id or (select public.af_is_admin()));
commit;
-- Verify (run after, expect 3 policies, relforcerowsecurity=false):
-- select policyname,cmd,qual,with_check from pg_policies
--  where schemaname='public' and tablename='afriflow_market_profiles';
-- select relrowsecurity,relforcerowsecurity from pg_class
--  where oid='public.afriflow_market_profiles'::regclass;
