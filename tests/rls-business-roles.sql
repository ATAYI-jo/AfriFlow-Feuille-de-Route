-- Run with the database owner. Transactional read-only authorization checks.
begin transaction read only;
do $checks$
declare actor record; is_admin boolean; own_profiles int; other_profiles int; other_orders int;
 totals jsonb := '{}'; profiles integer;
begin
 select count(*) into profiles from public.afriflow_market_profiles;
 for actor in
  select u.id, u.email, exists(
    select 1 from auth.mfa_factors f where f.user_id=u.id and f.factor_type='totp' and f.status='verified'
  ) as enrolled, case when a.email is not null then 'administrator' else p.access_mode end as kind
  from auth.users u
  left join public.afriflow_market_profiles p on p.user_id=u.id
  left join public.afriflow_admins a on lower(a.email)=lower(u.email)
  where (p.access_mode is not null or a.email is not null) and u.deleted_at is null
 loop
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor.id,'role','authenticated','email',actor.email,'aal','aal1')::text,true);
  set local role authenticated;
  select public.af_is_admin() into is_admin;
  select count(*) filter(where user_id=auth.uid()), count(*) filter(where user_id is distinct from auth.uid())
    into own_profiles,other_profiles from public.afriflow_market_profiles;
  select count(*) filter(where partner_user_id is distinct from auth.uid()) into other_orders from public.afriflow_partner_orders;
  reset role;
  if actor.kind='administrator' and not actor.enrolled then
    if is_admin is distinct from true or own_profiles+other_profiles<>profiles then raise exception 'Administrator test failed'; end if;
  elsif is_admin is distinct from false or (actor.kind<>'administrator' and own_profiles<>1) or other_profiles<>0 or other_orders<>0 then
    raise exception 'Account isolation failed for role %', actor.kind;
  end if;
  totals:=jsonb_set(totals,array[actor.kind],to_jsonb(coalesce((totals->>actor.kind)::int,0)+1));
 end loop;
 set local role anon;
 if exists(select from public.afriflow_market_products where is_active is not true or audience is distinct from 'public' or expires_at<=now()) then raise exception 'Public catalogue scope failed'; end if;
 reset role;
 perform set_config('afriflow.check_result',totals::text,true);
end $checks$;
select current_setting('afriflow.check_result')::jsonb as validated, 'ok' as anonymous_catalogue;
rollback;
