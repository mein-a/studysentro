import type { QuizQuestion } from '../utils/quiz'

/** The two kinds of focused session. */
export type FocusKind = 'quiz' | 'notes'

/** One study material picked for a session. */
export interface FocusMaterial {
  type: 'note' | 'deck' | 'resource' // a saved note, a flashcard deck, or a note kept in My Library
  id: string
  title: string
}

/** One time the student left the session page (switched tab, minimised, or clicked another window). */
export interface Interruption {
  at: string // ISO timestamp of when they left
  seconds: number // how long they were away
  cause: 'tab' | 'window' | 'fullscreen'
}

/** A session that is running right now. It is saved after every change so a page reload resumes it. */
export interface ActiveFocus {
  id: string
  userId: string
  kind: FocusKind
  subjectId: string // '' for "all subjects"
  subjectName: string
  materials: FocusMaterial[]
  startedAt: number // milliseconds since 1970
  endsAt: number // when the timer reaches zero (the timer is based on this, so it never pauses)
  minutes: number // the time limit that was chosen
  interruptions: Interruption[]
  questions: QuizQuestion[] // quiz sessions only
  answers: (string | null)[] // the option chosen for each question, or null if unanswered
  questionIndex: number // the question currently shown
  docIndex: number // notes sessions: the material currently open
  topicIndex?: number // notes sessions: the topic of that material currently shown (older sessions have none)
}

/** The finished-session report that is kept in the history. */
export interface FocusReport {
  id: string
  userId: string
  kind: FocusKind
  subjectName: string
  materialTitles: string[]
  minutes: number // planned
  usedSeconds: number // actually used
  endedBy: 'submitted' | 'time' | 'exit' // finished normally, ran out of time, or emergency exit
  startedAt: string // ISO timestamp
  interruptions: Interruption[]
  score: number // quiz: correct answers
  total: number // quiz: number of questions
  highlights: number // notes: highlights made in this session
  annotations: string[] // notes: annotations written in this session
  missed: { prompt: string; yours: string; answer: string; explanation?: string }[] // quiz: questions answered wrongly
}

/** A highlight or annotation on a reading material. It is kept so it shows again next time. */
export interface Mark {
  id: string
  userId: string
  docKey: string // which material, e.g. "note:abc"
  start: number // character positions in the text; start = -1 means a general note on the whole material
  end: number
  comment: string // empty for a plain highlight
  createdAt: string
}
