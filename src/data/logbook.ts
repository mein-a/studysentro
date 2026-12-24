/**
 * The Log book: every version of StudySentro with what changed. Newest first. When you ship something,
 * add a new entry at the top and update `version` in package.json. The sidebar shows a dot until the
 * person has opened the Log book for the newest version.
 */
export type ChangeKind = 'new' | 'improved' | 'fixed'
export interface Release {
  version: string
  /** YYYY-MM-DD, or '' when the exact day was not recorded. */
  date: string
  title: string
  changes: { kind: ChangeKind; text: string }[]
}

export const LOGBOOK: Release[] = [
  {
    version: '1.5.1',
    date: '2026-12-24',
    title: 'Tables from PDF and Word files',
    changes: [
      {
        kind: 'fixed',
        text: 'Tables in imported PDF and Word files now become real tables in your notes instead of flat lines of text, and the table is no longer repeated as plain text.',
      },
      {
        kind: 'fixed',
        text: 'Tables with an empty corner or last cell keep their columns lined up.',
      },
    ],
  },
  {
    version: '1.5.0',
    date: '2026-12-24',
    title: 'Log book, email verification and smarter studying',
    changes: [
      { kind: 'new', text: 'Log book: this page, with every version and what changed.' },
      {
        kind: 'new',
        text: 'Email verification: new accounts confirm their email with a 6-digit code before they can log in.',
      },
      {
        kind: 'new',
        text: 'Study now: one button that picks the best session for the minutes you have (due cards, weak topics, next exam).',
      },
      {
        kind: 'new',
        text: 'Mistake notebook: wrong quiz answers are collected with their explanation so you can re-quiz just those.',
      },
      {
        kind: 'new',
        text: 'Grade calculator: set your weights and target, and see what you need on the next exam.',
      },
      {
        kind: 'new',
        text: 'Weekly summary: what you studied, how scores moved and what is coming next week.',
      },
      { kind: 'new', text: 'Exam-day checklist on the day before an exam.' },
      { kind: 'new', text: 'Daily goal and streak: set minutes or cards per day.' },
      { kind: 'new', text: 'Download or delete all your data from Settings, plus a Privacy page.' },
      {
        kind: 'improved',
        text: 'Study-plan tasks can be moved to another day, and missed ones can be rescheduled.',
      },
      {
        kind: 'improved',
        text: 'A "Get started" card for new accounts, and pages now load on demand.',
      },
    ],
  },
  {
    version: '1.4.0',
    date: '2026-12-23',
    title: 'Class updates',
    changes: [
      {
        kind: 'new',
        text: 'Paste a teacher message and StudySentro finds exams, scores and due dates.',
      },
      {
        kind: 'new',
        text: 'An exam goes on your calendar with a study plan, a countdown card and a reminder.',
      },
      { kind: 'new', text: 'Class scores chart in Progress.' },
      {
        kind: 'new',
        text: 'Optional Google Classroom and Microsoft Teams connectors (need school sign-in keys; not yet tried on a real school account).',
      },
      {
        kind: 'improved',
        text: 'Class updates now sits under the planner, and the Starting test tab was removed (it runs from the welcome setup).',
      },
    ],
  },
  {
    version: '1.3.0',
    date: '2026-12-22',
    title: 'Welcome setup and exam mode',
    changes: [
      {
        kind: 'new',
        text: 'Welcome setup: your role, level, goals and subjects, then a short thinking-skills check.',
      },
      {
        kind: 'new',
        text: 'Quizzes and starting tests open full screen and count interruptions, which feed your study habits.',
      },
      {
        kind: 'improved',
        text: 'Closing the setup signs you out; nothing is saved until the check is finished.',
      },
    ],
  },
  {
    version: '1.2.0',
    date: '',
    title: 'Starting tests',
    changes: [
      {
        kind: 'new',
        text: 'Knowledge test from your own subjects, with strengths and weaknesses by topic.',
      },
      {
        kind: 'new',
        text: 'Thinking-skills check and an IQ-style practice test (practice only; neither gives an IQ score).',
      },
      { kind: 'new', text: 'Tips on how to improve after each result.' },
    ],
  },
  {
    version: '1.1.0',
    date: '',
    title: 'Cloud sync, AI and progress charts',
    changes: [
      { kind: 'new', text: 'Optional online account with sync across devices.' },
      { kind: 'new', text: 'AI-written quiz questions, flashcards and notes from your documents.' },
      { kind: 'new', text: 'Hand-drawn progress charts, study-habits check-up and illustrations.' },
      {
        kind: 'new',
        text: 'Plan and Progress merged into one page; browse the web from the Library.',
      },
    ],
  },
  {
    version: '1.0.0',
    date: '',
    title: 'First release',
    changes: [
      {
        kind: 'new',
        text: 'Accounts, dashboard, calendar and tasks, and a library for your study material.',
      },
      { kind: 'new', text: 'Import documents into flashcards, quizzes and notes.' },
      { kind: 'new', text: 'Focus Lock sessions, light and dark themes, and a tutorial tour.' },
    ],
  },
]

export const APP_VERSION = LOGBOOK[0].version
