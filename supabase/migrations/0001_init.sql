-- StudySentro database schema for Supabase (PostgreSQL).
--
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run
-- (or with the Supabase CLI: `supabase db push`).
--
-- Every table belongs to one user (user_id) and has Row Level Security turned on, so a signed-in
-- user can only ever read or change their own rows, even though the app talks to the database
-- directly from the browser with the public "anon" key.

-- ---------------------------------------------------------------------------
-- Profiles: first/last name of each account (the email and password live in Supabase Auth).
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  first_name  text not null default '',
  last_name   text not null default '',
  email       text not null default '',
  created_at  timestamptz not null default now()
);

-- Creates the profile automatically when someone signs up (names come from the sign-up form).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, first_name, last_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Library: subjects and resources.
-- ---------------------------------------------------------------------------
create table if not exists public.subjects (
  id           uuid primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  name         text not null,
  description  text not null default '',
  created_at   timestamptz not null default now()
);

create table if not exists public.resources (
  id           uuid primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  subject_id   uuid references public.subjects (id) on delete set null,
  title        text not null,
  description  text not null default '',
  type         text not null check (type in ('link', 'note', 'file')),
  location     text not null default ''   -- the URL, the note text, or the file name
);

-- ---------------------------------------------------------------------------
-- Study Planner: tasks and calendar events.
-- ---------------------------------------------------------------------------
create table if not exists public.tasks (
  id           uuid primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  subject_id   uuid references public.subjects (id) on delete set null,
  title        text not null,
  description  text not null default '',
  due_date     date,
  priority     text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status       text not null default 'pending' check (status in ('pending', 'completed'))
);

create table if not exists public.events (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  title       text not null,
  date        date not null,
  all_day     boolean not null default false,
  start_time  text not null default '',   -- HH:MM, empty for all-day events
  end_time    text not null default '',
  location    text not null default '',
  source      text not null default 'manual' check (source in ('manual', 'imported')),
  uid         text                         -- id from an imported .ics file (used to skip duplicates)
);

-- ---------------------------------------------------------------------------
-- Study Tools: decks, flashcards, quiz scores, notes.
-- ---------------------------------------------------------------------------
create table if not exists public.decks (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  subject_id  uuid references public.subjects (id) on delete set null,
  name        text not null,
  created_at  timestamptz not null default now()
);

create table if not exists public.cards (
  id        uuid primary key,
  user_id   uuid not null references auth.users (id) on delete cascade,
  deck_id   uuid not null references public.decks (id) on delete cascade,
  front     text not null,
  back      text not null,
  box       integer not null default 1 check (box between 1 and 5),   -- mastery level 1 (new) to 5
  due       date not null default current_date,                        -- next review day
  ease      numeric not null default 2.5,                              -- Smart Recall: how easy the card is
  interval_days integer not null default 0,                            -- days until the next review
  reps      integer not null default 0,                                -- successful reviews in a row
  lapses    integer not null default 0,                                -- times it was forgotten
  last_reviewed timestamptz                                            -- when it was last reviewed
);

create table if not exists public.quiz_results (
  id        uuid primary key,
  user_id   uuid not null references auth.users (id) on delete cascade,
  deck_id   uuid references public.decks (id) on delete set null,
  score     integer not null,
  total     integer not null,
  taken_at  timestamptz not null default now()
);

