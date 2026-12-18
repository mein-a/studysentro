-- Topic progress for the Duolingo-style path: finished topics and XP per material.
create table if not exists public.topic_progress (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  doc_key     text not null,                 -- which material, e.g. "note:<id>"
  done        jsonb not null default '[]',   -- titles of finished topics
  xp          integer not null default 0,
  updated_at  timestamptz not null default now()
);
create index if not exists topic_progress_user_idx on public.topic_progress (user_id);

alter table public.topic_progress enable row level security;
drop policy if exists "own rows" on public.topic_progress;
create policy "own rows" on public.topic_progress for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
