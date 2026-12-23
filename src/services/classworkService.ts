import type { Exam, Grade } from '../types/classwork'
import { createCollection } from './store'

const exams = createCollection<Exam>('exam')
const grades = createCollection<Grade>('grade')

/** Exams announced by teachers. `addIfNew` skips an exam that was already added (same key). */
export const examService = {
  ...exams,
  addIfNew(userId: string, data: Omit<Exam, 'id' | 'userId'>): Exam | null {
    if (exams.list(userId).some((e) => e.key === data.key)) return null
    return exams.add(userId, data)
  },
}

/** Scores read from classes. `addIfNew` skips a score that was already added (same key). */
export const gradeService = {
  ...grades,
  addIfNew(userId: string, data: Omit<Grade, 'id' | 'userId'>): Grade | null {
    if (grades.list(userId).some((g) => g.key === data.key)) return null
    return grades.add(userId, data)
  },
}
