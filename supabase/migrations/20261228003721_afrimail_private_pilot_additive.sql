-- Prototype only. Generate a timestamped migration with Supabase CLI before deployment.
begin;
create table public.afrimail_accounts (
 owner_id uuid primary key references auth.users(id) on delete cascade,
 mailbox text not null unique check(mailbox ~ '^[a-z0-9][a-z0-9._-]{0,62}@afriflow\.cc\.cd$' and mailbox !~ '^(afriflow|contact|admin|censeur|support)@'),
 tenant_key text,
 open_id text,
 unique(tenant_key,open_id),
 enabled boolean not null default false,
 pilot_admin boolean not null default false,
 connection_nonce text,
 access_enc text, refresh_enc text, access_expires_at timestamptz, refresh_expires_at timestamptz, refresh_claim text, refresh_claim_at timestamptz,
 check(open_id is not null or (access_enc is null and refresh_enc is null)),
 check(tenant_key is not null or (pilot_admin and open_id is null and access_enc is null and refresh_enc is null))
);
create table public.afrimail_pilot_admins (owner_id uuid primary key references auth.users(id) on delete cascade);
create table public.afrimail_oauth_states (
 state_hash text primary key,
 owner_id uuid not null references public.afrimail_accounts(owner_id) on delete cascade,
 mailbox text not null,tenant_key text,open_id text,verifier_enc text not null,connection_nonce text not null,
 expires_at timestamptz not null
);
create index afrimail_oauth_owner_idx on public.afrimail_oauth_states(owner_id);
create index afrimail_oauth_expiry_idx on public.afrimail_oauth_states(expires_at);
create table public.afrimail_drafts (owner_id uuid not null references public.afrimail_accounts(owner_id) on delete cascade,draft_id text not null, primary key(owner_id,draft_id));
create table public.afrimail_sends (
 owner_id uuid not null, draft_id text not null,request_id text not null,status text not null check(status in ('unknown','sent','rejected')),
 created_at timestamptz not null default now(), primary key(owner_id,draft_id),unique(owner_id,request_id),
 foreign key(owner_id,draft_id) references public.afrimail_drafts(owner_id,draft_id) on delete cascade
);
alter table public.afrimail_accounts enable row level security;
alter table public.afrimail_pilot_admins enable row level security;
alter table public.afrimail_oauth_states enable row level security;
alter table public.afrimail_drafts enable row level security;
alter table public.afrimail_sends enable row level security;
revoke all on public.afrimail_accounts,public.afrimail_pilot_admins,public.afrimail_oauth_states,public.afrimail_drafts,public.afrimail_sends from public,anon,authenticated;
grant select,insert,update,delete on public.afrimail_accounts,public.afrimail_pilot_admins,public.afrimail_oauth_states,public.afrimail_drafts,public.afrimail_sends to service_role;
commit;
