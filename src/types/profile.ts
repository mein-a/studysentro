/** Who the person is and what they study. Filled in by the welcome setup (onboarding) and editable in Settings. */
export interface LearnerProfile {
  id: string
  userId: string
  role: string // 'student' | 'teacher' | 'parent' | 'self' | 'other'
  level: string // 'kinder' | 'elementary' | 'jhs' | 'shs' | 'college' | 'vocational' | 'graduate' | 'working'
  grade: string // 'Grade 5', 'Year 2', or '' when the level has no grades
  goals: string[] // ids from data/onboarding.ts GOALS
  skipped: boolean // true when the person chose "Skip for now" (nothing was answered)
  completedAt: string // ISO timestamp
}
