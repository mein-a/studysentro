/** A calendar event, either typed in by the user or imported from an .ics file. */
export interface CalendarEvent {
  id: string
  userId: string
  title: string
  date: string // YYYY-MM-DD (one entry per day for multi-day events)
  allDay: boolean
  startTime: string // HH:MM, empty for all-day events
  endTime: string // HH:MM, may be empty
  location: string
  source: 'manual' | 'imported'
  uid?: string // the id from the .ics file, used to avoid importing duplicates
}
