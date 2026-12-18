import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import EmptyState from '../../components/feedback/EmptyState'
import { useAuth } from '../../hooks/useAuth'
import { focusReportService } from '../../services/focusService'
import {
  cardService,
  deckService,
  reviewService,
  settingService,
  todayString,
} from '../../services/studyService'
import { taskService } from '../../services/taskService'
import { auditStudyMethod } from '../../utils/audit'
import { retentionSummary } from '../../utils/retention'
import { buildPlan } from '../../utils/scheduler'

/** Colour class for a 0-100 score. */
const tone = (score: number) => (score >= 75 ? 'good' : score >= 50 ? 'mid' : 'low')

/** One horizontal bar (a deck's score, an audit item). */
function Bar({ value, label, note }: { value: number | null; label: string; note?: string }) {
  return (
    <div className="bar-row">
      <div className="bar-label">
        <span>{label}</span>
        <span className="small muted">{value === null ? 'not enough data' : `${value}%`}</span>
      </div>
      <div
        className="bar-track"
        role="img"
        aria-label={`${label}: ${value === null ? 'no data' : value + ' percent'}`}
      >
        {value !== null && (
          <div className={`bar-fill ${tone(value)}`} style={{ width: `${Math.max(2, value)}%` }} />
        )}
      </div>
      {note && <div className="small muted">{note}</div>}
    </div>
  )
}

/**
 * Progress page: the Retention Score dashboard, the Adaptive Study Scheduler (today's plan) and the
 * Study Method Audit. Everything is worked out in the browser from your cards, quiz answers, tasks and
 * focus sessions. The numbers are estimates that explain themselves; they are not exam predictions.
 */
