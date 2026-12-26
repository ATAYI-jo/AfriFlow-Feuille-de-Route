-- Only the latest successful startup per installation, never a browsing history.
create schema if not exists af_app_state;
revoke all on schema af_app_state from public, anon, authenticated;
create table af_app_state.version_receipts (
  member uuid not null references auth.users(id) on delete cascade,
  installation uuid not null,
  build text not null check (build ~ '^[0-9a-f]{8}$'),
  device text not null check(device in ('mobile','desktop')),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (member,installation)
);
alter table af_app_state.version_receipts enable row level security;
revoke all on af_app_state.version_receipts from public,anon,authenticated;
create index af_version_last_seen on af_app_state.version_receipts(last_seen);

create function public.af_report_build(p_installation uuid,p_build text,p_device text)
returns boolean language plpgsql security definer set search_path='' as $$
declare who uuid := auth.uid();
begin
  if who is null or not exists(select 1 from public.afriflow_market_profiles p where p.user_id=who and p.access_mode='shareholder_approved') then
    return false;
  end if;
  perform pg_advisory_xact_lock(hashtext('af_report_build'),hashtext(who::text));
  insert into af_app_state.version_receipts as r(member,installation,build,device)
    values(who,p_installation,p_build,p_device)
    on conflict(member,installation) do update
      set first_seen=case when r.build=excluded.build then r.first_seen else now() end,
          last_seen=now(),device=excluded.device,build=excluded.build;
  delete from af_app_state.version_receipts where member=who and installation in
    (select installation from af_app_state.version_receipts where member=who order by last_seen desc offset 12);
  delete from af_app_state.version_receipts where last_seen < now()-interval '90 days';
  return true;
end $$;

create function public.af_admin_builds() returns table(user_id uuid,build text,device text,first_seen timestamptz,last_seen timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  if auth.uid() is null or public.af_is_admin() is not true then
    raise exception 'Administration requise' using errcode='42501';
  end if;
  return query select r.member,r.build,r.device,r.first_seen,r.last_seen
    from af_app_state.version_receipts r join public.afriflow_market_profiles p on p.user_id=r.member
    where p.access_mode='shareholder_approved' and r.last_seen>=now()-interval '90 days'
    order by r.member,r.last_seen desc,r.installation;
end $$;
revoke all on function public.af_report_build(uuid,text,text),public.af_admin_builds() from public,anon,authenticated;
grant execute on function public.af_report_build(uuid,text,text),public.af_admin_builds() to authenticated;
