import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import { HBars, LineChart, Radar } from '../../components/charts/Charts'
import TestFigure from '../../components/charts/TestFigure'
import { useAuth } from '../../hooks/useAuth'
import { assessmentService } from '../../services/assessmentService'
import { logReview, questionService, shuffle } from '../../services/studyService'
import { focusReportService } from '../../services/focusService'
import { pendingSetup } from '../../services/profileService'
import { subjectService } from '../../services/subjectService'
import type { Interruption } from '../../types/focus'
import { kindOf } from '../../types/assessment'
import type { AssessmentResult, GroupScore, TestItem, TestKind } from '../../types/assessment'
import { makeIqStyleTest } from '../../utils/iqStyleTest'
import { makeSkillTest } from '../../utils/skillTest'
import { TIPS } from '../../data/recommendations'

type Kind = TestKind
const pct = (c: number, t: number) => (t > 0 ? Math.round((c / t) * 100) : 0)
const tone = (p: number) => (p >= 75 ? 'var(--ok)' : p >= 50 ? 'var(--accent)' : 'var(--danger)')
const KIND_LABEL: Record<Kind, string> = {
  knowledge: 'Knowledge test',
  skills: 'Thinking-skills check',
  iq: 'IQ-style practice test',
}

/**
 * The starting test: (1) a knowledge test made from the questions in all your subjects (up to 100),
 * and (2) a thinking-skills check. Each result is saved, shows strengths and weaknesses, and the first
 * knowledge test becomes the baseline that later tests are compared with. The skills check is practice,
 * not an IQ test, so it never shows an IQ number.
 */
