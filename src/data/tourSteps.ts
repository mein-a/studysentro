/** The steps of the first-time tutorial. Edit this file to change what the tour says. */
export interface TourStep {
  title: string
  text: string
  /** Buttons or parts of the page explained in this step: [name, what it does] */
  items?: [string, string][]
  /** A page the student can jump to from this step */
  go?: { to: string; label: string }
}

export const TOUR_STEPS: TourStep[] = [
  {
    title: 'Welcome to StudySentro',
    text: 'A study app that turns your own material into notes, quizzes and flashcards, then schedules what to review so you remember it. This 2-minute tour shows what each part does. You can reopen it any time with the ? button at the top.',
  },
  {
    title: 'Getting around',
    text: 'The sidebar and the top bar are how you move between pages.',
    items: [
      [
        'Sidebar (left)',
        'Dashboard, My Library, Progress and Settings. The arrow button shrinks it to icons.',
      ],
      [
        'Study Planner / Study Session (top)',
        'Your calendar and tasks, and the place where you study.',
      ],
      [
        'Sun / moon button',
        'Switches light and dark mode. The choice is remembered when you log in again.',
      ],
      ['Your picture', 'Opens your profile details.'],
    ],
  },
  {
    title: 'Dashboard',
    text: 'Your starting page: a welcome from the mascot and a preview of what is due.',
    items: [
      [
        'Previews',
        'Today’s tasks and upcoming events from the Planner, and a shortcut into a study session.',
      ],
    ],
    go: { to: '/app', label: 'Open Dashboard' },
  },
  {
    title: 'My Library',
    text: 'Where your material is kept, filed by subject.',
    items: [
      ['Subjects', 'Create a subject (for example “Digital Logic”) to group everything about it.'],
      [
        'Documents, links, notes',
        'Add files, web links or notes under a subject so they are easy to find.',
      ],
    ],
    go: { to: '/app/library', label: 'Open Library' },
  },
  {
    title: 'Import a document',
    text: 'Study Session › Import document turns a file into study material.',
    items: [
      [
        'Upload',
        'PDF, Word, text, or a photo of handwritten notes (it reads the text from the picture).',
      ],
      [
        'Not study material?',
        'Files that do not look like learning content are rejected so your library stays clean.',
      ],
      [
        'Result',
        'Structured notes with topics, tables and diagrams, a bank of multiple-choice questions, and flashcards. With the AI connected they are written by AI; otherwise simpler rule-based tools are used and labelled.',
      ],
    ],
    go: { to: '/app/study-tools?tab=import', label: 'Open Import' },
  },
  {
    title: 'Study Session: notes, quizzes, cards',
    text: 'Study Session › Study is where you actually study.',
    items: [
      [
        'Notes session',
        'Reads one topic at a time. The path on the left shows your progress and XP. Highlight text, add annotations, then press “Finish topic”.',
      ],
      [
        'Teach it back',
        'Explain the topic in your own words and press “Check my explanation”. With AI it grades you; without it, it counts key terms. A good explanation earns bonus XP.',
      ],
      [
        'Quiz session',
        'One question at a time. Answers are marked when you submit, and wrong answers come back with an explanation.',
      ],
      [
        'Flashcards and Smart review',
        'Rate each card 1 to 4 (hard to easy). The app schedules the next review: hard cards come back sooner.',
      ],
      [
        'Mix topics (interleave)',
        'Shuffles topics together, which feels harder but helps you remember longer.',
      ],
      [
        'Timer and Focus Lock',
        'A session has a time limit. Leaving the tab is detected and recorded in your report. A web page cannot block other apps, so this is a tracker, not a lock.',
      ],
    ],
    go: { to: '/app/study-tools?tab=study', label: 'Open Study' },
  },
  {
    title: 'Study Planner',
    text: 'Your calendar.',
    items: [
      ['Add a task or event', 'Set the date, subject and details.'],
      [
        'Import a calendar',
        'Bring in a Google or Microsoft calendar file (.ics) so everything is in one place.',
      ],
    ],
    go: { to: '/app/planner', label: 'Open Planner' },
  },
  {
    title: 'Progress',
    text: 'How well you are remembering, not just how much you studied.',
    items: [
      ['Retention score', 'An estimate of how much of your cards you would still recall today.'],
      ['Today’s plan', 'What to review first. “Add plan to Planner” puts it on your calendar.'],
      [
        'Study method audit',
        'Checks your habits (spacing, testing yourself, mixing topics) and suggests changes.',
      ],
    ],
    go: { to: '/app/progress', label: 'Open Progress' },
  },
  {
    title: 'Settings and your data',
    text: 'Theme, your profile and cloud sync.',
    items: [
      [
        'Cloud sync',
        'When connected, your notes, progress and settings are saved online and follow you to other devices. Otherwise they stay in this browser.',
      ],
    ],
    go: { to: '/app/settings', label: 'Open Settings' },
  },
  {
    title: 'You are ready',
    text: 'Suggested first steps: import one document, read its first topic and finish it, then try a short quiz. Press the ? button whenever you want this tour again.',
    go: { to: '/app/study-tools?tab=import', label: 'Import my first document' },
  },
]
