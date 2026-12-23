import { useMemo, useState } from 'react'
import Card from '../../components/common/Card'
import {
  ChartBox,
  ColumnChart,
  Donut,
  HBars,
  Heatmap,
  LineChart,
  Radar,
  type ChartPoint,
} from '../../components/charts/Charts'
import { useAuth } from '../../hooks/useAuth'
import { assessmentService } from '../../services/assessmentService'
import { kindOf } from '../../types/assessment'
import { focusReportService } from '../../services/focusService'
import {
  cardService,
  deckService,
  noteService,
  questionService,
  reviewService,
  todayString,
} from '../../services/studyService'
import { gradeService } from '../../services/classworkService'
import { subjectService } from '../../services/subjectService'
import { taskService } from '../../services/taskService'
import { isLearned } from '../../utils/recall'
import { dayOf, retentionSummary } from '../../utils/retention'
import { getProgress } from '../../utils/topicProgress'
import { cleanBullets, splitIntoTopics } from '../../utils/topics'

const DAY = 86_400_000
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : null)

/** The last `n` local dates, oldest first. */
const lastDays = (n: number, now = Date.now()) =>
  Array.from({ length: n }, (_, i) => dayOf(now - (n - 1 - i) * DAY))

/** A tile with one big number. */
function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="stat-tile">
      <strong>{value}</strong>
      <span className="small muted">{label}</span>
    </div>
  )
}

/**
 * Progress overview: numbers, charts and diagrams of everything you have done in StudySentro (study time,
 * answers and accuracy, memory strength, topics finished, tasks, quiz scores and a 12-week activity
 * calendar). Pick one subject or all of them. All of it is drawn in the browser from your own data.
 */
