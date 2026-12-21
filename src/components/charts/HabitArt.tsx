import type { HabitVisuals } from '../../utils/habitVisuals'

/**
 * One small illustration per study habit (a diagram you can read at a glance). Drawn in SVG with the
 * theme colours; each has a text summary for screen readers.
 */

const W = 300
const PALETTE = [
  'var(--azure)',
  'var(--accent)',
  'var(--ok)',
  'var(--danger)',
  '#8e6bbf',
  '#3aa5a5',
]

/** Testing yourself: one bar split into testing and reading, with the 50% goal marked. */
function Testing({ v }: { v: HabitVisuals }) {
  const total = v.testingMin + v.readingMin
  const share = total > 0 ? v.testingMin / total : 0
  const x = 10 + share * (W - 20)
  const g = 10 + 0.5 * (W - 20)
  return (
    <svg
      viewBox={`0 0 ${W} 70`}
      className="chart-svg"
      role="img"
      aria-label={`Testing yourself is ${Math.round(share * 100)} percent of your study time. The goal is 50 percent.`}
    >
      <rect x={10} y={26} width={W - 20} height={18} rx={9} className="ch-ring" />
      {total > 0 && (
        <rect x={10} y={26} width={Math.max(0, x - 10)} height={18} rx={9} fill="var(--ok)" />
      )}
      {total > 0 && x < W - 12 && (
        <rect x={x} y={26} width={W - 10 - x} height={18} rx={9} fill="var(--accent)" />
      )}
      <line x1={g} x2={g} y1={18} y2={52} stroke="var(--text)" strokeDasharray="3 2" />
      <text x={g} y={12} textAnchor="middle" className="ch-axis">
        goal 50%
      </text>
      <text x={10} y={64} className="ch-axis">
        🟢 Testing {Math.round(v.testingMin)} min
      </text>
      <text x={W - 10} y={64} textAnchor="end" className="ch-axis">
        🟠 Reading {Math.round(v.readingMin)} min
      </text>
    </svg>
  )
}

/** Spreading it out: answers on each of the last 14 days as a timeline of dots. */
function Spacing({ v }: { v: HabitVisuals }) {
  const max = Math.max(1, ...v.reviewsPerDay)
  const step = (W - 20) / (v.days.length - 1)
  const pts = v.days.map((d, i) => ({ d, i, n: v.reviewsPerDay[i], x: 10 + i * step }))
  const active = pts.filter((p) => p.n > 0)
  return (
    <svg
      viewBox={`0 0 ${W} 70`}
      className="chart-svg"
      role="img"
      aria-label={`Answers were logged on ${active.length} of the last 14 days.`}
    >
      <line x1={10} x2={W - 10} y1={34} y2={34} className="ch-grid" />
      {active.length > 1 && (
        <polyline
          fill="none"
          stroke="var(--primary)"
          strokeWidth={1.5}
          strokeDasharray="4 3"
          points={active.map((p) => `${p.x},34`).join(' ')}
        />
      )}
      {pts.map((p) => (
        <g key={p.d}>
          <circle
            cx={p.x}
            cy={34}
            r={p.n > 0 ? 4 + (p.n / max) * 7 : 3}
            fill={p.n > 0 ? 'var(--primary)' : 'var(--surface-2)'}
            stroke={p.n > 0 ? 'none' : 'var(--line)'}
          >
            <title>{`${p.d}: ${p.n} answers`}</title>
          </circle>
          {(p.i === 0 || p.i === v.days.length - 1 || p.i === 7) && (
            <text x={p.x} y={64} textAnchor="middle" className="ch-axis">
              {p.d.slice(5)}
            </text>
          )}
        </g>
      ))}
      <text x={10} y={12} className="ch-axis">
        bigger dot = more answers that day
      </text>
    </svg>
  )
}

/** Mixing topics: the latest answers as coloured dots, one colour per deck; arcs show a switch. */
function Interleaving({ v }: { v: HabitVisuals }) {
  const seq = v.sequence
  if (seq.length < 2)
    return <p className="small muted">Answer cards from two or more decks to see the pattern.</p>
  const ids = [...new Set(seq.map((s) => s.deckId))]
  const step = (W - 20) / Math.max(1, seq.length - 1)
  const switches = seq.filter(
    (s, i) => i > 0 && !s.newSitting && s.deckId !== seq[i - 1].deckId,
  ).length
  return (
    <svg
      viewBox={`0 0 ${W} 70`}
      className="chart-svg"
      role="img"
      aria-label={`Your last ${seq.length} answers came from ${ids.length} deck${ids.length === 1 ? '' : 's'}, switching decks ${switches} times.`}
    >
      {seq.map((s, i) => {
        const x = 10 + i * step
        const sw = i > 0 && !s.newSitting && s.deckId !== seq[i - 1].deckId
        return (
          <g key={i}>
            {sw && (
              <path
                d={`M ${x - step} 34 Q ${x - step / 2} 8 ${x} 34`}
                fill="none"
                stroke="var(--text)"
                strokeWidth={1}
              />
            )}
            <circle cx={x} cy={38} r={4.5} fill={PALETTE[ids.indexOf(s.deckId) % PALETTE.length]} />
          </g>
        )
      })}
      <text x={10} y={64} className="ch-axis">
        each colour = a deck · an arc = you switched decks ({switches}×)
      </text>
    </svg>
  )
}

