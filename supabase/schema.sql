-- Coffre personnel du Système.
-- À coller dans Supabase : SQL Editor → New query → Run.
-- Une ligne par compte. Les politiques empêchent un autre compte de la lire.

create table if not exists public.saves (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.saves enable row level security;

drop policy if exists "Lire son coffre" on public.saves;
drop policy if exists "Créer son coffre" on public.saves;
drop policy if exists "Modifier son coffre" on public.saves;
drop policy if exists "Supprimer son coffre" on public.saves;

create policy "Lire son coffre"
  on public.saves for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Créer son coffre"
  on public.saves for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Modifier son coffre"
  on public.saves for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Supprimer son coffre"
  on public.saves for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, update, delete on table public.saves to authenticated;
