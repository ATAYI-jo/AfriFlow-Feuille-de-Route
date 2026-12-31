begin;
create table public.afrimail_provision_settings (
 singleton boolean primary key default true check(singleton),
 enabled boolean not null default false,
 department_id text check(department_id ~ '^od-[A-Za-z0-9]+$'),
 free_limit integer check(free_limit between 1 and 20),
 check (not enabled or (department_id is not null and free_limit is not null))
);
alter table public.afrimail_provision_settings enable row level security;
revoke all on public.afrimail_provision_settings from public,anon,authenticated;
grant select on public.afrimail_provision_settings to service_role;
insert into public.afrimail_provision_settings(singleton,enabled) values(true,false);
commit;