create table if not exists public.notes (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  subject_id  uuid references public.subjects (id) on delete set null,
  title       text not null,
  body        text not null default '',
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Focus sessions: finished-session reports and highlights/annotations.
-- ---------------------------------------------------------------------------
create table if not exists public.focus_reports (
  id              uuid primary key,
  user_id         uuid not null references auth.users (id) on delete cascade,
  kind            text not null check (kind in ('quiz', 'notes', 'cards')),
  subject_name    text not null default '',
  material_titles jsonb not null default '[]',
  minutes         integer not null,
  used_seconds    integer not null,
  ended_by        text not null check (ended_by in ('submitted', 'time', 'exit')),
  started_at      timestamptz not null,
  interruptions   jsonb not null default '[]',
  score           integer not null default 0,
  total           integer not null default 0,
  highlights      integer not null default 0,
  annotations     jsonb not null default '[]',
  missed          jsonb not null default '[]'
);

create table if not exists public.marks (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  doc_key     text not null,          -- which material, e.g. "note:<id>"
  start_pos   integer not null,       -- -1 = a note on the whole material
  end_pos     integer not null,
  comment     text not null default '',
  created_at  timestamptz not null default now()
);


-- ---------------------------------------------------------------------------
-- Question bank: proper multiple-choice questions made from imported material.
-- ---------------------------------------------------------------------------
create table if not exists public.questions (
  id           uuid primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  subject_id   uuid references public.subjects (id) on delete set null,
  deck_id      uuid,                         -- the flashcard deck it was made with (if any)
  note_id      uuid,                         -- the note it was made from (if any)
  topic        text not null default '',
  prompt       text not null,
  options      jsonb not null,               -- four answer choices
  answer       text not null,                -- the correct choice
  explanation  text not null default '',
  origin       text not null default 'rules' check (origin in ('ai', 'rules')),
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Review log: one row per answered card/question. Feeds Smart Recall, the Study Method Audit,
-- the Adaptive Study Scheduler and the Retention Score Dashboard.
-- ---------------------------------------------------------------------------
create table if not exists public.review_events (
  id          uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  item_type   text not null check (item_type in ('card', 'question')),
  item_id     uuid not null,
  deck_id     uuid,
  subject_id  uuid references public.subjects (id) on delete set null,
  rating      text not null,                 -- again / hard / good / easy / right / wrong
  correct     boolean not null,
  mode        text not null default 'flashcards',  -- flashcards / quiz / session
  at          timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Per-user study settings (daily time budget and exam date for the Adaptive Study Scheduler).
-- ---------------------------------------------------------------------------
create table if not exists public.settings (
  id             uuid primary key,
  user_id        uuid not null unique references auth.users (id) on delete cascade,
  daily_minutes  integer not null default 45 check (daily_minutes between 5 and 600),
  exam_date      date
);

-- ---------------------------------------------------------------------------
-- AI usage counter (used by the study-ai Edge Function to limit calls per user per day).
-- Only the service role can read or write it: RLS is on and there are no policies.
-- ---------------------------------------------------------------------------
create table if not exists public.ai_usage (
  user_id  uuid not null references auth.users (id) on delete cascade,
  day      date not null default current_date,
  calls    integer not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;

-- Indexes: every query filters by the owner.
create index if not exists subjects_user_idx      on public.subjects (user_id);
create index if not exists resources_user_idx     on public.resources (user_id);
create index if not exists tasks_user_due_idx     on public.tasks (user_id, due_date);
create index if not exists events_user_date_idx   on public.events (user_id, date);
create index if not exists decks_user_idx         on public.decks (user_id);
create index if not exists cards_deck_idx         on public.cards (deck_id);
create index if not exists cards_user_due_idx     on public.cards (user_id, due);
create index if not exists quiz_results_user_idx  on public.quiz_results (user_id);
create index if not exists notes_user_idx         on public.notes (user_id);
create index if not exists focus_reports_user_idx on public.focus_reports (user_id);
create index if not exists marks_user_doc_idx     on public.marks (user_id, doc_key);
create index if not exists questions_user_idx     on public.questions (user_id, note_id);
create index if not exists review_events_user_idx on public.review_events (user_id, at);

-- ---------------------------------------------------------------------------
-- Row Level Security: each user can only touch their own rows.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

do $$
declare
  t text;
begin
  foreach t in array array[
    'subjects', 'resources', 'tasks', 'events', 'decks', 'cards',
    'quiz_results', 'notes', 'focus_reports', 'marks', 'questions', 'review_events', 'settings'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format(
      'create policy "own rows" on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- The sign-up trigger function must not be callable through the public API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Extra indexes on foreign keys (keeps deletes and joins fast).
create index if not exists resources_subject_idx     on public.resources (subject_id);
create index if not exists tasks_subject_idx         on public.tasks (subject_id);
create index if not exists decks_subject_idx         on public.decks (subject_id);
create index if not exists quiz_results_deck_idx     on public.quiz_results (deck_id);
create index if not exists notes_subject_idx         on public.notes (subject_id);
create index if not exists questions_subject_idx     on public.questions (subject_id);
create index if not exists review_events_subject_idx on public.review_events (subject_id);
