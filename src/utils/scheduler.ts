import type { Deck, Flashcard, ReviewEvent } from '../types/study'
import type { Task } from '../types/task'
import { dueCards, isLearned } from './recall'
import { todayString } from '../services/studyService'

/**
 * Adaptive Study Scheduler: turns today's situation into a short, ordered plan that fits the minutes
 * the student has. It is a rule-based planner (not AI). It looks at
 *   - flashcards that are due (spaced reviews come first: skipping them costs the most memory),
 *   - tasks that are overdue or due soon,
 *   - decks where recent quiz answers were mostly wrong (weak spots),
 *   - new cards that have never been studied,
 * and the exam date, which makes reviews and weak spots count for more as it gets closer.
 */

export interface PlanItem {
  id: string
  kind: 'review' | 'task' | 'weak' | 'new'
  title: string
  detail: string
  minutes: number
  taskId?: string
  deckId?: string
}

export interface Plan {
  items: PlanItem[]
  budget: number // minutes the student has
  planned: number // minutes the plan uses
  daysToExam: number | null
  notes: string[] // short explanations, e.g. a backlog warning
}

const SECONDS_PER_CARD = 30
const DAY = 86_400_000

/** Whole days from today to a YYYY-MM-DD date (negative when it is past). */
const daysUntil = (date: string, today: string): number =>
  Math.round(
    (new Date(date + 'T00:00:00').getTime() - new Date(today + 'T00:00:00').getTime()) / DAY,
  )

interface Input {
  cards: Flashcard[]
  decks: Deck[]
  tasks: Task[]
  reviews: ReviewEvent[]
  minutes: number
  examDate: string
  today?: string
}

/** Decks where at least 4 of the last answers in the past 14 days exist and under 70% were right. */
export function weakDecks(decks: Deck[], reviews: ReviewEvent[], now = Date.now()) {
  const recent = reviews.filter((r) => now - new Date(r.at).getTime() < 14 * DAY && r.deckId)
  return decks
    .map((d) => {
      const own = recent.filter((r) => r.deckId === d.id)
      return {
        deck: d,
        answered: own.length,
        accuracy: own.length ? own.filter((r) => r.correct).length / own.length : 1,
      }
    })
    .filter((x) => x.answered >= 4 && x.accuracy < 0.7)
    .sort((a, b) => a.accuracy - b.accuracy)
}

export function buildPlan({
  cards,
  decks,
  tasks,
  reviews,
  minutes,
  examDate,
  today = todayString(),
}: Input): Plan {
  const notes: string[] = []
  const daysToExam = examDate ? daysUntil(examDate, today) : null
  const examSoon = daysToExam !== null && daysToExam >= 0 && daysToExam <= 14

  // 1. Candidate items, each with the minutes it would like.
  const wanted: (PlanItem & { weight: number })[] = []

  const due = dueCards(cards, today)
  const dueLearned = due.filter(isLearned).length
  if (due.length) {
    const cardsToDo = due.length
    wanted.push({
      id: 'reviews',
      kind: 'review',
      title: `Review ${cardsToDo} due flashcard${cardsToDo === 1 ? '' : 's'}`,
      detail: `Smart review, most-forgotten cards first (${dueLearned} learned, ${cardsToDo - dueLearned} new).`,
      minutes: Math.max(3, Math.ceil((cardsToDo * SECONDS_PER_CARD) / 60)),
      weight: examSoon ? 100 : 90,
    })
  }

  for (const t of tasks.filter((t) => t.status === 'pending')) {
    const left = daysUntil(t.dueDate, today)
    if (left > 3) continue
    const base = t.priority === 'high' ? 40 : t.priority === 'medium' ? 25 : 15
    wanted.push({
      id: `task-${t.id}`,
      kind: 'task',
      title: t.title,
      detail:
        left < 0
          ? `Overdue by ${-left} day${left === -1 ? '' : 's'}`
          : left === 0
            ? 'Due today'
            : `Due in ${left} day${left === 1 ? '' : 's'}`,
      minutes: base,
      taskId: t.id,
      weight: left < 0 ? 95 : 80 - left * 8 + (t.priority === 'high' ? 5 : 0),
    })
  }

  for (const w of weakDecks(decks, reviews).slice(0, 2)) {
    wanted.push({
      id: `weak-${w.deck.id}`,
      kind: 'weak',
      title: `Practice quiz: ${w.deck.name}`,
      detail: `Only ${Math.round(w.accuracy * 100)}% right over your last ${w.answered} answers.`,
      minutes: 10,
      deckId: w.deck.id,
      weight: examSoon ? 85 : 60,
    })
  }

  const fresh = cards.filter((c) => !isLearned(c) && c.due > today).length
  if (fresh > 0) {
    wanted.push({
      id: 'new',
      kind: 'new',
      title: `Learn new cards (${Math.min(8, fresh)} of ${fresh} not started)`,
      detail: 'A few new cards a day keeps reviews manageable.',
      minutes: 10,
      weight: examSoon ? 30 : 50,
    })
  }

  // 2. Fit the budget: highest weight first; an item that does not fit whole is shortened if at least 5 minutes remain.
  const items: PlanItem[] = []
  let left = Math.max(5, minutes)
  for (const w of wanted.sort((a, b) => b.weight - a.weight)) {
    if (left < 5) break
    const take = Math.min(w.minutes, left)
    if (take < w.minutes) {
      if (w.kind === 'review') {
        const cardsDone = Math.floor((take * 60) / SECONDS_PER_CARD)
        notes.push(
          `Backlog: only about ${cardsDone} of ${due.length} due cards fit today. The rest stay due and come first tomorrow; reviewing them late is better than not at all.`,
        )
      } else notes.push(`"${w.title}" was shortened to ${take} min to fit your ${minutes} minutes.`)
    }
    const { weight: _w, ...item } = w
    void _w
    items.push({ ...item, minutes: take })
    left -= take
  }
  const skipped = wanted.length - items.length
  if (skipped > 0)
    notes.push(`${skipped} lower-priority item${skipped === 1 ? '' : 's'} did not fit today.`)
  if (examSoon)
    notes.push(
      `Exam in ${daysToExam} day${daysToExam === 1 ? '' : 's'}: reviews and weak spots are ranked above new material.`,
    )
  if (daysToExam !== null && daysToExam < 0)
    notes.push('The exam date has passed. Update it in the settings above.')
  if (!items.length)
    notes.push(
      'Nothing is due. Import material, add cards, or take a practice quiz to keep memories strong.',
    )

  return {
    items,
    budget: minutes,
    planned: items.reduce((a, i) => a + i.minutes, 0),
    daysToExam,
    notes,
  }
}
