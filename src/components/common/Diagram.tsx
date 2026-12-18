import { useId } from 'react'

/** Reads diagram text: each line is a chain like "Input -> Process -> Output". */
export function parseDiagram(source: string): { nodes: string[]; edges: [string, string][] } {
  const nodes: string[] = []
  const edges: [string, string][] = []
  for (const line of source.split('\n')) {
    const chain = line
      .split(/->|→/)
      .map((s) => s.trim())
      .filter(Boolean)
    chain.forEach((name, i) => {
      if (!nodes.includes(name)) nodes.push(name)
      if (i > 0) {
        const edge: [string, string] = [chain[i - 1], name]
        if (!edges.some((e) => e[0] === edge[0] && e[1] === edge[1])) edges.push(edge)
      }
    })
  }
  return { nodes, edges }
}

const H = 40 // box height
const GAP_X = 60
const GAP_Y = 22
const PAD = 12
const width = (label: string) => Math.max(90, Math.min(260, label.length * 7.6 + 28))

/**
 * Draws a simple flow diagram as SVG. Boxes are placed in columns left to right: a box sits one
 * column after the boxes that point to it. Rule-based layout; no libraries.
 */
export default function Diagram({ source }: { source: string }) {
  const markerId = useId()
  const { nodes, edges } = parseDiagram(source)
  if (nodes.length === 0)
    return (
      <p className="small muted">Empty diagram. Write lines like: Start -&gt; Step -&gt; End</p>
    )

  // Column of each box = the longest path leading to it (limited so loops can't run forever).
  const col = new Map(nodes.map((n) => [n, 0]))
  for (let pass = 0; pass < nodes.length; pass++)
    for (const [a, b] of edges)
      if (col.get(b)! <= col.get(a)! && col.get(a)! < nodes.length) col.set(b, col.get(a)! + 1)
  const columns: string[][] = []
  nodes.forEach((n) => (columns[col.get(n)!] ??= []).push(n))
  const cols = columns.filter(Boolean)

  const colWidth = cols.map((c) => Math.max(...c.map(width)))
  const colX = colWidth.reduce<number[]>(
    (xs, _w, i) => [...xs, i === 0 ? PAD : xs[i - 1] + colWidth[i - 1] + GAP_X],
    [],
  )
  const tallest = Math.max(...cols.map((c) => c.length))
  const totalH = tallest * H + (tallest - 1) * GAP_Y + PAD * 2
  const totalW = colX[colX.length - 1] + colWidth[colWidth.length - 1] + PAD

  const pos = new Map<string, { x: number; y: number; w: number }>()
  cols.forEach((c, ci) => {
    const h = c.length * H + (c.length - 1) * GAP_Y
    c.forEach((n, ri) =>
      pos.set(n, { x: colX[ci], y: (totalH - h) / 2 + ri * (H + GAP_Y), w: colWidth[ci] }),
    )
  })

  return (
    <div className="diagram" role="img" aria-label={`Diagram: ${nodes.join(', ')}`}>
      <svg width={totalW} height={totalH} viewBox={`0 0 ${totalW} ${totalH}`}>
        <defs>
          <marker
            id={markerId}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0 0 L10 5 L0 10 z" fill="var(--muted)" />
          </marker>
        </defs>
        {edges.map(([a, b], i) => {
          const from = pos.get(a)!
          const to = pos.get(b)!
          const forward = to.x > from.x
          const x1 = forward ? from.x + from.w : from.x
          const x2 = forward ? to.x : to.x + to.w
          const y1 = from.y + H / 2
          const y2 = to.y + H / 2
          const mid = (x1 + x2) / 2
          return (
            <path
              key={i}
              d={`M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`}
              fill="none"
              stroke="var(--muted)"
              strokeWidth="1.6"
              markerEnd={`url(#${markerId})`}
            />
          )
        })}
        {nodes.map((n) => {
          const p = pos.get(n)!
          return (
            <g key={n}>
              <rect
                x={p.x}
                y={p.y}
                width={p.w}
                height={H}
                rx="8"
                fill="var(--surface)"
                stroke="var(--primary)"
                strokeWidth="1.6"
              />
              <text
                x={p.x + p.w / 2}
                y={p.y + H / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="14"
                fill="currentColor"
              >
                {n.length > 34 ? `${n.slice(0, 33)}…` : n}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}
