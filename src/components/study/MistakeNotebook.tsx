import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../common/Button'
import Card from '../common/Card'
import { useAuth } from '../../hooks/useAuth'
import { focusReportService } from '../../services/focusService'
import { beginQuizSession } from '../../services/focusStart'
import { questionService, reviewService } from '../../services/studyService'
import { questionsToQuiz } from '../../utils/quiz'

const dismissKey = (u: string) => `ss.mistakes.dismissed.${u}`
const readDismissed = (u: string): string[] => {
  try {
    return JSON.parse(localStorage.getItem(dismissKey(u)) ?? '[]')
  } catch {
    return []
  }
}

interface Mistake {
  prompt: string
  yours: string
  answer: string
  explanation: string
  subjectName: string
  times: number
  questionId: string // '' when the question is not in the question bank (it cannot be re-quizzed)
}

/**
 * Mistake notebook: every quiz question you answered wrongly, with the right answer and the explanation.
 * A mistake leaves the list when you later answer that question correctly (or when you press "Got it").
 * "Practise these" opens a full-screen quiz of just the mistakes that are in the question bank.
 */
export default function MistakeNotebook() {
  const { user } = useAuth()
  const userId = user!.id
  const navigate = useNavigate()
  const [dismissed, setDismissed] = useState(() => readDismissed(userId))
  const [error, setError] = useState('')

  const bank = questionService.list(userId)
  const reviews = reviewService.list(userId)
  const byPrompt = new Map(bank.map((q) => [q.prompt, q]))
  const map = new Map<string, Mistake>()
  focusReportService
    .list(userId)
    .filter((r) => r.kind === 'quiz')
    .forEach((r) =>
      r.missed.forEach((m) => {
        const q = byPrompt.get(m.prompt)
        const prev = map.get(m.prompt)
        map.set(m.prompt, {
          prompt: m.prompt,
          yours: m.yours,
          answer: m.answer,
          explanation: m.explanation ?? q?.explanation ?? '',
          subjectName: r.subjectName,
          times: (prev?.times ?? 0) + 1,
          questionId: q?.id ?? '',
        })
      }),
    )
  // Newest report order is oldest first in the list; show the most-missed first.
  const mistakes = [...map.values()]
    .filter((m) => !dismissed.includes(m.prompt))
    .filter((m) => {
      if (!m.questionId) return true
      const last = [...reviews]
        .reverse()
        .find((r) => r.itemType === 'question' && r.itemId === m.questionId)
      // Still a mistake unless the most recent answer to it was right and came after being missed.
      return !(last && last.correct)
    })
    .sort((a, b) => b.times - a.times)

  const dismiss = (prompt: string) => {
    const next = [...dismissed, prompt]
    setDismissed(next)
    try {
      localStorage.setItem(dismissKey(userId), JSON.stringify(next))
    } catch {
      /* ignore */
    }
  }

  const practisable = mistakes.filter((m) => m.questionId)
  const practise = () => {
    const ids = new Set(practisable.map((m) => m.questionId))
    const questions = questionsToQuiz(
      bank.filter((q) => ids.has(q.id)),
      20,
    )
    const err = beginQuizSession(userId, {
      subjectId: '',
      subjectName: 'Mistake notebook',
      materials: [],
      questions,
    })
    if (err) return setError(err)
    navigate('/focus')
  }

  return (
    <Card
      title="Mistake notebook"
      action={
        practisable.length > 0 ? (
          <Button size="sm" variant="primary" onClick={practise}>
            Practise these ({Math.min(20, practisable.length)})
          </Button>
        ) : undefined
      }
    >
      {error && (
        <p className="small" role="alert">
          {error}
        </p>
      )}
      {mistakes.length === 0 ? (
        <p className="small muted">
          No mistakes to review. Wrong answers in quizzes are collected here with the explanation,
          and leave the list once you answer them right.
        </p>
      ) : (
        mistakes.slice(0, 15).map((m) => (
          <details key={m.prompt} className="fold">
            <summary>
              {m.prompt}
              {m.times > 1 && <span className="small muted"> · missed {m.times} times</span>}
            </summary>
            <p className="small">
              <strong>Right answer:</strong> {m.answer}
              <br />
              <span className="muted">You answered: {m.yours || 'no answer'}</span>
            </p>
            {m.explanation && <p className="small">{m.explanation}</p>}
            <Button size="sm" variant="ghost" onClick={() => dismiss(m.prompt)}>
              Got it, remove
            </Button>
          </details>
        ))
      )}
      {mistakes.length > 15 && <p className="small muted">+ {mistakes.length - 15} more</p>}
    </Card>
  )
}
