create table public.afriflow_private_participation (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  shares integer not null check (shares >= 0),
  subscription_xof bigint not null check (subscription_xof >= 0),
  total_shares integer not null check (total_shares > 0 and shares <= total_shares),
  total_capital_xof bigint not null check (total_capital_xof >= subscription_xof),
  source_date date not null,
  source_revision text not null
);
alter table public.afriflow_private_participation enable row level security;
alter table public.afriflow_private_participation force row level security;
revoke all on table public.afriflow_private_participation from public, anon, authenticated, service_role;
grant select on table public.afriflow_private_participation to authenticated;
create policy afriflow_private_participation_self on public.afriflow_private_participation
 for select to authenticated
 using ((select auth.uid())=owner_id and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
