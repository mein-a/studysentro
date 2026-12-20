import type { ReactNode } from 'react'

/**
 * Small hand-drawn SVG charts (no chart library). Colours come from the theme variables, so they follow
 * light and dark mode. Every chart has a text summary (aria-label) and tooltips (<title>) on its marks.
 */

const W = 320 // drawing width; the SVG scales to the card
const nice = (max: number) => {
  if (max <= 5) return 5
  const p = 10 ** Math.floor(Math.log10(max))
  return Math.ceil(max / p) * p
}

export interface ChartPoint {
  label: string // shown under the mark
  value: number | null // null = no data (a gap)
  tip?: string // tooltip text
}

/** Wraps a chart with a title, a one-line summary and an "empty" message. */
export function ChartBox({
  title,
  note,
  empty,
  children,
}: {
  title: string
  note?: string
  empty?: string // when set, this message replaces the chart
  children?: ReactNode
}) {
  return (
    <figure className="chart-box">
      <figcaption>
        <strong>{title}</strong>
        {note && <span className="small muted"> · {note}</span>}
      </figcaption>
      {empty ? <p className="small muted chart-empty">{empty}</p> : children}
    </figure>
  )
}

/** Vertical bars (for example minutes studied per day). */
export function ColumnChart({
  data,
  unit = '',
  summary,
  height = 140,
}: {
  data: ChartPoint[]
  unit?: string
  summary: string
  height?: number
}) {
  const H = height
  const top = 14
  const bottom = 22
  const max = nice(Math.max(1, ...data.map((d) => d.value ?? 0)))
  const slot = W / Math.max(1, data.length)
  const bw = Math.min(26, slot * 0.64)
  const y = (v: number) => top + (H - top - bottom) * (1 - v / max)
  const every = Math.ceil(data.length / 8)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label={summary}>
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={0} x2={W} y1={y(max * f)} y2={y(max * f)} className="ch-grid" />
          <text x={0} y={y(max * f) - 2} className="ch-axis">
            {Math.round(max * f)}
            {unit}
          </text>
        </g>
      ))}
      {data.map((d, i) => {
        const v = d.value ?? 0
        const x = i * slot + (slot - bw) / 2
        return (
          <g key={i}>
            <rect
              x={x}
              y={y(v)}
              width={bw}
              height={Math.max(v > 0 ? 2 : 0, H - bottom - y(v))}
              rx={3}
              className="ch-bar"
            >
              <title>{d.tip ?? `${d.label}: ${v}${unit}`}</title>
            </rect>
            {i % every === 0 && (
              <text x={i * slot + slot / 2} y={H - 6} textAnchor="middle" className="ch-axis">
                {d.label}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

/** A line with dots over 0-100 (accuracy, retention). Gaps (null values) break the line. */
export function LineChart({
  data,
  summary,
  max = 100,
  unit = '%',
  height = 140,
}: {
  data: ChartPoint[]
  summary: string
  max?: number
  unit?: string
  height?: number
}) {
  const H = height
  const top = 14
  const bottom = 22
  const left = 28
  const x = (i: number) =>
    data.length === 1 ? left + (W - left) / 2 : left + ((W - left - 18) * i) / (data.length - 1)
  const y = (v: number) => top + (H - top - bottom) * (1 - v / max)
  const every = Math.ceil(data.length / 7)
  // Split into runs of consecutive points so a gap is not drawn as a false line.
  const runs: { i: number; v: number }[][] = []
  data.forEach((d, i) => {
    if (d.value === null) runs.push([])
    else {
      if (!runs.length) runs.push([])
      runs[runs.length - 1].push({ i, v: d.value })
    }
  })
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img" aria-label={summary}>
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={left} x2={W} y1={y(max * f)} y2={y(max * f)} className="ch-grid" />
          <text x={0} y={y(max * f) + 3} className="ch-axis">
            {Math.round(max * f)}
            {unit}
          </text>
        </g>
      ))}
      {runs
        .filter((r) => r.length > 1)
        .map((r, k) => (
          <polyline
            key={k}
            className="ch-line"
            fill="none"
            points={r.map((p) => `${x(p.i)},${y(p.v)}`).join(' ')}
          />
        ))}
      {data.map(
        (d, i) =>
          d.value !== null && (
            <circle key={i} cx={x(i)} cy={y(d.value)} r={3.5} className="ch-dot">
              <title>{d.tip ?? `${d.label}: ${d.value}${unit}`}</title>
            </circle>
          ),
      )}
      {data.map(
        (d, i) =>
          i % every === 0 && (
            <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="ch-axis">
              {d.label}
            </text>
          ),
      )}
    </svg>
  )
}

export interface Slice {
  label: string
  value: number
  color: string // a CSS colour or variable
}

/** A ring split into slices, with the total in the middle and a legend. */
export function Donut({
  slices,
  center,
  centerNote,
  summary,
}: {
  slices: Slice[]
  center: string
  centerNote?: string
  summary: string
}) {
  const total = slices.reduce((s, x) => s + x.value, 0)
  const R = 46
  const C = 2 * Math.PI * R
  let offset = 0
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 120 120" className="donut-svg" role="img" aria-label={summary}>
        <circle cx={60} cy={60} r={R} fill="none" className="ch-ring" strokeWidth={16} />
        {total > 0 &&
          slices
            .filter((s) => s.value > 0)
            .map((s) => {
              const len = (s.value / total) * C
              const el = (
                <circle
                  key={s.label}
                  cx={60}
                  cy={60}
                  r={R}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={16}
                  strokeDasharray={`${len} ${C - len}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 60 60)"
                >
                  <title>{`${s.label}: ${s.value}`}</title>
                </circle>
              )
              offset += len
              return el
            })}
        <text x={60} y={centerNote ? 60 : 66} textAnchor="middle" className="ch-center">
          {center}
        </text>
        {centerNote && (
          <text x={60} y={76} textAnchor="middle" className="ch-axis">
            {centerNote}
          </text>
        )}
      </svg>
      <ul className="legend">
        {slices.map((s) => (
          <li key={s.label}>
            <span className="swatch" style={{ background: s.color }} />
            {s.label} <strong>{s.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A calendar-style grid (columns = weeks, rows = Monday to Sunday); darker = more activity. */
export function Heatmap({
  days,
  summary,
}: {
  days: { day: string; value: number }[] // oldest first, ending today
  summary: string
}) {
  const max = Math.max(1, ...days.map((d) => d.value))
  const first = new Date(days[0]?.day ?? Date.now())
  const lead = (first.getDay() + 6) % 7 // empty cells before the first day so rows are weekdays
  const cells: ({ day: string; value: number } | null)[] = [...Array(lead).fill(null), ...days]
  const weeks = Math.ceil(cells.length / 7)
  const size = 14
  const gap = 3
  return (
    <svg
      viewBox={`0 0 ${weeks * (size + gap)} ${7 * (size + gap)}`}
      className="chart-svg heat"
      role="img"
      aria-label={summary}
    >
      {cells.map((c, i) => {
        if (!c) return null
        const col = Math.floor(i / 7)
        const row = i % 7
        const level = c.value === 0 ? 0 : Math.min(4, Math.ceil((c.value / max) * 4))
        return (
          <rect
            key={c.day}
            x={col * (size + gap)}
            y={row * (size + gap)}
            width={size}
            height={size}
            rx={3}
            className={`heat-${level}`}
          >
            <title>{`${c.day}: ${c.value}`}</title>
          </rect>
        )
      })}
    </svg>
  )
}

/** Horizontal bars with a name and a percentage (for example progress per subject). */
export function HBars({
  rows,
}: {
  rows: { label: string; value: number | null; note?: string; color?: string }[]
}) {
  return (
    <div>
      {rows.map((r) => (
        <div className="bar-row" key={r.label}>
          <div className="bar-label">
            <span>{r.label}</span>
            <span className="small muted">{r.value === null ? 'no data' : `${r.value}%`}</span>
          </div>
          <div
            className="bar-track"
            role="img"
            aria-label={`${r.label}: ${r.value === null ? 'no data' : r.value + ' percent'}`}
          >
            {r.value !== null && (
              <div
                className="bar-fill"
                style={{ width: `${Math.max(2, r.value)}%`, background: r.color }}
              />
            )}
          </div>
          {r.note && <div className="small muted">{r.note}</div>}
        </div>
      ))}
    </div>
  )
}

/** A radar (spider) chart: one spoke per habit, the further out the better (0-100). null counts as 0. */
export function Radar({
  axes,
  summary,
}: {
  axes: { label: string; value: number | null }[]
  summary: string
}) {
  const S = 260
  const c = S / 2
  const R = 78
  const n = axes.length
  const pt = (i: number, r: number) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2
    return [c + Math.cos(a) * r, c + Math.sin(a) * r] as const
  }
  const ring = (f: number) => axes.map((_, i) => pt(i, R * f).join(',')).join(' ')
  return (
    <svg
      viewBox={`-50 0 ${S + 100} ${S}`}
      className="chart-svg radar"
      role="img"
      aria-label={summary}
    >
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={ring(f)} className="ch-grid" fill="none" />
      ))}
      {axes.map((_, i) => (
        <line key={i} x1={c} y1={c} x2={pt(i, R)[0]} y2={pt(i, R)[1]} className="ch-grid" />
      ))}
      <polygon
        points={axes.map((a, i) => pt(i, (R * (a.value ?? 0)) / 100).join(',')).join(' ')}
        className="radar-area"
      />
      {axes.map((a, i) => {
        const [x, y] = pt(i, (R * (a.value ?? 0)) / 100)
        const [lx, ly] = pt(i, R + 16)
        return (
          <g key={a.label}>
            <circle cx={x} cy={y} r={3.5} className="ch-dot">
              <title>{`${a.label}: ${a.value === null ? 'not enough data' : a.value + '/100'}`}</title>
            </circle>
            <text
              x={lx}
              y={ly + 3}
              textAnchor={lx < c - 4 ? 'end' : lx > c + 4 ? 'start' : 'middle'}
              className="ch-axis"
            >
              {a.label}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
