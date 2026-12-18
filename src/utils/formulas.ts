/** A piece of a line of text: either ordinary words or a formula that should be highlighted. */
export interface Part {
  text: string
  formula: boolean
}

// A "token" in a formula: a name (optionally with brackets, like f(n)), a number, or a bracketed group.
const TOKEN = String.raw`(?:[A-Za-z][A-Za-z0-9_]*(?:\([^()\n]{0,30}\))?|\d+(?:\.\d+)?[A-Za-z]*|\([^()\n]{1,40}\))[²³⁰¹⁴-⁹ⁿ]*`
// Signs that join tokens: = ≤ ≥ ≠ ≈ + * × ÷ ^ ⊕, or " - " and " / " with spaces around them.
const OP = String.raw`(?:\s*(?:=|≤|≥|≠|≈|\+|\*|×|÷|\^|⊕)\s*|\s[-−/]\s)`
const EXPRESSION = new RegExp(`${TOKEN}(?:${OP}${TOKEN})+`, 'g')
// Big-O style: O(n log n), Θ(n²), Ω(1), O(f(n)).
const BIG_O = /[OΘΩ]\([^()\n]{1,30}(?:\([^()\n]*\))?[^()\n]{0,20}\)/g
// Function style with a one-letter name: f(n), g(x, y), C(7,4).
const FUNCTION = /\b[A-Za-z]\([A-Za-z0-9]+(?:\s*,\s*[A-Za-z0-9]+)*\)/g

/** Finds the formulas in a line of text (rule-based) and cuts the text into plain and formula parts. */
export function splitFormulas(text: string): Part[] {
  const ranges: [number, number][] = []
  for (const re of [EXPRESSION, BIG_O, FUNCTION]) {
    for (const m of text.matchAll(re)) {
      const found = m[0]
      // "2024 - 2025" or "10 / 12" are not formulas: it needs a letter or a maths sign.
      if (!/[A-Za-z]/.test(found) && !/[=^²³×÷≤≥≠≈⊕]/.test(found)) continue
      ranges.push([m.index!, m.index! + found.length])
    }
  }
  // Join overlapping ranges.
  ranges.sort((a, b) => a[0] - b[0])
  const merged: [number, number][] = []
  for (const r of ranges) {
    const last = merged[merged.length - 1]
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1])
    else merged.push([...r])
  }
  const parts: Part[] = []
  let cursor = 0
  for (const [a, b] of merged) {
    if (a > cursor) parts.push({ text: text.slice(cursor, a), formula: false })
    parts.push({ text: text.slice(a, b), formula: true })
    cursor = b
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), formula: false })
  return parts
}
