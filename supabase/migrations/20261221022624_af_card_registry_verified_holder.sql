-- Registry-confirmed eligibility is limited to issuing and restoring one's own QR.
-- Viewer authorization and the profile/Marketplace roles remain unchanged.
create table public.af_card_verified_holders (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  evidence_revision text not null,
  verified_at timestamptz not null default now()
);
alter table public.af_card_verified_holders enable row level security;
alter table public.af_card_verified_holders force row level security;
revoke all on public.af_card_verified_holders from public, anon, authenticated, service_role;
grant select on public.af_card_verified_holders to service_role;
create function public.af_card_verified_holder(p_owner uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
 select exists (
    select 1 from public.afriflow_market_profiles p
    where p.user_id=p_owner and p.requested_role='shareholder' and p.access_mode='shareholder_approved'
 ) or exists (select 1 from public.af_card_verified_holders h where h.owner_id=p_owner);
$$;
revoke all on function public.af_card_verified_holder(uuid) from public, anon, authenticated;
grant execute on function public.af_card_verified_holder(uuid) to service_role;

create or replace function public.af_card_share_issue(p_owner uuid, p_digest text, p_token text)
returns timestamptz language plpgsql security invoker set search_path = '' as $$
declare expiry timestamptz;
begin
  select now()+interval '30 days' into expiry
    from public.afriflow_profiles profile
    where profile.user_id=p_owner and public.af_card_verified_holder(p_owner)
      and char_length(concat_ws(' ',nullif(btrim(profile.first_name),''),nullif(btrim(profile.last_name),''))) between 1 and 200;
  if expiry is null then return null; end if;
  insert into public.af_card_share (owner_id,token_value,token_digest,expires_at) values(p_owner,p_token,p_digest,expiry)
  on conflict(owner_id) do update set token_value=excluded.token_value,token_digest=excluded.token_digest,expires_at=excluded.expires_at;
  return expiry;
end $$;

create or replace function public.af_card_share_lookup(p_viewer uuid,p_digest text)
returns jsonb language sql stable security invoker set search_path = '' as $$
 select case
   when p_viewer is not null and exists (
     select 1 from public.afriflow_market_profiles p
     where p.user_id=p_viewer and p.requested_role='shareholder' and p.access_mode='shareholder_approved'
   ) then (
     select jsonb_build_object(
       'name',concat_ws(' ',nullif(btrim(profile.first_name),''),nullif(btrim(profile.last_name),'')),
       'status','shareholder_approved'
     )
     from public.af_card_share s
     join public.afriflow_profiles profile on profile.user_id=s.owner_id
     where s.token_digest=p_digest and s.expires_at>now()
       and public.af_card_verified_holder(s.owner_id)
       and char_length(concat_ws(' ',nullif(btrim(profile.first_name),''),nullif(btrim(profile.last_name),''))) between 1 and 200
   )
   else jsonb_build_object('denied',true)
 end;
$$;

-- Only the trusted function can restore a current owner's own QR after login.
create or replace function public.af_card_share_owner(p_owner uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
 select jsonb_build_object('token',s.token_value,'expiresAt',s.expires_at)
 from public.af_card_share s
 join public.afriflow_profiles p on p.user_id=s.owner_id
 where s.owner_id=p_owner and s.expires_at>now() and public.af_card_verified_holder(s.owner_id)
   and char_length(concat_ws(' ',nullif(btrim(p.first_name),''),nullif(btrim(p.last_name),''))) between 1 and 200;
$$;

