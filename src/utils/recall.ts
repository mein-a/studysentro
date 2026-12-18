import type { Flashcard } from '../types/study'
import { todayString } from '../services/studyService'

/**
 * Smart Recall Engine.
 *
 * Decides when each flashcard should come back, so a card is reviewed just before it is likely to be
 * forgotten (spaced retrieval practice). It is an SM-2 style scheduler (the algorithm behind many
 * flashcard apps) with a simple forgetting-curve estimate of how likely a card is to be recalled today.
 */

/** How well the student remembered a card. */
export type Rating = 'again' | 'hard' | 'good' | 'easy'

export const RATINGS: { id: Rating; label: string; key: string }[] = [
  { id: 'again', label: 'Again', key: '1' },
  { id: 'hard', label: 'Hard', key: '2' },
  { id: 'good', label: 'Good', key: '3' },
  { id: 'easy', label: 'Easy', key: '4' },
]

const DAY = 86_400_000
const MIN_EASE = 1.3
const MAX_EASE = 3
const MAX_INTERVAL = 365

/** Review fields of a card, with defaults for cards saved before the Smart Recall Engine existed. */
export const state = (card: Flashcard) => ({
  ease: card.ease ?? 2.5,
  intervalDays: card.intervalDays ?? 0,
  reps: card.reps ?? 0,
  lapses: card.lapses ?? 0,
  lastReviewed: card.lastReviewed ?? '',
})

/** True when the card has been reviewed at least once. */
export const isLearned = (card: Flashcard): boolean => !!state(card).lastReviewed

/** Mastery level 1-5 shown on the card, from how far apart its reviews now are. */
const masteryLevel = (intervalDays: number): number =>
  intervalDays < 1 ? 1 : intervalDays < 3 ? 2 : intervalDays < 7 ? 3 : intervalDays < 21 ? 4 : 5

/** Date (YYYY-MM-DD, local time) `days` from now. */
const dayString = (days: number): string => {
  const d = new Date(Date.now() + days * DAY)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * Works out a card's new review fields after the student rated it.
 *  - again: forgotten. The card comes back today, loses ease, and its streak restarts.
 *  - hard:  remembered with effort. A small step forward, ease drops a little.
 *  - good:  remembered. The gap grows by the card's ease (1 day, then 3, then x ease each time).
 *  - easy:  remembered easily. A bigger jump and ease grows.
 */
export function schedule(
  card: Flashcard,
  rating: Rating,
): Pick<Flashcard, 'box' | 'due' | 'ease' | 'intervalDays' | 'reps' | 'lapses' | 'lastReviewed'> {
  const s = state(card)
  let { ease, reps, lapses } = s
  let interval: number

  if (rating === 'again') {
    lapses += 1
    reps = 0
    ease = Math.max(MIN_EASE, ease - 0.2)
    interval = 0
  } else {
    reps += 1
    if (rating === 'hard') {
      ease = Math.max(MIN_EASE, ease - 0.15)
      interval = Math.max(1, Math.round(Math.max(s.intervalDays, 1) * 1.2))
    } else if (rating === 'good') {
      interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.round(s.intervalDays * ease)
    } else {
      ease = Math.min(MAX_EASE, ease + 0.15)
      interval = reps === 1 ? 3 : Math.round(Math.max(s.intervalDays, 1) * ease * 1.3)
    }
    // A review is never scheduled sooner than the previous interval (unless it was forgotten).
    interval = Math.min(
      MAX_INTERVAL,
      Math.max(interval, rating === 'hard' ? 1 : Math.min(s.intervalDays, MAX_INTERVAL)),
    )
  }

  return {
    ease: Math.round(ease * 100) / 100,
    intervalDays: interval,
    reps,
    lapses,
    box: masteryLevel(interval),
    due: dayString(interval),
    lastReviewed: new Date().toISOString(),
  }
}

/** "<1 d", "3 d", "2 wk", "4 mo": how long until the card comes back if rated this way (shown on the buttons). */
export function previewInterval(card: Flashcard, rating: Rating): string {
  const days = schedule(card, rating).intervalDays
  if (days < 1) return '< 1 d'
  if (days < 14) return `${days} d`
  if (days < 60) return `${Math.round(days / 7)} wk`
  return `${Math.round(days / 30)} mo`
}

/**
 * Estimated chance (0-1) that the student could recall the card right now.
 * Uses an exponential forgetting curve that is 90% at the due date: R = 0.9 ^ (days since review / interval).
 * Cards never reviewed return 0 (not learned yet).
 */
export function recallProbability(card: Flashcard, now = Date.now()): number {
  const s = state(card)
  if (!s.lastReviewed) return 0
  const elapsedDays = Math.max(0, (now - new Date(s.lastReviewed).getTime()) / DAY)
  const stability = Math.max(0.5, s.intervalDays) // a card due "today" fades within hours
  return Math.pow(0.9, elapsedDays / stability)
}

/** Cards that are ready to review today or are overdue. */
export const dueCards = (cards: Flashcard[], today = todayString()): Flashcard[] =>
  cards.filter((c) => c.due <= today)

/**
 * The smart review queue: due cards, the ones most likely to be forgotten first (lowest recall chance),
 * with brand-new cards after the learned ones, capped at `limit` so a session stays manageable.
 */
export function smartQueue(cards: Flashcard[], limit = 30, newLimit = 8): Flashcard[] {
  const due = dueCards(cards)
  const learned = due.filter(isLearned).sort((a, b) => recallProbability(a) - recallProbability(b))
  const fresh = due.filter((c) => !isLearned(c)).slice(0, newLimit)
  return [...learned, ...fresh].slice(0, limit)
}
