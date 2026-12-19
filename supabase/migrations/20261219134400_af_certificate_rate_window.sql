create table public.af_certificate_windows (
  bucket integer primary key check (bucket between 0 and 65535),
  minute bigint not null,
  hits integer not null
);
alter table public.af_certificate_windows enable row level security;
revoke all on public.af_certificate_windows from public, anon, authenticated;
grant select,insert,update on public.af_certificate_windows to service_role;

-- Fixed-size counters. No address or certificate token stored.
create function public.af_allow_certificate_check(p_bucket integer)
returns boolean language sql volatile security invoker set search_path = '' as $$
  insert into public.af_certificate_windows as w(bucket, minute, hits)
  values (p_bucket, floor(extract(epoch from statement_timestamp()) / 60)::bigint, 1)
  on conflict (bucket) do update set
    hits = case when w.minute = excluded.minute then least(w.hits + 1, 61) else 1 end,
    minute = excluded.minute
  returning hits <= 60;
$$;
revoke all on function public.af_allow_certificate_check(integer) from public, anon, authenticated;
grant execute on function public.af_allow_certificate_check(integer) to service_role;
