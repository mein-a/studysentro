# StudySentro 1.0 alpha

A study web app: plan your study, import your own material, and turn it into flashcards, quiz
questions and notes. It tracks what you remember and plans what to study next.

## What is in the alpha

| Area                                    | What it does                                                                                                                                                      |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dashboard, Library, Plan & Progress** | Subjects, resources, tasks, a calendar with Google/Microsoft `.ics` import, light and dark theme                                                                  |
| **Import document**                     | `.txt`, `.md`, `.docx`, `.pdf` and photos of handwriting (OCR). Rejects material that is not about learning (you can override it)                                 |
| **Study Session** (Study Tools tab)     | Focused sessions with Focus Lock, flashcards (decks and Smart review), notes, practice quizzes                                                                    |
| **Question bank**                       | Complete multiple-choice questions (four same-type choices and an explanation), separate from flashcards. Written by AI or, as a fallback, by a rule-based writer |
| **Notes**                               | Headings, bullets, formulas, `[table]`, `[diagram]` (simple arrows) and `[mermaid]` blocks, highlights and annotations                                            |
| **Progress**                            | Retention score, today's adaptive study plan, study method audit                                                                                                  |
| **Smart Recall Engine**                 | SM-2-style scheduling with four ratings and a forgetting-curve estimate                                                                                           |
| **Loading screen**                      | The carabao mascot runs in place (`components/common/RunningMascot.tsx`; replace `src/assets/images/mascot-run.png` to change it)                                 |
| **Interleaving**                        | Switch in quiz sessions; Smart review mixes decks                                                                                                                 |

AI and the rule-based tools are labelled apart. Rule-based tools are not AI. The retention score,
plan and audit are estimates from your activity inside the app, not exam predictions.

### Notes syntax

```
[table]
Unit | Bits | Example
Byte | 8 | one character
[/table]

[diagram]
Input -> Process -> Output
[/diagram]

[mermaid]
flowchart TD
  A[Start] --> B{Question?}
[/mermaid]
```

## Run it locally

```bash
npm install        # also copies the OCR files into public/ocr
npm run dev        # http://localhost:5173
```

Other scripts: `npm run build`, `npm run preview`, `npm run lint`, `npm run typecheck`, `npm run format`.
Needs Node 20 or newer.

With no environment values set, the app runs in **local mode**: accounts and data stay in this
browser (localStorage). Clear the browser data and they are gone.

## Deploy to Vercel

1. Push the project to GitHub (`.env`, `node_modules`, `dist` and `public/ocr` are ignored).
2. In Vercel choose **Add New → Project**, import the repository. `vercel.json` already sets the
   Vite framework, `npm run build` and the `dist` output.
3. Optional, for cloud accounts and AI: under **Settings → Environment Variables** add
   `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (see `.env.example`), then redeploy.
   Without them the deployed site runs in local mode.

The app uses hash URLs (`/#/app/...`), so refreshing a page never needs a server rewrite. The OCR
files are generated during `npm install` on Vercel, so they are not stored in the repository.

## Cloud (optional, Supabase)

- `supabase/migrations/0001_init.sql`: tables with row-level security (each user sees only their rows).
- `supabase/functions/study-ai`: Edge Function that writes questions, cards and notes with AI. Set
  ONE of these secrets in Supabase (Edge Functions → Secrets):
  - `GEMINI_API_KEY`: Google Gemini, which has a free tier (key from aistudio.google.com). Optional
    `GEMINI_MODEL` (default `gemini-3.5-flash-lite`); pick a model that is free for your account.
  - `ANTHROPIC_API_KEY`: Claude (paid; needs API credit). Optional `ANTHROPIC_MODEL`.
    If both are set, Gemini is used. Each user is limited to 80 AI calls per day by the app; free
    plans also have their own limits. "Generate with AI" makes 3 calls.
- Pages read and write a local copy; `services/sync.ts` sends changes in the background and
  retries when you are back online. Settings → Cloud sync shows the state.
- The publishable (anon) key is public by design. Never put the Anthropic key or a service-role
  key in `.env` or in the front end.
- If email confirmation is on in Supabase, new accounts must confirm by email before signing in.

## Project layout

