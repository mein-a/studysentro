import type { Deck, Flashcard, ReviewEvent } from '../types/study'
import { isLearned, recallProbability } from './recall'

/**
 * Retention Score: how much of what you studied you could probably recall today.
 * It is an estimate from the Smart Recall Engine's forgetting curve (see recall.ts), not a test result:
 * the more regularly a card is reviewed, the higher its predicted recall.
 */

const DAY = 86_400_000
const pct = (x: number) => Math.round(x * 100)
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0)

/** Local date string (YYYY-MM-DD) of a timestamp. */
export const dayOf = (t: number | string): string => {
  const d = new Date(t)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export interface DeckRetention {
  deckId: string
  name: string
  learned: number
  total: number
  score: number // 0-100, or -1 when nothing in the deck has been reviewed yet
}

export interface Retention {
  learned: number // cards reviewed at least once
  total: number
  score: number // 0-100: mean predicted recall of the learned cards (0 when none)
  strong: number // predicted recall 85% or more
  fading: number // 60-85%
  atRisk: number // below 60%: review these first
  forecast: { days: number; score: number }[] // score if you do not review for 1, 3 and 7 days
  decks: DeckRetention[]
  /** Last 14 days: how many answers were logged, and the share that were right. */
  trend: { day: string; answered: number; accuracy: number | null }[]
  streak: number // days in a row (up to today) with at least one answer
}

/** Builds the whole retention picture from the cards, decks and review log. */
export function retentionSummary(
  cards: Flashcard[],
  decks: Deck[],
  reviews: ReviewEvent[],
  now = Date.now(),
): Retention {
  const learnedCards = cards.filter(isLearned)
  const recalls = learnedCards.map((c) => recallProbability(c, now))

  const decksOut: DeckRetention[] = decks.map((d) => {
    const own = cards.filter((c) => c.deckId === d.id)
    const learned = own.filter(isLearned)
    return {
      deckId: d.id,
      name: d.name,
      learned: learned.length,
      total: own.length,
      score: learned.length ? pct(mean(learned.map((c) => recallProbability(c, now)))) : -1,
    }
  })

  const byDay = new Map<string, { n: number; right: number }>()
  for (const r of reviews) {
    const key = dayOf(r.at)
    const cur = byDay.get(key) ?? { n: 0, right: 0 }
    cur.n += 1
    cur.right += r.correct ? 1 : 0
    byDay.set(key, cur)
  }
  const trend = Array.from({ length: 14 }, (_, i) => {
    const day = dayOf(now - (13 - i) * DAY)
    const v = byDay.get(day)
    return { day, answered: v?.n ?? 0, accuracy: v ? pct(v.right / v.n) : null }
  })

  let streak = 0
  for (let i = 0; i < 365; i++) {
    if (byDay.has(dayOf(now - i * DAY))) streak += 1
    else if (i > 0) break // today may still be empty without breaking the streak
  }

  return {
    learned: learnedCards.length,
    total: cards.length,
    score: pct(mean(recalls)),
    strong: recalls.filter((r) => r >= 0.85).length,
    fading: recalls.filter((r) => r >= 0.6 && r < 0.85).length,
    atRisk: recalls.filter((r) => r < 0.6).length,
    forecast: [1, 3, 7].map((days) => ({
      days,
      score: pct(mean(learnedCards.map((c) => recallProbability(c, now + days * DAY)))),
    })),
    decks: decksOut,
    trend,
    streak,
  }
}
