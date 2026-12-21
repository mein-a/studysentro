import type { Figure, MatrixCell } from '../../types/assessment'

/** Pictures for the puzzles: a shape cell, a 3x3 matrix with one missing cell, or a block shape. */

/** One grid cell: 1-3 shapes (circle, square or triangle) with an outline, solid or light fill. */
function Cell({ cell, x, y, size }: { cell: MatrixCell; x: number; y: number; size: number }) {
  const r = Math.min(size * 0.15, (size / (cell.count + 1)) * 0.42)
  const fill = cell.fill === 1 ? 'var(--primary)' : cell.fill === 2 ? 'var(--primary)' : 'none'
  const opacity = cell.fill === 2 ? 0.3 : 1
  const spots = Array.from({ length: cell.count }, (_, i) => {
    const n = cell.count
    const cx = x + (size * (i + 1)) / (n + 1)
    return { cx, cy: y + size / 2 }
  })
  return (
    <g>
      {spots.map((s, i) => {
        const common = { fill, fillOpacity: opacity, stroke: 'var(--text)', strokeWidth: 1.6 }
        return cell.shape === 0 ? (
          <circle key={i} cx={s.cx} cy={s.cy} r={r} {...common} />
        ) : cell.shape === 1 ? (
          <rect key={i} x={s.cx - r} y={s.cy - r} width={2 * r} height={2 * r} {...common} />
        ) : (
          <polygon
            key={i}
            points={`${s.cx},${s.cy - r * 1.15} ${s.cx - r * 1.1},${s.cy + r * 0.95} ${s.cx + r * 1.1},${s.cy + r * 0.95}`}
            {...common}
          />
        )
      })}
    </g>
  )
}

export default function TestFigure({ figure, label }: { figure: Figure; label: string }) {
  if (figure.kind === 'matrix') {
    const size = 64
    return (
      <svg
        viewBox={`0 0 ${size * 3 + 8} ${size * 3 + 8}`}
        className="test-fig"
        role="img"
        aria-label={label}
      >
        {figure.cells.map((c, i) => {
          const x = 4 + (i % 3) * size
          const y = 4 + Math.floor(i / 3) * size
          return (
            <g key={i}>
              <rect
                x={x}
                y={y}
                width={size}
                height={size}
                fill="var(--surface)"
                stroke="var(--line)"
              />
              {c ? (
                <Cell cell={c} x={x} y={y} size={size} />
              ) : (
                <text
                  x={x + size / 2}
                  y={y + size / 2 + 10}
                  textAnchor="middle"
                  fontSize={30}
                  fill="var(--accent-text)"
                >
                  ?
                </text>
              )}
            </g>
          )
        })}
      </svg>
    )
  }
  if (figure.kind === 'cell') {
    return (
      <svg viewBox="0 0 72 72" className="test-fig small" role="img" aria-label={label}>
        <rect x={4} y={4} width={64} height={64} fill="var(--surface)" stroke="var(--line)" />
        <Cell cell={figure.cell} x={4} y={4} size={64} />
      </svg>
    )
  }
  const xs = figure.cells.map((c) => c[0])
  const ys = figure.cells.map((c) => c[1])
  const w = Math.max(...xs) + 1
  const h = Math.max(...ys) + 1
  const u = 16
  const S = 4 // grid is at most 4x4
  const ox = ((S - w) * u) / 2
  const oy = ((S - h) * u) / 2
  return (
    <svg
      viewBox={`0 0 ${S * u + 8} ${S * u + 8}`}
      className="test-fig small"
      role="img"
      aria-label={label}
    >
      <rect
        x={1}
        y={1}
        width={S * u + 6}
        height={S * u + 6}
        fill="var(--surface)"
        stroke="var(--line)"
      />
      {figure.cells.map(([cx, cy]) => (
        <rect
          key={`${cx}-${cy}`}
          x={4 + ox + cx * u}
          y={4 + oy + cy * u}
          width={u}
          height={u}
          fill="var(--primary)"
          stroke="var(--surface)"
        />
      ))}
    </svg>
  )
}