```
src/
  pages/        one folder per screen (Dashboard, Library, Planner, StudyTools, Notes, Focus, Progress, Settings, auth)
  components/   shared UI (common, layout, feedback)
  services/     data access (localStorage store, Supabase client, sync, AI client)
  utils/        rules and engines: recall, retention, scheduler, audit, quiz, generate, topics ...
  types/        TypeScript types
  styles/       variables (themes), base, components
supabase/       migration and Edge Function
scripts/        copy-ocr-assets.mjs
```

## Known limits (alpha)

- A web page cannot stop you from switching apps or closing the tab. Focus Lock detects and
  records interruptions; it cannot block them.
- OCR of handwriting is less accurate than print. Check the text before keeping it.
- The main bundle is about 190 kB gzipped. The PDF reader, OCR and Mermaid load only when used.
- Features that need AI do nothing until an AI key (Gemini or Claude) is set.

## Topic path and teach-back (new)

- Notes show a Duolingo-style path: one node per topic, a progress bar and XP (`components/common/TopicPath.tsx`, `utils/topicProgress.ts`). Progress is kept in this browser only.
- In a notes focus session each topic ends with an optional teach-back (word-match check, not AI) and a Finish topic button (+10 XP, +5 bonus).
- Untitled text is named by defined term, repeated two-word phrase, then keywords (`utils/topics.ts`).

## Setup notes for the latest changes

- Run `supabase/migrations/0002_topic_progress.sql` in the Supabase SQL editor (already applied to the project used during development).
- Redeploy the `study-ai` Edge Function from `supabase/functions/study-ai/index.ts`; it now has a `grade` task for AI-graded Teach-Back.
- Study entry points are merged: the header's "Study Session" opens one page with "Study" and "Import document" tabs.

## Tutorial and announcements

- First login opens a pointing tutorial: it highlights real buttons and sections and explains each one (`src/data/tourSteps.ts`, `src/components/common/Tour.tsx`). Replay it with the `?` button in the header or Settings › Tutorial.
- Announcements (`src/data/announcements.ts`) show once per user as a bar under the header. Add an entry with a new `id` to announce an update.

## Study pet (switched off)

- Currently disabled because it is under development: the flag `pet` in `src/data/features.ts` is `false`, so the sidebar link, page, tutorial steps and announcement are hidden. Set it to `true` to bring it back.
- Sidebar › Pet. Study XP (from finishing topics and Teach-Back) is the coin; food costs coins, washing is free (scrub the pet), and "Catch the treats" gives happiness. Stats drop with real time; the pet never dies, it only gets sleepy.
- Logic in `src/utils/pet.ts`, page in `src/pages/Pet/`. Run `supabase/migrations/0003_pet.sql` to sync the pet (already applied to the development project).

## Subjects first

- Everything is organised by subject. With no subject, Study Session only shows "Create a subject to begin".
- The subject bar at the top picks the subject; Import, flashcards, notes, quizzes, focused sessions and the study path all work on that subject only. Older items without a subject can be moved into the chosen subject from the bar.
- Study path: the subject's notes are divided into topics and shown as a Duolingo-style trail (`src/pages/StudyTools/StudyPath.tsx`).
- Focus sessions go to full screen automatically; leaving full screen is recorded as an interruption.

## AI source (cloud or none)

- AI runs in the cloud only: Gemini through the `study-ai` Supabase Edge Function (the key stays in Supabase secrets, 80 calls per user per day). Settings › AI source can switch it off.
- The in-browser model (WebLLM) was removed: it needed a large download and gave weaker results.
- With no cloud connection, AI switched off, or the daily limit used up, the rule-based tools write the cards, questions and notes instead, and the import says so.
- The text of an imported document is sent to Google Gemini when the AI is on; the import page says this.

## Automatic import

- Choosing a file on Study Tools › Import document now does everything: it reads the file, checks that it looks like study material, then writes flashcards, quiz questions and a note (split into topics, which become the study path) with the active AI (cloud or in-browser) and saves them straight into the current subject.
- If no AI is on, or a part fails, the rule-based tools fill that part. The summary says which source wrote what.
- Documents that fail the study-material check are still rejected, with a "use it anyway" button.
- Tick "Let me review…" on the import page (remembered in `ss.importReview`) to keep the old review-then-save flow.

