-- Exams announced by teachers and scores read from classes (Smart inbox, Google Classroom, Microsoft Teams).
create table if not exists public.exams (
  id           uuid primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  subject_id   text not null default '',
  subject_name text not null default '',
  title        text not null default '',
  date         text not null,
  time         text not null default '',
  topics       jsonb not null default '[]',
  source       text not null default 'manual',
  key          text not null default '',
  event_id     text not null default ''
);
create index if not exists exams_user_idx on public.exams (user_id);

create table if not exists public.grades (
  id           uuid primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  subject_id   text not null default '',
  subject_name text not null default '',
  title        text not null default '',
  score        double precision not null default 0,
  max          double precision not null default 0,
  date         text not null,
  source       text not null default 'manual',
  key          text not null default ''
);
create index if not exists grades_user_idx on public.grades (user_id);

alter table public.exams enable row level security;
alter table public.grades enable row level security;
drop policy if exists "own rows" on public.exams;
drop policy if exists "own rows" on public.grades;
create policy "own rows" on public.exams for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own rows" on public.grades for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
