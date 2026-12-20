-- Badge éditorial réservé aux administrateurs par la politique UPDATE déjà en place.
-- Pas de modification is_active, de droits de publication ni de données existantes.
alter table public.afriflow_market_products
  add column afriflow_badge text not null default 'none'
  constraint afriflow_market_products_badge_check
  check (afriflow_badge in ('none', 'made', 'verified'));
