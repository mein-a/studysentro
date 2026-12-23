import { useState } from 'react'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import { useAuth } from '../../hooks/useAuth'
import { activeProvider, aiExtract, friendlyAiError } from '../../services/aiService'
import { addExamWithPlan, addScore, removeExam } from '../../services/classworkActions'
import {
  googleConfigured,
  microsoftConfigured,
  syncGoogleClassroom,
  syncMicrosoftTeams,
} from '../../services/connectors'
import { examService, gradeService } from '../../services/classworkService'
import { subjectService } from '../../services/subjectService'
import { taskService } from '../../services/taskService'
import { isoDate, readMessage, type Found } from '../../utils/classUpdates'

/** One detected item that the person can correct before adding it. */
interface Row extends Found {
  id: number
  include: boolean
  subjectId: string
  topicsText: string
}

const KIND_LABEL = { exam: '📅 Exam', score: '📊 Score', due: '📝 Due date' } as const
const daysUntil = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date()
  return Math.round(
    (new Date(y, m - 1, d).getTime() -
      new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime()) /
      86_400_000,
  )
}
export const countdown = (date: string) => {
  const n = daysUntil(date)
  return n === 0
    ? 'today'
    : n === 1
      ? 'tomorrow'
      : n > 1
        ? `in ${n} days`
        : `${-n} day${n === -1 ? '' : 's'} ago`
}

/**
 * Class updates: paste a message from a teacher (Teams, Messenger, email, Classroom, anywhere) and
 * StudySentro finds exams, scores and due dates. After you confirm, each exam is put on the calendar with a
 * study plan, scores go to Progress, and due dates become tasks. Cloud AI reads messy messages when it is on;
 * the rule-based reader is the fallback and also works offline.
 */
