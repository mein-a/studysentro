/**
 * Reads a message from a teacher or a class (a Teams post, a Messenger chat, an email, a Classroom
 * announcement) and finds exams, scores and due dates in it. This is the rule-based reader: it works
 * offline and without AI. When cloud AI is on, it is used first and this is the fallback.
 */

export interface Found {
  kind: 'exam' | 'score' | 'due'
  title: string // "Midterm exam", "Quiz 2", "Assignment 3"
  subjectName: string // matched against the person's subjects, '' when unknown
  date: string // YYYY-MM-DD, '' when the message gives none
  time: string // HH:MM or ''
  score?: number
  max?: number
  topics: string[]
  snippet: string // the sentence it was found in
}

const pad = (n: number) => String(n).padStart(2, '0')
export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]
const monthIndex = (s: string) => MONTHS.findIndex((m) => m.startsWith(s.toLowerCase().slice(0, 3)))
const MONTH_RE =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

/** Builds a date from month and day; with no year, a date already past means next year. */
function make(year: number | null, month: number, day: number, today: Date): string {
  if (month < 0 || day < 1 || day > 31) return ''
  let y = year ?? today.getFullYear()
  if (year !== null && year < 100) y += 2000
  let d = new Date(y, month, day)
  if (d.getMonth() !== month) return '' // e.g. 31 February
  if (year === null && d < new Date(today.getFullYear(), today.getMonth(), today.getDate()))
    d = new Date(y + 1, month, day)
  return isoDate(d)
}

