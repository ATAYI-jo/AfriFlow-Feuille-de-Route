-- Align the mode guard with the existing authenticated meeting-scheduler policy.
-- This keeps the existing approved-censor and MFA-checked administrator boundary.
create or replace function public.af_guard_meeting_mode() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and old.key=new.key and old.value->>'mode' is not distinct from new.value->>'mode'
     and old.value->>'link' is not distinct from new.value->>'link' then return new; end if;
  if not public.af_is_meeting_scheduler() then
    raise exception 'Seuls les administrateurs autorisés et les censeurs choisissent le mode de réunion' using errcode='42501';
  end if;
  return new;
end $$;
revoke all on function public.af_guard_meeting_mode() from public,anon,authenticated;
