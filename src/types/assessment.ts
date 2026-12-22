/** A small picture used in a puzzle: a 3x3 grid of shapes (matrix reasoning) or a block shape (rotation). */
export interface MatrixCell {
  shape: 0 | 1 | 2 // circle, square, triangle
  count: 1 | 2 | 3
  fill: 0 | 1 | 2 // outline, solid, light
}
export type Figure =
  | { kind: 'matrix'; cells: (MatrixCell | null)[] } // 9 cells, row by row; null = the missing one
  | { kind: 'cell'; cell: MatrixCell }
  | { kind: 'blocks'; cells: [number, number][] } // unit squares of a block shape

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
  figure?: Figure // a picture shown with the question
  optionFigures?: Record<string, Figure> // a picture for each option (the option text is then a label)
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

/**
 * What the person sees: the saved `kind` stays 'knowledge' | 'skills' (so the cloud table needs no change);
 * an IQ-style practice test is a 'skills' record whose groups all start with 'iq-'.
 */
export type TestKind = 'knowledge' | 'skills' | 'iq'
export const kindOf = (r: AssessmentResult): TestKind =>
  r.kind === 'skills' && r.groups.some((g) => g.id.startsWith('iq-')) ? 'iq' : r.kind
