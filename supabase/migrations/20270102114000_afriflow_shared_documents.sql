-- Documents partagés aux associés (2027-01-02)
-- Un administrateur marque explicitement, document par document, les
-- fichiers Dropbox visibles par tous les associés approuvés
-- (shareholder_approved). Rien n'est partagé automatiquement ; les
-- documents sensibles (statuts, passeports, CNIB, CV, signatures,
-- secrets) sont bloqués côté serveur dans afriflow-dropbox-admin.
-- Table accessible uniquement via la clé service-role de la fonction :
-- RLS activée et forcée, aucune policy client.
create table if not exists public.afriflow_shared_documents (
  path text primary key,
  name text not null,
  size bigint not null default 0,
  modified timestamptz,
  shared_by text not null,
  shared_at timestamptz not null default now()
);
alter table public.afriflow_shared_documents enable row level security;
alter table public.afriflow_shared_documents force row level security;
revoke all on public.afriflow_shared_documents from anon, authenticated;
