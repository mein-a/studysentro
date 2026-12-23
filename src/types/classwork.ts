/** Where a class update came from. */
export type ClassSource = 'manual' | 'inbox' | 'classroom' | 'teams'

/** An exam, quiz or test announced by a teacher. Adding one also creates a calendar event and a study plan. */
export interface Exam {
  id: string
  userId: string
  subjectId: string // '' when the subject is not known
  subjectName: string
  title: string // "Midterm exam", "Long test 2"
  date: string // YYYY-MM-DD
  time: string // HH:MM or ''
  topics: string[] // what the exam covers, when the message says
  source: ClassSource
  key: string // identifies the same exam when it is read again (prevents duplicates)
  eventId: string // the calendar event made for it
}

/** A score on an assignment, quiz or exam. Shown in Progress and used as performance. */
export interface Grade {
  id: string
  userId: string
  subjectId: string
  subjectName: string
  title: string
  score: number
  max: number
  date: string // YYYY-MM-DD
  source: ClassSource
  key: string
}
