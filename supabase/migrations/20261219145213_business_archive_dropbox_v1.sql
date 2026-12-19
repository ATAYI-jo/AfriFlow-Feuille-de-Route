-- Independent of the Storage copy. Only a single-use ticket travels through pg_net.
create table af_recovery.dropbox_slots (
  slot smallint primary key check (slot between 1 and 7),
  requested_day date not null,
  ticket_hash bytea, expires_at timestamptz, request_id bigint,
  verified_day date, verified_at timestamptz, verified_bytes integer, revision text
);
alter table af_recovery.dropbox_slots enable row level security;
revoke all on af_recovery.dropbox_slots from public,anon,authenticated,service_role;

create function af_recovery.request_dropbox() returns bigint
language plpgsql security invoker set search_path='' as $fn$
declare d date:=(now() at time zone 'UTC')::date; i integer:=extract(isodow from d)::int;
  ticket text; rid bigint;
begin
 if not pg_try_advisory_xact_lock(7561794163) then return null; end if;
 if not exists(select 1 from af_recovery.snapshots where day_utc=d) then
   raise exception 'Missing current archive';
 end if;
 if exists(select 1 from af_recovery.dropbox_slots where slot=i
           and (verified_day=d or expires_at>now())) then return null; end if;
 ticket:=encode(extensions.gen_random_bytes(32),'hex');
 insert into af_recovery.dropbox_slots(slot,requested_day,ticket_hash,expires_at)
 values(i,d,extensions.digest(ticket,'sha256'),now()+interval '3 minutes')
 on conflict(slot) do update set requested_day=d,ticket_hash=excluded.ticket_hash,expires_at=excluded.expires_at;
 select net.http_post(
   url:='https://jgvwdpzevghfavmpjbqp.supabase.co/functions/v1/afriflow-archive-dropbox',
   headers:=jsonb_build_object('Content-Type','application/json','x-af-copy',ticket),
   body:='{}'::jsonb,timeout_milliseconds:=55000
 ) into rid;
 update af_recovery.dropbox_slots set request_id=rid where slot=i;
 return rid;
end $fn$;
revoke all on function af_recovery.request_dropbox() from public,anon,authenticated,service_role;

create function public.af_claim_dropbox_copy(ticket text) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare job af_recovery.dropbox_slots%rowtype; result jsonb;
begin
 if ticket is null or ticket !~ '^[0-9a-f]{64}$' then return null; end if;
 update af_recovery.dropbox_slots set ticket_hash=null
 where ticket_hash=extensions.digest(ticket,'sha256') and expires_at>now() and verified_day is distinct from requested_day
 returning * into job;
 if not found then return null; end if;
 select jsonb_build_object('day',job.requested_day,'slot',job.slot,'previous',job.revision,
   'content',encode(archive,'base64'),'bytes',octet_length(archive))
 into result from af_recovery.snapshots where day_utc=job.requested_day;
 return result;
end $fn$;
revoke all on function public.af_claim_dropbox_copy(text) from public,anon,authenticated;
grant execute on function public.af_claim_dropbox_copy(text) to service_role;

create function public.af_ack_dropbox_copy(copy_day date,copy_bytes integer,copy_rev text) returns boolean
language plpgsql security definer set search_path='' as $fn$
begin
 update af_recovery.dropbox_slots j set verified_day=copy_day,verified_at=now(),
    verified_bytes=copy_bytes,revision=copy_rev,expires_at=null
 from af_recovery.snapshots s where j.requested_day=copy_day and s.day_utc=copy_day
 and j.ticket_hash is null and j.expires_at>now() and octet_length(s.archive)=copy_bytes
 and length(copy_rev) between 1 and 128;
 return found;
end $fn$;
revoke all on function public.af_ack_dropbox_copy(date,integer,text) from public,anon,authenticated;
grant execute on function public.af_ack_dropbox_copy(date,integer,text) to service_role;

select cron.schedule('afriflow-dropbox-daily-v1','30,50 2 * * *','select af_recovery.request_dropbox();');
