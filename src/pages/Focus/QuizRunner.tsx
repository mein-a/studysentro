import Button from '../../components/common/Button'
import type { ActiveFocus } from '../../types/focus'

interface Props {
  session: ActiveFocus
  update: (change: (s: ActiveFocus) => ActiveFocus) => void // saves a change to the session
  onSubmit: () => void // finish the quiz and show the results
}

/**
 * The quiz part of a focus session: one question at a time with free movement between questions.
 * Answers are saved as they are chosen and are not marked until the quiz is submitted.
 */
export default function QuizRunner({ session, update, onSubmit }: Props) {
  const { questions, answers, questionIndex } = session
  const question = questions[questionIndex]
  const unanswered = answers.filter((a) => a === null).length

  /** Records the chosen option for the current question. */
  const choose = (option: string) =>
    update((s) => ({
      ...s,
      answers: s.answers.map((a, i) => (i === s.questionIndex ? option : a)),
    }))

  /** Shows a different question. */
  const goTo = (index: number) =>
    update((s) => ({ ...s, questionIndex: Math.min(Math.max(index, 0), s.questions.length - 1) }))

  /** Submits, asking first if some questions have no answer. */
  const submit = () => {
    if (
      unanswered > 0 &&
      !confirm(
        `${unanswered} question${unanswered === 1 ? ' is' : 's are'} unanswered. Submit anyway?`,
      )
    )
      return
    onSubmit()
  }

  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>
        Question {questionIndex + 1} of {questions.length}
      </h2>
      <p style={{ fontSize: '1.15rem' }}>{question.prompt}</p>
      <div className="quiz-options">
        {question.options.map((option) => (
          <button
            key={option}
            className={`quiz-option ${answers[questionIndex] === option ? 'picked' : ''}`}
            aria-pressed={answers[questionIndex] === option}
            onClick={() => choose(option)}
          >
            {option}
          </button>
        ))}
      </div>

      <div className="row" style={{ marginTop: 16, justifyContent: 'space-between' }}>
        <div className="row">
          <Button disabled={questionIndex === 0} onClick={() => goTo(questionIndex - 1)}>
            Previous
          </Button>
          <Button
            disabled={questionIndex === questions.length - 1}
            onClick={() => goTo(questionIndex + 1)}
          >
            Next
          </Button>
        </div>
        <Button variant="accent" onClick={submit}>
          Submit quiz
        </Button>
      </div>

      <div className="chips" style={{ marginTop: 16 }} aria-label="Jump to a question">
        {questions.map((_, i) => (
          <button
            key={i}
            className="chip"
            aria-pressed={i === questionIndex}
            title={answers[i] === null ? 'Unanswered' : 'Answered'}
            style={
              answers[i] !== null && i !== questionIndex
                ? { borderColor: 'var(--primary)' }
                : undefined
            }
            onClick={() => goTo(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
    </section>
  )
}
