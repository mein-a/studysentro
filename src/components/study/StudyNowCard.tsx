import Pomodoro from './Pomodoro'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../common/Button'
import Card from '../common/Card'
import { useAuth } from '../../hooks/useAuth'
import { examService } from '../../services/classworkService'
import { beginQuizSession } from '../../services/focusStart'
import { subjectService } from '../../services/subjectService'
import {
  cardService,
  deckService,
  reviewService,
  settingService,
  todayString,
} from '../../services/studyService'
import { taskService } from '../../services/taskService'
import { sessionQuestions } from '../../utils/focusMaterials'
import { buildPlan } from '../../utils/scheduler'
import { minutesOn, studyStreak } from '../../utils/studyStats'

/**
 * Dashboard card: today's goal and streak, and "Study now". Pick the minutes you have and the app picks
 * the best things to do (due cards, weak decks, tasks, the next exam) with the same planner as Progress.
 */
export default function StudyNowCard() {
  const { user } = useAuth()
  const userId = user!.id
  const navigate = useNavigate()
  const [minutes, setMinutes] = useState(30)
  const [error, setError] = useState('')
  const [, bump] = useState(0)

  const goal = settingService.get(userId).dailyMinutes
  const today = todayString()
  const done = minutesOn(userId, today)
  const streak = studyStreak(userId)
  const nextExam = examService
    .list(userId)
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0]

  const plan = useMemo(
    () =>
      buildPlan({
        cards: cardService.list(userId),
        decks: deckService.list(userId),
        tasks: taskService.list(userId),
        reviews: reviewService.list(userId),
        minutes,
        examDate: nextExam?.date ?? '',
      }),
    [userId, minutes, nextExam?.date],
  )
  const first = plan.items[0]

  /** Starts the first item: a weak deck opens as a full-screen quiz, tasks open the planner, the rest the Study Session. */
  const start = () => {
    if (!first) return navigate('/app/study-tools?tab=import')
    if (first.kind === 'weak' && first.deckId) {
      const deck = deckService.list(userId).find((d) => d.id === first.deckId)
      if (deck) {
        const questions = sessionQuestions(
          userId,
          [{ type: 'deck', id: deck.id, title: deck.name }],
          10,
          false,
        )
        const err = beginQuizSession(userId, {
          subjectId: deck.subjectId,
          subjectName: subjectService.list(userId).find((s) => s.id === deck.subjectId)?.name ?? '',
          materials: [{ type: 'deck', id: deck.id, title: deck.name }],
          questions,
        })
        if (err) return setError(err)
        return navigate('/focus')
      }
    }
    navigate(first.kind === 'task' ? '/app/plan' : '/app/study-tools?tab=study')
  }

  const pct = Math.min(100, Math.round((done / Math.max(1, goal)) * 100))
  return (
    <Card title="Study now">
      <div className="row sb" style={{ flexWrap: 'wrap', gap: 8 }}>
        <span>
          <strong>
            {done} of {goal} min
          </strong>{' '}
          <span className="small muted">studied today</span>
        </span>
        <span className="tag">🔥 {streak}-day streak</span>
      </div>
      <div className="bar" aria-hidden style={{ margin: '6px 0 12px' }}>
        <i style={{ width: pct + '%', background: pct >= 100 ? 'var(--ok)' : undefined }} />
      </div>
      <div className="chips" role="group" aria-label="Minutes you have">
        {[15, 30, 60].map((m) => (
          <button
            key={m}
            className="chip"
            aria-pressed={minutes === m}
            onClick={() => {
              setMinutes(m)
              bump((n) => n + 1)
            }}
          >
            {m} min
          </button>
        ))}
      </div>
      {plan.items.length === 0 ? (
        <p className="small muted">
          Nothing is due. Import a document in Study Session to get cards and quizzes to practise.
        </p>
      ) : (
        <ol className="small" style={{ paddingLeft: 18 }}>
          {plan.items.slice(0, 4).map((i) => (
            <li key={i.id}>
              {i.title} <span className="muted">· {i.minutes} min</span>
            </li>
          ))}
        </ol>
      )}
      {nextExam && (
        <p className="small muted">
          Next exam: {nextExam.subjectName || nextExam.title}, {nextExam.date}.
        </p>
      )}
      {error && (
        <p className="small" role="alert">
          {error}
        </p>
      )}
      <Button variant="primary" onClick={start}>
        {first ? 'Start: ' + first.title.slice(0, 40) : 'Import something to study'}
      </Button>
      <details className="fold" style={{ marginTop: 10 }}>
        <summary>Pomodoro timer (25 min focus, 5 min break)</summary>
        <Pomodoro />
      </details>
    </Card>
  )
}
