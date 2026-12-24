import Card from '../common/Card'
import { useAuth } from '../../hooks/useAuth'
import { weekSummary } from '../../utils/studyStats'

const delta = (now: number | null, before: number | null, unit: string) =>
  now === null || before === null
    ? ''
    : now === before
      ? ' (same as the week before)'
      : ` (${now > before ? '▲' : '▼'} ${Math.abs(now - before)}${unit} vs the week before)`

/** Weekly summary: this week against last week, scores received, and the exams coming in the next 7 days. */
export default function WeeklySummary() {
  const { user } = useAuth()
  const w = weekSummary(user!.id)
  const empty = w.minutes === 0 && w.answers === 0 && w.scores.length === 0 && w.exams.length === 0
  return (
    <Card title="Your week">
      {empty ? (
        <p className="small muted">
          Nothing yet this week. Study for a few minutes, add a class score or an exam, and your
          summary fills in.
        </p>
      ) : (
        <ul className="small" style={{ paddingLeft: 18, lineHeight: 1.7 }}>
          <li>
            Studied <strong>{w.minutes} min</strong> on {w.activeDays} of 7 days
            {delta(w.minutes, w.prevMinutes, ' min')}.
          </li>
          <li>
            {w.answers} answers
            {w.accuracy !== null
              ? `, ${w.accuracy}% right${delta(w.accuracy, w.prevAccuracy, '%')}`
              : ''}
            .
          </li>
          {w.scores.length > 0 && (
            <li>
              Class scores:{' '}
              {w.scores
                .map((s) => `${s.subjectName ? s.subjectName + ' ' : ''}${s.title} ${s.pct}%`)
                .join(', ')}
              {delta(w.avgScore, w.prevAvgScore, '%')}.
            </li>
          )}
          {w.exams.length > 0 && (
            <li>
              Coming up:{' '}
              {w.exams
                .map((e) => `${e.subjectName ? e.subjectName + ' ' : ''}${e.title} on ${e.date}`)
                .join('; ')}
              .
            </li>
          )}
        </ul>
      )}
    </Card>
  )
}
