-- The study pet: one row per user (coins spent, and hunger / cleanliness / happiness at the time of the last update).
create table if not exists public.pets (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null default 'Kalabaw',
  spent       integer not null default 0,
  hunger      numeric not null default 70,
  clean       numeric not null default 70,
  happy       numeric not null default 70,
  fed_count   integer not null default 0,
  updated_at  timestamptz not null default now()
);
create index if not exists pets_user_idx on public.pets (user_id);

alter table public.pets enable row level security;
drop policy if exists "own rows" on public.pets;
create policy "own rows" on public.pets for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