export default function Progress() {
  const { user } = useAuth()
  const userId = user!.id
  const [added, setAdded] = useState(false)

  const settings = settingService.get(userId)
  const [minutes, setMinutes] = useState(settings.dailyMinutes)
  const [examDate, setExamDate] = useState(settings.examDate)

  const decks = deckService.list(userId)
  const cards = cardService.list(userId)
  const reviews = reviewService.list(userId)
  const tasks = taskService.list(userId)

  const retention = useMemo(() => retentionSummary(cards, decks, reviews), [cards, decks, reviews])
  const audit = useMemo(
    () => auditStudyMethod(reviews, focusReportService.list(userId), cards),
    [reviews, cards, userId],
  )
  const plan = useMemo(
    () => buildPlan({ cards, decks, tasks, reviews, minutes, examDate }),
    [cards, decks, tasks, reviews, minutes, examDate],
  )

  /** Saves the daily minutes and exam date. */
  const saveSettings = (m: number, d: string) => {
    const safe = Math.min(600, Math.max(5, Math.round(m) || 45))
    settingService.save(userId, { dailyMinutes: safe, examDate: d })
  }

  /** Adds today's non-task items to the Study Planner as tasks due today. */
  const addToPlanner = () => {
    const today = todayString()
    plan.items
      .filter((i) => i.kind !== 'task')
      .forEach((i) =>
        taskService.add(userId, {
          subjectId: '',
          title: i.title,
          description: `${i.detail} (${i.minutes} min, from today's plan)`,
          dueDate: today,
          priority: i.kind === 'review' ? 'high' : 'medium',
          status: 'pending',
        }),
      )
    setAdded(true)
  }

  const maxAnswered = Math.max(1, ...retention.trend.map((t) => t.answered))
  const nothingYet = cards.length === 0 && reviews.length === 0
  const nonTaskItems = plan.items.filter((i) => i.kind !== 'task').length

  return (
    <div className="grid study-page">
      <Card title="Retention score">
        {nothingYet ? (
          <EmptyState
            title="Nothing to measure yet"
            text="Import a document or add flashcards, then review them. Your retention score appears after the first review."
          />
        ) : (
          <>
            <div className="retention-top">
              <div className={`score-ring ${retention.learned ? tone(retention.score) : ''}`}>
                <strong>{retention.learned ? `${retention.score}%` : '–'}</strong>
                <span className="small muted">predicted recall</span>
              </div>
              <div style={{ flex: 1, minWidth: 220 }}>
                <p style={{ marginTop: 0 }}>
                  {retention.learned === 0
                    ? 'No card has been reviewed yet.'
                    : `Of the ${retention.learned} cards you have studied, you could probably recall about ${retention.score}% of them right now.`}
                </p>
                <div className="chips">
                  <span className="tag">{retention.strong} strong</span>
                  <span className="tag">{retention.fading} fading</span>
                  <span
                    className="tag"
                    style={retention.atRisk ? { borderColor: 'var(--danger)' } : undefined}
                  >
                    {retention.atRisk} at risk
                  </span>
                  <span className="tag">{retention.total - retention.learned} not started</span>
                  <span className="tag">{retention.streak}-day streak</span>
                </div>
                {retention.learned > 0 && (
                  <p className="small muted">
                    If you skip reviews:{' '}
                    {retention.forecast
                      .map((f) => `${f.days} day${f.days === 1 ? '' : 's'} → ${f.score}%`)
                      .join(' · ')}
                    .
                  </p>
                )}
              </div>
            </div>

            {retention.decks.some((d) => d.total > 0) && (
              <>
                <h3>By deck</h3>
                {retention.decks
                  .filter((d) => d.total > 0)
                  .map((d) => (
                    <Bar
                      key={d.deckId}
                      label={d.name}
                      value={d.score < 0 ? null : d.score}
                      note={`${d.learned} of ${d.total} cards studied`}
                    />
                  ))}
              </>
            )}

            <h3>Answers in the last 14 days</h3>
            <div className="trend" role="img" aria-label="Answers per day for the last 14 days">
              {retention.trend.map((t) => (
                <div
                  key={t.day}
                  className="trend-col"
                  title={`${t.day}: ${t.answered} answers${t.accuracy !== null ? `, ${t.accuracy}% right` : ''}`}
                >
                  <div
                    className="trend-bar"
                    style={{ height: `${(t.answered / maxAnswered) * 100}%` }}
                  />
                  <span className="small muted">{t.day.slice(8)}</span>
                </div>
              ))}
            </div>
            <p className="small muted">
              How it works: each card's recall chance falls over time (90% on its due date) and
              resets when you review it. It is an estimate, not a test result.
            </p>
            {retention.atRisk > 0 && (
              <Link to="/app/study-tools?tab=study" className="btn primary">
                Review the at-risk cards
              </Link>
            )}
          </>
        )}
      </Card>

      <Card title="Today's plan (adaptive scheduler)">
        <div className="row two">
          <label className="field">
            <span>Minutes I can study per day</span>
            <input
              className="input"
              type="number"
              min={5}
              max={600}
              value={minutes}
              onChange={(e) => setMinutes(+e.target.value)}
              onBlur={() => saveSettings(minutes, examDate)}
            />
          </label>
          <label className="field">
            <span>Exam date (optional)</span>
            <input
              className="input"
              type="date"
              value={examDate}
              onChange={(e) => {
                setExamDate(e.target.value)
                saveSettings(minutes, e.target.value)
              }}
            />
          </label>
        </div>
        {plan.items.length === 0 ? (
          <p className="small muted">Nothing to schedule today.</p>
        ) : (
          plan.items.map((i) => (
            <div className="list-item" key={i.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{i.title}</strong>
                <div className="small muted">{i.detail}</div>
              </div>
              <span className="tag">{i.minutes} min</span>
            </div>
          ))
        )}
        <p className="small muted">
          {plan.planned} of {plan.budget} minutes planned
          {plan.daysToExam !== null && plan.daysToExam >= 0 && ` · exam in ${plan.daysToExam} days`}
          .
        </p>
        {plan.notes.map((n) => (
          <p className="small" key={n}>
            {n}
          </p>
        ))}
        <div className="row">
          <Button variant="primary" disabled={nonTaskItems === 0 || added} onClick={addToPlanner}>
            {added ? 'Added to Study Planner' : 'Add this plan to Study Planner'}
          </Button>
          <Link to="/app/study-tools?tab=study" className="btn">
            Start studying
          </Link>
        </div>
        <p className="small muted">
          The plan ranks spaced reviews first, then overdue tasks, weak spots and new cards, and
          trims the list to your minutes. It is rule-based, not AI.
        </p>
      </Card>

      <Card title="Study method audit">
        <p className="small muted">
          How your last 14 days of studying compare with what research recommends
          {audit.overall !== null && <strong> · overall {audit.overall}/100</strong>}. It only sees
          studying done in StudySentro.
        </p>
        {audit.items.map((i) => (
          <div key={i.id} style={{ marginBottom: 14 }}>
            <Bar label={i.label} value={i.score} note={i.finding} />
            {i.score !== null && i.score < 75 && <div className="small">{i.advice}</div>}
            <div className="small muted">Based on: {i.source}</div>
          </div>
        ))}
      </Card>
    </div>
  )
}
