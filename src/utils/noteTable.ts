import { makeFlashcardSet } from './generate'

/**
 * Rule-based tables for notes (no AI). Two things are recognised:
 *  1. Lines where columns are separated by tabs, "|" or 3+ spaces (a table copied from a document),
 *     which become a [table] block with the same columns.
 *  2. "Term: meaning" lines, which become one "Key terms" table (Term | Meaning).
 * Returns the text of the tables only; the caller adds it to the note.
 */

const splitColumns = (line: string): string[] =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/\t+|\s*\|\s*|\s{3,}/)
    .map((c) => c.trim())
    .filter(Boolean)

/** Finds runs of 3 or more consecutive lines that have the same number (2-6) of columns. */
export function findColumnTables(text: string): string[] {
  const tables: string[] = []
  let run: string[][] = []
  const close = () => {
    if (run.length >= 3)
      tables.push(`[table]\n${run.map((r) => r.join(' | ')).join('\n')}\n[/table]`)
    run = []
  }
  for (const line of text.split('\n')) {
    const cols = splitColumns(line)
    const ok = cols.length >= 2 && cols.length <= 6 && !/^[\s|:-]+$/.test(line)
    if (ok && (run.length === 0 || run[0].length === cols.length)) run.push(cols)
    else {
      close()
      if (ok) run.push(cols)
    }
  }
  close()
  return tables
}

/** A "Key terms" table from the term/definition pairs in the text ('' when there are fewer than 3). */
export function makeTermTable(text: string, max = 12): string {
  const pairs = makeFlashcardSet(text, 40)
    .filter((c) => c.term && c.definition)
    .slice(0, max)
  if (pairs.length < 3) return ''
  const clean = (s: string) => s.replace(/\|/g, '/').replace(/\.$/, '')
  return `[table]\nTerm | Meaning\n${pairs.map((p) => `${clean(p.term!)} | ${clean(p.definition!)}`).join('\n')}\n[/table]`
}

/** Every rule-based table for a text, ready to put in a note. */
export function makeTables(text: string): string[] {
  const found = findColumnTables(text)
  const terms = makeTermTable(text)
  return terms ? [...found, terms] : found
}
