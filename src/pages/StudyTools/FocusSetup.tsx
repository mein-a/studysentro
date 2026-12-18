import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import { useAuth } from '../../hooks/useAuth'
import { focusService } from '../../services/focusService'
import { uid } from '../../services/store'
import { subjectService } from '../../services/subjectService'
import type { FocusKind } from '../../types/focus'
import {
  listMaterials,
  readingDocs,
  recentReports,
  sessionPoolSize,
  sessionQuestions,
} from '../../utils/focusMaterials'
import { MIN_QUIZ_CARDS } from '../../utils/quiz'

/** Default settings for each kind of session. */
const DEFAULTS = { quiz: { minutes: 30, questions: 20 }, notes: { minutes: 45, questions: 0 } }

/** Formats seconds as "12 min 5 s". */
export const formatUsed = (seconds: number) =>
  seconds >= 60 ? `${Math.floor(seconds / 60)} min ${seconds % 60} s` : `${seconds} s`

/**
 * Setup screen for Focused Study Sessions (Focus Lock). The student chooses quiz or notes, a subject,
 * the materials, and a time limit; then the full-screen session opens and the rest of StudySentro locks.
 * Quiz and notes sessions share this one screen and the same Focus Lock system.
 */
export default function FocusSetup({ presetNoteId = '' }: { presetNoteId?: string }) {
  const { user } = useAuth()
  const userId = user!.id
  const navigate = useNavigate()
  const subjects = subjectService.list(userId)
  const allMaterials = useMemo(() => listMaterials(userId), [userId])
  const reports = recentReports(userId)

  const [kind, setKind] = useState<FocusKind>(presetNoteId ? 'notes' : 'quiz')
  const [subjectId, setSubjectId] = useState('all') // 'all' = every subject
  const [minutes, setMinutes] = useState(DEFAULTS[presetNoteId ? 'notes' : 'quiz'].minutes)
  const [questionCount, setQuestionCount] = useState(DEFAULTS.quiz.questions)
  // Materials the student switched off. Coming from a note's page, only that note starts ticked.
  const [unticked, setUnticked] = useState<Set<string>>(() =>
    presetNoteId
      ? new Set(
          allMaterials
            .filter((m) => !(m.type === 'note' && m.id === presetNoteId))
            .map((m) => `${m.type}:${m.id}`),
        )
      : new Set(),
  )
  const [interleave, setInterleave] = useState(true) // mix materials/topics instead of one after another
  const [error, setError] = useState('')

  // Materials of the chosen subject that suit this kind of session (decks are only for quizzes).
  const options = allMaterials.filter(
    (m) =>
      (subjectId === 'all' || m.subjectId === subjectId) && (kind === 'quiz' || m.type !== 'deck'),
  )
  const chosen = options.filter((m) => m.readable && !unticked.has(`${m.type}:${m.id}`))
  const poolSize = useMemo(
    () => (kind === 'quiz' ? sessionPoolSize(userId, chosen) : 0),
    [kind, userId, chosen],
  )

  /** Switches between quiz and notes and loads that kind's default time. */
  const chooseKind = (next: FocusKind) => {
    setKind(next)
    setMinutes(DEFAULTS[next].minutes)
    setError('')
  }

  /** Builds the session, saves it as the active session, and opens the locked full-screen view. */
  const start = () => {
    setError('')
    if (chosen.length === 0) return setError('Choose at least one material to study.')
    if (minutes < 1 || minutes > 240)
      return setError('The time limit must be between 1 and 240 minutes.')

    let questions: ReturnType<typeof sessionQuestions> = []
    if (kind === 'quiz') {
      questions = sessionQuestions(userId, chosen, Math.max(1, questionCount), interleave)
      if (questions.length === 0)
        return setError(
          `The chosen materials can't make a quiz yet: it needs at least ${MIN_QUIZ_CARDS} questions with different answers. Pick more materials or import more notes.`,
        )
    } else if (readingDocs(userId, chosen).length === 0) {
      return setError('None of the chosen materials has text to read.')
    }

    const now = Date.now()
    try {
      focusService.save({
        id: uid(),
        userId,
        kind,
        subjectId: subjectId === 'all' ? '' : subjectId,
        subjectName:
          subjectId === 'all'
            ? 'All subjects'
            : (subjects.find((s) => s.id === subjectId)?.name ?? ''),
        materials: chosen.map(({ type, id, title }) => ({ type, id, title })),
        startedAt: now,
        endsAt: now + minutes * 60_000,
        minutes,
        interruptions: [],
        questions,
        answers: questions.map(() => null),
        questionIndex: 0,
        docIndex: 0,
      })
    } catch (e) {
      return setError((e as Error).message)
    }
    navigate('/focus')
  }

  return (
    <div className="grid">
      <Card title="Focused study session">
        <p className="small muted">
          Focus Lock opens a full-screen workspace with a countdown and locks the other StudySentro
          sections until the session ends. The browser can't stop you from closing the tab or
          pressing Alt+Tab, so it detects when you leave, keeps the timer running and records each
          interruption in your report. An emergency exit is always available.
        </p>

        <div className="chips" role="group" aria-label="Session type">
          <button
            className="chip"
            aria-pressed={kind === 'quiz'}
            onClick={() => chooseKind('quiz')}
          >
            Quiz session
          </button>
          <button
            className="chip"
            aria-pressed={kind === 'notes'}
            onClick={() => chooseKind('notes')}
          >
            Notes session
          </button>
        </div>

        <div className="row two">
          <label className="field">
            <span>Subject</span>
            <select
              className="input"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
            >
              <option value="all">All subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{kind === 'quiz' ? 'Time limit (minutes)' : 'Study duration (minutes)'}</span>
            <input
              className="input"
              type="number"
              min={1}
              max={240}
              value={minutes}
              onChange={(e) => setMinutes(+e.target.value)}
            />
          </label>
          {kind === 'quiz' && (
            <label className="field">
              <span>Number of questions</span>
              <input
                className="input"
                type="number"
                min={1}
                max={100}
                value={questionCount}
                onChange={(e) => setQuestionCount(+e.target.value)}
              />
            </label>
          )}
        </div>

        <h3>{kind === 'quiz' ? 'Question source' : 'Materials to read'}</h3>
        {options.length === 0 ? (
          <p className="small muted">
            Nothing here yet. Import a document or write a note in the other tabs, or add a note to
            My Library.
          </p>
        ) : (
          options.map((m) => {
            const key = `${m.type}:${m.id}`
            return (
              <label className="list-item" key={key} style={{ opacity: m.readable ? 1 : 0.55 }}>
                <input
                  type="checkbox"
                  disabled={!m.readable}
                  checked={m.readable && !unticked.has(key)}
                  onChange={(e) => {
                    const next = new Set(unticked)
                    if (e.target.checked) next.delete(key)
                    else next.add(key)
                    setUnticked(next)
                  }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong>{m.title}</strong>
                  <div className="small muted">
                    {m.detail}
                    {!m.readable && ` · can't be used: ${m.reason}`}
                  </div>
                </div>
              </label>
            )
          })
        )}
        {kind === 'quiz' && (
          <label className="small" style={{ display: 'block', margin: '8px 0' }}>
            <input
              type="checkbox"
              checked={interleave}
              onChange={(e) => setInterleave(e.target.checked)}
            />{' '}
            <strong>Interleaved practice</strong>: mix the materials and topics instead of finishing
            one before the next. It feels harder but helps you remember and tell similar ideas apart
            (Rohrer &amp; Taylor, 2007).
          </label>
        )}
        {kind === 'quiz' && chosen.length > 0 && (
          <p className="small muted">
            Questions come only from the ticked materials. About {poolSize} possible questions
            {poolSize < questionCount && poolSize >= MIN_QUIZ_CARDS
              ? ` (fewer than the ${questionCount} requested)`
              : ''}
            .
          </p>
        )}
        {error && (
          <p className="err small" role="alert">
            {error}
          </p>
        )}
        <Button variant="primary" onClick={start}>
          Start {kind === 'quiz' ? 'quiz' : 'notes'} session
        </Button>
      </Card>

      {reports.length > 0 && (
        <Card title="Recent focus sessions">
          {reports.map((r) => (
            <div className="list-item" key={r.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>
                  {r.kind === 'quiz' ? `Quiz ${r.score}/${r.total}` : 'Notes session'} ·{' '}
                  {r.subjectName}
                </strong>
                <div className="small muted">
                  {new Date(r.startedAt).toLocaleString()} · {formatUsed(r.usedSeconds)} of{' '}
                  {r.minutes} min · {r.interruptions.length} interruption
                  {r.interruptions.length === 1 ? '' : 's'}
                  {r.endedBy === 'exit' && ' · ended early'}
                </div>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
