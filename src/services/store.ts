/**
 * Local storage layer.
 *
 * Everything is saved in this browser's localStorage, which acts as a fast local copy. When Supabase is
 * connected (see services/cloud.ts) every change is also sent to the database by services/sync.ts, and
 * the database is read back into this local copy after login.
 */

/** Makes a new unique id for a record. */
export const uid = (): string => crypto.randomUUID()

/** Reads and parses a saved value. Returns `fallback` if nothing is saved or the data is unreadable. */
export function read<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key)
    return saved ? (JSON.parse(saved) as T) : fallback
  } catch {
    return fallback
  }
}

/** Saves a value. Throws a readable error if the browser refuses (storage full or blocked). */
export function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    throw new Error('Could not save. Browser storage may be full or blocked.')
  }
}

/** A change made to a collection (reported to the cloud sync layer, when Supabase is connected). */
export type Change =
  | { name: string; userId: string; type: 'upsert'; record: { id: string } }
  | { name: string; userId: string; type: 'delete'; id: string }

let changeListener: ((change: Change) => void) | null = null

/** Registers the function that is told about every change (used by services/sync.ts). */
export const onCollectionChange = (listener: (change: Change) => void): void => {
  changeListener = listener
}

/**
 * Creates list/add/update/remove functions for one kind of record.
 * Each user's records are kept under their own key, so accounts never see each other's data.
 *
 * Example: `const taskService = createCollection<Task>('task')`
 */
export function createCollection<T extends { id: string; userId: string }>(name: string) {
  const keyFor = (userId: string) => `ss.${name}.${userId}`

  /** All of one user's records. */
  const list = (userId: string): T[] => read<T[]>(keyFor(userId), [])

  return {
    list,

    /** Creates a record with a new id and returns it. */
    add(userId: string, data: Omit<T, 'id' | 'userId'>): T {
      const record = { ...data, id: uid(), userId } as T
      write(keyFor(userId), [...list(userId), record])
      changeListener?.({ name, userId, type: 'upsert', record })
      return record
    },

    /** Changes some fields of one record. */
    update(userId: string, id: string, changes: Partial<T>): void {
      const updated = list(userId).map((r) => (r.id === id ? { ...r, ...changes } : r))
      write(keyFor(userId), updated)
      const record = updated.find((r) => r.id === id)
      if (record) changeListener?.({ name, userId, type: 'upsert', record })
    },

    /** Deletes one record. */
    remove(userId: string, id: string): void {
      write(
        keyFor(userId),
        list(userId).filter((r) => r.id !== id),
      )
      changeListener?.({ name, userId, type: 'delete', id })
    },

    /** Replaces all of a user's records at once (used by bulk operations). */
    replaceAll(userId: string, records: T[]): void {
      const before = list(userId)
      write(keyFor(userId), records)
      // Tell the cloud about every record that is new or changed, and every record that disappeared.
      const kept = new Set(records.map((r) => r.id))
      before
        .filter((r) => !kept.has(r.id))
        .forEach((r) => changeListener?.({ name, userId, type: 'delete', id: r.id }))
      const old = new Map(before.map((r) => [r.id, JSON.stringify(r)]))
      records
        .filter((r) => old.get(r.id) !== JSON.stringify(r))
        .forEach((record) => changeListener?.({ name, userId, type: 'upsert', record }))
    },
  }
}
