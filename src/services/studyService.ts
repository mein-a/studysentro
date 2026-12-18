import type {
  Deck,
  Flashcard,
  Note,
  Question,
  QuizResult,
  ReviewEvent,
  Setting,
} from '../types/study'
import { createCollection } from './store'

/** Decks, flashcards, quiz scores and notes. Same shape as the other services so Supabase can replace them later. */
export const deckService = createCollection<Deck>('deck')
export const cardService = createCollection<Flashcard>('card')
export const quizService = createCollection<QuizResult>('quiz')
export const noteService = createCollection<Note>('note')
/** The question bank, the review log, and the study settings. */
export const questionService = createCollection<Question>('question')
export const reviewService = createCollection<ReviewEvent>('review')
const settings = createCollection<Setting>('setting')

/** The student's study settings (a record is created with defaults the first time they are read). */
export const settingService = {
  get(userId: string): Setting {
    return settings.list(userId)[0] ?? { id: userId, userId, dailyMinutes: 45, examDate: '' }
  },
  /** Saves changed settings. The record's id is the user's id, so there is only ever one. */
  save(userId: string, changes: Partial<Pick<Setting, 'dailyMinutes' | 'examDate'>>): Setting {
    const next = { ...settingService.get(userId), ...changes }
    settings.replaceAll(userId, [next])
    return next
  },
}

/** Most review events kept in the browser's local copy (the database keeps all of them). */
const MAX_LOCAL_REVIEWS = 6000

/** Records that a card or question was answered. */
export function logReview(userId: string, event: Omit<ReviewEvent, 'id' | 'userId' | 'at'>): void {
  try {
    reviewService.add(userId, { ...event, at: new Date().toISOString() })
    const all = reviewService.list(userId)
    // Keep the local copy small without touching the database copy (a trimmed record is not deleted remotely).
    if (all.length > MAX_LOCAL_REVIEWS)
      localStorage.setItem(`ss.review.${userId}`, JSON.stringify(all.slice(-MAX_LOCAL_REVIEWS)))
  } catch {
    /* logging must never break studying */
  }
}

/** Today's date as YYYY-MM-DD in the user's local time. */
export function todayString(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Review fields of a brand-new card (ready to review today, never reviewed). */
export const newCardFields = () => ({
  box: 1,
  due: todayString(),
  ease: 2.5,
  intervalDays: 0,
  reps: 0,
  lapses: 0,
  lastReviewed: '',
})

/** Fisher-Yates shuffle. Returns a new array. */
export function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}
