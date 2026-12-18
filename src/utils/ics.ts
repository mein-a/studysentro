/*
 * Reader for iCalendar (.ics) files, the format Google Calendar, Outlook and Apple Calendar export.
 *
 * What it understands:
 *   - event title, location, date and time (times saved in UTC are converted to local time)
 *   - all-day events, including ones that last several days
 *   - repeating events: daily, weekly (with chosen weekdays), monthly and yearly, plus "except on" dates
 * Known limits:
 *   - an event saved with a named time zone (e.g. "Asia/Manila") is shown at its written clock time
 *   - complex repeat rules such as "the second Tuesday of every month" are approximated
 */

/** One event as read from the file, ready to be saved (one entry per day it appears on). */
export interface ParsedEvent {
  uid: string // the file's own id for the event, used to avoid importing it twice
  title: string
  date: string // YYYY-MM-DD
  allDay: boolean
  startTime: string // HH:MM, empty for all-day events
  endTime: string // HH:MM, empty when unknown or the event ends on another day
  location: string
}

/** The lines of one event: for each property name (SUMMARY, DTSTART, ...), its value(s). */
type EventProperties = Record<string, { params: string; value: string }[]>

// ---------- small helpers ----------

const pad2 = (n: number) => String(n).padStart(2, '0')

/** Date -> "YYYY-MM-DD" in local time. */
const toDateString = (d: Date) =>
  `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`

