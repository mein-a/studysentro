import type { ActiveFocus, FocusReport, Mark } from '../types/focus'
import { createCollection, read, write } from './store'

/** Storage key of a user's running session. */
const activeKey = (userId: string) => `ss.focus.active.${userId}`

/** Finished sessions and the highlights/annotations made while reading. */
export const focusReportService = createCollection<FocusReport>('focusreport')
export const markService = createCollection<Mark>('mark')

/** The running focus session (there is at most one per user). */
export const focusService = {
  /** The running session, or null when there is none. */
  active: (userId: string): ActiveFocus | null => read<ActiveFocus | null>(activeKey(userId), null),

  /** Saves the running session (called on start and after every change). */
  save: (session: ActiveFocus): void => write(activeKey(session.userId), session),

  /** Ends the running session (the workspace unlocks). */
  clear: (userId: string): void => {
    try {
      localStorage.removeItem(activeKey(userId))
    } catch {
      /* ignore */
    }
  },
}
