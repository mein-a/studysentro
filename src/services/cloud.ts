import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Supabase connection. It is only active when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set
 * (see .env.example). Without them the app runs in local mode and saves only in this browser.
 * The "anon" (publishable) key is meant to be public: the database rules (Row Level Security) make sure
 * each user can only read and change their own rows.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const cloudEnabled = Boolean(url && key)
export const supabase: SupabaseClient | null = cloudEnabled ? createClient(url!, key!) : null

/** How one app collection maps to a database table. */
interface TableMap {
  table: string
  /** app field name -> column name, when it is not just camelCase -> snake_case */
  rename?: Record<string, string>
  /** text fields where an empty string is stored as NULL (ids and optional dates) */
  nullable?: string[]
  /** fields that are simply left out of the record when the column is NULL */
  optional?: string[]
}

/** Every synced collection, listed in an order where parents come before the rows that reference them. */
export const COLLECTIONS: Record<string, TableMap> = {
  subject: { table: 'subjects' },
  deck: { table: 'decks', nullable: ['subjectId'] },
  resource: { table: 'resources', nullable: ['subjectId'] },
  task: { table: 'tasks', nullable: ['subjectId', 'dueDate'] },
  event: { table: 'events', optional: ['uid'] },
  card: { table: 'cards', nullable: ['lastReviewed'] },
  quiz: { table: 'quiz_results', nullable: ['deckId'] },
  note: { table: 'notes', nullable: ['subjectId'] },
  question: { table: 'questions', nullable: ['subjectId', 'deckId', 'noteId'] },
  review: { table: 'review_events', nullable: ['deckId', 'subjectId'] },
  focusreport: { table: 'focus_reports' },
  mark: { table: 'marks', rename: { start: 'start_pos', end: 'end_pos' } },
  topicprogress: { table: 'topic_progress' },
  pet: { table: 'pets' },
  assessment: { table: 'assessments' },
  profile: { table: 'learner_profiles' },
  exam: { table: 'exams' },
  grade: { table: 'grades' },
  setting: { table: 'settings', nullable: ['examDate'] },
}

const snake = (s: string) => s.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase())
const camel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase())

/** Turns an app record into a database row. */
export function toRow(name: string, record: Record<string, unknown>): Record<string, unknown> {
  const map = COLLECTIONS[name]
  const row: Record<string, unknown> = {}
  for (const [field, value] of Object.entries(record)) {
    const column = map.rename?.[field] ?? snake(field)
    row[column] =
      value === '' && map.nullable?.includes(field) ? null : value === undefined ? null : value
  }
  return row
}

/** Turns a database row back into an app record. */
export function fromRow(name: string, row: Record<string, unknown>): Record<string, unknown> {
  const map = COLLECTIONS[name]
  const back = Object.fromEntries(
    Object.entries(map.rename ?? {}).map(([field, column]) => [column, field]),
  )
  const record: Record<string, unknown> = {}
  for (const [column, value] of Object.entries(row)) {
    const field = back[column] ?? camel(column)
    if (value === null) {
      if (map.optional?.includes(field)) continue
      record[field] = map.nullable?.includes(field) ? '' : null
    } else record[field] = value
  }
  return record
}
