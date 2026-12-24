import { APP_VERSION } from '../data/logbook'

const key = (userId: string) => `ss.logbookSeen.${userId}`

/** True when the newest Log book version has not been opened yet by this person. */
export function hasNewLogbook(userId: string): boolean {
  try {
    return localStorage.getItem(key(userId)) !== APP_VERSION
  } catch {
    return false
  }
}

/** Remembers that the person has opened the Log book for the current version. */
export function markLogbookSeen(userId: string) {
  try {
    localStorage.setItem(key(userId), APP_VERSION)
    window.dispatchEvent(new Event('ss-logbook-seen'))
  } catch {
    /* private mode: the dot simply stays */
  }
}
