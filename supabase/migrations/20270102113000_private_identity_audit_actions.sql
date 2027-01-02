-- Allow auditing manual pairing and pairing corrections.
-- The original check only allowed ('import','read_self','read_admin'),
-- so 'import_manual' audit rows were silently rejected, and the new
-- unpair/repair actions need their own audit entries.
alter table public.afriflow_private_identity_audit
  drop constraint if exists afriflow_private_identity_audit_action_check;
alter table public.afriflow_private_identity_audit
  add constraint afriflow_private_identity_audit_action_check
  check (action in ('import','import_manual','read_self','read_admin','unpair','repair'));
