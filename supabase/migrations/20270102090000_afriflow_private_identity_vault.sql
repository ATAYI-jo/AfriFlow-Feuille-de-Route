-- Private identity vault. Birth dates live in afriflow_profiles (owner profile
-- only; never copied to afriflow_member_directory, member card or QR payload).
-- Passport numbers are stored only as AES-GCM ciphertext written by the
-- afriflow-private-identity Edge Function. No direct client access.
create table if not exists public.afriflow_private_identity (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  passport_ciphertext text not null,
  passport_iv text not null,
  key_version integer not null default 1 check (key_version > 0),
  source text not null default 'statuts' check (char_length(source) between 1 and 40),
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.afriflow_private_identity_audit (
  id bigint generated always as identity primary key,
  owner_id uuid not null,
  actor_id uuid not null,
  action text not null check (action in ('import','read_self','read_admin')),
  created_at timestamptz not null default now()
);
alter table public.afriflow_private_identity enable row level security;
alter table public.afriflow_private_identity force row level security;
alter table public.afriflow_private_identity_audit enable row level security;
alter table public.afriflow_private_identity_audit force row level security;
revoke all on table public.afriflow_private_identity from public, anon, authenticated;
revoke all on table public.afriflow_private_identity_audit from public, anon, authenticated;
grant select, insert, update, delete on table public.afriflow_private_identity to service_role;
grant select, insert on table public.afriflow_private_identity_audit to service_role;
comment on table public.afriflow_private_identity is
  'Encrypted passport vault. Access only through afriflow-private-identity Edge Function (owner or verified admin, audited). Never expose ciphertext to browsers.';
comment on column public.afriflow_profiles.birth_date is
  'Private profile field. Never copy to member directory, member card, QR verification or public payloads.';
