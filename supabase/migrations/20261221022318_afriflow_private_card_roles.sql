create table public.afriflow_private_card_roles (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  primary_title text not null check (char_length(btrim(primary_title)) between 1 and 200),
  title_detail text not null default '' check (char_length(title_detail) <= 400)
);
alter table public.afriflow_private_card_roles enable row level security;
alter table public.afriflow_private_card_roles force row level security;
revoke all on table public.afriflow_private_card_roles from public, anon, authenticated, service_role;
grant select on table public.afriflow_private_card_roles to authenticated;
create policy afriflow_private_card_roles_self on public.afriflow_private_card_roles
  for select to authenticated
  using ((select auth.uid()) = owner_id and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');