/** Studying regularly: the last 14 days as a row of squares (filled = you studied), goal 10 days. */
function Consistency({ v }: { v: HabitVisuals }) {
  const n = v.studiedPerDay.filter(Boolean).length
  const size = 16
  const gap = 4.4
  return (
    <svg
      viewBox={`0 0 ${W} 70`}
      className="chart-svg"
      role="img"
      aria-label={`You studied on ${n} of the last 14 days. The goal is 10.`}
    >
      {v.days.map((d, i) => (
        <rect
          key={d}
          x={10 + i * (size + gap)}
          y={16}
          width={size}
          height={size}
          rx={4}
          fill={v.studiedPerDay[i] ? 'var(--ok)' : 'var(--surface-2)'}
          stroke={v.studiedPerDay[i] ? 'none' : 'var(--line)'}
        >
          <title>{`${d}: ${v.studiedPerDay[i] ? 'studied' : 'no studying'}`}</title>
        </rect>
      ))}
      <text x={10} y={56} className="ch-axis">
        {n} of 14 days studied · goal: 10
      </text>
      <rect
        x={10}
        y={60}
        width={(W - 20) * Math.min(1, n / 10)}
        height={4}
        rx={2}
        fill="var(--ok)"
      />
    </svg>
  )
}

/** Staying focused: interruptions in each recent focus session as bars, with the goal line at 1. */
function Focus({ v }: { v: HabitVisuals }) {
  const list = v.interruptions
  if (list.length === 0) return <p className="small muted">Finish a focus session to see this.</p>
  const max = Math.max(3, ...list)
  const bw = Math.min(26, (W - 30) / list.length - 6)
  const y = (n: number) => 52 - (n / max) * 36
  return (
    <svg
      viewBox={`0 0 ${W} 70`}
      className="chart-svg"
      role="img"
      aria-label={`Interruptions in your last ${list.length} focus sessions: ${list.join(', ')}. The goal is one or fewer.`}
    >
      <line x1={10} x2={W - 10} y1={y(1)} y2={y(1)} stroke="var(--ok)" strokeDasharray="4 3" />
      <text x={W - 10} y={y(1) - 3} textAnchor="end" className="ch-axis">
        goal: 1 or fewer
      </text>
      {list.map((n, i) => (
        <g key={i}>
          <rect
            x={14 + i * (bw + 6)}
            y={y(n)}
            width={bw}
            height={Math.max(3, 52 - y(n))}
            rx={3}
            fill={n <= 1 ? 'var(--ok)' : 'var(--danger)'}
          >
            <title>{`Session ${i + 1}: ${n} interruptions`}</title>
          </rect>
          <text x={14 + i * (bw + 6) + bw / 2} y={64} textAnchor="middle" className="ch-axis">
            {n}
          </text>
        </g>
      ))}
    </svg>
  )
}

/** Right difficulty: a 0-100 scale with the 70-90% sweet spot shaded and a marker at your accuracy. */
function Difficulty({ v }: { v: HabitVisuals }) {
  if (v.accuracy === null)
    return <p className="small muted">Answer at least 10 questions to see this.</p>
  const x = (p: number) => 10 + (p / 100) * (W - 20)
  return (
    <svg
      viewBox={`0 0 ${W} 70`}
      className="chart-svg"
      role="img"
      aria-label={`${v.accuracy} percent of your answers were right. The sweet spot is 70 to 90 percent.`}
    >
      <rect x={10} y={28} width={W - 20} height={14} rx={7} className="ch-ring" />
      <rect x={x(70)} y={28} width={x(90) - x(70)} height={14} fill="var(--ok)" opacity={0.45} />
      <text x={(x(70) + x(90)) / 2} y={20} textAnchor="middle" className="ch-axis">
        sweet spot
      </text>
      <path d={`M ${x(v.accuracy)} 44 l -6 10 h 12 z`} fill="var(--text)" />
      <text x={x(v.accuracy)} y={66} textAnchor="middle" className="ch-axis">
        you: {v.accuracy}%
      </text>
      <text x={10} y={66} className="ch-axis">
        too hard
      </text>
      <text x={W - 10} y={66} textAnchor="end" className="ch-axis">
        too easy
      </text>
    </svg>
  )
}

/** The illustration for one habit (by the audit item's id). */
export default function HabitArt({ id, v }: { id: string; v: HabitVisuals }) {
  const art =
    id === 'retrieval' ? (
      <Testing v={v} />
    ) : id === 'spacing' ? (
      <Spacing v={v} />
    ) : id === 'interleaving' ? (
      <Interleaving v={v} />
    ) : id === 'consistency' ? (
      <Consistency v={v} />
    ) : id === 'focus' ? (
      <Focus v={v} />
    ) : id === 'accuracy' ? (
      <Difficulty v={v} />
    ) : null
  return art ? <div className="habit-art">{art}</div> : null
}