export default function ClassUpdates() {
  const { user } = useAuth()
  const userId = user!.id
  const subjects = subjectService.list(userId)
  const [text, setText] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [busy, setBusy] = useState(false)
  const [info, setInfo] = useState('')
  const [done, setDone] = useState<string[]>([])
  const [advice, setAdvice] = useState<string[]>([])
  const [, setVersion] = useState(0)
  const refresh = () => setVersion((v) => v + 1)

  const subjectIdOf = (name: string) =>
    subjects.find((s) => s.name.toLowerCase() === name.toLowerCase())?.id ?? ''

  /** Reads the pasted message: cloud AI first when it is on, then the rule-based reader. */
  const read = async () => {
    setBusy(true)
    setInfo('')
    setDone([])
    setAdvice([])
    const names = subjects.map((s) => s.name)
    let found: Found[] = []
    let how = 'rule-based reader'
    try {
      if (activeProvider() === 'cloud') {
        found = await aiExtract(text, names, isoDate(new Date()))
        how = 'cloud AI'
      } else found = readMessage(text, names)
    } catch (e) {
      setInfo(`${friendlyAiError((e as Error).message)}. `)
      found = readMessage(text, names)
    }
    // The AI may find nothing in a very short message; the rules are a second chance.
    if (found.length === 0) found = readMessage(text, names)
    setRows(
      found.map((f, i) => ({
        ...f,
        id: i,
        include: true,
        subjectId: subjectIdOf(f.subjectName),
        topicsText: f.topics.join(', '),
      })),
    )
    setInfo(
      (p) =>
        p +
        (found.length
          ? `Found ${found.length} item${found.length === 1 ? '' : 's'} with the ${how}. Check them, then add.`
          : 'Nothing found. Try pasting the full message, including the date (for example "Quiz 2 on January 15").'),
    )
    setBusy(false)
  }

  /** Fills the review list from a connected account (the person still checks everything before it is added). */
  const sync = async (run: () => Promise<Found[]>, name: string) => {
    setBusy(true)
    setDone([])
    setAdvice([])
    try {
      const found = await run()
      setRows(
        found.map((f, i) => ({
          ...f,
          id: i,
          include: true,
          subjectId: subjectIdOf(f.subjectName),
          topicsText: f.topics.join(', '),
        })),
      )
      setInfo(
        found.length
          ? `Found ${found.length} item${found.length === 1 ? '' : 's'} in ${name}. Check them, then add. Items already added are skipped.`
          : `Nothing new found in ${name}.`,
      )
    } catch (e) {
      setInfo(`${name}: ${(e as Error).message}`)
    }
    setBusy(false)
  }

  const change = (id: number, patch: Partial<Row>) =>
    setRows((list) => list.map((r) => (r.id === id ? { ...r, ...patch } : r)))

  /** Adds the checked items and lets each one trigger its automatic steps. */
  const add = () => {
    const lines: string[] = []
    let tips: string[] = []
    rows
      .filter((r) => r.include)
      .forEach((r) => {
        const subjectName = subjects.find((s) => s.id === r.subjectId)?.name ?? r.subjectName
        if (r.kind === 'exam') {
          if (!r.date) return void lines.push(`⚠️ ${r.title}: no date, so it was not added.`)
          const res = addExamWithPlan(userId, {
            subjectId: r.subjectId,
            subjectName,
            title: r.title,
            date: r.date,
            time: r.time,
            topics: r.topicsText
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
            source: 'inbox',
          })
          if (!res.exam) lines.push(`${r.title} (${r.date}) was already added.`)
          else {
            lines.push(
              `📅 ${subjectName || 'Exam'}: ${r.title} on ${r.date} is on your calendar${res.tasks ? ` with a ${res.tasks}-task study plan` : ''}.`,
            )
            if (!tips.length) tips = res.advice
          }
        } else if (r.kind === 'score') {
          const g = addScore(userId, {
            subjectId: r.subjectId,
            subjectName,
            title: r.title,
            score: r.score ?? 0,
            max: r.max ?? 100,
            date: r.date || isoDate(new Date()),
            source: 'inbox',
          })
          lines.push(
            g
              ? `📊 ${subjectName || 'Score'}: ${r.title}, ${r.score}/${r.max}, added to Progress.`
              : `${r.title} score was already added.`,
          )
        } else {
          if (!r.date) return void lines.push(`⚠️ ${r.title}: no date, so it was not added.`)
          taskService.add(userId, {
            subjectId: r.subjectId,
            title: `${subjectName ? subjectName + ': ' : ''}${r.title} due`,
            description: r.snippet,
            dueDate: r.date,
            priority: 'medium',
            status: 'pending',
          })
          lines.push(`📝 ${r.title} due ${r.date} is now a task.`)
        }
      })
    setDone(lines)
    setAdvice(tips)
    setRows([])
    setText('')
    refresh()
  }

  const exams = examService
    .list(userId)
    .filter((e) => daysUntil(e.date) >= -1)
    .sort((a, b) => a.date.localeCompare(b.date))
  const grades = gradeService.list(userId).sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="grid" style={{ gap: 16 }}>
      <Card title="Class updates (exams and scores from your teachers)">
        <p className="small muted">
          Paste a message from a teacher or classmate: a Teams post, a Messenger chat, an email, a
          Classroom announcement, or a score. StudySentro finds exam dates and scores, puts exams on
          your calendar with a study plan, and adds scores to Progress. Nothing is added until you
          check it.
        </p>
        <textarea
          className="input"
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            'Example: "Good day class! We will have a Midterm Exam in Physics on January 15 at 9:00 AM. Coverage: Kinematics, Newton\'s laws and Energy."'
          }
          aria-label="Message from your teacher"
        />
        <div className="row" style={{ marginTop: 8 }}>
          <Button variant="primary" disabled={busy || text.trim().length < 5} onClick={read}>
            {busy ? 'Reading…' : 'Read this message'}
          </Button>
          <span className="small muted">
            Reads with{' '}
            {activeProvider() === 'cloud'
              ? 'cloud AI (then the rules as a backup)'
              : 'the rule-based reader (no AI)'}
            .
          </span>
        </div>
        <div className="row" style={{ marginTop: 8, flexWrap: 'wrap' }}>
          <Button
            disabled={busy || !googleConfigured()}
            title={googleConfigured() ? '' : 'Needs VITE_GOOGLE_CLIENT_ID (see .env.example)'}
            onClick={() =>
              sync(() => syncGoogleClassroom(subjects.map((s) => s.name)), 'Google Classroom')
            }
          >
            Sync Google Classroom
          </Button>
          <Button
            disabled={busy || !microsoftConfigured()}
            title={microsoftConfigured() ? '' : 'Needs VITE_MS_CLIENT_ID (see .env.example)'}
            onClick={() => sync(() => syncMicrosoftTeams(), 'Microsoft Teams')}
          >
            Sync Microsoft Teams
          </Button>
          <span className="small muted">
            {googleConfigured() || microsoftConfigured()
              ? 'Press to read your latest scores and due dates. It does not run by itself.'
              : 'School connections are off until the site owner adds sign-in keys. Pasting messages always works.'}
          </span>
        </div>
        {info && (
          <p className="small" role="status">
            {info}
          </p>
        )}
      </Card>

      {rows.length > 0 && (
        <Card title="Check what was found">
          <div className="grid" style={{ gap: 10 }}>
            {rows.map((r) => (
              <div key={r.id} className="chart-box">
                <label className="row" style={{ gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={r.include}
                    onChange={(e) => change(r.id, { include: e.target.checked })}
                  />
                  <strong>{KIND_LABEL[r.kind]}</strong>
                </label>
                <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                  <input
                    className="input"
                    aria-label="Title"
                    value={r.title}
                    onChange={(e) => change(r.id, { title: e.target.value })}
                  />
                  <select
                    className="input"
                    aria-label="Subject"
                    value={r.subjectId}
                    onChange={(e) => change(r.id, { subjectId: e.target.value })}
                  >
                    <option value="">
                      {r.subjectName ? `${r.subjectName} (not in my subjects)` : 'No subject'}
                    </option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    className="input"
                    type="date"
                    aria-label="Date"
                    value={r.date}
                    onChange={(e) => change(r.id, { date: e.target.value })}
                  />
                  {r.kind !== 'score' && (
                    <input
                      className="input"
                      type="time"
                      aria-label="Time"
                      value={r.time}
                      onChange={(e) => change(r.id, { time: e.target.value })}
                    />
                  )}
                  {r.kind === 'score' && (
                    <>
                      <input
                        className="input"
                        type="number"
                        aria-label="Score"
                        style={{ width: 90 }}
                        value={r.score ?? 0}
                        onChange={(e) => change(r.id, { score: +e.target.value })}
                      />
                      <span>/</span>
                      <input
                        className="input"
                        type="number"
                        aria-label="Maximum score"
                        style={{ width: 90 }}
                        value={r.max ?? 100}
                        onChange={(e) => change(r.id, { max: +e.target.value })}
                      />
                    </>
                  )}
                </div>
                {r.kind === 'exam' && (
                  <input
                    className="input"
                    style={{ marginTop: 8, width: '100%' }}
                    aria-label="Topics covered"
                    placeholder="Topics covered (comma separated)"
                    value={r.topicsText}
                    onChange={(e) => change(r.id, { topicsText: e.target.value })}
                  />
                )}
                {r.snippet && <p className="small muted">“{r.snippet}”</p>}
              </div>
            ))}
          </div>
          <div className="row" style={{ marginTop: 10 }}>
            <Button variant="primary" onClick={add}>
              Add the checked items
            </Button>
            <Button onClick={() => setRows([])}>Cancel</Button>
          </div>
        </Card>
      )}

      {done.length > 0 && (
        <Card title="Done">
          {done.map((l) => (
            <p className="small" key={l}>
              {l}
            </p>
          ))}
          {advice.length > 0 && (
            <>
              <h3>Best way to prepare</h3>
              <ul>
                {advice.map((a) => (
                  <li className="small" key={a}>
                    {a}
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      )}

      <Card title="Upcoming exams">
        {exams.length === 0 ? (
          <p className="small muted">No exams yet. Paste a teacher's announcement above.</p>
        ) : (
          exams.map((e) => (
            <div className="row sb" key={e.id} style={{ padding: '6px 0' }}>
              <span>
                <strong>{e.subjectName || 'Exam'}</strong>: {e.title}
                <span className="small muted">
                  {' '}
                  · {e.date}
                  {e.time ? ` ${e.time}` : ''} · {countdown(e.date)}
                </span>
                {e.topics.length > 0 && (
                  <span className="small muted"> · {e.topics.join(', ')}</span>
                )}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  removeExam(userId, e)
                  refresh()
                }}
              >
                Remove
              </Button>
            </div>
          ))
        )}
      </Card>

      <Card title="Scores from your classes">
        {grades.length === 0 ? (
          <p className="small muted">No scores yet. They also appear in Progress.</p>
        ) : (
          grades.slice(0, 12).map((g) => (
            <div className="row sb" key={g.id} style={{ padding: '4px 0' }}>
              <span>
                <strong>{g.subjectName || 'Score'}</strong>: {g.title}
                <span className="small muted"> · {g.date}</span>
              </span>
              <span>
                {g.score}/{g.max} ({Math.round((g.score / (g.max || 1)) * 100)}%){' '}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    gradeService.remove(userId, g.id)
                    refresh()
                  }}
                >
                  Remove
                </Button>
              </span>
            </div>
          ))
        )}
      </Card>
    </div>
  )
}
