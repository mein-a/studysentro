import type { LearnerProfile } from '../types/profile'
import { createCollection } from './store'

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
