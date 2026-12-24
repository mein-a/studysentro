import { focusReportService } from '../services/focusService'
import { reviewService } from '../services/studyService'
import { gradeService } from '../services/classworkService'
import { examService } from '../services/classworkService'
import { dayOf } from './retention'

const SECONDS_PER_ANSWER = 30
const iso = (d: Date) => dayOf(d.getTime())
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000)

/** Minutes studied on one day: focus sessions plus about half a minute per answered card or question. */
export function minutesOn(userId: string, day: string): number {
  const focus = focusReportService
    .list(userId)
    .filter((r) => dayOf(r.startedAt) === day)
    .reduce((s, r) => s + r.usedSeconds, 0)
  const answers = reviewService.list(userId).filter((r) => dayOf(r.at) === day).length
  return Math.round((focus + answers * SECONDS_PER_ANSWER) / 60)
}

/** Days in a row (ending today, or yesterday if nothing yet today) with any study. */
export function studyStreak(userId: string): number {
  let n = 0
  for (let i = 0; i < 400; i++) {
    const day = iso(daysAgo(i))
    if (minutesOn(userId, day) > 0) n++
    else if (i > 0) break
  }
  return n
}

export interface WeekSummary {
  minutes: number
  prevMinutes: number
  activeDays: number
  answers: number
  accuracy: number | null
  prevAccuracy: number | null
  scores: { title: string; subjectName: string; pct: number }[]
  avgScore: number | null
  prevAvgScore: number | null
  exams: { title: string; subjectName: string; date: string }[]
}

/** The last 7 days compared with the 7 days before, plus the exams in the next 7 days. */
export function weekSummary(userId: string): WeekSummary {
  const days = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, k) => iso(daysAgo(from + k)))
  const thisWeek = days(0, 7)
  const lastWeek = days(7, 14)
  const reviews = reviewService.list(userId)
  const acc = (set: string[]) => {
    const r = reviews.filter((x) => set.includes(dayOf(x.at)))
    return {
      n: r.length,
      pct: r.length ? Math.round((r.filter((x) => x.correct).length / r.length) * 100) : null,
    }
  }
  const a = acc(thisWeek)
  const b = acc(lastWeek)
  const grades = gradeService.list(userId)
  const pct = (g: { score: number; max: number }) => Math.round((g.score / (g.max || 1)) * 100)
  const gThis = grades.filter((g) => thisWeek.includes(g.date))
  const gPrev = grades.filter((g) => lastWeek.includes(g.date))
  const avg = (l: typeof grades) =>
    l.length ? Math.round(l.reduce((s, g) => s + pct(g), 0) / l.length) : null
  const today = iso(new Date())
  const nextWeek = iso(new Date(Date.now() + 7 * 86_400_000))
  return {
    minutes: thisWeek.reduce((s, d) => s + minutesOn(userId, d), 0),
    prevMinutes: lastWeek.reduce((s, d) => s + minutesOn(userId, d), 0),
    activeDays: thisWeek.filter((d) => minutesOn(userId, d) > 0).length,
    answers: a.n,
    accuracy: a.pct,
    prevAccuracy: b.pct,
    scores: gThis.map((g) => ({ title: g.title, subjectName: g.subjectName, pct: pct(g) })),
    avgScore: avg(gThis),
    prevAvgScore: avg(gPrev),
    exams: examService
      .list(userId)
      .filter((e) => e.date >= today && e.date <= nextWeek)
      .sort((x, y) => x.date.localeCompare(y.date)),
  }
}
