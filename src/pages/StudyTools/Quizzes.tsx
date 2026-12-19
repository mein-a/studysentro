import { useState } from 'react'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import EmptyState from '../../components/feedback/EmptyState'
import { useAuth } from '../../hooks/useAuth'
import { cardService, deckService, logReview, quizService } from '../../services/studyService'
import { sessionQuestions } from '../../utils/focusMaterials'
import { MIN_QUIZ_CARDS, type QuizQuestion } from '../../utils/quiz'

/** Quizzes tab: pick a deck, answer multiple-choice questions made from its cards, see the score. */
export default function Quizzes({
  presetDeckId = '',
  subjectId,
}: {
  presetDeckId?: string
  subjectId: string
}) {
  const { user } = useAuth()
  const userId = user!.id

  const decks = deckService.list(userId).filter((d) => d.subjectId === subjectId)
  const deckIds = new Set(decks.map((d) => d.id))
  const cards = cardService.list(userId).filter((c) => deckIds.has(c.deckId))

  const [deckId, setDeckId] = useState(presetDeckId)
  const [length, setLength] = useState(10)
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null)
  const [error, setError] = useState('')
  // Bumped after saving a score so the history list re-reads storage.
  const [, setSavedCount] = useState(0)

  const deckCards = cards.filter((c) => c.deckId === deckId)
  const history = quizService
    .list(userId)
    .filter((r) => r.deckId === deckId)
    .slice(-5)
    .reverse()

  /** Starts a quiz from the chosen deck. */
  const start = () => {
    // Proper questions from the question bank first; decks without any use their flashcards.
    const deck = decks.find((d) => d.id === deckId)
    const quiz = deck
      ? sessionQuestions(userId, [{ type: 'deck', id: deck.id, title: deck.name }], length, false)
      : []
    if (quiz.length === 0)
      return setError(
        `A quiz needs at least ${MIN_QUIZ_CARDS} cards with different answers, or questions made by the importer.`,
      )
    setError('')
    setQuestions(quiz)
  }

  if (questions)
    return (
      <QuizRun
        questions={questions}
        onFinish={(score, answers) => {
          try {
            questions.forEach((q, i) =>
              logReview(userId, {
                itemType: 'question',
                itemId: q.cardId,
                deckId,
                subjectId: decks.find((d) => d.id === deckId)?.subjectId ?? '',
                rating: answers[i] === q.answer ? 'right' : 'wrong',
                correct: answers[i] === q.answer,
                mode: 'quiz',
              }),
            )
            quizService.add(userId, {
              deckId,
              score,
              total: questions.length,
              takenAt: new Date().toISOString(),
            })
            setSavedCount((n) => n + 1)
          } catch (e) {
            setError((e as Error).message)
          }
        }}
        onExit={() => setQuestions(null)}
      />
    )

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
            Pick a deck. Each question shows a card's front and four possible answers.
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

/** Runs one quiz: shows a question at a time, marks the answer, and ends with a score and review. */
function QuizRun({
  questions,
  onFinish,
  onExit,
}: {
  questions: QuizQuestion[]
  onFinish: (score: number, answers: string[]) => void // called once, when the last question is answered
  onExit: () => void
}) {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [answers, setAnswers] = useState<string[]>([]) // what the student chose, per question

  const finished = index >= questions.length
  const score = answers.filter((a, i) => a === questions[i].answer).length
  const question = questions[index]

  /** Locks in the answer for the current question. */
  const choose = (option: string) => {
    if (picked !== null) return
    setPicked(option)
  }

  /** Moves on; after the last question the score is saved. */
  const next = () => {
    const updated = [...answers, picked ?? '']
    setAnswers(updated)
    setPicked(null)
    setIndex(index + 1)
    if (index + 1 >= questions.length)
      onFinish(updated.filter((a, i) => a === questions[i].answer).length, updated)
  }

  if (finished)
    return (
      <Card
        title="Quiz results"
        action={
          <Button size="sm" onClick={onExit}>
            Done
          </Button>
        }
      >
        <p style={{ fontSize: '1.4rem' }}>
          <strong>
            {score} / {questions.length}
          </strong>{' '}
          <span className="muted">({Math.round((score / questions.length) * 100)}%)</span>
        </p>
        {questions.every((q, i) => answers[i] === q.answer) ? (
          <p>Perfect score!</p>
        ) : (
          <>
            <h3>Review the ones you missed</h3>
            {questions.map(
              (q, i) =>
                answers[i] !== q.answer && (
                  <div className="dl late" key={q.cardId}>
                    <strong>{q.prompt}</strong>
                    <div className="small">Your answer: {answers[i]}</div>
                    <div className="small">Correct answer: {q.answer}</div>
                    {q.explanation && <div className="small muted">Why: {q.explanation}</div>}
                  </div>
                ),
            )}
          </>
        )}
      </Card>
    )

  return (
    <Card
      title={`Question ${index + 1} of ${questions.length}`}
      action={
        <Button size="sm" onClick={onExit}>
          Quit
        </Button>
      }
    >
      <p style={{ fontSize: '1.1rem' }}>{question.prompt}</p>
      <div className="quiz-options">
        {question.options.map((option) => {
          // After answering: the right option turns green, a wrong pick turns red.
          const state =
            picked === null
              ? ''
              : option === question.answer
                ? 'right'
                : option === picked
                  ? 'wrong'
                  : ''
          return (
            <button
              key={option}
              className={`quiz-option ${state}`}
              disabled={picked !== null}
              onClick={() => choose(option)}
            >
              {option}
            </button>
          )
        })}
      </div>
      {picked !== null && (
        <div className="row" style={{ marginTop: 12 }}>
          <span role="status">
            {picked === question.answer ? 'Correct!' : 'Not quite.'}
            {question.explanation && <span className="small muted"> {question.explanation}</span>}
          </span>
          <Button variant="primary" onClick={next}>
            {index + 1 >= questions.length ? 'See results' : 'Next'}
          </Button>
        </div>
      )}
    </Card>
  )
}
