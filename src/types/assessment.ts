/** One question in a starting test (from your subjects, or a thinking-skills puzzle). */
export interface TestItem {
  id: string
  groupId: string // the subject id, or the skill area id
  group: string // the subject or skill area name
  topic: string // the topic inside the subject ('' for skills)
  prompt: string
  options: string[] // four choices
  answer: string // the right choice
  explanation: string
  show?: string // memory puzzles: text shown briefly before the question
  showSeconds?: number
}

export interface GroupScore {
  id: string
  name: string
  correct: number
  total: number
}

/** A finished starting test. The first knowledge test is the baseline later ones are compared with. */
export interface AssessmentResult {
  id: string
  userId: string
  kind: 'knowledge' | 'skills'
  takenAt: string // ISO timestamp
  total: number
  correct: number
  seconds: number
  baseline: boolean
  groups: GroupScore[] // per subject (knowledge) or per skill area (skills)
  topics: { groupId: string; name: string; topic: string; correct: number; total: number }[]
  missed: { prompt: string; yours: string; answer: string; explanation: string }[]
}
