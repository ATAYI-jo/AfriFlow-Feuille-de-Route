-- Run only with a trusted database owner. All work tables are temporary.
begin;
do $test$
declare b record;doc jsonb;t text; n bigint:=0; c bigint; k integer:=0; mismatch boolean;
begin
 select * into strict b from af_recovery.snapshots order by day_utc desc limit 1;
 select extensions.pgp_sym_decrypt(b.archive,decrypted_secret)::jsonb into strict doc
 from vault.decrypted_secrets where name='afriflow_recovery_v1';
 if doc->>'format' is distinct from 'afriflow-business-v1' then raise exception 'Unexpected backup format'; end if;
 for t in select jsonb_object_keys(doc->'tables') loop
   if t !~ '^afriflow_[a-z0-9_]+$' then raise exception 'Unexpected object'; end if;
   execute format('create temp table %I on commit drop as select * from jsonb_populate_recordset(null::public.%I,$1)', 'drill_'||t,t)
     using doc->'tables'->t;
   get diagnostics c = row_count;
   execute format('select exists(select value from jsonb_array_elements($1) except all select to_jsonb(d) from pg_temp.%I d)','drill_'||t)
     into mismatch using doc->'tables'->t;
   if mismatch or c <> jsonb_array_length(doc->'tables'->t) then raise exception 'Round trip failed for %', t; end if;
   n:=n+c; k:=k+1;
 end loop;
 if n<>b.row_count or k<>b.table_count then raise exception 'Incorrect archive totals'; end if;
 perform set_config('afriflow.restore_status',jsonb_build_object('tables',k,'rows',n,'day',b.day_utc)::text,true);
end $test$;
select current_setting('afriflow.restore_status')::jsonb as restored_in_temporary_tables;
rollback;
