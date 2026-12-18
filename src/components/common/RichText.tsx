import type { ReactNode } from 'react'
import MermaidDiagram from './MermaidDiagram'
import Diagram from './Diagram'
import Formulas from './Formulas'

/** Plain text with **bold** parts marked as important, and formulas highlighted. */
function inline(line: string): ReactNode {
  return line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong className="imp" key={i}>
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Formulas key={i} text={part} />
    ),
  )
}

const BULLET = /^(\s*)([•\-*–])\s+(.*)$/

type Block =
  | { kind: 'diagram'; source: string }
  | { kind: 'mermaid'; source: string }
  | { kind: 'table'; rows: string[][] }
  | { kind: 'list'; items: { indent: number; text: string }[] }
  | { kind: 'text'; lines: string[] }

/** Splits a table row such as "A | B | C" (outer bars allowed) into its cells. */
const cells = (line: string): string[] =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim())

/** Cuts a note into paragraphs, bullet lists, [diagram] blocks and [table] blocks. */
function toBlocks(text: string): Block[] {
  const blocks: Block[] = []
  let para: string[] = []
  const flush = () => {
    if (!para.length) return
    if (para.every((l) => BULLET.test(l)))
      blocks.push({
        kind: 'list',
        items: para.map((l) => {
          const m = l.match(BULLET)!
          return { indent: Math.min(3, Math.floor(m[1].length / 2)), text: m[3] }
        }),
      })
    else blocks.push({ kind: 'text', lines: para })
    para = []
  }
  const lines = text.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (/^\s*\[mermaid\]\s*$/i.test(line)) {
      flush()
      const body: string[] = []
      while (++i < lines.length && !/^\s*\[\/mermaid\]\s*$/i.test(lines[i])) body.push(lines[i])
      blocks.push({ kind: 'mermaid', source: body.join('\n') })
    } else if (/^\s*\[diagram\]\s*$/i.test(line)) {
      flush()
      const body: string[] = []
      while (++i < lines.length && !/^\s*\[\/diagram\]\s*$/i.test(lines[i])) body.push(lines[i])
      blocks.push({ kind: 'diagram', source: body.join('\n') })
    } else if (/^\s*\[table\]\s*$/i.test(line)) {
      flush()
      const rows: string[][] = []
      while (++i < lines.length && !/^\s*\[\/table\]\s*$/i.test(lines[i]))
        // skip empty lines and markdown separator rows such as |---|---|
        if (lines[i].trim() && !/^[\s|:-]+$/.test(lines[i])) rows.push(cells(lines[i]))
      if (rows.length) blocks.push({ kind: 'table', rows })
    } else if (!line.trim()) flush()
    else para.push(line)
  }
  flush()
  return blocks
}

/**
 * Shows a note as a page: paragraphs, bullet lists, diagrams ([diagram] ... [/diagram]),
 * tables ([table] ... [/table], one row per line, cells separated by |), **important** words in bold and formulas highlighted.
 */
export default function RichText({ text }: { text: string }) {
  return (
    <div className="rich">
      {toBlocks(text).map((b, i) =>
        b.kind === 'mermaid' ? (
          <MermaidDiagram key={i} source={b.source} />
        ) : b.kind === 'diagram' ? (
          <Diagram key={i} source={b.source} />
        ) : b.kind === 'table' ? (
          <div className="rich-table-wrap" key={i}>
            <table className="rich-table">
              <thead>
                <tr>
                  {b.rows[0].map((c, n) => (
                    <th key={n}>{inline(c)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.slice(1).map((r, n) => (
                  <tr key={n}>
                    {b.rows[0].map((_, k) => (
                      <td key={k}>{inline(r[k] ?? '')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : b.kind === 'list' ? (
          <ul key={i}>
            {b.items.map((it, n) => (
              <li key={n} style={{ marginLeft: it.indent * 22 }}>
                {inline(it.text)}
              </li>
            ))}
          </ul>
        ) : (
          <p key={i}>
            {b.lines.map((l, n) => (n ? [<br key={`b${n}`} />, inline(l)] : inline(l)))}
          </p>
        ),
      )}
    </div>
  )
}

/** The text a new diagram block starts with (the "Insert diagram" button adds this). */
export const DIAGRAM_TEMPLATE =
  '\n[diagram]\nStart -> Step 1 -> Step 2 -> Finish\nStep 1 -> Check -> Step 2\n[/diagram]\n'

/** The text a new table block starts with (the "Insert table" button adds this). */
export const TABLE_TEMPLATE =
  '\n[table]\nTerm | Meaning | Example\nFirst term | What it means | A short example\nSecond term | What it means | A short example\n[/table]\n'

/** The text a new Mermaid block starts with (the "Insert Mermaid" button adds this). */
export const MERMAID_TEMPLATE =
  '\n[mermaid]\nflowchart TD\n  A[Start] --> B{Question?}\n  B -->|Yes| C[Do this]\n  B -->|No| D[Do that]\n[/mermaid]\n'
