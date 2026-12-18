import { topKeywords } from './noteTools'

/**
 * One topic (section) of a longer text. `start`/`end` are character positions of the topic's body
 * inside the ORIGINAL text, so highlights saved on the whole text still line up when only one topic is shown.
 */
export interface Topic {
  id: string
  title: string
  start: number
  end: number
  words: number
  /** true when the title was invented from keywords (the text had no heading there) */
  auto?: boolean
}

/** Words per minute used for the "N min read" label. */
const WORDS_PER_MINUTE = 200
/** Aim for roughly this many words per topic when the text has no headings of its own. */
const TARGET_WORDS = 170
/** A topic shorter than this is glued to the one before it. */
const MIN_WORDS = 25

const countWords = (s: string) => s.split(/\s+/).filter(Boolean).length

/** "7 min read" style label for a number of words. */
export const readMinutes = (words: number) => Math.max(1, Math.round(words / WORDS_PER_MINUTE))

/** Upper/lower case to Title Case ("LOGIC GATES" -> "Logic Gates"). */
const titleCase = (s: string) =>
  s
    .toLowerCase()
    .replace(/(^|[\s(/-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase())
    .replace(/\b(And|Or|Of|The|In|On|To|For|A|An|Vs)\b(?!$)/g, (w, _x, offset: number) =>
      offset === 0 ? w : w.toLowerCase(),
    )

/** The line structure of a text, with where each line starts. */
interface Line {
  text: string
  start: number
  end: number
}

function toLines(text: string): Line[] {
  const lines: Line[] = []
  let pos = 0
  for (const raw of text.split('\n')) {
    lines.push({ text: raw.replace(/\r$/, ''), start: pos, end: pos + raw.length })
    pos += raw.length + 1
  }
  return lines
}

/** Markers written by older versions of the importer. They are not topics themselves. */
const isMarker = (t: string) => /^(FULL TEXT|KEY POINTS)$/.test(t.trim())

/**
 * If this line is a heading, returns its title; otherwise null.
 * Recognises: "# Markdown", "1. Numbered", "ALL CAPS", "Ends with colon:" and short Title-like lines
 * that stand alone above a paragraph.
 */
function headingOf(lines: Line[], i: number): string | null {
  const line = lines[i].text.trim()
  if (!line || line.length > 70) return null
  const words = line.split(/\s+/)
  const md = line.match(/^#{1,6}\s+(.+?)\s*#*$/)
  if (md) return md[1].trim()
  if (/^[•*\-–]\s/.test(line)) return null // bullet points are never headings
  if (/[.!?,;]$/.test(line)) return null
  if (words.length > 9) return null

  const prevBlank = i === 0 || !lines[i - 1].text.trim()
  // The next line with text, to check there is a paragraph under the heading.
  let n = i + 1
  while (n < lines.length && !lines[n].text.trim()) n++
  const next = n < lines.length ? lines[n].text.trim() : ''
  if (!next) return null

  const numbered = line.match(/^(?:\d+(?:\.\d+)*[.)]|[IVX]+\.|[A-Z][.)])\s+(\S.*)$/)
  if (numbered && prevBlank) return numbered[1].replace(/:$/, '').trim()
  if (/^(chapter|unit|lesson|module|week|topic|section|part)\s+\w+/i.test(line) && prevBlank)
    return line.replace(/:$/, '')
  const letters = line.replace(/[^A-Za-z]/g, '')
  if (letters.length >= 3 && line === line.toUpperCase() && prevBlank)
    return isMarker(line) ? line : titleCase(line)
  // "Definition:" style line with nothing after the colon.
  if (/:$/.test(line) && prevBlank) return line.slice(0, -1).trim()
  // A short line standing alone above a longer line of text, e.g. "Method Overriding".
  const startsUpper = /^[A-Z0-9]/.test(line)
  if (
    startsUpper &&
    prevBlank &&
    words.length <= 7 &&
    next.split(/\s+/).length >= 8 &&
    next !== line
  )
    return line
  return null
}

/** Trims blank space from both ends of a range and returns the new range. */
function trimRange(text: string, start: number, end: number): [number, number] {
  while (start < end && /\s/.test(text[start])) start++
  while (end > start && /\s/.test(text[end - 1])) end--
  return [start, end]
}

/** Cuts a range into "units" (paragraphs, else lines, else sentences) that can be grouped into topics. */
function unitsOf(text: string, start: number, end: number): [number, number][] {
  const body = text.slice(start, end)
  const cut = (re: RegExp): [number, number][] => {
    const out: [number, number][] = []
    let last = 0
    for (const m of body.matchAll(re)) {
      if (m.index! > last) out.push([start + last, start + m.index!])
      last = m.index! + m[0].length
    }
    if (last < body.length) out.push([start + last, end])
    return out.filter(([a, b]) => text.slice(a, b).trim())
  }
  let units = cut(/\n\s*\n/g)
  if (units.length < 3 && countWords(body) > TARGET_WORDS * 1.5) units = cut(/\n/g)
  if (units.length < 3 && countWords(body) > TARGET_WORDS * 1.5) {
    units = []
    for (const m of body.matchAll(/[^.!?]+[.!?]+["')\]]*\s*/g))
      units.push([start + m.index!, start + m.index! + m[0].length])
  }
  return units.length ? units : [[start, end]]
}

/** Words that are frequent in any study text but make poor topic names. */
const FILLER = new Set(
  'because important also using used use make makes made between however example examples called based part parts given following different same many much very want need needs like just only even more than then when where while which about other another way ways thing things case cases'.split(
    ' ',
  ),
)

const STOP = new Set(
  'the a an and or of to in on for with is are was were be been being it its this that these those as at by from into than then there their they them we you your our can could will would should may might not no but if so such also has have had do does did what which who whom how why when where while about over under between each any all some most more other'.split(
    ' ',
  ),
)

/** Cleans a candidate name: removes trailing punctuation, limits length, Title Cases it. */
const tidy = (s: string) =>
  titleCase(
    s
      .replace(/[“”"'`*_()[\]]/g, '')
      .replace(/[:;,.\-–\s]+$/, '')
      .trim(),
  )

/**
 * Finds a proper name for an untitled chunk, trying in order:
 *  1. a defined term in the first sentences ("Binary search is a ..." -> "Binary Search");
 *  2. the most repeated two-word phrase (a bigram of non-filler words, seen at least twice);
 *  3. the two most frequent keywords ("X and Y").
 */
function nameFromChunk(chunk: string, used: Set<string>, n: number): string {
  let title = ''
  const head = chunk
    .trim()
    .split(/(?<=[.!?])\s+/)
    .slice(0, 2)
    .join(' ')
  const def = head.match(
    /^(?:An?\s+|The\s+)?([A-Za-z][\w-]*(?:\s+[A-Za-z][\w-]*){0,3}?)\s+(?:is|are|refers to|means|describes|consists of)\s/,
  )
  if (def && def[1].split(/\s+/).every((w) => !STOP.has(w.toLowerCase()) || w.length > 3)) {
    const cand = def[1].trim()
    if (cand.length >= 4 && !/^(this|that|it|there|which|what|one)$/i.test(cand)) title = tidy(cand)
  }
  if (!title) {
    const words = chunk.toLowerCase().match(/[a-z][a-z-]{2,}/g) ?? []
    const counts = new Map<string, number>()
    for (let i = 0; i < words.length - 1; i++) {
      const [x, y] = [words[i], words[i + 1]]
      if (STOP.has(x) || STOP.has(y) || FILLER.has(x) || FILLER.has(y)) continue
      counts.set(`${x} ${y}`, (counts.get(`${x} ${y}`) ?? 0) + 1)
    }
    const best = [...counts.entries()].sort((p, q) => q[1] - p[1])[0]
    if (best && best[1] >= 2) title = tidy(best[0])
  }
  if (!title) {
    const kw = topKeywords(chunk, 12)
      .filter((w) => w.length > 3 && !FILLER.has(w))
      .slice(0, 2)
    title =
      kw.length >= 2
        ? `${titleCase(kw[0])} and ${titleCase(kw[1])}`
        : kw[0]
          ? titleCase(kw[0])
          : `Part ${n}`
  }
  let unique = title
  for (let k = 2; used.has(unique); k++) unique = `${title} (${k})`
  used.add(unique)
  return unique
}

/**
 * Divides a text into topics.
 *  1. If the text has headings (Markdown, numbered, ALL CAPS, "Title:" lines...) each heading starts a topic.
 *  2. Otherwise paragraphs are grouped into chunks of about 170 words and each chunk is named after its
 *     best-fitting term or phrase.
 * This is rule-based, not AI, so the student can rename or re-read; it never changes the text itself.
 */
export function splitIntoTopics(text: string, fallbackTitle = 'Notes'): Topic[] {
  const lines = toLines(text)
  type Raw = { title: string | null; start: number; end: number }
  const raws: Raw[] = []
  let current: Raw = { title: null, start: 0, end: text.length }

  for (let i = 0; i < lines.length; i++) {
    const heading = headingOf(lines, i)
    if (heading === null) continue
    current.end = lines[i].start
    raws.push(current)
    // "FULL TEXT" (older imports) is only a divider: what follows is split further below.
    current = {
      title: /^FULL TEXT$/i.test(heading.trim())
        ? null
        : /^KEY POINTS$/i.test(heading.trim())
          ? 'Key points'
          : heading,
      start: lines[i].end + 1,
      end: text.length,
    }
  }
  raws.push(current)

  // Headings that really divide the text (the "Key points" block of older imports does not count).
  const real = raws.filter((r) => r.title && r.title !== 'Key points').length
  const used = new Set<string>()
  const topics: Topic[] = []
  const push = (title: string, start: number, end: number, auto = false) => {
    const [a, b] = trimRange(text, start, end)
    if (b <= a) return
    topics.push({
      id: `t${topics.length}`,
      title,
      start: a,
      end: b,
      words: countWords(text.slice(a, b)),
      auto,
    })
  }
  const unique = (title: string) => {
    let t = title
    for (let k = 2; used.has(t); k++) t = `${title} (${k})`
    used.add(t)
    return t
  }

  for (const r of raws) {
    const [a, b] = trimRange(text, r.start, r.end)
    if (b <= a) continue
    if (r.title && (r.title === 'Key points' || real >= 2)) {
      push(unique(r.title), a, b)
      continue
    }
    // No usable heading: group the paragraphs into chunks of about TARGET_WORDS and name them.
    const units = unitsOf(text, a, b)
    const chunks: [number, number][] = []
    let chunkStart = units[0][0]
    let words = 0
    units.forEach(([ua, ub], idx) => {
      words += countWords(text.slice(ua, ub))
      if (words >= TARGET_WORDS || idx === units.length - 1) {
        chunks.push([chunkStart, ub])
        if (units[idx + 1]) chunkStart = units[idx + 1][0]
        words = 0
      }
    })
    chunks.forEach(([ca, cb]) => {
      const single = chunks.length === 1
      const label =
        single && r.title
          ? unique(r.title)
          : single && real === 0 && topics.length === 0
            ? unique(fallbackTitle)
            : !r.title && real >= 2 && topics.length === 0
              ? unique('Introduction')
              : nameFromChunk(text.slice(ca, cb), used, topics.length + 1)
      push(label, ca, cb, !(single && r.title))
    })
  }

  // Glue very small topics to the previous one so the list stays useful.
  const merged: Topic[] = []
  for (const t of topics) {
    const prev = merged[merged.length - 1]
    if (prev && t.auto && t.words < MIN_WORDS && prev.title !== 'Key points') {
      prev.end = t.end
      prev.words = countWords(text.slice(prev.start, prev.end))
    } else merged.push({ ...t })
  }
  merged.forEach((t, i) => (t.id = `t${i}`))
  return merged.length
    ? merged
    : [{ id: 't0', title: fallbackTitle, start: 0, end: text.length, words: countWords(text) }]
}

/**
 * Turns plain text into Markdown with a "## Topic" heading per topic. This is what the importer saves,
 * so the topics are fixed and visible in the saved note.
 */
export function toTopicMarkdown(text: string, fallbackTitle: string): string {
  return splitIntoTopics(text, fallbackTitle)
    .map((t) => `## ${t.title}\n${text.slice(t.start, t.end)}`)
    .join('\n\n')
}

/**
 * Fixes bullet symbols that Word and PDF files turn into stray letters. Word's square and round
 * bullets (the Wingdings and Symbol fonts) are saved as the letter "n" or as private-use characters, so a
 * list comes out as "n   Calculate...". Those lines become real bullets again. Normal text is not touched:
 * a line is only changed when the letter is followed by a tab or two or more spaces.
 */
export function cleanBullets(text: string): string {
  return text
    .replace(/^[ \t]*[\uF000-\uF0FF\u2022\u25AA\u25CF\u25A0\u2023][ \t]*(?=\S)/gm, '• ')
    .replace(/^[ \t]*[n§](?:\t|[ \t]{2,})(?=\S)/gm, '• ')
    .replace(/^[ \t]+o(?:\t|[ \t]{2,})(?=\S)/gm, '    – ')
}
