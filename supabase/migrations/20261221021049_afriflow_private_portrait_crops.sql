create table public.afriflow_private_portrait_crops (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  portrait text not null check (
    octet_length(portrait) between 32 and 600000
    and portrait ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$'
  ),
  cut boolean not null default false
);
alter table public.afriflow_private_portrait_crops enable row level security;
alter table public.afriflow_private_portrait_crops force row level security;
revoke all on table public.afriflow_private_portrait_crops from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.afriflow_private_portrait_crops to authenticated;
create policy afriflow_private_portrait_self on public.afriflow_private_portrait_crops
  for all to authenticated
  using ((select auth.uid()) = owner_id and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false')
  with check ((select auth.uid()) = owner_id and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'false');
