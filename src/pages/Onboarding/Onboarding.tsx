import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../components/common/Button'
import { useAuth } from '../../hooks/useAuth'
import { GOALS, LEVELS, ROLES, ideasFor, type Choice } from '../../data/onboarding'
import { profileService } from '../../services/profileService'
import { subjectService } from '../../services/subjectService'

/** One big tappable card (used for role, level and goals). */
function ChoiceCard({ c, on, onClick }: { c: Choice; on: boolean; onClick: () => void }) {
  return (
    <button type="button" className="onb-choice" aria-pressed={on} onClick={onClick}>
      <span className="onb-icon" aria-hidden="true">
        {c.icon}
      </span>
      <span>
        <strong>{c.label}</strong>
        {c.hint && <span className="small muted onb-hint">{c.hint}</span>}
      </span>
    </button>
  )
}

/**
 * The welcome setup (also called onboarding). It shows once, full screen, before the dashboard:
 * who you are, what level you study at, what you want, your first subjects, and an offer to take the
 * starting test. Everything can be skipped, and it can be redone from Settings.
 */
export default function Onboarding({
  onDone,
  testOnly = false,
}: {
  onDone: (startedTest?: boolean) => void
  testOnly?: boolean // answers are saved already, only the starting test is left
}) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const userId = user!.id
  const old = profileService.get(userId)
  const [step, setStep] = useState(testOnly ? 4 : 0)
  const [role, setRole] = useState(old?.role ?? '')
  const [level, setLevel] = useState(old?.level ?? '')
  const [grade, setGrade] = useState(old?.grade ?? '')
  const [goals, setGoals] = useState<string[]>(old?.goals ?? [])
  const [subjects, setSubjects] = useState<string[]>([])
  const [typed, setTyped] = useState('')

  const levelInfo = LEVELS.find((l) => l.id === level)
  const existing = new Set(subjectService.list(userId).map((s) => s.name.toLowerCase()))
  const STEPS = 5
  // The wording follows the role: a teacher is asked what they teach, a parent about their child.
  const levelTitle =
    role === 'teacher'
      ? 'What level do you teach?'
      : role === 'parent'
        ? "What is your child's level?"
        : 'What level are you at?'

  /** Saves the answers and creates the chosen subjects. Runs when the test step is reached, so nothing is lost. */
  const commit = () => {
    profileService.save(userId, {
      role,
      level,
      grade,
      goals,
      skipped: false,
      completedAt: new Date().toISOString(),
    })
    const have = new Set(subjectService.list(userId).map((s) => s.name.toLowerCase()))
    subjects
      .filter((n) => !have.has(n.toLowerCase()))
      .forEach((name) => subjectService.add(userId, { name, description: '' }))
  }

  /** Close: keep the answers given so far, sign out and go to the home page. Logging in again continues. */
  const closeSetup = () => {
    if (role && level && step >= 3) commit()
    navigate('/')
    // Sign out only after the home page has opened, or the app would redirect to the login page.
    setTimeout(logout, 100)
  }

  /** Opens the starting test and starts it. */
  const startTest = () => {
    onDone(true)
    try {
      sessionStorage.setItem('ss.autoStart', 'skills')
    } catch {
      /* ignore */
    }
    navigate('/app/plan?tab=test')
  }

  const addTyped = () => {
    const name = typed.trim()
    if (name && !subjects.some((s) => s.toLowerCase() === name.toLowerCase()))
      setSubjects([...subjects, name])
    setTyped('')
  }
  const toggle = <T,>(list: T[], v: T) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v]

  const canNext = step === 0 ? !!role : step === 1 ? !!level : true
  const young = level === 'kinder' || level === 'elementary'

  return (
    <div className="onb-back" role="dialog" aria-modal="true" aria-label="Welcome to StudySentro">
      <div className="onb">
        <div className="row sb">
          <span className="small muted">
            Step {step + 1} of {STEPS}
          </span>
          {/* Close signs out and goes to the home page. Logging in again continues the setup (at the test once the answers are in). */}
          <button type="button" className="link-btn" onClick={closeSetup}>
            Close
          </button>
        </div>
        <progress className="onb-bar" value={step + 1} max={STEPS} aria-label="Setup progress" />

        {step === 0 && (
          <>
            <h1>Welcome to StudySentro, {user!.firstName}! 👋</h1>
            <p className="muted">
              A few quick questions so the app fits you. It takes about a minute, and you can change
              your answers later in Settings.
            </p>
            <h2>Who are you?</h2>
            <div className="onb-grid">
              {ROLES.map((c) => (
                <ChoiceCard key={c.id} c={c} on={role === c.id} onClick={() => setRole(c.id)} />
              ))}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h1>{levelTitle}</h1>
            <div className="onb-grid">
              {LEVELS.map((c) => (
                <ChoiceCard
                  key={c.id}
                  c={c}
                  on={level === c.id}
                  onClick={() => {
                    setLevel(c.id)
                    setGrade('')
                  }}
                />
              ))}
            </div>
            {levelInfo && levelInfo.grades.length > 0 && (
              <>
                <h2 style={{ marginTop: 18 }}>
                  {role === 'teacher' ? 'Which grade or year?' : 'Which grade or year are you in?'}
                </h2>
                <div className="chips" role="group" aria-label="Grade or year">
                  {levelInfo.grades.map((g) => (
                    <button
                      key={g}
                      type="button"
                      className="chip"
                      aria-pressed={grade === g}
                      onClick={() => setGrade(grade === g ? '' : g)}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <h1>What do you want help with?</h1>
            <p className="muted">Pick as many as you like.</p>
            <div className="onb-grid">
              {GOALS.map((c) => (
                <ChoiceCard
                  key={c.id}
                  c={c}
                  on={goals.includes(c.id)}
                  onClick={() => setGoals(toggle(goals, c.id))}
                />
              ))}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1>Which subjects will you add first?</h1>
            <p className="muted">
              Subjects are where your notes, flashcards and quizzes live. Tap some, or type your
              own. You can add more any time.
            </p>
            <div className="chips" role="group" aria-label="Suggested subjects">
              {[...new Set([...ideasFor(level), ...subjects])].map((n) => (
                <button
                  key={n}
                  type="button"
                  className="chip"
                  aria-pressed={subjects.includes(n)}
                  disabled={existing.has(n.toLowerCase())}
                  onClick={() => setSubjects(toggle(subjects, n))}
                >
                  {n}
                </button>
              ))}
            </div>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault()
                addTyped()
              }}
            >
              <input
                className="input"
                style={{ flex: 1 }}
                placeholder="Type a subject name"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                aria-label="Subject name"
              />
              <Button type="submit">Add</Button>
            </form>
          </>
        )}

        {step === 4 && (
          <>
            <h1>Want to see where you stand?</h1>
            <p className="muted">
              This short check is part of the setup: it records your strengths and weaknesses and
              gives you tips to improve, and it is your starting point for seeing progress later.
              The thinking-skills check has 30 short puzzles and takes about 10 minutes. It is
              practice, not an IQ test. A knowledge test from your own subjects unlocks once you
              have added some study material.
            </p>
            {young && (
              <p className="small">
                Tip: for younger learners, it is best to do the puzzles together with a parent or
                teacher.
              </p>
            )}
            <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
              <Button variant="primary" onClick={startTest}>
                Take the thinking-skills check now
              </Button>
            </div>
          </>
        )}

        {step < 4 && (
          <div className="row sb" style={{ marginTop: 22 }}>
            <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
              Back
            </Button>
            <Button
              variant="primary"
              disabled={!canNext}
              onClick={() => {
                if (step === 3) commit()
                setStep(step + 1)
              }}
            >
              Next
            </Button>
          </div>
        )}
        {step === 4 && (
          <div style={{ marginTop: 18 }} hidden={testOnly}>
            <Button variant="ghost" onClick={() => setStep(3)}>
              Back
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