/** Date -> "HH:MM" in local time. */
const toTimeString = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`

/** Undoes the file's text escaping (\, \; \\ and \n) and trims spaces. */
const unescapeText = (value: string) =>
  value
    .replace(/\\n/gi, ' ')
    .replace(/\\([,;\\])/g, '$1')
    .trim()

/** A new Date moved by a number of days, keeping the time of day. */
const addDays = (d: Date, days: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, d.getHours(), d.getMinutes())

// ---------- dates and times ----------

/**
 * Reads a date or date-time value such as 20261215 (all-day), 20261215T090000 (local time)
 * or 20261215T010000Z (UTC). Returns null if the text is not in one of these formats.
 */
function parseDateTime(text: string): { date: Date; allDay: boolean } | null {
  const match = text.trim().match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/)
  if (!match) return null
  const [, year, month, day, hour, minute, second, utc] = match

  // No time part: an all-day date.
  if (hour === undefined) return { date: new Date(+year, +month - 1, +day), allDay: true }

  // "Z" at the end means UTC: build it in UTC so it converts to local time automatically.
  const date = utc
    ? new Date(Date.UTC(+year, +month - 1, +day, +hour, +minute, +(second || 0)))
    : new Date(+year, +month - 1, +day, +hour, +minute, +(second || 0))
  return { date, allDay: false }
}

// ---------- repeating events ----------

/**
 * Works out every date a repeating event happens on.
 *
 * @param start     the first occurrence
 * @param rule      the RRULE text, e.g. "FREQ=WEEKLY;BYDAY=MO,WE;COUNT=6"
 * @param skipDates dates that are cancelled ("EXDATE"), as YYYY-MM-DD
 * @param from      ignore occurrences before this date (keeps old history out)
 * @param to        stop at this date (keeps endless repeats finite)
 */
function expandRepeats(
  start: Date,
  rule: string,
  skipDates: Set<string>,
  from: Date,
  to: Date,
): Date[] {
  // Turn "FREQ=WEEKLY;COUNT=6" into { FREQ: 'WEEKLY', COUNT: '6' }.
  const parts: Record<string, string> = {}
  rule.split(';').forEach((piece) => {
    const [name, value] = piece.split('=')
    if (name) parts[name] = value
  })

  const interval = Math.max(1, +parts.INTERVAL || 1) // "every 2 weeks" -> 2
  const maxCount = parts.COUNT ? +parts.COUNT : Infinity // "only 6 times"

  // Stop at the rule's own end date (UNTIL) if it comes before our limit.
  let lastDate = to
  if (parts.UNTIL) {
    const until = parseDateTime(parts.UNTIL)
    if (until && until.date < lastDate) lastDate = until.date
  }

  /** A date with the same time of day as the first occurrence. */
  const at = (year: number, month: number, day: number) =>
    new Date(year, month, day, start.getHours(), start.getMinutes())

  const startYear = start.getFullYear()
  const startMonth = start.getMonth()
  const startDay = start.getDate()

  const results: Date[] = []
  let counted = 0 // how many occurrences the rule has produced so far (for COUNT)
  let finished = false

  /** Considers one candidate occurrence: counts it, and keeps it if it is in range and not cancelled. */
  const consider = (candidate: Date) => {
    if (candidate < start) return // before the series begins
    if (candidate > lastDate) {
      finished = true
      return
    }
    counted++
    if (counted > maxCount) {
      finished = true
      return
    }
    if (candidate >= from && !skipDates.has(toDateString(candidate))) results.push(candidate)
  }

  switch (parts.FREQ) {
    case 'DAILY':
      for (let i = 0; i < 6000 && !finished; i++)
        consider(at(startYear, startMonth, startDay + i * interval))
      break

    case 'WEEKLY': {
      const dayNames = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
      // Which weekdays (0 = Sunday) the event repeats on; defaults to the start date's weekday.
      const weekdays = (parts.BYDAY || dayNames[start.getDay()])
        .split(',')
        .map((name) => dayNames.indexOf(name.slice(-2)))
        .filter((index) => index >= 0)
        .sort((a, b) => a - b)
      const startOfFirstWeek = startDay - start.getDay()
      for (let week = 0; week < 1500 && !finished; week++) {
        for (const weekday of weekdays) {
          if (finished) break
          consider(at(startYear, startMonth, startOfFirstWeek + week * 7 * interval + weekday))
        }
      }
      break
    }

    case 'MONTHLY':
      for (let i = 0; i < 600 && !finished; i++) {
        const candidate = at(startYear, startMonth + i * interval, startDay)
        // Skip months that do not have this day (e.g. the 31st in April).
        if (candidate.getDate() === startDay) consider(candidate)
      }
      break

    case 'YEARLY':
      for (let i = 0; i < 100 && !finished; i++)
        consider(at(startYear + i * interval, startMonth, startDay))
      break

    default:
      results.push(start) // unknown rule: keep just the first occurrence
  }
  return results
}

// ---------- one event ----------

/** Turns the lines of one VEVENT into one or more ParsedEvents (more than one if it repeats or spans days). */
function buildEvents(props: EventProperties, now: Date): ParsedEvent[] {
  if (props.STATUS?.[0]?.value.toUpperCase() === 'CANCELLED') return []

  const start = props.DTSTART?.[0] && parseDateTime(props.DTSTART[0].value)
  if (!start) return [] // an event without a usable start date cannot be shown
  const end = props.DTEND?.[0] && parseDateTime(props.DTEND[0].value)

  const title = unescapeText(props.SUMMARY?.[0]?.value ?? '') || '(No title)'
  const location = unescapeText(props.LOCATION?.[0]?.value ?? '')
  const uid = props.UID?.[0]?.value || title + start.date.toISOString()
  const lengthMs = end ? end.date.getTime() - start.date.getTime() : 0

  // Find every start time: just one, or many if the event repeats.
  let starts = [start.date]
  const rule = props.RRULE?.[0]?.value
  if (rule) {
    const skipDates = new Set(
      (props.EXDATE ?? [])
        .flatMap((line) => line.value.split(','))
        .map((value) => parseDateTime(value))
        .filter((parsed) => parsed !== null)
        .map((parsed) => toDateString(parsed.date)),
    )
    // Only keep occurrences from 90 days ago to one year ahead, and at most 500.
    starts = expandRepeats(start.date, rule, skipDates, addDays(now, -90), addDays(now, 365)).slice(
      0,
      500,
    )
  }

  const events: ParsedEvent[] = []
  for (const occurrence of starts) {
    if (start.allDay) {
      // All-day: the file's end date is the day AFTER the last day, so the length in days is the difference.
      const days = Math.min(31, Math.max(1, Math.round(lengthMs / 864e5)))
      for (let i = 0; i < days; i++) {
        events.push({
          uid,
          title,
          location,
          date: toDateString(addDays(occurrence, i)),
          allDay: true,
          startTime: '',
          endTime: '',
        })
      }
    } else {
      const occurrenceEnd = new Date(occurrence.getTime() + lengthMs)
      const endsSameDay = end && toDateString(occurrenceEnd) === toDateString(occurrence)
      events.push({
        uid,
        title,
        location,
        date: toDateString(occurrence),
        allDay: false,
        startTime: toTimeString(occurrence),
        endTime: endsSameDay ? toTimeString(occurrenceEnd) : '',
      })
    }
  }
  return events
}

// ---------- the whole file ----------

/**
 * Reads the text of an .ics file and returns its events.
 * Returns an empty list if the file has no events (the caller shows an error in that case).
 */
export function parseICS(text: string, now = new Date()): ParsedEvent[] {
  // A long line in the file continues on the next line when that starts with a space or tab: join them back.
  const lines = text
    .replace(/\r\n?/g, '\n')
    .replace(/\n[ \t]/g, '')
    .split('\n')

  const events: ParsedEvent[] = []
  let current: EventProperties | null = null // the event being read, or null between events
  let insideReminder = false // reminders (VALARM) sit inside events and have their own DESCRIPTION: ignore them

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      current = {}
      insideReminder = false
      continue
    }
    if (line === 'END:VEVENT') {
      if (current) events.push(...buildEvents(current, now))
      current = null
      continue
    }
    if (!current) continue
    if (line === 'BEGIN:VALARM') {
      insideReminder = true
      continue
    }
    if (line === 'END:VALARM') {
      insideReminder = false
      continue
    }
    if (insideReminder) continue

    // A property line looks like NAME;PARAM=x:VALUE
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const [name, ...params] = line.slice(0, colon).split(';')
    ;(current[name.toUpperCase()] ??= []).push({
      params: params.join(';'),
      value: line.slice(colon + 1),
    })
  }
  return events
}
