import type { Flashcard, ReviewEvent } from '../types/study'
import type { FocusReport } from '../types/focus'
import { dayOf } from './retention'

/**
 * Study Method Audit: compares HOW the student has been studying in the last 14 days with what learning
 * research recommends. It is a heuristic read of the activity StudySentro can see (cards, quizzes and
 * focus sessions), so it cannot see studying done elsewhere. Scores are guidance, not a grade.
 */

const DAY = 86_400_000
const WINDOW_DAYS = 14

export interface AuditItem {
  id: string
  label: string
  score: number | null // 0-100, or null when there is not enough activity to judge
  finding: string // what the activity shows
  advice: string // what to do about it
  source: string // the research behind the recommendation
}

export interface Audit {
  items: AuditItem[]
  overall: number | null
  activeDays: number
}

const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)))

export function auditStudyMethod(
  reviews: ReviewEvent[],
  focus: FocusReport[],
  cards: Flashcard[],
  now = Date.now(),
): Audit {
  const since = now - WINDOW_DAYS * DAY
  const recent = reviews.filter((r) => new Date(r.at).getTime() >= since)
  const sessions = focus.filter((f) => new Date(f.startedAt).getTime() >= since)
  const days = new Set(recent.map((r) => dayOf(r.at)))
  sessions.forEach((s) => days.add(dayOf(s.startedAt)))
  const items: AuditItem[] = []

  // 1. Retrieval practice: testing yourself beats re-reading.
  const notesMinutes = sessions
    .filter((s) => s.kind === 'notes')
    .reduce((a, s) => a + s.usedSeconds / 60, 0)
  const testing = recent.length
  const testingMinutes = testing * 0.5 // about 30 seconds per answered card or question
  const share =
    testingMinutes + notesMinutes > 0 ? testingMinutes / (testingMinutes + notesMinutes) : null
  items.push({
    id: 'retrieval',
    label: 'Retrieval practice',
    score: share === null ? null : clamp((share / 0.5) * 100),
    finding:
      share === null
        ? 'No studying logged in the last 14 days.'
        : `${testing} answers logged versus about ${Math.round(notesMinutes)} min of reading notes (${Math.round(share * 100)}% of your study time was self-testing).`,
    advice:
      'Aim for at least half your time quizzing yourself (flashcards, quizzes) rather than re-reading. After reading a topic, close the notes and test yourself.',
    source: 'Roediger & Karpicke (2006); Dunlosky et al. (2013)',
  })

  // 2. Spacing: reviews of the same card on different days, not all at once.
  const perCard = new Map<string, Set<string>>()
  for (const r of recent.filter((r) => r.itemType === 'card')) {
    const set = perCard.get(r.itemId) ?? new Set()
    set.add(dayOf(r.at))
    perCard.set(r.itemId, set)
  }
  const repeated = [...perCard.entries()].filter(
    ([id]) => recent.filter((r) => r.itemId === id).length >= 2,
  )
  const spaced = repeated.filter(([, d]) => d.size >= 2).length
  items.push({
    id: 'spacing',
    label: 'Spacing (not cramming)',
    score: repeated.length >= 5 ? clamp((spaced / repeated.length) * 100) : null,
    finding:
      repeated.length >= 5
        ? `${spaced} of ${repeated.length} cards you repeated were reviewed on more than one day.`
        : 'Not enough repeated card reviews yet to judge spacing.',
    advice:
      'Spread reviews over several days. Do the cards that are due each day instead of one long session before the test.',
    source: 'Cepeda et al. (2006)',
  })

  // 3. Interleaving: switching between decks/topics within a sitting.
  const ordered = [...recent].filter((r) => r.deckId).sort((a, b) => a.at.localeCompare(b.at))
  let pairs = 0
  let switches = 0
  for (let i = 1; i < ordered.length; i++) {
    if (new Date(ordered[i].at).getTime() - new Date(ordered[i - 1].at).getTime() > 30 * 60_000)
      continue
    pairs += 1
    if (ordered[i].deckId !== ordered[i - 1].deckId) switches += 1
  }
  const decksUsed = new Set(ordered.map((r) => r.deckId)).size
  items.push({
    id: 'interleaving',
    label: 'Interleaving',
    score: pairs >= 10 && decksUsed >= 2 ? clamp((switches / pairs / 0.5) * 100) : null,
    finding:
      pairs >= 10 && decksUsed >= 2
        ? `${Math.round((switches / pairs) * 100)}% of your answers switched to a different deck than the one before.`
        : decksUsed < 2
          ? 'You have only practised one deck recently, so there was nothing to mix.'
          : 'Not enough answers yet to judge mixing.',
    advice:
      'Use Smart review across all decks and turn on "Interleaved practice" in quiz sessions. Mixed practice feels harder but helps you pick the right method for each problem.',
    source: 'Rohrer & Taylor (2007)',
  })

  // 4. Consistency: how many of the last 14 days had studying.
  items.push({
    id: 'consistency',
    label: 'Consistency',
    score: clamp((days.size / 10) * 100),
    finding: `You studied on ${days.size} of the last ${WINDOW_DAYS} days.`,
    advice:
      'Short daily sessions beat one long one. Even 15 minutes of due cards keeps your memory scores up.',
    source: 'Cepeda et al. (2006)',
  })

  // 5. Focus: interruptions in Focus Lock sessions.
  const avgInterrupts = sessions.length
    ? sessions.reduce((a, s) => a + s.interruptions.length, 0) / sessions.length
    : null
  items.push({
    id: 'focus',
    label: 'Focus',
    score: avgInterrupts === null ? null : clamp(100 - avgInterrupts * 25),
    finding:
      avgInterrupts === null
        ? 'No Focus Lock sessions in the last 14 days.'
        : `${sessions.length} focus session${sessions.length === 1 ? '' : 's'}, ${avgInterrupts.toFixed(1)} interruptions per session on average.`,
    advice:
      'Put the phone away and use shorter sessions (25-30 min) with breaks if you keep leaving the page.',
    source: 'Ophir, Nass & Wagner (2009) on media multitasking',
  })

  // 6. Accuracy sweet spot: 70-90% correct is challenging but achievable.
  const accuracy =
    recent.length >= 10 ? recent.filter((r) => r.correct).length / recent.length : null
  items.push({
    id: 'accuracy',
    label: 'Challenge level',
    score:
      accuracy === null
        ? null
        : accuracy >= 0.7 && accuracy <= 0.9
          ? 100
          : accuracy > 0.9
            ? clamp(100 - (accuracy - 0.9) * 400)
            : clamp((accuracy / 0.7) * 100),
    finding:
      accuracy === null
        ? 'Fewer than 10 answers logged.'
        : `${Math.round(accuracy * 100)}% of your answers were right.`,
    advice:
      accuracy !== null && accuracy > 0.9
        ? 'Almost everything is right: the material may be too easy. Add harder questions or space reviews further apart.'
        : accuracy !== null && accuracy < 0.7
          ? 'Many answers are wrong. Go back to the notes for those topics, then retest after a short break.'
          : 'Keep it up: this is the range where practice is hard enough to teach you something.',
    source: 'Bjork (1994) on desirable difficulties',
  })
  void cards

  const scored = items.filter((i) => i.score !== null) as (AuditItem & { score: number })[]
  return {
    items,
    overall: scored.length
      ? Math.round(scored.reduce((a, i) => a + i.score, 0) / scored.length)
      : null,
    activeDays: days.size,
  }
}
