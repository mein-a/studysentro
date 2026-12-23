import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import EmptyState from '../../components/feedback/EmptyState'
import { useAuth } from '../../hooks/useAuth'
import { focusService } from '../../services/focusService'
import { uid } from '../../services/store'
import { subjectService } from '../../services/subjectService'
import { cardService, deckService, quizService } from '../../services/studyService'
import { sessionQuestions } from '../../utils/focusMaterials'
import { MIN_QUIZ_CARDS } from '../../utils/quiz'

/** Quizzes tab: pick a deck and start a quiz (it opens as a full-screen focus session); shows recent scores. */
export default function Quizzes({
  presetDeckId = '',
  subjectId,
}: {
  presetDeckId?: string
  subjectId: string
}) {
  const { user } = useAuth()
  const userId = user!.id
  const navigate = useNavigate()
  const subjects = subjectService.list(userId)

  const decks = deckService.list(userId).filter((d) => d.subjectId === subjectId)
  const deckIds = new Set(decks.map((d) => d.id))
  const cards = cardService.list(userId).filter((c) => deckIds.has(c.deckId))

  const [deckId, setDeckId] = useState(presetDeckId)
  const [length, setLength] = useState(10)
  const [error, setError] = useState('')

  const deckCards = cards.filter((c) => c.deckId === deckId)
  const history = quizService
    .list(userId)
    .filter((r) => r.deckId === deckId)
    .slice(-5)
    .reverse()

  /**
   * Starts a quiz from the chosen deck. Every quiz opens as a focus session: a full-screen page of its own
   * (route /focus) that asks for full screen automatically and counts each time you leave it, so quizzes
   * feed the focus part of the Study habits check-up. The time limit is generous (2 minutes a question).
   */
  const start = () => {
    // Proper questions from the question bank first; decks without any use their flashcards.
    const deck = decks.find((d) => d.id === deckId)
    const quiz = deck
      ? sessionQuestions(userId, [{ type: 'deck', id: deck.id, title: deck.name }], length, false)
      : []
    if (!deck || quiz.length === 0)
      return setError(
        `A quiz needs at least ${MIN_QUIZ_CARDS} cards with different answers, or questions made by the importer.`,
      )
    setError('')
    const now = Date.now()
    const minutes = Math.max(10, quiz.length * 2)
    try {
      focusService.save({
        id: uid(),
        userId,
        kind: 'quiz',
        subjectId,
        subjectName: subjects.find((s) => s.id === subjectId)?.name ?? '',
        materials: [{ type: 'deck', id: deck.id, title: deck.name }],
        startedAt: now,
        endsAt: now + minutes * 60_000,
        minutes,
        interruptions: [],
        questions: quiz,
        answers: quiz.map(() => null),
        questionIndex: 0,
        docIndex: 0,
      })
    } catch (e) {
      return setError((e as Error).message)
    }
    // This click is the permission the browser needs to go full screen.
    document.documentElement.requestFullscreen?.().catch(() => undefined)
    navigate('/focus')
  }

  return (
    <Card title="Quizzes">
      {decks.length === 0 ? (
        <EmptyState
          title="No decks yet"
          text="Quizzes are made from flashcard decks. Create a deck with at least 4 cards first."
        />
      ) : (
        <>
          <p className="muted small">
            Pick a deck. Each question shows a card's front and four possible answers. The quiz
            opens on a page of its own in full screen, and each time you leave it (another tab,
            another window, or Esc) it is counted as an interruption in your Study habits check-up.
          </p>
          <div className="chips">
            {decks.map((d) => (
              <button
                key={d.id}
                className="chip"
                aria-pressed={deckId === d.id}
                onClick={() => setDeckId(d.id)}
              >
                {d.name}
              </button>
            ))}
          </div>
          {deckId && (
            <>
              <div className="row">
                <label className="small">
                  Questions{' '}
                  <select
                    className="input"
                    style={{ width: 'auto' }}
                    value={length}
                    onChange={(e) => setLength(+e.target.value)}
                  >
                    {[5, 10, 20].map((n) => (
                      <option key={n} value={n}>
                        Up to {n}
                      </option>
                    ))}
                  </select>
                </label>
                <Button variant="primary" onClick={start}>
                  Start quiz
                </Button>
                <span className="small muted">{deckCards.length} cards in this deck</span>
              </div>
              {error && (
                <p className="err small" role="alert">
                  {error}
                </p>
              )}
              {history.length > 0 && (
                <>
                  <h3>Recent scores</h3>
                  {history.map((r) => (
                    <div className="list-item" key={r.id}>
                      <strong>
                        {r.score}/{r.total}
                      </strong>
                      <span className="muted small">{new Date(r.takenAt).toLocaleString()}</span>
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </>
      )}
    </Card>
  )
}
