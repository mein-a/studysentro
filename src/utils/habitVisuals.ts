import type { ReviewEvent } from '../types/study'
import type { FocusReport } from '../types/focus'
import { dayOf } from './retention'

/**
 * The raw shapes behind the pictures on the Study habits check-up (one small illustration per habit).
 * It uses the same 14-day window as the audit (see audit.ts), so the picture and the score agree.
 */
const DAY = 86_400_000
const WINDOW = 14

export interface HabitVisuals {
  days: string[] // the last 14 local dates, oldest first
  testingMin: number // minutes spent answering cards and questions (about 30 s each)
  readingMin: number // minutes of notes-reading focus sessions
  reviewsPerDay: number[] // answers per day, aligned with `days`
  studiedPerDay: boolean[] // any studying that day
  sequence: { deckId: string; newSitting: boolean }[] // the latest answers in order, to show deck switches
  interruptions: number[] // interruptions in each recent focus session (oldest first)
  accuracy: number | null // 0-100, null when fewer than 10 answers
}

export function habitVisuals(
  reviews: ReviewEvent[],
  focus: FocusReport[],
  now = Date.now(),
): HabitVisuals {
  const since = now - WINDOW * DAY
  const recent = reviews.filter((r) => new Date(r.at).getTime() >= since)
  const sessions = focus
    .filter((f) => new Date(f.startedAt).getTime() >= since)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
  const days = Array.from({ length: WINDOW }, (_, i) => dayOf(now - (WINDOW - 1 - i) * DAY))
  const reviewsPerDay = days.map((d) => recent.filter((r) => dayOf(r.at) === d).length)
  const studiedPerDay = days.map(
    (d, i) => reviewsPerDay[i] > 0 || sessions.some((s) => dayOf(s.startedAt) === d),
  )
  const ordered = recent.filter((r) => r.deckId).sort((a, b) => a.at.localeCompare(b.at))
  const sequence = ordered.slice(-24).map((r, i, arr) => ({
    deckId: r.deckId,
    newSitting: i > 0 && new Date(r.at).getTime() - new Date(arr[i - 1].at).getTime() > 30 * 60_000,
  }))
  return {
    days,
    testingMin: recent.length * 0.5,
    readingMin: sessions
      .filter((s) => s.kind === 'notes')
      .reduce((a, s) => a + s.usedSeconds / 60, 0),
    reviewsPerDay,
    studiedPerDay,
    sequence,
    interruptions: sessions.slice(-8).map((s) => s.interruptions.length),
    accuracy:
      recent.length >= 10
        ? Math.round((recent.filter((r) => r.correct).length / recent.length) * 100)
        : null,
  }
}
