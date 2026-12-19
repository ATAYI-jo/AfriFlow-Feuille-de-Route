-- Keep existing membership and grants. Require elevated assurance after TOTP enrollment.
create or replace function public.af_is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.afriflow_admins a where lower(a.email) = public.af_email())
     and (coalesce(auth.jwt()->>'aal','') = 'aal2' or not exists (
       select 1 from auth.mfa_factors f
       where f.user_id = auth.uid() and f.status = 'verified' and f.factor_type = 'totp'
     ));
$$;
