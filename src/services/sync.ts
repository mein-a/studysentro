import { COLLECTIONS, cloudEnabled, fromRow, supabase, toRow } from './cloud'
import { onCollectionChange, read, write, type Change } from './store'

/**
 * Keeps the local copy (localStorage) and the Supabase database in step.
 *
 *  - Every change made in the app is added to an "outbox" and sent to Supabase in order. If the device is
 *    offline the outbox keeps the changes and sends them later (when the connection returns or on "Sync now").
 *  - After login, `pull` reads all of the user's rows from Supabase into the local copy.
 * The pages never wait for the network: they read and write the local copy, as before.
 */

/** What the sync indicator shows. */
export interface SyncStatus {
  enabled: boolean
  state: 'off' | 'idle' | 'syncing' | 'error'
  pending: number // changes waiting to be sent
  lastSync: string // ISO time of the last successful sync, or ''
  error: string
}

let status: SyncStatus = {
  enabled: cloudEnabled,
  state: cloudEnabled ? 'idle' : 'off',
  pending: 0,
  lastSync: '',
  error: '',
}
const listeners = new Set<() => void>()
const setStatus = (change: Partial<SyncStatus>) => {
  status = { ...status, ...change }
  listeners.forEach((l) => l())
}

/** For useSyncExternalStore: subscribe to status changes. */
export const subscribeSync = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
/** For useSyncExternalStore: the current status (a new object whenever something changes). */
export const getSyncStatus = () => status

/** One waiting change. */
type Op =
  | { name: string; type: 'upsert'; record: Record<string, unknown> }
  | { name: string; type: 'delete'; id: string }

const outboxKey = (userId: string) => `ss.outbox.${userId}`
const readOutbox = (userId: string) => read<Op[]>(outboxKey(userId), [])

let flushing = false

/** Sends the waiting changes, oldest first. Stops at the first network problem and keeps the rest. */
export async function flush(userId: string): Promise<void> {
  if (!supabase || flushing) return
  flushing = true
  try {
    let queue = readOutbox(userId)
    setStatus({ state: queue.length ? 'syncing' : 'idle', pending: queue.length })
    while (queue.length) {
      const op = queue[0]
      const table = COLLECTIONS[op.name].table
      const { error } =
        op.type === 'upsert'
          ? await supabase.from(table).upsert(toRow(op.name, op.record))
          : await supabase.from(table).delete().eq('id', op.id)
      if (error) {
        // A network or login problem: keep the change and try again later. A data problem (a rule the row
        // breaks) would block the queue forever, so that change is dropped and reported.
        const permanent = /^(23|22|42)/.test(error.code ?? '') && error.code !== '42501'
        if (!permanent) {
          setStatus({ state: 'error', pending: queue.length, error: error.message })
          return
        }
        setStatus({ error: `A change to ${op.name} was rejected: ${error.message}` })
      }
      queue = queue.slice(1)
      write(outboxKey(userId), queue)
      setStatus({ pending: queue.length })
    }
    setStatus({ state: 'idle', lastSync: new Date().toISOString(), pending: 0 })
  } catch (e) {
    // fetch() fails with an exception when offline.
    setStatus({ state: 'error', error: (e as Error).message || 'Could not reach the server.' })
  } finally {
    flushing = false
  }
}

/** Adds a change to the outbox and tries to send it. */
function enqueue(change: Change) {
  if (!cloudEnabled || !COLLECTIONS[change.name]) return
  const op: Op =
    change.type === 'upsert'
      ? { name: change.name, type: 'upsert', record: change.record as Record<string, unknown> }
      : { name: change.name, type: 'delete', id: change.id }
  const queue = readOutbox(change.userId)
  // A newer change to the same record replaces the older waiting one, so the outbox stays small.
  const id = op.type === 'upsert' ? (op.record.id as string) : op.id
  const trimmed = queue.filter(
    (o) =>
      !(
        o.name === op.name &&
        (o.type === 'upsert' ? (o.record.id as string) : o.id) === id &&
        o.type === op.type
      ),
  )
  write(outboxKey(change.userId), [...trimmed, op])
  setStatus({ pending: trimmed.length + 1 })
  void flush(change.userId)
}

if (cloudEnabled) {
  onCollectionChange(enqueue)
  // Try again when the connection returns.
  addEventListener('online', () => {
    const id = currentUser()
    if (id) void flush(id)
  })
}

/** The id of the user whose data is cached (set by the cloud login). */
const currentUser = () => read<{ id: string } | null>('ss.cloudUser', null)?.id ?? null

/**
 * Reads everything the user has in Supabase into the local copy. Unsent local changes are sent first;
 * if some can't be sent (offline), the local copy is kept as it is so nothing is lost.
 */
export async function pull(userId: string): Promise<void> {
  if (!supabase) return
  await flush(userId)
  if (readOutbox(userId).length) return
  setStatus({ state: 'syncing' })
  try {
    for (const [name, map] of Object.entries(COLLECTIONS)) {
      const records: Record<string, unknown>[] = []
      // The database returns at most 1000 rows per request, so read in pages.
      for (let from = 0; ; from += 1000) {
        const { data, error } = await supabase
          .from(map.table)
          .select('*')
          .range(from, from + 999)
        if (error) throw new Error(error.message)
        records.push(...data.map((row) => ({ ...fromRow(name, row), userId })))
        if (data.length < 1000) break
      }
      write(`ss.${name}.${userId}`, records)
    }
    setStatus({ state: 'idle', lastSync: new Date().toISOString(), error: '' })
  } catch (e) {
    setStatus({ state: 'error', error: (e as Error).message })
    throw e
  }
}

/** Removes this user's local copy (used on logout so a shared computer keeps no study data). */
export function clearLocalCopy(userId: string): void {
  for (const name of Object.keys(COLLECTIONS)) localStorage.removeItem(`ss.${name}.${userId}`)
  localStorage.removeItem(outboxKey(userId))
}
