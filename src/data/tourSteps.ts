import { FEATURES } from './features'

/**
 * The steps of the first-time tutorial. Each step points at one button or section of the real page
 * (found with a CSS selector, optionally the one whose text contains `text`) and explains what it does.
 * Edit this file to change the tour. A step without `target` (or whose target is not on screen, for
 * example the sidebar on a phone) is shown in the middle of the screen instead.
 */
export interface TourStep {
  title: string
  text: string
  /** Page to open first, e.g. "/app/progress" */
  route?: string
  /** What to point at */
  target?: { css: string; text?: string }
}

const card = (text: string) => ({ css: '.content section.card', text })

const ALL_STEPS: TourStep[] = [
  {
    title: 'Welcome to StudySentro',
    text: 'This tour points at the real buttons and sections and tells you what each one does. Use Next, or the arrow keys. You can reopen the tour any time with the ? button at the top.',
    route: '/app',
  },
  {
    title: 'Your profile picture',
    text: 'Click it to see and edit your personal information in a pop-up. Your name is shown right under it.',
    target: { css: '.pm-btn' },
  },
  {
    title: 'Collapse button',
    text: 'Shrinks the sidebar to icons so you get more room to study. It remembers your choice.',
    target: { css: '.collapse-btn' },
  },
  {
    title: 'Dashboard',
    text: 'Your home page: a welcome from the mascot and a quick look at what is coming up.',
    target: { css: 'a.nav-link[title="Dashboard"]' },
  },
  {
    title: 'My Library',
    text: 'Your subjects and everything filed under them: documents, links and notes.',
    target: { css: 'a.nav-link[title="My Library"]' },
  },
  {
    title: 'Progress',
    text: 'Shows how well you are remembering, a plan for what to review today, and a check of your study habits.',
    target: { css: 'a.nav-link[title="Progress"]' },
  },
  {
    title: 'Pet',
    text: 'Your study pet. Spend the XP you earn on food, give it a bath and play a relaxing game.',
    target: { css: 'a.nav-link[title="Pet"]' },
  },
  {
    title: 'Settings',
    text: 'Your profile, password, light or dark theme, this tutorial and cloud sync.',
    target: { css: 'a.nav-link[title="Settings"]' },
  },
  {
    title: 'Study Planner',
    text: 'Opens your calendar and tasks.',
    target: { css: '.topnav a', text: 'Study Planner' },
  },
  {
    title: 'Study Session',
    text: 'The place where you study: focused sessions, flashcards and notes, and importing documents.',
    target: { css: '.topnav a', text: 'Study Session' },
  },
  {
    title: 'Light and dark mode',
    text: 'Switches the theme. The theme you pick is remembered the next time you log in.',
    target: { css: 'button[aria-label^="Switch to"]' },
  },
  {
    title: 'Tutorial button',
    text: 'Press this question mark whenever you want to see this tour again.',
    target: { css: 'button[aria-label="Open the tutorial"]' },
  },
  {
    title: 'Dashboard: focused session',
    text: 'A shortcut into a timed study session, so you can start studying straight from the home page.',
    route: '/app',
    target: card('Focused study session'),
  },
  {
    title: 'Dashboard: pending tasks',
    text: 'The tasks you still have to do. “Open planner” takes you to the full list.',
    route: '/app',
    target: card('Tasks pending'),
  },
  {
    title: 'My Library',
    text: 'Create a subject (for example “Digital Logic”), then add documents, links or notes under it so your material stays organised.',
    route: '/app/library',
    target: { css: '.content section.card' },
  },
  {
    title: 'Import document',
    text: 'Upload a PDF, Word file, text file or a photo of handwritten notes. The app reads it, rejects it if it is not study material, and then makes notes with topics, tables and diagrams, quiz questions and flashcards.',
    route: '/app/study-tools?tab=import',
    target: { css: '.content section.card' },
  },
  {
    title: 'Focused session',
    text: 'Pick material, a time limit and a mode. Notes mode shows your topics as a path with XP: read, highlight, then “Teach it back” in your own words and press Finish topic. Quiz mode asks one question at a time and marks them when you submit. Leaving the tab is recorded in your report (a web page cannot block other apps).',
    route: '/app/study-tools?tab=study',
    target: { css: '.study-stack section', text: 'Focused session' },
  },
  {
    title: 'Flashcards and smart review',
    text: 'Study a deck, and rate each card from hard to easy. The app then schedules the next review: cards you found hard come back sooner. “Smart review” gathers whatever is due today.',
    route: '/app/study-tools?tab=study',
    target: { css: '.study-stack section', text: 'Flashcards' },
  },
  {
    title: 'Notes',
    text: 'Your saved notes. Open one to read it topic by topic with a progress bar, or generate a new note from text you paste in.',
    route: '/app/study-tools?tab=study',
    target: { css: '.study-stack section', text: 'Notes' },
  },
  {
    title: 'Planner: calendar',
    text: 'Click a day to see or add events. You can import a Google or Microsoft calendar file (.ics) so everything is in one place.',
    route: '/app/planner',
    target: card('Calendar'),
  },
  {
    title: 'Planner: tasks',
    text: 'Add tasks with a due date and subject, and tick them off when done.',
    route: '/app/planner',
    target: card('Tasks'),
  },
  {
    title: 'Retention score',
    text: 'An estimate of how much of your flashcard material you would still remember today, with a trend over time.',
    route: '/app/progress',
    target: card('Retention score'),
  },
  {
    title: 'Today’s plan',
    text: 'What to review first, worked out from how well you remember each card. “Add plan to Planner” puts it on your calendar.',
    route: '/app/progress',
    target: card('Today'),
  },
  {
    title: 'Study method audit',
    text: 'Checks your habits (spacing your study, testing yourself, mixing topics) and suggests what to change.',
    route: '/app/progress',
    target: card('Study method audit'),
  },
  {
    title: 'Your pet',
    text: 'Its three bars slowly go down over time. Your pet never dies: if you neglect it, it only gets sleepy.',
    route: '/app/pet',
    target: { css: '.pet-stage' },
  },
  {
    title: 'Feed',
    text: 'Food costs coins. Your coins are the XP you earn by finishing topics and Teach-Back, so studying is how you feed your pet.',
    route: '/app/pet',
    target: card('Feed'),
  },
  {
    title: 'Clean and play',
    text: 'A bath is free: rub the pet to scrub it. The mini-game turns your score into happiness.',
    route: '/app/pet',
    target: card('Clean'),
  },
  {
    title: 'Appearance',
    text: 'Choose the light or dark theme here too.',
    route: '/app/settings',
    target: card('Appearance'),
  },
  {
    title: 'Cloud sync',
    text: 'When it is connected, your notes, progress and settings are saved online and follow you to other devices. Otherwise they stay in this browser.',
    route: '/app/settings',
    target: card('Cloud sync'),
  },
  {
    title: 'You are ready',
    text: 'Start by importing one document, read its first topic, finish it, and then try a short quiz.',
    route: '/app/study-tools?tab=import',
  },
]

/** Steps of features that are switched off (see features.ts) are left out. */
const PET_TITLES = ['Pet', 'Your pet', 'Feed', 'Clean and play']
export const TOUR_STEPS = ALL_STEPS.filter((s) => FEATURES.pet || !PET_TITLES.includes(s.title))
