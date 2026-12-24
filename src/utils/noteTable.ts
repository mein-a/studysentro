import { makeFlashcardSet } from './generate'

/**
 * Rule-based tables for notes (no AI). Two things are recognised:
 *  1. Lines where columns are separated by tabs, "|" or 3+ spaces (a table copied from a document),
 *     which become a [table] block with the same columns.
 *  2. "Term: meaning" lines, which become one "Key terms" table (Term | Meaning).
 * Returns the text of the tables only; the caller adds it to the note.
 */

const splitColumns = (line: string): string[] => {
  // Tab-separated rows (from Word and PDF tables) keep their empty cells so every row has the same columns.
  if (line.includes('\t')) {
    const cells = line.split('\t').map((c) => c.trim())
    return cells.filter(Boolean).length >= 2 ? cells : []
  }
  return line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/\s*\|\s*|\s{3,}/)
    .map((c) => c.trim())
    .filter(Boolean)
}

/**
 * Finds runs of 3 or more consecutive lines that have 2-8 columns. Lines may differ by one column: PDFs
 * leave out empty cells, so a header with a blank corner cell is padded on the left and a row with a blank
 * last cell on the right, to make every row the same width.
 */
export function extractColumnTables(text: string): { tables: string[]; rest: string } {
  const tables: string[] = []
  const lines = text.split('\n')
  const used = new Set<number>()
  let run: string[][] = []
  let runLines: number[] = []
  const widths = () => run.map((r) => r.length)
  const close = () => {
    if (run.length >= 3) {
      const width = Math.max(...widths())
      const rows = run.map((r, i) => {
        const missing = width - r.length
        if (missing <= 0) return r
        const pad = Array(missing).fill('')
        return i === 0 ? [...pad, ...r] : [...r, ...pad]
      })
      tables.push(`[table]\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n[/table]`)
      runLines.forEach((n) => used.add(n))
    }
    run = []
    runLines = []
  }
  for (const [n, line] of lines.entries()) {
    const cols = splitColumns(line)
    const ok = cols.length >= 2 && cols.length <= 8 && !/^[\s|:-]+$/.test(line)
    const fits =
      ok &&
      (run.length === 0 ||
        Math.max(...widths(), cols.length) - Math.min(...widths(), cols.length) <= 1)
    if (fits) {
      run.push(cols)
      runLines.push(n)
    } else {
      close()
      if (ok) {
        run.push(cols)
        runLines.push(n)
      }
    }
  }
  close()
  return { tables, rest: lines.filter((_, n) => !used.has(n)).join('\n') }
}

/** Just the tables found in the text. */
export const findColumnTables = (text: string): string[] => extractColumnTables(text).tables

/** A "Key terms" table from the term/definition pairs in the text ('' when there are fewer than 3). */
export function makeTermTable(text: string, max = 12): string {
  const pairs = makeFlashcardSet(text, 40)
    .filter((c) => c.term && c.definition)
    .slice(0, max)
  if (pairs.length < 3) return ''
  const clean = (s: string) => s.replace(/\|/g, '/').replace(/\.$/, '')
  return `[table]\n| Term | Meaning |\n${pairs.map((p) => `| ${clean(p.term!)} | ${clean(p.definition!)} |`).join('\n')}\n[/table]`
}

/** Every rule-based table for a text, ready to put in a note. */
export function makeTables(text: string): string[] {
  const found = findColumnTables(text)
  const terms = makeTermTable(text)
  return terms ? [...found, terms] : found
}
