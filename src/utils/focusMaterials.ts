import { focusReportService } from '../services/focusService'
import { deckService, cardService, noteService, questionService } from '../services/studyService'
import { resourceService } from '../services/resourceService'
import type { FocusMaterial } from '../types/focus'
import { makeFlashcardSet } from './generate'
import { cleanBullets } from './topics'
import { arrange, buildQuiz, questionsToQuiz, type QuizQuestion, type QuizSource } from './quiz'

/** A material that can be picked on the setup screen. */
export interface MaterialOption extends FocusMaterial {
  subjectId: string
  detail: string // small description shown under the title
  readable: boolean // false when there is no text we can show or quiz on (links and files)
  reason?: string // why it can't be used
}

/** A text the student reads in a notes session. */
export interface ReadingDoc {
  key: string // e.g. "note:abc" (used to attach highlights)
  title: string
  text: string
}

/** Every material the student has: saved notes, flashcard decks, and notes kept in My Library. */
export function listMaterials(userId: string): MaterialOption[] {
  const notes: MaterialOption[] = noteService.list(userId).map((n) => ({
    type: 'note',
    id: n.id,
    title: n.title,
    subjectId: n.subjectId,
    detail: 'Saved note',
    readable: n.body.trim().length > 0,
  }))
  const decks: MaterialOption[] = deckService.list(userId).map((d) => {
    const count = cardService.list(userId).filter((c) => c.deckId === d.id).length
    return {
      type: 'deck',
      id: d.id,
      title: d.name,
      subjectId: d.subjectId,
      detail: `Flashcard deck · ${count} cards`,
      readable: count > 0,
      reason: 'empty deck',
    }
  })
  const resources: MaterialOption[] = resourceService.list(userId).map((r) => {
    const readable = r.type === 'note' && r.location.trim().length > 0
    return {
      type: 'resource',
      id: r.id,
      title: r.title,
      subjectId: r.subjectId,
      detail: `Library ${r.type}`,
      readable,
      reason: 'links and files have no text StudySentro can read',
    }
  })
  return [...notes, ...decks, ...resources]
}

/** The texts to read in a notes session (saved notes and Library notes). Decks are skipped. */
export function readingDocs(userId: string, materials: FocusMaterial[]): ReadingDoc[] {
  const docs: ReadingDoc[] = []
  for (const m of materials) {
    if (m.type === 'note') {
      const note = noteService.list(userId).find((n) => n.id === m.id)
      if (note)
        docs.push({ key: `note:${note.id}`, title: note.title, text: cleanBullets(note.body) })
    } else if (m.type === 'resource') {
      const res = resourceService.list(userId).find((r) => r.id === m.id)
      if (res?.type === 'note')
        docs.push({ key: `resource:${res.id}`, title: res.title, text: cleanBullets(res.location) })
    }
  }
  return docs
}

/**
 * The cards a quiz session can ask about: the cards of chosen decks, plus cards made
 * (rule-based) from the text of chosen notes.
 */
export function questionPool(userId: string, materials: FocusMaterial[]): QuizSource[] {
  const pool: QuizSource[] = []
  for (const m of materials) {
    if (m.type === 'deck') {
      pool.push(
        ...cardService
          .list(userId)
          .filter((c) => c.deckId === m.id)
          .map((c) => ({ ...c, group: m.id })),
      )
    }
  }
  for (const doc of readingDocs(userId, materials)) {
    // Use the full-text part of imported notes when there is one, so the questions cover everything.
    makeFlashcardSet(doc.text, 40).forEach((c, i) =>
      pool.push({ id: `${doc.key}#${i}`, front: c.front, back: c.back, group: doc.key }),
    )
  }
  return pool
}

/** The most recent finished sessions. */
export const recentReports = (userId: string, count = 5) =>
  focusReportService.list(userId).slice(-count).reverse()

/**
 * The questions for a quiz session. Proper questions from the question bank (written by AI or by the
 * rule-based writer when a document was imported) are used first. A material that has no question in
 * the bank still works: it falls back to questions built from its flashcards or text.
 * With `interleave`, neighbouring questions come from different materials/topics.
 */
export function sessionQuestions(
  userId: string,
  materials: FocusMaterial[],
  count: number,
  interleave: boolean,
): QuizQuestion[] {
  const bank = questionService.list(userId)
  const fromBank = new Map<string, (typeof bank)[number]>()
  const uncovered: FocusMaterial[] = []
  for (const m of materials) {
    const own = bank.filter((q) =>
      m.type === 'deck' ? q.deckId === m.id : m.type === 'note' ? q.noteId === m.id : false,
    )
    own.forEach((q) => fromBank.set(q.id, q))
    if (own.length === 0) uncovered.push(m)
  }
  const proper = questionsToQuiz([...fromBank.values()], 1000)
  const fallback = buildQuiz(questionPool(userId, uncovered), 1000)
  return arrange([...proper, ...fallback], (q) => q.group ?? '', count, interleave)
}

/** How many questions a session could draw from these materials. */
export const sessionPoolSize = (userId: string, materials: FocusMaterial[]): number =>
  sessionQuestions(userId, materials, 1000, false).length
