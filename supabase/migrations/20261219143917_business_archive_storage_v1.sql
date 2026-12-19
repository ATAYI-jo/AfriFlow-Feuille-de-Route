-- A short-lived, single-use capability can only trigger an encrypted storage copy.
create table af_recovery.copy_jobs (
  day_utc date primary key references af_recovery.snapshots(day_utc) on delete cascade,
  ticket_hash bytea, expires_at timestamptz, request_id bigint,
  verified_at timestamptz, storage_path text, verified_bytes integer
);
alter table af_recovery.copy_jobs enable row level security;
revoke all on af_recovery.copy_jobs from public, anon, authenticated, service_role;
create function af_recovery.request_copy() returns bigint
language plpgsql security invoker set search_path='' as $fn$
declare d date:=(now() at time zone 'UTC')::date; ticket text; rid bigint;
begin
 if not exists(select 1 from af_recovery.snapshots where day_utc=d) then
   raise exception 'Missing current archive';
 end if;
 if exists(select 1 from af_recovery.copy_jobs where day_utc=d and verified_at is not null) then return null; end if;
 ticket:=encode(extensions.gen_random_bytes(32),'hex');
 insert into af_recovery.copy_jobs(day_utc,ticket_hash,expires_at)
 values(d,extensions.digest(ticket,'sha256'),now()+interval '3 minutes')
 on conflict(day_utc) do update set ticket_hash=excluded.ticket_hash,expires_at=excluded.expires_at;
 select net.http_post(
   url:='https://jgvwdpzevghfavmpjbqp.supabase.co/functions/v1/afriflow-archive-copy',
   headers:=jsonb_build_object('Content-Type','application/json','x-af-copy',ticket),
   body:='{}'::jsonb,timeout_milliseconds:=45000
 ) into rid;
 update af_recovery.copy_jobs set request_id=rid where day_utc=d;
 return rid;
end $fn$;
revoke all on function af_recovery.request_copy() from public, anon, authenticated, service_role;

create function public.af_take_encrypted_copy(ticket text) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare d date; result jsonb;
begin
 if ticket is null or ticket !~ '^[0-9a-f]{64}$' then return null; end if;
 update af_recovery.copy_jobs set ticket_hash=null
 where ticket_hash=extensions.digest(ticket,'sha256') and expires_at>now() and verified_at is null
 returning day_utc into d;
 if d is null then return null; end if;
 select jsonb_build_object('day',d,'path','business-v1/day-'||extract(isodow from d)::int||'.pgp',
   'content',encode(archive,'base64'),'bytes',octet_length(archive))
 into result from af_recovery.snapshots where day_utc=d;
 return result;
end $fn$;
revoke all on function public.af_take_encrypted_copy(text) from public,anon,authenticated;
grant execute on function public.af_take_encrypted_copy(text) to service_role;
create function public.af_ack_encrypted_copy(copy_day date,copy_bytes integer) returns boolean
language plpgsql security definer set search_path='' as $fn$
begin
 update af_recovery.copy_jobs j set verified_at=now(),verified_bytes=copy_bytes,
   storage_path='business-v1/day-'||extract(isodow from copy_day)::int||'.pgp'
 from af_recovery.snapshots s where j.day_utc=copy_day and s.day_utc=j.day_utc
 and j.ticket_hash is null and j.expires_at>now() and octet_length(s.archive)=copy_bytes;
 return found;
end $fn$;
revoke all on function public.af_ack_encrypted_copy(date,integer) from public,anon,authenticated;
grant execute on function public.af_ack_encrypted_copy(date,integer) to service_role;
select cron.schedule('afriflow-copy-daily-v1','25,45 2 * * *','select af_recovery.request_copy();');
