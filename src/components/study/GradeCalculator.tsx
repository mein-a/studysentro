import { useMemo, useState } from 'react'
import Card from '../common/Card'
import { useAuth } from '../../hooks/useAuth'
import { gradeService } from '../../services/classworkService'
import { subjectService } from '../../services/subjectService'

interface Part {
  name: string
  weight: number // percent of the final grade
  score: string // percent so far, '' when not taken
}

const DEFAULT: Part[] = [
  { name: 'Quizzes', weight: 30, score: '' },
  { name: 'Midterm', weight: 30, score: '' },
  { name: 'Final exam', weight: 40, score: '' },
]

/**
 * Grade calculator: type the weights of your course, your scores so far, and the grade you want. It says
 * what you need on the parts that are still empty. Scores already added in Class updates can fill the
 * first part with one click (their average). Nothing is saved; it is a calculator.
 */
export default function GradeCalculator() {
  const { user } = useAuth()
  const userId = user!.id
  const subjects = subjectService.list(userId)
  const [parts, setParts] = useState<Part[]>(DEFAULT)
  const [target, setTarget] = useState(85)
  const [subjectId, setSubjectId] = useState('')

  const result = useMemo(() => {
    const totalWeight = parts.reduce((s, p) => s + (p.weight || 0), 0)
    const done = parts.filter((p) => p.score !== '' && !Number.isNaN(+p.score))
    const open = parts.filter((p) => p.score === '' || Number.isNaN(+p.score))
    const earned = done.reduce((s, p) => s + (+p.score * p.weight) / 100, 0)
    const openWeight = open.reduce((s, p) => s + (p.weight || 0), 0)
    const needed = openWeight > 0 ? ((target - earned) / openWeight) * 100 : null
    return { totalWeight, earned, openWeight, needed, doneWeight: totalWeight - openWeight }
  }, [parts, target])

  const set = (i: number, patch: Partial<Part>) =>
    setParts((l) => l.map((p, k) => (k === i ? { ...p, ...patch } : p)))

  /** Average of the class scores of the chosen subject, as a percent. */
  const fromScores = (i: number) => {
    const list = gradeService.list(userId).filter((g) => !subjectId || g.subjectId === subjectId)
    if (!list.length) return
    const avg = list.reduce((s, g) => s + (g.score / (g.max || 1)) * 100, 0) / list.length
    set(i, { score: String(Math.round(avg * 10) / 10) })
  }

  const n = result.needed
  return (
    <Card title="Grade calculator">
      <p className="small muted">
        Put the weight of each part of your grade and your score so far (in %). Leave the score
        empty for parts that are still to come.
      </p>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
        <label className="small">
          Subject for “use my scores”{' '}
          <select
            className="input"
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
          >
            <option value="">All subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="small">
          Grade I want (%){' '}
          <input
            className="input"
            type="number"
            min={1}
            max={100}
            style={{ width: 90 }}
            value={target}
            onChange={(e) => setTarget(+e.target.value)}
          />
        </label>
      </div>
      {parts.map((p, i) => (
        <div className="row" key={i} style={{ flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
          <input
            className="input"
            aria-label="Part name"
            value={p.name}
            onChange={(e) => set(i, { name: e.target.value })}
          />
          <label className="small">
            Weight %{' '}
            <input
              className="input"
              type="number"
              min={0}
              max={100}
              style={{ width: 80 }}
              value={p.weight}
              onChange={(e) => set(i, { weight: +e.target.value })}
            />
          </label>
          <label className="small">
            My score %{' '}
            <input
              className="input"
              type="number"
              min={0}
              max={100}
              style={{ width: 90 }}
              value={p.score}
              onChange={(e) => set(i, { score: e.target.value })}
            />
          </label>
          <button type="button" className="link-btn small" onClick={() => fromScores(i)}>
            use my class scores
          </button>
          <button
            type="button"
            className="link-btn small"
            onClick={() => setParts((l) => l.filter((_, k) => k !== i))}
          >
            remove
          </button>
        </div>
      ))}
      <button
        type="button"
        className="link-btn small"
        onClick={() => setParts((l) => [...l, { name: 'New part', weight: 0, score: '' }])}
      >
        + add a part
      </button>
      <div style={{ marginTop: 12 }} role="status">
        {result.totalWeight !== 100 && (
          <p className="small" style={{ color: 'var(--danger)' }}>
            The weights add up to {result.totalWeight}%, not 100%. Fix them for a correct answer.
          </p>
        )}
        {n === null ? (
          <p>
            All parts have a score. Your grade is{' '}
            <strong>{Math.round(result.earned * 10) / 10}%</strong>.
          </p>
        ) : n > 100 ? (
          <p>
            Even a perfect score on the remaining parts gives{' '}
            <strong>{Math.round((result.earned + result.openWeight) * 10) / 10}%</strong>, below{' '}
            {target}%. Try a lower target.
          </p>
        ) : n <= 0 ? (
          <p>
            You already have enough: your target of {target}% is reached even with 0 on the rest.
          </p>
        ) : (
          <p>
            To finish with <strong>{target}%</strong> you need an average of{' '}
            <strong>{Math.ceil(n * 10) / 10}%</strong> on the remaining parts ({result.openWeight}%
            of the grade).
          </p>
        )}
      </div>
    </Card>
  )
}
