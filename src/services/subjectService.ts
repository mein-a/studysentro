import type { Subject } from '../types/subject'
import { createCollection } from './store'

const subjects = createCollection<Subject>('subject')

/** Subjects: the shared list/update/remove, plus an `add` that stamps the creation time. */
export const subjectService = {
  ...subjects,

  /** Creates a subject and records when it was created. */
  add(userId: string, data: { name: string; description: string }): Subject {
    return subjects.add(userId, { ...data, createdAt: new Date().toISOString() })
  },
}
