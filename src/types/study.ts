/** A group of flashcards (for example "Logic gates"). */
export interface Deck {
  id: string
  userId: string
  subjectId: string // empty string when the deck has no subject
  name: string
  createdAt: string // ISO timestamp
}

/**
 * One flashcard. The Smart Recall Engine (utils/recall.ts) keeps the review fields up to date:
 * how easy the card is, how many days until it is due, and how often it was forgotten.
 */
export interface Flashcard {
  id: string
  userId: string
  deckId: string
  front: string // the question or term
  back: string // the answer or definition
  box: number // mastery level 1 (new / forgotten) to 5 (well known), shown to the student
  due: string // YYYY-MM-DD: the card is ready to review on or after this day
  ease: number // 1.3 (hard) to 3 (easy); grows when the card is answered easily
  intervalDays: number // days between the last review and the next one
  reps: number // successful reviews in a row
  lapses: number // how many times the card was forgotten
  lastReviewed: string // ISO timestamp of the last review, '' if never reviewed
}

/** The saved score of one finished quiz. */
export interface QuizResult {
  id: string
  userId: string
  deckId: string
  score: number // number of correct answers
  total: number // number of questions
  takenAt: string // ISO timestamp
}

/** A saved note, typed by hand or made by the note generator. */
export interface Note {
  id: string
  userId: string
  subjectId: string // empty string when the note has no subject
  title: string
  body: string
  createdAt: string // ISO timestamp
}

/** A proper multiple-choice question in the question bank (made by AI or by the rule-based fallback). */
export interface Question {
  id: string
  userId: string
  subjectId: string // '' when none
  deckId: string // the deck made together with it ('' when none)
  noteId: string // the note it was made from ('' when none)
  topic: string // short topic name, used for interleaved practice
  prompt: string // a complete question
  options: string[] // exactly four choices
  answer: string // the correct choice (one of `options`)
  explanation: string // why it is correct
  origin: 'ai' | 'rules'
  createdAt: string
}

/** One answered flashcard or quiz question. The log behind recall, retention, the scheduler and the audit. */
export interface ReviewEvent {
  id: string
  userId: string
  itemType: 'card' | 'question'
  itemId: string
  deckId: string // '' when none
  subjectId: string // '' when none
  rating: 'again' | 'hard' | 'good' | 'easy' | 'right' | 'wrong'
  correct: boolean
  mode: 'flashcards' | 'quiz' | 'session'
  at: string // ISO timestamp
}

/** The student's study settings (one record per user; its id is the user's id). */
export interface Setting {
  id: string
  userId: string
  dailyMinutes: number // time the student can study each day
  examDate: string // YYYY-MM-DD of the next exam, '' when none
}