## Progress charts and Library ↔ Study Session

- Plan & Progress › Progress opens with a "Progress overview": number tiles (focus time, accuracy, streak, topics, XP, cards) and hand-drawn SVG charts (focus time and answers per day, accuracy, quiz session scores, memory strength donut, forgetting forecast, task donut, 12-week activity calendar, topics and cards per subject). No chart library; `src/components/charts/Charts.tsx`, `src/pages/Progress/ProgressCharts.tsx`. A subject filter limits every chart to one subject.
- My Library and the Study Session share the same subjects. With no subject, both open a "Create a subject first" pop-up (`SubjectPopup`). Library's Import button opens the Study Session import for the chosen subject, each subject card has Study / Import buttons and counts, and every document imported in the Study Session is also listed in the Library.

## Habit illustrations and Browse the web

- Each habit in the Study habits check-up now has its own small illustration (`HabitArt.tsx`, data from `utils/habitVisuals.ts`): testing vs reading bar with the 50% goal, a 14-day answer timeline, coloured deck-switch dots, a 14-day studied calendar, interruption bars per focus session, and a difficulty scale with the 70-90% sweet spot.
- My Library › "Browse the web" searches Wikipedia, Wikibooks and Wikiversity (they allow requests from the browser; most other sites do not). Adding a page imports its text like an uploaded document, into an existing subject or a new subject named after the page, and keeps the link in the Library. Code: `services/webSources.ts`, `pages/Library/BrowseWeb.tsx`. Page text is CC BY-SA.

## Starting test

- Plan & Progress › Starting test has two tests. The **knowledge test** takes 10 to 100 questions from the question banks of all your subjects, shared fairly between them. Its answers are also logged in your progress (retention, scheduler, habit check-up), and the result shows strengths and weaknesses by subject and topic, with a button to study the weakest subject. The first one is saved as your **starting point**, and later tests show the change since then.
- The **thinking-skills check** is 30 freshly generated puzzles in six areas: letter and number series, verbal reasoning, matrix reasoning (3x3 picture grid), mental rotation (block shapes), working memory (digit span) and numeracy. The item types follow the International Cognitive Ability Resource (Condon & Revelle, 2014; doi 10.5334/jopd.25). No ICAR item is copied (the item pool is licensed for scientific use only); everything is generated by `utils/skillTest.ts`, and a script check of 9,000 generated items confirmed unique right answers. It is practice, **not an IQ test**: it is not validated or normed and shows no IQ number.
- Why a starting test at all: the pretesting effect (Richland, Kornell & Kao, 2009, doi 10.1037/a0016496): trying questions before learning helps later learning when the answers are shown afterwards, which is why every missed question is listed with its answer. The Starting test tab has a "Research behind these tests" section with these references.
- Results are stored in the synced `assessment` collection (table `assessments`, migration `0004_assessments.sql`; apply it in Supabase before deploying, otherwise only the sync of these results fails).

## IQ-style practice test

Plan & Progress › Starting test has a third card, **IQ-style practice test** (`src/utils/iqStyleTest.ts`). It has 30
generated puzzles in six areas, written in the formats common on online IQ and aptitude websites: growing-gap and
double-and-add number series, odd number/word out, number pyramids, "a ★ b" operations, letter codes (reverse, shift),
months series, dictionary order, syllogisms, ranking, blood relations, overlapping groups, line and circle positions,
direction sense, painted cubes, dice, work-rate, age, ratio, consecutive numbers, fractions of money, and calendar and
clock puzzles.

- No question is copied from any website or book. Each puzzle comes from our own template, so numbers and names change.
- These puzzles are **not research-validated** and have no norms. The result has no IQ number and only compares you with
  your own earlier attempts. The research-based thinking-skills check (ICAR item types) is unchanged and separate.
- Stored as a `skills` assessment whose group ids start with `iq-` (`kindOf()` in `types/assessment.ts`), so no database
  migration was needed.

## Welcome setup (onboarding)

The first time someone opens the app, a full-screen **welcome setup** comes before the dashboard
(`src/pages/Onboarding/Onboarding.tsx`, choices in `src/data/onboarding.ts`):

