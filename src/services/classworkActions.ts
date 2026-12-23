import { assessmentService } from './assessmentService'
import { examService, gradeService } from './classworkService'
import { eventService } from './eventService'
import { focusReportService } from './focusService'
import { cardService, deckService, questionService, reviewService } from './studyService'
import { taskService } from './taskService'
import { kindOf } from '../types/assessment'
import type { Exam, Grade } from '../types/classwork'
import { auditStudyMethod } from '../utils/audit'
import { updateKey } from '../utils/classUpdates'
import { buildExamPlan } from '../utils/examPlan'

/** Topics of a subject that scored under 50% in the latest knowledge test. */
export function weakTopicsFor(userId: string, subjectId: string): string[] {
  const latest = assessmentService
    .list(userId)
    .filter((r) => kindOf(r) === 'knowledge')
    .sort((a, b) => a.takenAt.localeCompare(b.takenAt))
    .at(-1)
  if (!latest || !subjectId) return []
  return latest.topics
    .filter((t) => t.groupId === subjectId && t.topic && t.total >= 2 && t.correct / t.total < 0.5)
    .map((t) => t.topic)
}

export interface NewExam {
  subjectId: string
  subjectName: string
  title: string
  date: string
  time: string
  topics: string[]
  source: Exam['source']
}

export interface ExamResult {
  exam: Exam | null // null when this exam was already added before
  tasks: number
  advice: string[]
  daysLeft: number
}

/**
 * Adds an exam and reacts to it automatically: a calendar event on the date, a study plan (one task a day,
 * shown in the planner and on the dashboard), and advice on the best methods. Reminders on the dashboard
 * follow from the exam record itself.
 */
export function addExamWithPlan(userId: string, e: NewExam): ExamResult {
  const key = updateKey({ kind: 'exam', ...e })
  if (examService.list(userId).some((x) => x.key === key))
    return { exam: null, tasks: 0, advice: [], daysLeft: 0 }
  const event = eventService.add(userId, {
    title: `${e.subjectName ? e.subjectName + ': ' : ''}${e.title}`,
    date: e.date,
    allDay: !e.time,
    startTime: e.time,
    endTime: '',
    location: '',
  })
  const exam = examService.add(userId, { ...e, key, eventId: event.id })

  const cards = cardService.list(userId)
  const decks = deckService.list(userId).filter((d) => !e.subjectId || d.subjectId === e.subjectId)
  const deckIds = new Set(decks.map((d) => d.id))
  const audit = auditStudyMethod(reviewService.list(userId), focusReportService.list(userId), cards)
  const weakest = audit.items
    .filter((i) => i.score !== null)
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0))[0]
  const plan = buildExamPlan({
    subject: e.subjectName,
    examTitle: e.title,
    examDate: e.date,
    topics: e.topics,
    weakTopics: weakTopicsFor(userId, e.subjectId),
    cardCount: cards.filter((c) => deckIds.has(c.deckId)).length,
    questionCount: questionService
      .list(userId)
      .filter((q) => !e.subjectId || q.subjectId === e.subjectId).length,
    weakestHabit:
      weakest && weakest.score! < 60 ? `Your habits check-up says: ${weakest.advice}` : undefined,
  })
  plan.days.forEach((d) =>
    taskService.add(userId, {
      subjectId: e.subjectId,
      title: d.title,
      description: d.description,
      dueDate: d.date,
      priority: d.priority,
      status: 'pending',
    }),
  )
  return { exam, tasks: plan.days.length, advice: plan.advice, daysLeft: plan.daysLeft }
}

/** Removes an exam together with its calendar event (the study tasks stay; they can be completed or deleted). */
export function removeExam(userId: string, exam: Exam) {
  if (exam.eventId) eventService.remove(userId, exam.eventId)
  examService.remove(userId, exam.id)
}

/** Adds a score. Returns null when the same score was added before. */
export function addScore(
  userId: string,
  g: Pick<Grade, 'subjectId' | 'subjectName' | 'title' | 'score' | 'max' | 'date' | 'source'>,
): Grade | null {
  return gradeService.addIfNew(userId, {
    ...g,
    key: updateKey({ kind: 'score', ...g }, g.score),
  })
}
