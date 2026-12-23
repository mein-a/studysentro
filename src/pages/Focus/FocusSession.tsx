import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Button from '../../components/common/Button'
import { useAuth } from '../../hooks/useAuth'
import { focusReportService, focusService, markService } from '../../services/focusService'
import { uid } from '../../services/store'
import { logReview, quizService } from '../../services/studyService'
import type { ActiveFocus, FocusReport, Interruption } from '../../types/focus'
import { readingDocs } from '../../utils/focusMaterials'
import { formatUsed } from '../StudyTools/FocusSetup'
import NotesReader from './NotesReader'
import QuizRunner from './QuizRunner'

/** Formats milliseconds as m:ss (or h:mm:ss for long sessions). */
function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/**
 * The Focus Lock workspace (route /focus). It shows only the session: no sidebar and no header.
 * While a session is active the rest of the app redirects here, so the other sections stay locked.
 * The same page runs quiz and notes sessions: the timer, interruption detection, emergency exit and
 * the final report are shared; only the middle part (QuizRunner or NotesReader) differs.
 */
export default function FocusSession() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const userId = user?.id ?? ''

  const [session, setSession] = useState<ActiveFocus | null>(() =>
    userId ? focusService.active(userId) : null,
  )
  const [report, setReport] = useState<FocusReport | null>(null)
  const [now, setNow] = useState(Date.now())
  const [isFull, setIsFull] = useState(() => !!document.fullscreenElement)
  const [welcomeBack, setWelcomeBack] = useState('') // short message after returning to the page
  const sessionRef = useRef(session) // the latest session for event handlers that outlive a render
  sessionRef.current = session

  /** Saves a changed session (so a reload resumes exactly here). */
  const update = useCallback((change: (s: ActiveFocus) => ActiveFocus) => {
    const current = sessionRef.current
    if (!current) return
    const next = change(current)
    sessionRef.current = next
    focusService.save(next)
    setSession(next)
  }, [])

  /** Ends the session: builds the report, saves it in the history and unlocks the workspace. */
  const finish = useCallback((endedBy: FocusReport['endedBy']) => {
    const s = sessionRef.current
    if (!s) return
    const finishedAt = Date.now()
    const marks = markService
      .list(s.userId)
      .filter((m) => new Date(m.createdAt).getTime() >= s.startedAt)
    const missed = s.questions
      .map((q, i) => ({
        prompt: q.prompt,
        yours: s.answers[i] ?? '(no answer)',
        answer: q.answer,
        explanation: q.explanation,
      }))
      .filter((m) => m.yours !== m.answer)
    // Every answered question goes into the review log (it feeds Retention, the Scheduler and the Audit).
    s.questions.forEach((q, i) => {
      if (s.answers[i] === null) return
      const right = s.answers[i] === q.answer
      logReview(s.userId, {
        itemType: 'question',
        itemId: q.cardId,
        deckId: q.deckId ?? '',
        subjectId: s.subjectId || q.subjectId || '',
        rating: right ? 'right' : 'wrong',
        correct: right,
        mode: 'session',
      })
    })
    const result: FocusReport = {
      id: uid(),
      userId: s.userId,
      kind: s.kind,
      subjectName: s.subjectName,
      materialTitles: s.materials.map((m) => m.title),
      minutes: s.minutes,
      usedSeconds: Math.min(Math.round((finishedAt - s.startedAt) / 1000), s.minutes * 60),
      endedBy,
      startedAt: new Date(s.startedAt).toISOString(),
      interruptions: s.interruptions,
      score: s.questions.length - missed.length,
      total: s.questions.length,
      highlights: marks.filter((m) => !m.comment).length,
      annotations: marks.filter((m) => m.comment).map((m) => m.comment),
      missed,
    }
    try {
      focusReportService.add(s.userId, result)
      // A quiz on one deck (from the Quizzes tab) also keeps its score in that deck's history.
      if (s.kind === 'quiz' && s.materials.length === 1 && s.materials[0].type === 'deck')
        quizService.add(s.userId, {
          deckId: s.materials[0].id,
          score: result.score,
          total: result.total,
          takenAt: result.startedAt,
        })
    } catch {
      /* the report is still shown even if it cannot be saved */
    }
    focusService.clear(s.userId)
    sessionRef.current = null
    setSession(null)
    setReport(result)
    // The session is over: leave full screen (the listener above stops because the session is gone).
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => undefined)
  }, [])

  // Clock: tick twice a second. The time is always worked out from the end time, never counted,
  // so the timer keeps going correctly when the tab is in the background or the page is reloaded.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(timer)
  }, [])

  // Full screen: the session asks for it automatically (the Start button's click allows it). If the
  // browser refused, or the student pressed Esc, a bar offers to go back, and leaving is recorded.
  useEffect(() => {
    if (!session) return
    if (!document.fullscreenElement)
      document.documentElement.requestFullscreen?.().catch(() => undefined)
    const onChange = () => {
      const full = !!document.fullscreenElement
      setIsFull(full)
      if (!full && sessionRef.current) {
        update((s) => ({
          ...s,
          interruptions: [
            ...s.interruptions,
            { at: new Date().toISOString(), seconds: 1, cause: 'fullscreen' },
          ],
        }))
        setWelcomeBack('You left full screen; it was recorded. Press the button to go back.')
      }
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id, update])

  // Time is up.
  useEffect(() => {
    if (session && now >= session.endsAt) finish('time')
  }, [now, session, finish])

  // Interruption detection: the student left this page (another tab, another window, minimised).
  useEffect(() => {
    if (!session) return
    let away: { since: number; cause: Interruption['cause'] } | null = null

    const leave = (cause: Interruption['cause']) => {
      if (!away) away = { since: Date.now(), cause }
      else if (cause === 'tab') away.cause = 'tab' // a hidden tab counts as a tab switch
    }
    const back = () => {
      if (!away) return
      const seconds = Math.max(1, Math.round((Date.now() - away.since) / 1000))
      const entry: Interruption = {
        at: new Date(away.since).toISOString(),
        seconds,
        cause: away.cause,
      }
      away = null
      update((s) => ({ ...s, interruptions: [...s.interruptions, entry] }))
      setWelcomeBack(
        `Welcome back. You were away for ${seconds} second${seconds === 1 ? '' : 's'}; it was recorded.`,
      )
    }
    const onVisibility = () => (document.hidden ? leave('tab') : back())
    const onBlur = () => leave('window')
    const onFocus = () => !document.hidden && back()
    // Closing or reloading the page asks for confirmation while the session is running.
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
    // Only needs to (re)start when a session begins or ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id, update])

  if (!user) return <Navigate to="/login" replace />
  if (!session && !report) return <Navigate to="/app/study-tools" replace />

  // ---- Finished: the completion report ----
  if (report) {
    return (
      <div className="focus-wrap">
        <div className="focus-body">
          <section className="card">
            <h1 style={{ marginTop: 0 }}>
              {report.endedBy === 'exit'
                ? 'Session ended early'
                : report.endedBy === 'time'
                  ? "Time's up"
                  : 'Session complete'}
            </h1>
            <p className="muted">
              {report.kind === 'quiz' ? 'Quiz session' : 'Notes session'} · {report.subjectName} ·{' '}
              {report.materialTitles.join(', ')}
            </p>
            <div className="row" style={{ gap: 24 }}>
              {report.kind === 'quiz' && (
                <div>
                  <div className="small muted">Score</div>
                  <strong style={{ fontSize: '1.8rem' }}>
                    {report.score} / {report.total}
                  </strong>
                  <span className="muted">
                    {' '}
                    ({report.total ? Math.round((report.score / report.total) * 100) : 0}%)
                  </span>
                </div>
              )}
              <div>
                <div className="small muted">Time used</div>
                <strong style={{ fontSize: '1.8rem' }}>{formatUsed(report.usedSeconds)}</strong>
                <span className="muted"> of {report.minutes} min</span>
              </div>
              <div>
                <div className="small muted">Interruptions</div>
                <strong style={{ fontSize: '1.8rem' }}>{report.interruptions.length}</strong>
              </div>
            </div>

            {report.interruptions.length > 0 && (
              <>
                <h3>Interruptions</h3>
                {report.interruptions.map((i, n) => (
                  <div className="list-item" key={n}>
                    {new Date(i.at).toLocaleTimeString()} ·{' '}
                    {i.cause === 'tab'
                      ? 'switched tab'
                      : i.cause === 'fullscreen'
                        ? 'left full screen'
                        : 'left the window'}{' '}
                    · {i.seconds} s away
                  </div>
                ))}
              </>
            )}

            {report.kind === 'notes' && (
              <>
                <h3>Study summary</h3>
                <p>
                  {report.highlights} highlight{report.highlights === 1 ? '' : 's'} and{' '}
                  {report.annotations.length} annotation{report.annotations.length === 1 ? '' : 's'}{' '}
                  made.
                </p>
                {report.annotations.map((a, n) => (
                  <div className="dl" key={n}>
                    {a}
                  </div>
                ))}
              </>
            )}

            {report.kind === 'quiz' && report.missed.length > 0 && (
              <>
                <h3>Review the ones you missed</h3>
                {report.missed.map((m, n) => (
                  <div className="dl late" key={n}>
                    <strong>{m.prompt}</strong>
                    <div className="small">Your answer: {m.yours}</div>
                    <div className="small">Correct answer: {m.answer}</div>
                    {m.explanation && <div className="small muted">Why: {m.explanation}</div>}
                  </div>
                ))}
              </>
            )}

            <Button
              variant="primary"
              onClick={() => navigate('/app/study-tools', { replace: true })}
            >
              Unlock and return to StudySentro
            </Button>
          </section>
        </div>
      </div>
    )
  }

  // ---- Running: the locked workspace ----
  const s = session!
  const remaining = s.endsAt - now
  const docs = s.kind === 'notes' ? readingDocs(userId, s.materials) : []

  return (
    <div className="focus-wrap">
      <header className="focus-top">
        <div>
          <div className="small muted">StudySentro Focus Lock · Session active</div>
          <div className="small">
            <strong>
              {s.subjectName.toUpperCase()} · {s.kind === 'quiz' ? 'QUIZ' : 'NOTES'} SESSION
            </strong>
          </div>
        </div>
        <div
          className={`focus-timer ${remaining < 60_000 ? 'low' : ''}`}
          role="timer"
          aria-label="Time remaining"
        >
          {clock(remaining)}
        </div>
        <div className="row">
          <span className="tag" title="Times you left this page">
            Interruptions: {s.interruptions.length}
          </span>
          {!isFull && document.fullscreenEnabled && (
            <Button
              size="sm"
              variant="accent"
              onClick={() => document.documentElement.requestFullscreen?.().catch(() => undefined)}
            >
              Return to full screen
            </Button>
          )}
          <Button
            size="sm"
            variant="danger"
            onClick={() =>
              confirm(
                'End the session now? The workspace will unlock and the report will show it ended early.',
              ) && finish('exit')
            }
          >
            Emergency exit
          </Button>
        </div>
      </header>

      {welcomeBack && (
        <div className="focus-notice" role="status" onClick={() => setWelcomeBack('')}>
          {welcomeBack}
        </div>
      )}

      <main className="focus-body">
        {s.kind === 'quiz' ? (
          <QuizRunner session={s} update={update} onSubmit={() => finish('submitted')} />
        ) : (
          <NotesReader
            session={s}
            docs={docs}
            update={update}
            onFinish={() => finish('submitted')}
          />
        )}
      </main>

      <footer className="focus-foot small muted">
        <strong>StudySentro sections: restricted</strong> — Dashboard · My Library · Study Planner ·
        Study Tools · Settings. The session continues if you switch tabs, and the timer keeps
        running.
      </footer>
    </div>
  )
}
