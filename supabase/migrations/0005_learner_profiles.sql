-- The welcome setup (onboarding): who the person is and what level they study at. One row per account.
create table if not exists public.learner_profiles (
  id           uuid primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role         text not null default '',
  level        text not null default '',
  grade        text not null default '',
  goals        jsonb not null default '[]',
  skipped      boolean not null default false,
  completed_at timestamptz not null default now()
);
create index if not exists learner_profiles_user_idx on public.learner_profiles (user_id);

alter table public.learner_profiles enable row level security;
drop policy if exists "own rows" on public.learner_profiles;
create policy "own rows" on public.learner_profiles for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
