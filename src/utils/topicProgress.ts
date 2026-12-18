/**
 * Topic progress for the Duolingo-style path. For each material (docKey such as "note:abc") we keep which
 * topics the student has finished and the XP earned. Stored as a synced collection: local copy first,
 * then Supabase when connected.
 */
import { createCollection } from '../services/store'
import { topKeywords } from './noteTools'

export interface DocProgress {
  /** Titles of finished topics (titles, not positions, so editing other topics does not shift progress). */
  done: string[]
  xp: number
}

/** XP for finishing a topic, plus a bonus when the teach-back covers most key terms. */
export const XP_TOPIC = 10
export const XP_TEACH_BONUS = 5

export interface ProgressRecord extends DocProgress {
  id: string
  userId: string
  docKey: string
  updatedAt: string
}

/** One record per material, kept in a synced collection (local copy + Supabase when connected). */
const store = createCollection<ProgressRecord>('topicprogress')

const find = (userId: string, docKey: string) => store.list(userId).find((r) => r.docKey === docKey)

export function getProgress(userId: string, docKey: string): DocProgress {
  const r = find(userId, docKey)
  return r ? { done: r.done, xp: r.xp } : { done: [], xp: 0 }
}

/** Marks a topic finished (once) and adds XP. Returns the new progress and the XP actually gained. */
export function completeTopic(
  userId: string,
  docKey: string,
  title: string,
  bonus = 0,
): { progress: DocProgress; gained: number } {
  const cur = find(userId, docKey)
  const before: DocProgress = cur ?? { done: [], xp: 0 }
  if (before.done.includes(title))
    return { progress: { done: before.done, xp: before.xp }, gained: 0 }
  const gained = XP_TOPIC + bonus
  const progress = { done: [...before.done, title], xp: before.xp + gained }
  const stamp = { ...progress, updatedAt: new Date().toISOString() }
  try {
    if (cur) store.update(userId, cur.id, stamp)
    else store.add(userId, { docKey, ...stamp })
  } catch {
    /* storage full or blocked: progress just is not kept */
  }
  return { progress, gained }
}

/** Total XP over all materials (for the dashboard). */
export const totalXp = (userId: string) => store.list(userId).reduce((sum, r) => sum + r.xp, 0)

/** Starts a material over. */
export function resetProgress(userId: string, docKey: string) {
  const r = find(userId, docKey)
  if (r) store.remove(userId, r.id)
}

/**
 * Rule-based teach-back check: which key terms of the topic does the student's own explanation use?
 * (Not AI: it only compares words, so a correct explanation in different words can score low.)
 */
export function teachBackCheck(topicText: string, explanation: string) {
  const terms = topKeywords(topicText, 6)
  const said = explanation.toLowerCase()
  const covered = terms.filter((t) => said.includes(t.slice(0, Math.max(4, t.length - 2))))
  return { terms, covered, missed: terms.filter((t) => !covered.includes(t)) }
}
