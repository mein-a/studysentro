import { FEATURES } from './features'

/** Announcements shown once to each user (newest first). Add an entry with a new `id` to announce something. */
export interface Announcement {
  id: string
  date: string
  title: string
  points: string[]
}

const ALL: Announcement[] = [
  {
    id: '2026-12-pet',
    date: '2026-12-19',
    title: 'New: your study pet!',
    points: [
      'Your study XP is now coins. Spend them on food for your carabao.',
      'Give it a bath by scrubbing it, and play “Catch the treats” for happiness.',
      'Find it under Pet in the sidebar. It never dies; it only gets sleepy if you are away.',
    ],
  },
  {
    id: '2026-12-alpha1-update',
    date: '2026-12-19',
    title: 'What’s new in StudySentro 1.0.0-alpha.1',
    points: [
      'Topic path: every note is split into topics with a progress bar and XP.',
      'Teach it back: explain a topic in your own words and get it checked (AI when connected).',
      'Better topic names for text without headings.',
      'Your topic progress now syncs with your account.',
      'One Study page with Study and Import tabs, plus a built-in tutorial (the ? button).',
    ],
  },
]

export const ANNOUNCEMENTS = ALL.filter((a) => FEATURES.pet || a.id !== '2026-12-pet')
