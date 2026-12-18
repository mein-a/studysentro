import type { CalendarEvent } from '../types/event'
import type { ParsedEvent } from '../utils/ics'
import { createCollection, uid } from './store'

const events = createCollection<CalendarEvent>('event')

/** The text used to recognise an event that was already imported. */
const importKey = (e: { uid?: string; date: string; startTime: string }) =>
  `${e.uid}|${e.date}|${e.startTime}`

/** Calendar events: list/update/remove, plus adding by hand and importing from an .ics file. */
export const eventService = {
  ...events,

  /** Adds an event the user typed in. */
  add(userId: string, data: Omit<CalendarEvent, 'id' | 'userId' | 'source'>): CalendarEvent {
    return events.add(userId, { ...data, source: 'manual' })
  },

  /**
   * Adds events read from an .ics file. Events that were imported before are skipped,
   * so importing the same file twice does not create duplicates.
   * Returns how many were added and how many were skipped.
   */
  addMany(userId: string, items: ParsedEvent[]) {
    const existing = events.list(userId)
    const alreadyHave = new Set(existing.map(importKey))
    const fresh: CalendarEvent[] = []
    let skipped = 0

    for (const item of items) {
      const key = importKey(item)
      if (alreadyHave.has(key)) {
        skipped++
        continue
      }
      alreadyHave.add(key)
      fresh.push({ ...item, id: uid(), userId, source: 'imported' })
    }

    events.replaceAll(userId, [...existing, ...fresh])
    return { added: fresh.length, skipped }
  },

  /** Deletes every imported event but keeps the ones the user added by hand. */
  removeImported(userId: string): void {
    events.replaceAll(
      userId,
      events.list(userId).filter((e) => e.source !== 'imported'),
    )
  },
}
