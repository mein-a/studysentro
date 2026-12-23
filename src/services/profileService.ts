import type { LearnerProfile } from '../types/profile'
import { createCollection } from './store'
import { subjectService } from './subjectService'

const profiles = createCollection<LearnerProfile>('profile')

/** The learner profile (one per account), synced like the other data. */
export const profileService = {
  /** This account's profile, or undefined if the welcome setup has not been done yet. */
  get: (userId: string): LearnerProfile | undefined => profiles.list(userId)[0],

  /** Saves the answers: updates the existing profile, or creates it the first time. */
  save(userId: string, data: Omit<LearnerProfile, 'id' | 'userId'>): LearnerProfile {
    const old = profiles.list(userId)[0]
    if (old) {
      profiles.update(userId, old.id, data)
      return { ...old, ...data }
    }
    return profiles.add(userId, data)
  },
}

/**
 * The welcome-setup answers wait here (in this browser tab only) while the starting test runs. They are saved to the
 * account only when the test is finished, so quitting halfway saves nothing and the setup starts again.
 */
const PENDING_KEY = 'ss.pendingSetup'
export interface PendingSetup {
  role: string
  level: string
  grade: string
  goals: string[]
  subjects: string[]
}
export const pendingSetup = {
  save(data: PendingSetup): void {
    try {
      sessionStorage.setItem(PENDING_KEY, JSON.stringify(data))
    } catch {
      /* ignore */
    }
  },
  clear(): void {
    try {
      sessionStorage.removeItem(PENDING_KEY)
    } catch {
      /* ignore */
    }
  },
  get(): PendingSetup | null {
    try {
      return JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? 'null')
    } catch {
      return null
    }
  },
  /** Saves the waiting answers and creates the chosen subjects. Called when the starting test is finished. */
  commit(userId: string): void {
    const data = pendingSetup.get()
    if (!data) return
    profileService.save(userId, {
      role: data.role,
      level: data.level,
      grade: data.grade,
      goals: data.goals,
      skipped: false,
      completedAt: new Date().toISOString(),
    })
    const have = new Set(subjectService.list(userId).map((s) => s.name.toLowerCase()))
    data.subjects
      .filter((n) => !have.has(n.toLowerCase()))
      .forEach((name) => subjectService.add(userId, { name, description: '' }))
    pendingSetup.clear()
  },
}