/** Finds the first date in a piece of text ("Jan 15", "15 January 2027", "1/15", "next Monday", "tomorrow"). */
export function parseDate(text: string, today = new Date()): string {
  const t = text.toLowerCase()
  const midnight = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  let m = t.match(
    new RegExp(`\\b${MONTH_RE}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?\\b`),
  )
  if (m) {
    const r = make(m[3] ? +m[3] : null, monthIndex(m[1]), +m[2], today)
    if (r) return r
  }
  m = t.match(
    new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH_RE}\\b\\.?(?:,?\\s*(\\d{4}))?`),
  )
  if (m) {
    const r = make(m[3] ? +m[3] : null, monthIndex(m[2]), +m[1], today)
    if (r) return r
  }
  m = t.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/)
  if (m) {
    let a = +m[1],
      b = +m[2]
    if (a > 12 && b <= 12) [a, b] = [b, a] // 25/12 is day/month
    const r = make(m[3] ? +m[3] : null, a - 1, b, today)
    if (r) return r
  }
  if (/\bday after tomorrow\b/.test(t)) return isoDate(addDays(midnight, 2))
  if (/\btomorrow\b|\btmrw\b/.test(t)) return isoDate(addDays(midnight, 1))
  if (/\btoday\b|\btonight\b/.test(t)) return isoDate(midnight)
  m = t.match(
    /\b(next|this|coming)?\s*(sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:day)?\b/,
  )
  if (m && /(day)\b/.test(m[0] + ' ') === true) {
    const want = WEEKDAYS.findIndex((w) => w.startsWith(m![2].slice(0, 3)))
    if (want >= 0) {
      let diff = (want - midnight.getDay() + 7) % 7
      if (diff === 0) diff = 7
      if (m[1] === 'next' && midnight.getDay() + diff < 7) diff += 7 // "next Monday" is in the following week
      return isoDate(addDays(midnight, diff))
    }
  }
  if (/\bnext week\b/.test(t)) return isoDate(addDays(midnight, 7))
  return ''
}

/** Finds a time of day ("9am", "1:30 PM", "13:00"). */
export function parseTime(text: string): string {
  let m = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)/i)
  if (m) {
    let h = +m[1] % 12
    if (/p/i.test(m[3])) h += 12
    return `${pad(h)}:${m[2] ?? '00'}`
  }
  m = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/)
  return m ? `${pad(+m[1])}:${m[2]}` : ''
}

const EXAM_WORDS =
  'exam(?:ination)?|mid-?term|finals?|prelims?|long test|long quiz|periodical(?: test)?|quiz|test|practical|recitation|defense'
const EXAM_RE = new RegExp(
  `\\b((?:(?:mid-?term|final|periodical|long|practical|written|oral|unit|chapter|short)\\s+)?(?:${EXAM_WORDS}))(?:\\s*(?:no\\.?|#)?\\s*(\\d+))?\\b`,
  'i',
)
const WORK_RE =
  /\b(assignment|activity|homework|project|lab(?: report)?|essay|worksheet|seatwork|output|exercise)(?:\s*(?:no\.?|#)?\s*(\d+))?/i
const SCORE_RE = /(\d+(?:\.\d+)?)\s*(?:\/|out of|over)\s*(\d+(?:\.\d+)?)/i
const PERCENT_RE = /(?:grade|score|result|mark)s?\s*(?:is|was|:|-)?\s*(\d{1,3}(?:\.\d+)?)\s*%/i

const titleCase = (s: string) =>
  s
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase())

/** The subject mentioned in some text: the person's own subject names first. */
function matchSubject(text: string, subjects: string[]): string {
  const t = text.toLowerCase()
  const hit = subjects.find(
    (s) =>
      s && new RegExp(`\\b${s.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(t),
  )
  return hit ?? ''
}

/** Topics from "Coverage: A, B and C" or "covers chapters 1 to 3". */
function findTopics(text: string): string[] {
  const m = text.match(
    /\b(?:cover(?:s|ing|age)?|topics?|lessons?|chapters?|about)\b\s*(?:are|is|include[s]?)?\s*[:\-]?\s*([^.\n]+)/i,
  )
  if (!m) return []
  return m[1]
    .split(/,|;|\band\b|&/i)
    .map((x) => x.replace(/^[\s"'-]+|[\s"'.]+$/g, ''))
    .filter((x) => x.length > 1 && x.length <= 50)
    .slice(0, 6)
}

/** Reads a whole message and returns what it found. */
export function readMessage(text: string, subjects: string[], today = new Date()): Found[] {
  const found: Found[] = []
  // Sentences and lines; a date on the next line still belongs to the exam sentence before it.
  const parts = text
    .replace(/\r/g, '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
  const wholeSubject = matchSubject(text, subjects)

  parts.forEach((s, i) => {
    const subject =
      matchSubject(s, subjects) ||
      (parts[i - 1] ? matchSubject(parts[i - 1], subjects) : '') ||
      wholeSubject
    const sm = s.match(SCORE_RE)
    const pm = s.match(PERCENT_RE)
    if (sm || pm) {
      const score = sm ? +sm[1] : +pm![1]
      const max = sm ? +sm[2] : 100
      if (max > 0 && score <= max) {
        const w = s.match(EXAM_RE) ?? s.match(WORK_RE)
        const title = w ? titleCase(w[2] ? `${w[1]} ${w[2]}` : w[1]) : 'Score'
        const date = parseDate(s.replace(SCORE_RE, ' '), today) || isoDate(today)
        found.push({
          kind: 'score',
          title,
          subjectName: subject,
          date,
          time: '',
          score,
          max,
          topics: [],
          snippet: s,
        })
        return
      }
    }
    const em = s.match(EXAM_RE)
    const wm = s.match(WORK_RE)
    const own = parseDate(s, today)
    const date =
      own || (parseDate(parts[i + 1] ?? '', today) && em ? parseDate(parts[i + 1], today) : '')
    const announces =
      /\b(will|schedul|there is|have|on|next|due|submit|reminder|announce|set)\b/i.test(s)
    if (em && announces && date) {
      found.push({
        kind: 'exam',
        title: titleCase(em[2] ? `${em[1]} ${em[2]}` : em[1]),
        subjectName: subject,
        date,
        time: parseTime(s) || parseTime(parts[i + 1] ?? ''),
        topics: findTopics(s + ' ' + (parts[i + 1] ?? '')),
        snippet: s,
      })
    } else if (wm && /\bdue|submit|deadline|pass\b/i.test(s) && date) {
      found.push({
        kind: 'due',
        title: titleCase(wm[2] ? `${wm[1]} ${wm[2]}` : wm[1]),
        subjectName: subject,
        date,
        time: parseTime(s),
        topics: [],
        snippet: s,
      })
    }
  })
  // The same exam written twice in one message counts once.
  const seen = new Set<string>()
  return found.filter((f) => {
    const k = `${f.kind}|${f.title}|${f.date}|${f.score ?? ''}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** Identifies the same update when it is read again, so adding twice does not duplicate it. */
export const updateKey = (
  f: Pick<Found, 'kind' | 'title' | 'subjectName' | 'date'>,
  score?: number,
) => [f.kind, f.subjectName.toLowerCase(), f.title.toLowerCase(), f.date, score ?? ''].join('|')
