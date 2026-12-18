import type { Question } from '../types/study'
import { shuffle } from '../services/studyService'
import { makeFlashcardSet } from './generate'

/** A question before it is saved (no id or owner yet). */
export type QuestionDraft = Omit<
  Question,
  'id' | 'userId' | 'subjectId' | 'deckId' | 'noteId' | 'createdAt'
>

/** Number of words in a text. */
const words = (t: string) => t.trim().split(/\s+/).length

/**
 * Picks `n` wrong options that look like the right one: the candidates closest in length to it,
 * so the answer cannot be guessed from how long it is.
 */
function lookAlikes(answer: string, pool: string[], n: number): string[] {
  return shuffle(pool)
    .sort((a, b) => Math.abs(words(a) - words(answer)) - Math.abs(words(b) - words(answer)))
    .slice(0, n)
}

/**
 * Rule-based question writer (used when the AI is not available). It only asks about terms and their
 * definitions, and always offers terms against terms or definitions against definitions, so every
 * question is clear:
 *   - "Which term is described by this definition?"  (options: four terms)
 *   - "Which statement best describes X?"            (options: four definitions)
 * It needs at least 4 term/definition pairs in the text.
 */
export function makeRuleQuestions(text: string, topic: string, max = 16): QuestionDraft[] {
  const pairs = makeFlashcardSet(text, 60)
    .filter((c) => c.term && c.definition)
    .map((c) => ({
      term: c.term!.replace(/[.:]+$/, ''),
      definition: c.definition!.replace(/\.$/, ''),
    }))
  if (pairs.length < 4) return []

  const out: QuestionDraft[] = []
  pairs.forEach((pair, i) => {
    const others = pairs.filter((_, j) => j !== i)
    if (i % 2 === 0) {
      // Definition -> term. The definition must not contain the term itself.
      if (pair.definition.toLowerCase().includes(pair.term.toLowerCase())) return
      const wrong = lookAlikes(
        pair.term,
        others.map((o) => o.term),
        3,
      )
      out.push({
        topic,
        prompt: `Which term is described as: "${pair.definition}"?`,
        options: shuffle([pair.term, ...wrong]),
        answer: pair.term,
        explanation: `${pair.term}: ${pair.definition}.`,
        origin: 'rules',
      })
    } else {
      // Term -> definition. Long definitions make clumsy options, so only use compact ones.
      if (pair.definition.length > 150) return
      const wrong = lookAlikes(
        pair.definition,
        others.map((o) => o.definition).filter((d) => d.length <= 150),
        3,
      )
      if (wrong.length < 3) return
      out.push({
        topic,
        prompt: `Which statement best describes "${pair.term}"?`,
        options: shuffle([pair.definition, ...wrong]),
        answer: pair.definition,
        explanation: `${pair.term}: ${pair.definition}.`,
        origin: 'rules',
      })
    }
  })
  return out.filter((q) => new Set(q.options.map((o) => o.toLowerCase())).size === 4).slice(0, max)
}
