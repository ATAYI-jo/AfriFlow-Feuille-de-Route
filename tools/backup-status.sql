select exists(
 select 1 from af_recovery.snapshots s join af_recovery.copy_jobs j using(day_utc)
 join storage.objects o on o.bucket_id='afriflow-recovery-private-v1' and o.name=j.storage_path
 join storage.buckets b on b.id=o.bucket_id
 where s.day_utc=((now() at time zone 'UTC')-interval '3 hours')::date
 and not b.public and j.verified_at is not null and s.table_count>=28
 and j.verified_bytes=octet_length(s.archive) and j.verified_bytes=(o.metadata->>'size')::bigint
) as backup_verified,
exists(select 1 from af_recovery.dropbox_slots d
 join af_recovery.snapshots s on s.day_utc=d.verified_day
 where d.verified_day=((now() at time zone 'UTC')-interval '3 hours')::date
 and d.verified_at is not null and d.verified_bytes=octet_length(s.archive)
 and d.revision is not null) as dropbox_verified,
(select max(verified_day) from af_recovery.dropbox_slots) as last_dropbox,
(select count(*)=3 from cron.job where active and jobname in ('afriflow-business-daily-v1','afriflow-copy-daily-v1','afriflow-dropbox-daily-v1')) as scheduled, (select max(day_utc) from af_recovery.copy_jobs where verified_at is not null) as last_verified;
