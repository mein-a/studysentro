import type { FocusMaterial } from '../types/focus'
import type { QuizQuestion } from '../utils/quiz'
import { focusService } from './focusService'
import { uid } from './store'

/**
 * Saves a full-screen quiz session (the same kind the Quizzes tab starts). The caller then asks for full
 * screen (it must happen in the click) and opens /focus. Returns an error message, or '' when it started.
 */
export function beginQuizSession(
  userId: string,
  opts: {
    subjectId: string
    subjectName: string
    materials: FocusMaterial[]
    questions: QuizQuestion[]
  },
): string {
  if (opts.questions.length === 0) return 'There are no questions to practise yet.'
  const now = Date.now()
  const minutes = Math.max(10, opts.questions.length * 2)
  try {
    focusService.save({
      id: uid(),
      userId,
      kind: 'quiz',
      subjectId: opts.subjectId,
      subjectName: opts.subjectName,
      materials: opts.materials,
      startedAt: now,
      endsAt: now + minutes * 60_000,
      minutes,
      interruptions: [],
      questions: opts.questions,
      answers: opts.questions.map(() => null),
      questionIndex: 0,
      docIndex: 0,
    })
  } catch (e) {
    return (e as Error).message
  }
  document.documentElement.requestFullscreen?.().catch(() => undefined)
  return ''
}
