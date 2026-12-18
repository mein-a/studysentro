/**
 * Rule-based note helpers. These do NOT use AI: they count words and look at the layout of the text.
 * They are a fast first draft, so the results should always be checked and edited by the student.
 */

/** Very common words that say little about a topic; ignored when scoring sentences. */
const STOP_WORDS = new Set(
  (
    'a an and are as at be been but by can could do does for from had has have how if in into is it its ' +
    'may might more most of on or other our so such than that the their them then there these they this ' +
    'those to was were what when where which who will with would you your not also about each any all'
  ).split(' '),
)

/** True for very common words (the, these, their...) that make poor answers and weak keywords. */
export const isStopWord = (word: string): boolean => STOP_WORDS.has(word.toLowerCase())

/** Lower-case words of a piece of text, without stop words and very short words. */
const keywords = (text: string): string[] =>
  (text.toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? []).filter((w) => !STOP_WORDS.has(w))

/**
 * Splits text into sentences (keeps only reasonably long ones).
 * Handwritten notes and bullet lists often have no full stops, so when the text has very few
 * sentence endings each line is treated as one sentence instead.
 */
export function splitSentences(text: string): string[] {
  const wordTotal = text.split(/\s+/).length
  const endings = (text.match(/[.!?](\s|$)/g) ?? []).length
  if (endings < wordTotal / 40) {
    return text
      .split('\n')
      .map((l) => l.replace(/^[\s•*\-–\d.)]+/, '').trim())
      .filter((l) => l.split(' ').length >= 3)
  }
  // Drop heading-like lines (short, no full stop) so they don't get glued to the next sentence.
  const body = text
    .split('\n')
    .filter((l) => l.trim().split(/\s+/).length > 5 || /[.!?]$/.test(l.trim()) || !l.trim())
    .join('\n')
  return body
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(])/)
    .map((s) => s.trim())
    .filter((s) => s.split(' ').length >= 5)
}

/** How often each keyword appears in the whole text. */
function wordCounts(text: string): Map<string, number> {
  const counts = new Map<string, number>()
  for (const w of keywords(text)) counts.set(w, (counts.get(w) ?? 0) + 1)
  return counts
}

/** The most frequent keywords, best first. */
export function topKeywords(text: string, n: number): string[] {
  return [...wordCounts(text).entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([w]) => w)
}

/**
 * Picks the `count` sentences that contain the most frequent keywords and returns them in their
 * original order. Longer sentences are slightly favoured less so one long sentence does not win.
 */
export function pickKeySentences(text: string, count: number): string[] {
  const sentences = splitSentences(text)
  const counts = wordCounts(text)
  const scored = sentences.map((sentence, index) => {
    const words = keywords(sentence)
    const total = words.reduce((sum, w) => sum + (counts.get(w) ?? 0), 0)
    return { sentence, index, score: total / Math.sqrt(words.length || 1) }
  })
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .sort((a, b) => a.index - b.index)
    .map((s) => s.sentence)
}

/** Summary: the key sentences as a bulleted list. */
export function makeSummary(text: string, count: number): string {
  return pickKeySentences(text, count)
    .map((s) => `• ${s}`)
    .join('\n')
}

/** True for short lines that look like headings ("1. Intro", "# Title", "Logic Gates:"). */
const isHeading = (line: string): boolean =>
  line.length > 0 &&
  line.length <= 60 &&
  !/[.!?]$/.test(line) &&
  (/^#+\s/.test(line) || /^\d+[.)]\s/.test(line) || /:$/.test(line) || line === line.toUpperCase())

/**
 * Outline: headings found in the text become top-level lines; the best sentence of each
 * paragraph becomes a bullet under the latest heading.
 */
export function makeOutline(text: string): string {
  const lines: string[] = []
  for (const block of text.split(/\n\s*\n/)) {
    const blockLines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    // Leading heading lines of the block.
    while (blockLines.length && isHeading(blockLines[0])) {
      lines.push(`${lines.length ? '\n' : ''}${blockLines.shift()!.replace(/^#+\s*/, '')}`)
    }
    const body = blockLines.join(' ')
    if (!body) continue
    const [best] = pickKeySentences(body, 1)
    lines.push(`  • ${best ?? body.slice(0, 140)}`)
  }
  return lines.join('\n')
}

/** Cornell-style page: cue words on the left, key points in the middle, a short summary at the end. */
export function makeCornell(text: string, count: number): string {
  const cues = topKeywords(text, 6)
    .map((w) => `• ${w}`)
    .join('\n')
  const points = pickKeySentences(text, count)
    .map((s) => `• ${s}`)
    .join('\n')
  const summary = pickKeySentences(text, 2).join(' ')
  return `CUES (key words)\n${cues}\n\nNOTES (key points)\n${points}\n\nSUMMARY\n${summary}`
}

/** A front/back pair found in text. */
export interface TermPair {
  front: string
  back: string
}

/**
 * Finds definition-style lines: "Term: definition", "Term - definition", "Term = definition",
 * and "Term :: definition". Only lines where the term is short (up to 8 words) are used.
 */
export function extractTermPairs(text: string): TermPair[] {
  const pairs: TermPair[] = []
  for (const raw of text.split('\n')) {
    const line = raw.replace(/^[\s•*\-–\d.)]+/, '').trim()
    const match = line.match(/^(.{2,80}?)\s*(?:::|:|\s[-–—]\s|\s=\s)\s*(.{3,})$/)
    if (!match) continue
    const [, front, back] = match
    if (
      front.split(' ').length <= 8 &&
      !pairs.some((p) => p.front.toLowerCase() === front.toLowerCase())
    )
      pairs.push({ front: front.trim(), back: back.trim() })
  }
  return pairs
}