export default function StartingTest() {
  const { user } = useAuth()
  const userId = user!.id
  const navigate = useNavigate()
  const [version, setVersion] = useState(0)
  const [mode, setMode] = useState<'menu' | 'run' | 'result'>('menu')
  const [kind, setKind] = useState<Kind>('knowledge')
  const [items, setItems] = useState<TestItem[]>([])
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<(string | null)[]>([])
  const [startedAt, setStartedAt] = useState(0)
  const [result, setResult] = useState<AssessmentResult | null>(null)
  const [count, setCount] = useState(20)
  const [hidden, setHidden] = useState(false) // memory puzzle: the digits are hidden now
  // Exam mode: every time the person leaves the test page is counted (and saved with the focus habits).
  const [interruptions, setInterruptions] = useState<Interruption[]>([])
  const [notice, setNotice] = useState('')
  const [isFull, setIsFull] = useState(!!document.fullscreenElement)

  const subjects = subjectService.list(userId)
  const bank = useMemo(() => {
    const names = new Map(subjects.map((s) => [s.id, s.name]))
    return questionService.list(userId).filter((q) => q.subjectId && names.has(q.subjectId))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, version])
  const history = useMemo(
    () => assessmentService.list(userId).sort((a, b) => a.takenAt.localeCompare(b.takenAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [userId, version],
  )

  /** The sizes offered: only those the question bank can fill (up to 100). */
  const sizes = [10, 20, 30, 50, 100].filter((n) => n <= bank.length)
  const chosen = sizes.includes(count) ? count : (sizes[sizes.length - 1] ?? 0)

  const start = (k: Kind) => {
    let list: TestItem[]
    if (k === 'skills') list = makeSkillTest()
    else if (k === 'iq') list = makeIqStyleTest()
    else {
      // Round-robin over the subjects so every subject is tested fairly.
      const names = new Map(subjects.map((s) => [s.id, s.name]))
      const per = new Map<string, typeof bank>()
      shuffle(bank).forEach((q) => per.set(q.subjectId, [...(per.get(q.subjectId) ?? []), q]))
      const lists = [...per.values()]
      const picked: typeof bank = []
      for (let i = 0; picked.length < chosen && lists.some((l) => l[i]); i++)
        lists.forEach((l) => l[i] && picked.length < chosen && picked.push(l[i]))
      list = shuffle(picked).map((q) => ({
        id: q.id,
        groupId: q.subjectId,
        group: names.get(q.subjectId) ?? 'Subject',
        topic: q.topic,
        prompt: q.prompt,
        options: shuffle(q.options),
        answer: q.answer,
        explanation: q.explanation,
      }))
    }
    setKind(k)
    setItems(list)
    setAnswers(list.map(() => null))
    setIndex(0)
    setHidden(false)
    setStartedAt(Date.now())
    setInterruptions([])
    setNotice('')
    // Exam mode: ask for full screen (the click that started the test is the permission the browser needs).
    document.documentElement.requestFullscreen?.().catch(() => undefined)
    setMode('run')
  }

  // The welcome setup can send people here to start the thinking-skills check straight away.
  useEffect(() => {
    try {
      if (sessionStorage.getItem('ss.autoStart') === 'skills') {
        sessionStorage.removeItem('ss.autoStart')
        start('skills')
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Exam mode while the test runs: count every time the person leaves, and warn before the page is closed.
  useEffect(() => {
    if (mode !== 'run') return
    let away: { since: number; cause: Interruption['cause'] } | null = null
    const add = (entry: Interruption, text: string) => {
      setInterruptions((list) => [...list, entry])
      setNotice(text)
    }
    const leave = (cause: Interruption['cause']) => {
      if (!away) away = { since: Date.now(), cause }
      else if (cause === 'tab') away.cause = 'tab'
    }
    const back = () => {
      if (!away) return
      const seconds = Math.max(1, Math.round((Date.now() - away.since) / 1000))
      add(
        { at: new Date(away.since).toISOString(), seconds, cause: away.cause },
        `Welcome back. You were away for ${seconds} second${seconds === 1 ? '' : 's'}; it was recorded.`,
      )
      away = null
    }
    const onVisibility = () => (document.hidden ? leave('tab') : back())
    const onBlur = () => leave('window')
    const onFocus = () => !document.hidden && back()
    const onFull = () => {
      const full = !!document.fullscreenElement
      setIsFull(full)
      if (!full)
        add(
          { at: new Date().toISOString(), seconds: 1, cause: 'fullscreen' },
          'You left full screen; it was recorded. Press the button to go back.',
        )
    }
    // Closing or reloading mid-test asks first; if it is closed anyway, nothing is saved.
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    document.addEventListener('fullscreenchange', onFull)
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('fullscreenchange', onFull)
      window.removeEventListener('beforeunload', onBeforeUnload)
      // The test is over (or left): leave full screen without counting it.
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => undefined)
    }
  }, [mode])

  // Memory puzzles show their digits for a few seconds, then hide them.
  const current = items[index]
  useEffect(() => {
    if (mode !== 'run' || !current?.show) return
    setHidden(false)
    const t = setTimeout(() => setHidden(true), (current.showSeconds ?? 4) * 1000)
    return () => clearTimeout(t)
  }, [mode, index, current])

  const finish = (final: (string | null)[]) => {
    const groups = new Map<string, GroupScore>()
    const topics = new Map<string, AssessmentResult['topics'][number]>()
    const missed: AssessmentResult['missed'] = []
    let correct = 0
    items.forEach((it, i) => {
      const ok = final[i] === it.answer
      if (ok) correct++
      else
        missed.push({
          prompt: it.prompt,
          yours: final[i] ?? '(no answer)',
          answer: it.answer,
          explanation: it.explanation,
        })
      const g = groups.get(it.groupId) ?? { id: it.groupId, name: it.group, correct: 0, total: 0 }
      g.total++
      if (ok) g.correct++
      groups.set(it.groupId, g)
      if (it.topic) {
        const key = `${it.groupId}|${it.topic}`
        const t = topics.get(key) ?? {
          groupId: it.groupId,
          name: it.group,
          topic: it.topic,
          correct: 0,
          total: 0,
        }
        t.total++
        if (ok) t.correct++
        topics.set(key, t)
      }
      // Knowledge answers also feed retention, the scheduler and the habit check-up.
      if (kind === 'knowledge') {
        const q = bank.find((x) => x.id === it.id)
        logReview(userId, {
          itemType: 'question',
          itemId: it.id,
          deckId: q?.deckId ?? '',
          subjectId: it.groupId,
          rating: ok ? 'right' : 'wrong',
          correct: ok,
          mode: 'quiz',
        })
      }
    })
    const record = assessmentService.add(userId, {
      kind: kind === 'iq' ? 'skills' : kind, // the IQ-style test is stored as a skills record with 'iq-' groups
      takenAt: new Date().toISOString(),
      total: items.length,
      correct,
      seconds: Math.round((Date.now() - startedAt) / 1000),
      baseline:
        kind === 'knowledge' &&
        !assessmentService.list(userId).some((r) => kindOf(r) === 'knowledge'),
      groups: [...groups.values()],
      topics: [...topics.values()],
      missed,
    })
    // The test counts as a focus session, so its interruptions show up in the Study habits check-up.
    try {
      focusReportService.add(userId, {
        kind: 'quiz',
        subjectName: 'Starting test',
        materialTitles: [KIND_LABEL[kind]],
        minutes: Math.max(1, Math.round((Date.now() - startedAt) / 60000)),
        usedSeconds: Math.round((Date.now() - startedAt) / 1000),
        endedBy: 'submitted',
        startedAt: new Date(startedAt).toISOString(),
        interruptions,
        score: correct,
        total: items.length,
        highlights: 0,
        annotations: [],
        missed: [],
      })
    } catch {
      /* the result is still shown */
    }
    // Finishing the thinking-skills check completes the welcome setup: its answers are saved now.
    if (kind === 'skills') pendingSetup.commit(userId)
    setResult(record)
    setVersion((v) => v + 1)
    setMode('result')
  }

  const answer = (choice: string) => {
    const next = answers.map((a, i) => (i === index ? choice : a))
    setAnswers(next)
    if (index + 1 >= items.length) finish(next)
    else setIndex(index + 1)
  }

  // ---------- running (exam mode: a full-screen page of its own) ----------
  if (mode === 'run' && current) {
    const showing = current.show && !hidden
    return (
      <div
        className="focus-wrap exam-wrap"
        role="dialog"
        aria-modal="true"
        aria-label={KIND_LABEL[kind]}
      >
        <header className="focus-top">
          <strong>
            {KIND_LABEL[kind]}: question {index + 1} of {items.length}
          </strong>
          <div className="row">
            <span className="tag" title="Times you left this page">
              Interruptions: {interruptions.length}
            </span>
            {!isFull && document.fullscreenEnabled && (
              <Button
                size="sm"
                variant="accent"
                onClick={() =>
                  document.documentElement.requestFullscreen?.().catch(() => undefined)
                }
              >
                Return to full screen
              </Button>
            )}
            <Button
              size="sm"
              variant="danger"
              onClick={() =>
                confirm(
                  'Emergency exit? Nothing from this test is saved, and the setup starts again.',
                ) && (pendingSetup.clear(), setMode('menu'))
              }
            >
              Emergency exit
            </Button>
          </div>
        </header>
        {notice && (
          <div className="focus-notice" role="status" onClick={() => setNotice('')}>
            {notice}
          </div>
        )}
        <div className="focus-body" style={{ maxWidth: 820 }}>
          <progress value={index} max={items.length} style={{ width: '100%' }} />
          <p className="small muted">
            {current.group}
            {current.topic ? ` · ${current.topic}` : ''}
          </p>
          {showing ? (
            <div
              role="status"
              aria-live="polite"
              style={{ textAlign: 'center', padding: '24px 0' }}
            >
              <p className="small muted">Remember this sequence…</p>
              <p style={{ fontSize: '2rem', letterSpacing: 4, fontWeight: 700 }}>{current.show}</p>
            </div>
          ) : (
            <>
              <h3 style={{ overflowWrap: 'anywhere' }}>{current.prompt}</h3>
              {current.figure && (
                <div style={{ margin: '8px 0' }}>
                  <TestFigure figure={current.figure} label="The puzzle picture" />
                </div>
              )}
              <div className={current.optionFigures ? 'fig-options' : 'grid'} style={{ gap: 8 }}>
                {current.options.map((o) => (
                  <Button key={o} onClick={() => answer(o)} style={{ textAlign: 'left' }}>
                    {current.optionFigures?.[o] ? (
                      <span className="fig-opt">
                        <strong>{o}</strong>
                        <TestFigure figure={current.optionFigures[o]} label={`Option ${o}`} />
                      </span>
                    ) : (
                      o
                    )}
                  </Button>
                ))}
              </div>
              <div className="row" style={{ marginTop: 12 }}>
                <Button size="sm" onClick={() => answer('')}>
                  Skip
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    )
  }

  // ---------- result ----------
  if (mode === 'result' && result) {
    const score = pct(result.correct, result.total)
    const previous = history
      .filter((r) => kindOf(r) === kindOf(result) && r.id !== result.id)
      .at(-1)
    const base = history.find((r) => kindOf(r) === kindOf(result) && r.baseline)
    const strong = result.groups.filter((g) => g.total >= 2 && pct(g.correct, g.total) >= 75)
    const weak = result.groups.filter((g) => g.total >= 2 && pct(g.correct, g.total) < 50)
    const weakTopics = result.topics
      .filter((t) => pct(t.correct, t.total) < 50)
      .sort((a, b) => pct(a.correct, a.total) - pct(b.correct, b.total))
      .slice(0, 6)
    const weakest = [...result.groups].sort(
      (a, b) => pct(a.correct, a.total) - pct(b.correct, b.total),
    )[0]
    return (
      <div className="grid">
        <Card
          title={`${KIND_LABEL[kindOf(result)]} result${result.baseline ? ' (your starting point)' : ''}`}
        >
          <div className="retention-top">
            <div className={`score-ring ${score >= 75 ? 'good' : score >= 50 ? 'mid' : 'low'}`}>
              <strong>{score}%</strong>
              <span className="small muted">
                {result.correct}/{result.total}
              </span>
            </div>
            <div style={{ flex: 1, minWidth: 220 }}>
              <p style={{ marginTop: 0 }}>
                {result.baseline
                  ? 'This is saved as your starting test. Take it again later to see how much you improved.'
                  : previous
                    ? `${score - pct(previous.correct, previous.total) >= 0 ? '+' : ''}${score - pct(previous.correct, previous.total)} points since your last ${KIND_LABEL[kindOf(result)].toLowerCase()}${base && base.id !== previous.id ? `, ${score - pct(base.correct, base.total) >= 0 ? '+' : ''}${score - pct(base.correct, base.total)} since your starting test` : ''}.`
                    : 'Saved.'}{' '}
                Took {Math.max(1, Math.round(result.seconds / 60))} min.
              </p>
              <p className="small muted">
                Interruptions during the test: <strong>{interruptions.length}</strong> (counted in
                your focus habits).
              </p>
              {kindOf(result) === 'skills' && (
                <p className="small muted">
                  This is a practice check of six thinking skills. It is not an IQ test and gives no
                  IQ score: a real IQ score needs a standardised test given by a psychologist.
                </p>
              )}
              {kindOf(result) === 'iq' && (
                <p className="small muted">
                  These puzzles imitate the formats used on online IQ websites. They are not
                  validated or normed, so there is no IQ score and the percentage cannot be compared
                  with other people. Use it to compare yourself with your own earlier attempts.
                </p>
              )}
            </div>
          </div>
          <h3>{result.kind === 'knowledge' ? 'By subject' : 'By skill'}</h3>
          {result.kind !== 'knowledge' ? (
            <div className="audit-radar" style={{ margin: '0 auto' }}>
              <Radar
                axes={result.groups.map((g) => ({ label: g.name, value: pct(g.correct, g.total) }))}
                summary={`Skills: ${result.groups.map((g) => `${g.name} ${pct(g.correct, g.total)} percent`).join(', ')}.`}
              />
            </div>
          ) : null}
          <HBars
            rows={result.groups.map((g) => ({
              label: g.name,
              value: pct(g.correct, g.total),
              note: `${g.correct} of ${g.total} right`,
              color: tone(pct(g.correct, g.total)),
            }))}
          />
        </Card>

        <Card title="Strengths and weaknesses">
          <div className="chart-grid">
            <div className="chart-box">
              <strong>💪 Strengths</strong>
              {strong.length ? (
                <ul className="small">
                  {strong.map((g) => (
                    <li key={g.id}>
                      {g.name}: {pct(g.correct, g.total)}%
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="small muted">None yet at 75% or more. Keep practising.</p>
              )}
            </div>
            <div className="chart-box">
              <strong>🎯 To work on</strong>
              {weak.length ? (
                <ul className="small">
                  {weak.map((g) => (
                    <li key={g.id}>
                      {g.name}: {pct(g.correct, g.total)}%
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="small muted">Nothing below 50%. Nice.</p>
              )}
            </div>
          </div>
          {result.kind !== 'knowledge' && (
            <>
              <h3>How to improve</h3>
              {[...result.groups]
                .sort((a, b) => pct(a.correct, a.total) - pct(b.correct, b.total))
                .filter((g) => pct(g.correct, g.total) < 75 && TIPS[g.id])
                .slice(0, 3)
                .map((g) => (
                  <p className="small" key={g.id}>
                    <strong>{g.name}</strong> ({pct(g.correct, g.total)}%): {TIPS[g.id]}
                  </p>
                ))}
              {result.groups.every((g) => pct(g.correct, g.total) >= 75) && (
                <p className="small">
                  Strong across the board. Keep your skills sharp by retaking this check every few
                  weeks and watching the chart in Progress.
                </p>
              )}
              <p className="small muted">
                Retake it after a few weeks of studying to see which areas improved. Add study
                material to your subjects to unlock the knowledge test and a map of weak topics.
              </p>
            </>
          )}
          {weakTopics.length > 0 && (
            <>
              <h3>Weak topics</h3>
              <ul className="small">
                {weakTopics.map((t) => (
                  <li key={t.groupId + t.topic}>
                    <strong>{t.topic}</strong> in {t.name}: {t.correct} of {t.total} right
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="row">
            {result.kind === 'knowledge' && weakest && (
              <Button
                variant="primary"
                onClick={() => {
                  try {
                    localStorage.setItem(`ss.activeSubject.${userId}`, weakest.id)
                  } catch {
                    /* ignore */
                  }
                  navigate('/app/study-tools?tab=study')
                }}
              >
                Study my weakest subject ({weakest.name})
              </Button>
            )}
            <Button onClick={() => setMode('menu')}>Back</Button>
            <Button variant="primary" onClick={() => navigate('/app')}>
              Go to my dashboard
            </Button>
          </div>
        </Card>

        {result.missed.length > 0 && (
          <Card title={`Questions to review (${result.missed.length})`}>
            {result.missed.map((m, i) => (
              <details key={i} className="list-item" style={{ display: 'block' }}>
                <summary style={{ cursor: 'pointer', overflowWrap: 'anywhere' }}>
                  {m.prompt}
                </summary>
                <p className="small" style={{ margin: '6px 0 0' }}>
                  Your answer: {m.yours || '(skipped)'} · Right answer:{' '}
                  <strong className="ok-text">{m.answer}</strong>
                </p>
                {m.explanation && <p className="small muted">{m.explanation}</p>}
              </details>
            ))}
          </Card>
        )}
      </div>
    )
  }

  // ---------- menu ----------
  const knowledge = history.filter((r) => kindOf(r) === 'knowledge')
  const lines = knowledge.map((r) => ({
    label: r.takenAt.slice(5, 10),
    value: pct(r.correct, r.total),
    tip: `${r.takenAt.slice(0, 10)}: ${pct(r.correct, r.total)}%`,
  }))
  return (
    <div className="grid">
      <Card title="Starting test">
        <p className="small muted">
          Find out where you stand. The result is saved, shows your strengths and weaknesses by
          subject and topic, and your first knowledge test is the starting point later tests are
          compared with.
        </p>
        <div className="chart-grid">
          <div className="chart-box">
            <strong>📚 Knowledge test</strong>
            <p className="small muted">
              Questions from all your subjects ({bank.length} available, shared fairly between{' '}
              {new Set(bank.map((q) => q.subjectId)).size} subject
              {new Set(bank.map((q) => q.subjectId)).size === 1 ? '' : 's'}). Answers also count in
              your progress.
            </p>
            {sizes.length === 0 ? (
              <p className="small">
                You need at least 10 questions first. Import documents into your subjects and they
                are made for you.
              </p>
            ) : (
              <>
                <label className="field">
                  <span>Number of questions (up to 100)</span>
                  <select
                    className="input"
                    value={chosen}
                    onChange={(e) => setCount(+e.target.value)}
                  >
                    {sizes.map((n) => (
                      <option key={n} value={n}>
                        {n} questions
                      </option>
                    ))}
                  </select>
                </label>
                <Button variant="primary" onClick={() => start('knowledge')}>
                  Start the knowledge test
                </Button>
              </>
            )}
          </div>
          <div className="chart-box">
            <strong>🧩 Thinking-skills check</strong>
            <p className="small muted">
              30 short puzzles in six areas (letter and number series, verbal reasoning, matrix
              reasoning, mental rotation, working memory and numeracy), about 10 minutes. It shows
              your strengths and weaknesses in each skill. It is <strong>not an IQ test</strong> and
              gives no IQ score.
            </p>
            <Button variant="accent" onClick={() => start('skills')}>
              Start the thinking-skills check
            </Button>
          </div>
          <div className="chart-box">
            <strong>🎯 IQ-style practice test</strong>
            <p className="small muted">
              30 puzzles in the style of online IQ websites: odd one out, letter codes, months
              series, syllogisms, blood relations, direction sense, painted cubes, work-rate, age,
              calendar and clock problems. Made by StudySentro (no website questions are copied).
              Not research-based and <strong>not an IQ test</strong>: it gives no IQ score.
            </p>
            <Button onClick={() => start('iq')}>Start the IQ-style practice</Button>
          </div>
        </div>
      </Card>

      <Card title="Research behind these tests">
        <details>
          <summary>How the tests are based on published research</summary>
          <ul className="small">
            <li>
              <strong>Item types:</strong> the thinking-skills puzzles follow the item types of the
              International Cognitive Ability Resource (ICAR), an open measure of cognitive ability
              (letter and number series, verbal reasoning, matrix reasoning, rotation): Condon &amp;
              Revelle (2014), <em>Intelligence</em>; data paper:{' '}
              <a href="https://doi.org/10.5334/jopd.25" target="_blank" rel="noopener noreferrer">
                doi.org/10.5334/jopd.25
              </a>
              . No ICAR item is copied (its item pool is licensed for scientific use only); every
              puzzle is generated by StudySentro's own code, so scores are not comparable with the
              original tests and there are no norms.
            </li>
            <li>
              <strong>IQ-style practice test:</strong> the formats (number series with growing gaps,
              odd one out, codes, syllogisms, blood relations, ranking, direction sense, painted
              cubes, work-rate, age, calendar and clock puzzles) are the ones that appear on common
              online IQ and aptitude test sites, for example 123test.com and
              practiceaptitudetests.com. Every question is written by StudySentro's own code and
              none is copied. Unlike the thinking-skills check, these puzzles are{' '}
              <strong>not research-validated</strong>, and most online IQ tests lack a scientific
              basis, so treat the score as practice only.
            </li>
            <li>
              <strong>Working memory and numeracy:</strong> a digit-span style task (not from ICAR)
              and everyday arithmetic problems.
            </li>
            <li>
              <strong>Why test before studying:</strong> Richland, Kornell &amp; Kao (2009), “The
              pretesting effect”, <em>Journal of Experimental Psychology: Applied</em> 15(3),
              243-257,{' '}
              <a href="https://doi.org/10.1037/a0016496" target="_blank" rel="noopener noreferrer">
                doi.org/10.1037/a0016496
              </a>
              : attempting questions before learning, even failing them, improves later learning
              when followed by the correct answers. That is why the results list every missed
              question with its answer. Caveat: Hausman &amp; Rhodes (2018) found the benefit is
              small for conceptual material, so use the result as a map of what to study, not as a
              lesson.
            </li>
            <li>
              <strong>Not an IQ test:</strong> a valid IQ score needs a standardised, normed test
              given by a psychologist. The scores here are only for comparing you with your own
              earlier results.
            </li>
          </ul>
        </details>
      </Card>

      {history.length > 0 && (
        <Card title="Your results">
          {lines.length >= 2 && (
            <>
              <strong className="small">Knowledge test score over time</strong>
              <LineChart data={lines} summary="Knowledge test scores over time, in percent." />
            </>
          )}
          {[...history].reverse().map((r) => (
            <div className="list-item" key={r.id}>
              <div style={{ flex: 1 }}>
                <strong>{KIND_LABEL[kindOf(r)]}</strong>
                {r.baseline && (
                  <span className="tag" style={{ marginLeft: 6 }}>
                    starting point
                  </span>
                )}
                <div className="small muted">
                  {r.takenAt.slice(0, 10)} · {r.correct}/{r.total}
                </div>
              </div>
              <span className="tag">{pct(r.correct, r.total)}%</span>
              <Button
                size="sm"
                onClick={() => {
                  setResult(r)
                  setMode('result')
                }}
              >
                Open
              </Button>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
