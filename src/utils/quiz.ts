import type { Flashcard, Question } from '../types/study'
import { shuffle } from '../services/studyService'

/** The part of a flashcard a quiz needs (so quizzes can also be made from note text). */
export type QuizSource = Pick<Flashcard, 'id' | 'front' | 'back'> & {
  group?: string // which deck or topic it belongs to (used for interleaving)
}

/** One multiple-choice question in a quiz. */
export interface QuizQuestion {
  cardId: string // id of the question-bank question or flashcard it came from
  prompt: string // the question
  options: string[] // four answers in random order
  answer: string // the correct option
  topic?: string // short topic name, shown during interleaved practice
  group?: string // deck/note id the question belongs to
  explanation?: string // why the answer is right (shown in the results)
  deckId?: string
  subjectId?: string
}

/** The fewest cards a deck needs before a 4-option quiz is possible. */
export const MIN_QUIZ_CARDS = 4

/** Options for building a quiz. */
export interface QuizOptions {
  /** true: mix the groups (decks/topics) so that neighbouring questions come from different ones; false: one group after another */
  interleave?: boolean
}

/**
 * Orders items so that groups alternate (A B C A B C ...) when `interleave` is true, or keeps each group
 * together (A A A B B B ...) when it is false. Within a group the order is random.
 * Never returns more than `count` items, taking them evenly from each group when interleaving.
 */
export function arrange<T>(
  items: T[],
  groupOf: (item: T) => string,
  count: number,
  interleave: boolean,
): T[] {
  const groups = new Map<string, T[]>()
  for (const item of shuffle(items)) {
    const key = groupOf(item)
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  const lists = shuffle([...groups.values()])
  if (!interleave) return lists.flat().slice(0, count)
  const out: T[] = []
  while (out.length < count && lists.some((l) => l.length)) {
    for (const list of lists) if (list.length && out.length < count) out.push(list.shift()!)
  }
  return out
}

/** How "big" an answer is: a single word, a short phrase, a sentence... Wrong options should look alike. */
const shape = (text: string): string => {
  const words = text.trim().split(/\s+/).length
  return words === 1 ? 'word' : words <= 3 ? 'phrase' : words <= 9 ? 'short' : 'long'
}

/** What kind of prompt a card front is, so only comparable answers are mixed in one question. */
const frontKind = (front: string): string =>
  /^fill in the blank/i.test(front) ? 'blank' : /^what (is|are) /i.test(front) ? 'define' : 'qa'

/**
 * Builds quiz questions from flashcards. Wrong options come only from cards of the same kind and answer
 * size, so no option stands out (a one-word answer is never mixed with a full sentence). A card that can't
 * get three look-alike wrong options is skipped instead of making a confusing question.
 */
export function buildQuiz(
  cards: QuizSource[],
  count: number,
  { interleave = false }: QuizOptions = {},
): QuizQuestion[] {
  const seen = new Set<string>()
  const unique = cards.filter((c) => {
    const key = c.back.trim().toLowerCase()
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  if (unique.length < MIN_QUIZ_CARDS) return []

  const questions: QuizQuestion[] = []
  for (const card of unique) {
    const sameKind = unique.filter(
      (c) =>
        c.id !== card.id &&
        frontKind(c.front) === frontKind(card.front) &&
        shape(c.back) === shape(card.back),
    )
    if (sameKind.length < 3) continue
    const distractors = shuffle(sameKind)
      .slice(0, 3)
      .map((c) => c.back)
    questions.push({
      cardId: card.id,
      prompt: card.front,
      answer: card.back,
      options: shuffle([card.back, ...distractors]),
      group: card.group,
    })
  }
  return arrange(questions, (q) => q.group ?? '', count, interleave)
}

/** Turns question-bank questions into quiz questions (the options are shuffled for each quiz). */
export function questionsToQuiz(
  bank: Question[],
  count: number,
  { interleave = false }: QuizOptions = {},
): QuizQuestion[] {
  const all: QuizQuestion[] = bank.map((q) => ({
    cardId: q.id,
    prompt: q.prompt,
    answer: q.answer,
    options: shuffle(q.options),
    topic: q.topic,
    group: q.noteId || q.deckId || q.topic,
    explanation: q.explanation,
    deckId: q.deckId,
    subjectId: q.subjectId,
  }))
  return arrange(all, (q) => q.group ?? '', count, interleave)
}
