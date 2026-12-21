-- Starting tests: the knowledge test and the thinking-skills check, with per-subject and per-skill scores.
create table if not exists public.assessments (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('knowledge', 'skills')),
  taken_at    timestamptz not null default now(),
  total       integer not null default 0,
  correct     integer not null default 0,
  seconds     integer not null default 0,
  baseline    boolean not null default false,
  groups      jsonb not null default '[]',   -- score per subject or skill area
  topics      jsonb not null default '[]',   -- score per topic (knowledge test)
  missed      jsonb not null default '[]'    -- questions answered wrongly, for review
);
create index if not exists assessments_user_idx on public.assessments (user_id);

alter table public.assessments enable row level security;
drop policy if exists "own rows" on public.assessments;
create policy "own rows" on public.assessments for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