1. Who are you? (student, teacher or tutor, parent or guardian, self-learner, other)
2. Level (kindergarten, elementary, junior high, senior high, college, vocational, graduate school, working) and the grade or year
3. What do you want help with? (pick any)
4. First subjects (tap suggestions for your level or type your own; they are created for you)
5. The thinking-skills check (required): "Take the thinking-skills check now" opens it and starts it

There is no skip. The answers wait in the browser tab (`pendingSetup` in `profileService.ts`) and are saved to the account
(profile and subjects) only when the thinking-skills check is finished, so quitting halfway saves nothing and the setup
starts again. Close signs out and goes to the home page. The result lists strengths, weaknesses and tips
(`src/data/recommendations.ts`).

The starting tests run in exam mode: a full-screen page of their own, interruptions counted, and the test saved as a focus
session so it shows in the Study habits check-up. The answers are saved as a `learner_profiles` row (migration `0005_learner_profiles.sql`,
applied) and synced like the other data. The tutorial follows afterwards, except when the person goes straight to the
test.

## Quizzes open in exam mode (focus lock)

Starting a quiz from the Quizzes tab now opens it as a focus session on its own full-screen page (`/focus`): it asks for
full screen automatically, hides the rest of the app, and counts every time you leave it (another tab, another window,
or leaving full screen). Those interruptions show in the quiz report and in the focus part of the Study habits check-up.
The time limit is 2 minutes per question (at least 10). The score is also kept in the deck's quiz history.

## Class updates (exams, scores, school accounts)

**Plan & Progress → Calendar & tasks** (the Class updates section under the planner). Paste a message from a teacher (a Teams post, Messenger chat, email, Classroom announcement or a score) and press *Read this message*. StudySentro finds exams, scores and due dates, you check and correct them, and then:

- **Exam found** → it goes on your calendar, a study plan is added to your tasks (learn → quiz yourself → timed practice → light review, built from the days left, your weak topics and your weakest study habit), the Dashboard shows an **Upcoming exams** card with a countdown and a reminder (⏰) when it is 3 days away or less, and the page suggests the best way to prepare.
- **Score found** → saved as a class score; **Progress → Scores from class** charts it over time and per subject.
- **Due date found** → becomes a task.

Reading: cloud AI first when it is on (Edge Function task `extract`), otherwise the built-in rule-based reader (works offline; tested on many date and score formats). Adding the same item twice is skipped.

**School connections (optional, need your own keys).** *Sync Google Classroom* and *Sync Microsoft Teams* read scores, due dates and (Classroom) announcements, and fill the same review list. Set `VITE_GOOGLE_CLIENT_ID` and `VITE_MS_CLIENT_ID` (see `.env.example`); the buttons stay disabled without them. They run only when you press the button; a browser app cannot sync in the background. Messenger, WhatsApp and similar apps do not let other apps read chats, so use copy and paste. Teams channel messages need administrator consent, so paste those; the Teams connector reads assignments and scores. The connectors follow the providers' documentation but have not been run against a real school account, and many schools require an administrator to approve third-party apps.

Run `supabase/migrations/0006_class_updates.sql` and deploy the updated `study-ai` function.

## Version 1.5 additions

- **Email verification (6-digit code)**: see `docs/EMAIL_SETUP.md` for the three dashboard settings (Confirm email on, code in the template, your own SMTP). Local mode (no Supabase) has no email and skips it.
- **Log book** (`src/data/logbook.ts`): add an entry at the top for every release and bump `version` in `package.json`; the sidebar shows a dot until the new version is opened.
- **Study now** (Dashboard): daily goal and streak, best next session for 15/30/60 minutes (same planner as Progress), and a Pomodoro timer.
- **Progress tab**: *Your week* summary, *Mistake notebook* (wrong quiz answers, re-quiz them) and *Grade calculator*.
- **Planner**: move a task to another day with its date box; *Reschedule overdue* spreads overdue tasks three a day. **Dashboard**: exam-day checklist the day before and on the day of an exam.
- **Settings → Your data**: download everything as JSON, or delete the account (needs migration 0007). **/privacy** page.
