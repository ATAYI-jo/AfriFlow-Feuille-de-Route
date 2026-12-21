-- Name/status verification. No member data is inserted or duplicated.
begin;

create table public.af_card_share (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  token_value text not null check (token_value ~ '^[0-9a-f]{48}$'),
  token_digest text unique not null check (token_digest ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null
);
create table public.af_card_scan_bucket (
  bucket integer primary key check (bucket between 0 and 65535),
  minute bigint not null,
  used integer not null check (used > 0)
);

alter table public.af_card_share enable row level security;
alter table public.af_card_scan_bucket enable row level security;
revoke all on public.af_card_share, public.af_card_scan_bucket from public, anon, authenticated;
grant select,insert,update,delete on public.af_card_share, public.af_card_scan_bucket to service_role;
-- Supabase service_role bypasses RLS; there are no client policies.

create function public.af_card_share_issue(p_owner uuid, p_digest text, p_token text)
returns timestamptz language plpgsql security invoker set search_path = '' as $$
declare expiry timestamptz;
begin
  select now()+interval '30 days' into expiry
    from public.afriflow_market_profiles p
    join public.afriflow_profiles profile on profile.user_id=p.user_id
    where p.user_id=p_owner and p.requested_role='shareholder' and p.access_mode='shareholder_approved'
      and char_length(concat_ws(' ',nullif(btrim(profile.first_name),''),nullif(btrim(profile.last_name),''))) between 1 and 200;
  if expiry is null then return null; end if;
  insert into public.af_card_share (owner_id,token_value,token_digest,expires_at) values(p_owner,p_token,p_digest,expiry)
  on conflict(owner_id) do update set token_value=excluded.token_value,token_digest=excluded.token_digest,expires_at=excluded.expires_at;
  return expiry;
end $$;

create function public.af_card_share_lookup(p_viewer uuid,p_digest text)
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
     join public.afriflow_market_profiles holder on holder.user_id=s.owner_id
     where s.token_digest=p_digest and s.expires_at>now()
       and holder.requested_role='shareholder' and holder.access_mode='shareholder_approved'
       and char_length(concat_ws(' ',nullif(btrim(profile.first_name),''),nullif(btrim(profile.last_name),''))) between 1 and 200
   )
   else jsonb_build_object('denied',true)
 end;
$$;

-- Only the trusted function can restore a current owner's own QR after login.
create function public.af_card_share_owner(p_owner uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
 select jsonb_build_object('token',s.token_value,'expiresAt',s.expires_at)
 from public.af_card_share s
 where s.owner_id=p_owner and public.af_card_share_lookup(p_owner,s.token_digest)->>'name' is not null;
$$;

create function public.af_card_scan_allowed(p_bucket integer)
returns boolean language sql volatile security invoker set search_path = '' as $$
  insert into public.af_card_scan_bucket as b(bucket,minute,used) values(p_bucket, floor(extract(epoch from now()) / 60)::bigint,1)
  on conflict(bucket) do update set minute=excluded.minute,used=case when b.minute=excluded.minute then least(b.used+1,61) else 1 end
  returning b.used<=60;
$$;

revoke all on function public.af_card_share_issue(uuid,text,text), public.af_card_share_lookup(uuid,text), public.af_card_scan_allowed(integer), public.af_card_share_owner(uuid) from public, anon, authenticated;
grant execute on function public.af_card_share_issue(uuid,text,text), public.af_card_share_lookup(uuid,text), public.af_card_scan_allowed(integer), public.af_card_share_owner(uuid) to service_role;
commit;