export default function ProgressCharts() {
  const { user } = useAuth()
  const userId = user!.id
  const subjects = subjectService.list(userId)
  const [subjectId, setSubjectId] = useState('') // '' = all subjects

  const data = useMemo(() => {
    const inScope = <T extends { subjectId: string }>(x: T) =>
      !subjectId || x.subjectId === subjectId
    const subjectName = subjects.find((s) => s.id === subjectId)?.name
    const decks = deckService.list(userId).filter(inScope)
    const deckIds = new Set(decks.map((d) => d.id))
    const cards = cardService.list(userId).filter((c) => deckIds.has(c.deckId))
    const reviews = reviewService.list(userId).filter(inScope)
    const notes = noteService.list(userId).filter(inScope)
    const questions = questionService.list(userId).filter(inScope)
    const tasks = taskService.list(userId).filter(inScope)
    const reports = focusReportService
      .list(userId)
      .filter((r) => !subjectId || r.subjectName === subjectName)

    const retention = retentionSummary(cards, decks, reviews)

    // Study time per day (last 14 days) from the finished focus sessions.
    const days14 = lastDays(14)
    const minutesByDay = new Map<string, number>()
    reports.forEach((r) => {
      const d = dayOf(r.startedAt)
      minutesByDay.set(d, (minutesByDay.get(d) ?? 0) + r.usedSeconds / 60)
    })
    const studyTime: ChartPoint[] = days14.map((d) => {
      const m = Math.round(minutesByDay.get(d) ?? 0)
      return { label: d.slice(8), value: m, tip: `${d}: ${m} min of focus sessions` }
    })
    const weekMinutes = days14
      .slice(7)
      .reduce((s, d) => s + Math.round(minutesByDay.get(d) ?? 0), 0)

    // Answers per day and accuracy.
    const answers: ChartPoint[] = retention.trend.map((t) => ({
      label: t.day.slice(8),
      value: t.answered,
      tip: `${t.day}: ${t.answered} answers${t.accuracy !== null ? `, ${t.accuracy}% right` : ''}`,
    }))
    const accuracy: ChartPoint[] = retention.trend.map((t) => ({
      label: t.day.slice(8),
      value: t.accuracy,
      tip: `${t.day}: ${t.accuracy ?? '–'}% right`,
    }))
    const totalAnswers = reviews.length
    const overallAccuracy = pct(reviews.filter((r) => r.correct).length, reviews.length)

    // Memory strength: cards by mastery level (never reviewed = New).
    const levels = [1, 2, 3, 4, 5].map(
      (b) => cards.filter((c) => isLearned(c) && c.box === b).length,
    )
    const fresh = cards.filter((c) => !isLearned(c)).length

    // Activity calendar: answers plus minutes of focus per day, 12 weeks.
    const days84 = lastDays(84)
    const answersByDay = new Map<string, number>()
    reviews.forEach((r) => answersByDay.set(dayOf(r.at), (answersByDay.get(dayOf(r.at)) ?? 0) + 1))
    const heat = days84.map((d) => ({
      day: d,
      value: (answersByDay.get(d) ?? 0) + Math.round(minutesByDay.get(d) ?? 0),
    }))
    const activeDays = heat.filter((h) => h.value > 0).length

    // Topics finished (Duolingo path): per note.
    const noteRows = notes.map((n) => {
      const topics = splitIntoTopics(cleanBullets(n.body), n.title)
      const p = getProgress(userId, `note:${n.id}`)
      const done = topics.filter((t) => p.done.includes(t.title)).length
      return { note: n, total: topics.length, done, xp: p.xp }
    })
    const topicsTotal = noteRows.reduce((s, r) => s + r.total, 0)
    const topicsDone = noteRows.reduce((s, r) => s + r.done, 0)
    const xp = noteRows.reduce((s, r) => s + r.xp, 0)

    // Per subject (all view) or per note (one subject).
    const rows = subjectId
      ? noteRows.map((r) => ({
          label: r.note.title,
          value: pct(r.done, r.total),
          note: `${r.done} of ${r.total} topics · ${r.xp} XP`,
        }))
      : subjects.map((s) => {
          const nr = noteRows.filter((r) => r.note.subjectId === s.id)
          const t = nr.reduce((a, r) => a + r.total, 0)
          const d = nr.reduce((a, r) => a + r.done, 0)
          return {
            label: s.name,
            value: pct(d, t),
            note: `${d} of ${t} topics`,
          }
        })
    const cardRows = subjectId
      ? decks.map((d) => {
          const own = cards.filter((c) => c.deckId === d.id)
          const l = own.filter(isLearned).length
          return {
            label: d.name,
            value: pct(l, own.length),
            note: `${l} of ${own.length} cards studied`,
          }
        })
      : subjects.map((s) => {
          const own = cardService
            .list(userId)
            .filter((c) => decks.some((d) => d.id === c.deckId && d.subjectId === s.id))
          const l = own.filter(isLearned).length
          return {
            label: s.name,
            value: pct(l, own.length),
            note: `${l} of ${own.length} cards studied`,
          }
        })

    // Tasks.
    const today = todayString()
    const done = tasks.filter((t) => t.status === 'completed').length
    const overdue = tasks.filter((t) => t.status !== 'completed' && t.dueDate < today).length
    const open = tasks.length - done - overdue

    // Quiz sessions: score of each finished quiz session (latest 10).
    const quizzes: ChartPoint[] = reports
      .filter((r) => r.kind === 'quiz' && r.total > 0)
      .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
      .slice(-10)
      .map((r) => ({
        label: dayOf(r.startedAt).slice(5),
        value: Math.round((r.score / r.total) * 100),
        tip: `${dayOf(r.startedAt)}: ${r.score}/${r.total} in "${r.subjectName}"`,
      }))

    // What would happen if you stopped reviewing (the forgetting curve).
    const forecast: ChartPoint[] = retention.learned
      ? [
          { label: 'Now', value: retention.score, tip: `Now: ${retention.score}%` },
          ...retention.forecast.map((f) => ({
            label: `+${f.days}d`,
            value: f.score,
            tip: `After ${f.days} days without review: ${f.score}%`,
          })),
        ]
      : []

    // Starting tests: the baseline (first knowledge test) against the latest one, per subject; latest skills.
    const tests = assessmentService.list(userId).sort((a, b) => a.takenAt.localeCompare(b.takenAt))
    const knowledge = tests.filter((t) => t.kind === 'knowledge')
    const baseline = knowledge.find((t) => t.baseline) ?? knowledge[0]
    const latest = knowledge.at(-1)
    const testRows = (latest?.groups ?? [])
      .filter((g) => !subjectId || g.id === subjectId)
      .map((g) => {
        const before =
          baseline && baseline !== latest ? baseline.groups.find((x) => x.id === g.id) : undefined
        const now = pct(g.correct, g.total)
        const was = before ? pct(before.correct, before.total) : null
        return {
          label: g.name,
          value: now,
          note:
            was === null
              ? `${g.correct} of ${g.total} right`
              : `${was}% → ${now}% (${(now ?? 0) - was >= 0 ? '+' : ''}${(now ?? 0) - was} since the starting test)`,
          color: 'var(--azure)',
        }
      })
    const skills = tests.filter((t) => kindOf(t) === 'skills').at(-1)

    // Scores received in class (from Class updates), in time order, as percentages.
    const gradeList = gradeService
      .list(userId)
      .filter((g) => !subjectId || g.subjectId === subjectId)
      .sort((a, b) => a.date.localeCompare(b.date))
    const classScores: ChartPoint[] = gradeList.slice(-10).map((g) => {
      const pct = Math.round((g.score / (g.max || 1)) * 100)
      return {
        label: g.date.slice(5),
        value: pct,
        tip: `${g.date}: ${g.subjectName ? g.subjectName + ' · ' : ''}${g.title}, ${g.score}/${g.max} (${pct}%)`,
      }
    })
    const bySubject = new Map<string, number[]>()
    gradeList.forEach((g) => {
      const k = g.subjectName || 'Other'
      bySubject.set(k, [...(bySubject.get(k) ?? []), (g.score / (g.max || 1)) * 100])
    })
    const classAverages = [...bySubject].map(([label, v]) => ({
      label,
      value: Math.round(v.reduce((a, b) => a + b, 0) / v.length),
      note: `${v.length} score${v.length === 1 ? '' : 's'}`,
    }))

    return {
      classScores,
      classAverages,
      retention,
      testRows,
      skills,
      studyTime,
      weekMinutes,
      answers,
      accuracy,
      totalAnswers,
      overallAccuracy,
      levels,
      fresh,
      heat,
      activeDays,
      topicsTotal,
      topicsDone,
      xp,
      rows,
      cardRows,
      tasks: { done, overdue, open, total: tasks.length },
      quizzes,
      forecast,
      counts: { cards: cards.length, notes: notes.length, questions: questions.length },
    }
  }, [subjectId, subjects, userId])

  const d = data
  const nothing = d.counts.cards === 0 && d.counts.notes === 0 && d.totalAnswers === 0
  const accSeries = d.accuracy.filter((p) => p.value !== null)

  return (
    <Card
      title="Progress overview"
      action={
        <select
          className="input"
          style={{ maxWidth: 220 }}
          aria-label="Subject for the charts"
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
        >
          <option value="">All subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      }
    >
      <div className="stat-row">
        <Stat value={`${d.weekMinutes} min`} label="focus time, last 7 days" />
        <Stat
          value={d.overallAccuracy === null ? '–' : `${d.overallAccuracy}%`}
          label={`right answers (${d.totalAnswers})`}
        />
        <Stat value={`${d.retention.streak}`} label="day streak" />
        <Stat value={`${d.topicsDone}/${d.topicsTotal}`} label="topics finished" />
        <Stat value={`⚡ ${d.xp}`} label="XP earned" />
        <Stat value={`${d.retention.learned}/${d.retention.total}`} label="cards studied" />
      </div>
      {nothing && (
        <p className="small muted">
          Nothing to chart yet{subjectId ? ' in this subject' : ''}. Import a document, study the
          cards and take a quiz, and these charts fill in.
        </p>
      )}

      <div className="chart-grid">
        <ChartBox
          title="Scores from class"
          note="latest 10, in % (from Class updates)"
          empty={
            d.classScores.length === 0
              ? 'No class scores yet. Add them under the planner (Class updates).'
              : undefined
          }
        >
          <LineChart
            data={d.classScores}
            summary={`Class scores over time, ${d.classScores.length} scores, latest ${d.classScores.at(-1)?.value ?? 0} percent.`}
          />
          <HBars rows={d.classAverages} />
        </ChartBox>

        <ChartBox
          title="Focus time per day"
          note="minutes, last 14 days"
          empty={
            d.weekMinutes === 0 && d.studyTime.every((p) => !p.value)
              ? 'No focus sessions in the last 14 days.'
              : undefined
          }
        >
          <ColumnChart
            data={d.studyTime}
            unit="m"
            summary={`Focus minutes per day over 14 days, ${d.weekMinutes} minutes in the last 7 days.`}
          />
        </ChartBox>

        <ChartBox
          title="Answers per day"
          note="flashcards and quiz questions"
          empty={d.answers.every((p) => !p.value) ? 'No answers in the last 14 days.' : undefined}
        >
          <ColumnChart
            data={d.answers}
            summary="Number of flashcard and quiz answers per day over 14 days."
          />
        </ChartBox>

        <ChartBox
          title="Accuracy"
          note="share of right answers per day"
          empty={accSeries.length === 0 ? 'Answer some cards or questions to see this.' : undefined}
        >
          <LineChart
            data={d.accuracy}
            summary={`Accuracy per day over 14 days. Overall ${d.overallAccuracy ?? 'no'} percent.`}
          />
        </ChartBox>

        <ChartBox
          title="Quiz session scores"
          note="latest 10, in %"
          empty={
            d.quizzes.length === 0 ? 'Finish a quiz focus session to see your scores.' : undefined
          }
        >
          <LineChart data={d.quizzes} summary="Score of each finished quiz session, in percent." />
        </ChartBox>

        <ChartBox
          title="Memory strength"
          note="cards by mastery level"
          empty={d.retention.total === 0 ? 'No flashcards yet.' : undefined}
        >
          <Donut
            center={`${d.retention.total}`}
            centerNote="cards"
            summary={`${d.retention.total} cards: ${d.fresh} new, levels 1 to 5 have ${d.levels.join(', ')}.`}
            slices={[
              { label: 'New', value: d.fresh, color: 'var(--line)' },
              { label: 'Level 1', value: d.levels[0], color: 'var(--danger)' },
              { label: 'Level 2', value: d.levels[1], color: 'var(--accent)' },
              { label: 'Level 3', value: d.levels[2], color: 'var(--azure)' },
              { label: 'Level 4', value: d.levels[3], color: 'var(--primary-text)' },
              { label: 'Level 5', value: d.levels[4], color: 'var(--ok)' },
            ]}
          />
        </ChartBox>

        <ChartBox
          title="If you stop reviewing"
          note="predicted recall"
          empty={d.forecast.length === 0 ? 'Review some cards first.' : undefined}
        >
          <LineChart
            data={d.forecast}
            summary={`Predicted recall falls from ${d.forecast[0]?.value}% now to ${d.forecast[3]?.value}% after 7 days without review.`}
          />
        </ChartBox>

        <ChartBox
          title="Tasks"
          note="from the planner"
          empty={d.tasks.total === 0 ? 'No tasks in the planner yet.' : undefined}
        >
          <Donut
            center={`${pct(d.tasks.done, d.tasks.total) ?? 0}%`}
            centerNote="done"
            summary={`${d.tasks.done} tasks done, ${d.tasks.open} open, ${d.tasks.overdue} overdue.`}
            slices={[
              { label: 'Done', value: d.tasks.done, color: 'var(--ok)' },
              { label: 'Open', value: d.tasks.open, color: 'var(--azure)' },
              { label: 'Overdue', value: d.tasks.overdue, color: 'var(--danger)' },
            ]}
          />
        </ChartBox>

        <ChartBox
          title="Activity calendar"
          note={`${d.activeDays} active days in the last 12 weeks`}
          empty={d.activeDays === 0 ? 'No activity yet.' : undefined}
        >
          <Heatmap
            days={d.heat}
            summary={`Activity over 12 weeks (answers plus focus minutes): ${d.activeDays} active days.`}
          />
          <p className="small muted">Each square is a day: answers plus minutes of focus.</p>
        </ChartBox>
      </div>

      <div className="chart-grid">
        <ChartBox
          title="Starting test by subject"
          note="latest vs your starting point"
          empty={
            d.testRows.length === 0
              ? 'Take the knowledge test in the Starting test tab.'
              : undefined
          }
        >
          <HBars rows={d.testRows} />
        </ChartBox>
        <ChartBox
          title="Thinking skills"
          note="latest check, not an IQ test"
          empty={!d.skills ? 'Take the thinking-skills check in the Starting test tab.' : undefined}
        >
          {d.skills && (
            <Radar
              axes={d.skills.groups.map((g) => ({ label: g.name, value: pct(g.correct, g.total) }))}
              summary={`Thinking skills: ${d.skills.groups.map((g) => `${g.name} ${pct(g.correct, g.total)}`).join(', ')}.`}
            />
          )}
        </ChartBox>
      </div>

      <div className="chart-grid">
        <ChartBox
          title={subjectId ? 'Topics finished per note' : 'Topics finished per subject'}
          empty={d.rows.length === 0 ? 'No notes yet.' : undefined}
        >
          <HBars rows={d.rows} />
        </ChartBox>
        <ChartBox
          title={subjectId ? 'Cards studied per deck' : 'Cards studied per subject'}
          empty={d.cardRows.length === 0 ? 'No decks yet.' : undefined}
        >
          <HBars rows={d.cardRows.map((r) => ({ ...r, color: 'var(--accent)' }))} />
        </ChartBox>
      </div>
    </Card>
  )
}
