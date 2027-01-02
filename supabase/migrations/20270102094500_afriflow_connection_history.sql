-- Historique des connexions (œil Accueil).
-- Source réelle : af_app_state.version_receipts (signal de démarrage,
-- 90 jours). Admin : tous les associés approuvés. Membre approuvé
-- (collaborator / shareholder_approved) : ses propres signaux seulement.
create or replace function public.af_connection_history()
returns table(user_id uuid, display_name text, device text,
              first_seen timestamptz, last_seen timestamptz, is_self boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  who uuid := auth.uid();
  is_admin boolean := public.af_is_admin() is true;
begin
  if who is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  if not is_admin and not exists (
    select 1 from public.afriflow_market_profiles p
    where p.user_id = who
      and p.access_mode in ('collaborator', 'shareholder_approved')
  ) then
    raise exception 'Membres approuvés uniquement' using errcode = '42501';
  end if;
  return query
    select r.member,
           coalesce(nullif(d.display_name, ''),
                    nullif(trim(coalesce(d.first_name, '') || ' ' ||
                                coalesce(d.last_name, '')), ''),
                    'Membre AfriFlow'),
           r.device, r.first_seen, r.last_seen, r.member = who
    from af_app_state.version_receipts r
    join public.afriflow_market_profiles p
      on p.user_id = r.member and p.access_mode = 'shareholder_approved'
    left join public.afriflow_member_directory d on d.user_id = r.member
    where r.last_seen >= now() - interval '90 days'
      and (is_admin or r.member = who)
    order by r.last_seen desc;
end $$;
revoke all on function public.af_connection_history() from public, anon, authenticated;
grant execute on function public.af_connection_history() to authenticated;
