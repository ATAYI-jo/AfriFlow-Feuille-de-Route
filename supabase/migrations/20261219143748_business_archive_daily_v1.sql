-- Logical copies of business data only. No account credentials or configuration keys.
create schema af_recovery;
revoke all on schema af_recovery from public, anon, authenticated, service_role;
create table af_recovery.snapshots (
  day_utc date primary key,
  taken_at timestamptz not null,
  archive bytea not null check(octet_length(archive) between 1 and 16777216),
  table_count integer not null,
  row_count bigint not null
);
revoke all on af_recovery.snapshots from public, anon, authenticated, service_role;
alter table af_recovery.snapshots enable row level security;
do $setup$
begin
 if not exists(select 1 from vault.secrets where name='afriflow_recovery_v1') then
   perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'afriflow_recovery_v1','AfriFlow business archive key v1. Keep a separate offline recovery copy.');
 end if;
end $setup$;

create function af_recovery.capture() returns void
language plpgsql security invoker set search_path = '' as $body$
declare
  t text; batch jsonb; content jsonb := '{}'::jsonb; n bigint:=0; k integer:=0;
  captured timestamptz:=statement_timestamp(); encrypted bytea; passphrase text;
  source_tables constant text[] := array[
    'afriflow_access_audit','afriflow_admins','afriflow_attendance_events','afriflow_certificates',
    'afriflow_cod_orders','afriflow_cod_routes','afriflow_journals','afriflow_market_products',
    'afriflow_market_profiles','afriflow_market_variants','afriflow_media','afriflow_member_directory',
    'afriflow_member_ids','afriflow_participants','afriflow_partner_dispute_audit',
    'afriflow_partner_dispute_files','afriflow_partner_disputes','afriflow_partner_dropbox_files',
    'afriflow_partner_event_reads','afriflow_partner_events','afriflow_partner_markets',
    'afriflow_partner_orders','afriflow_partner_sales_reports','afriflow_partner_terms',
    'afriflow_profiles','afriflow_push_settings','afriflow_roadmap','afriflow_state'];
begin
 if not pg_try_advisory_xact_lock(7561794162) then return; end if;
 select decrypted_secret into strict passphrase from vault.decrypted_secrets where name='afriflow_recovery_v1';
 if length(passphrase) is distinct from 64 then raise exception 'Missing recovery key'; end if;
 foreach t in array source_tables loop
    execute format('select coalesce(jsonb_agg(to_jsonb(r)),''[]''::jsonb) from public.%I r',t) into batch;
    n:=n+jsonb_array_length(batch); k:=k+1;
    content:=content || jsonb_build_object(t,batch);
 end loop;
 content:=jsonb_build_object('format','afriflow-business-v1','taken_at',captured,'tables',content);
 encrypted:=extensions.pgp_sym_encrypt(content::text,passphrase,'cipher-algo=aes256,compress-algo=1,compress-level=6');
 if extensions.pgp_sym_decrypt(encrypted,passphrase)::jsonb is distinct from content then
   raise exception 'Archive validation failed';
 end if;
 insert into af_recovery.snapshots values ((captured at time zone 'UTC')::date,captured,encrypted,k,n)
 on conflict (day_utc) do nothing;
 delete from af_recovery.snapshots where day_utc in
   (select day_utc from af_recovery.snapshots order by day_utc desc offset 7);
end $body$;
revoke all on function af_recovery.capture() from public, anon, authenticated, service_role;
select cron.schedule('afriflow-business-daily-v1','15 2 * * *',
  'begin isolation level repeatable read; select af_recovery.capture(); commit;');
