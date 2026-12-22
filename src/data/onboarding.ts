/** The choices in the welcome setup (onboarding). Plain data, so the wording is easy to change. */
export interface Choice {
  id: string
  label: string
  hint?: string
  icon: string
}

export const ROLES: Choice[] = [
  { id: 'student', label: 'Student', hint: 'I am studying for classes or exams', icon: '🎒' },
  { id: 'teacher', label: 'Teacher or tutor', hint: 'I teach or coach other people', icon: '🧑‍🏫' },
  {
    id: 'parent',
    label: 'Parent or guardian',
    hint: 'I am setting this up for a child',
    icon: '👪',
  },
  { id: 'self', label: 'Self-learner', hint: 'I learn on my own, for work or for fun', icon: '🔭' },
  { id: 'other', label: 'Something else', icon: '✨' },
]

export const LEVELS: (Choice & { grades: string[] })[] = [
  { id: 'kinder', label: 'Kindergarten', icon: '🧸', grades: [] },
  {
    id: 'elementary',
    label: 'Elementary',
    hint: 'Grades 1 to 6',
    icon: '✏️',
    grades: ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6'],
  },
  {
    id: 'jhs',
    label: 'Junior high school',
    hint: 'Grades 7 to 10',
    icon: '📘',
    grades: ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'],
  },
  {
    id: 'shs',
    label: 'Senior high school',
    hint: 'Grades 11 and 12',
    icon: '📗',
    grades: ['Grade 11', 'Grade 12'],
  },
  {
    id: 'college',
    label: 'College or university',
    icon: '🎓',
    grades: ['1st year', '2nd year', '3rd year', '4th year', '5th year or more'],
  },
  {
    id: 'vocational',
    label: 'Vocational or technical',
    hint: 'TESDA, trade school, short courses',
    icon: '🛠️',
    grades: [],
  },
  {
    id: 'graduate',
    label: 'Graduate school',
    hint: "Master's or doctorate",
    icon: '📚',
    grades: [],
  },
  {
    id: 'working',
    label: 'Working or not in school',
    hint: 'Board exams, career, lifelong learning',
    icon: '💼',
    grades: [],
  },
]

export const GOALS: Choice[] = [
  { id: 'exams', label: 'Prepare for exams', icon: '📝' },
  { id: 'class', label: 'Keep up with my classes', icon: '📅' },
  { id: 'remember', label: 'Remember what I study', icon: '🧠' },
  { id: 'focus', label: 'Focus and build a habit', icon: '🎯' },
  { id: 'skills', label: 'Learn a new skill', icon: '🌱' },
  { id: 'teach', label: 'Make study material for others', icon: '📣' },
]

/** Starter subjects to tap, by level. The person can also type their own. */
export const SUBJECT_IDEAS: Record<string, string[]> = {
  young: ['Math', 'English', 'Science', 'Filipino', 'Araling Panlipunan', 'Reading'],
  school: ['Mathematics', 'English', 'Science', 'Filipino', 'Social Studies', 'Computer'],
  higher: ['Mathematics', 'Programming', 'Biology', 'Chemistry', 'Physics', 'History'],
  other: ['Mathematics', 'English', 'Programming', 'Science', 'Business', 'History'],
}
export const ideasFor = (level: string): string[] =>
  level === 'kinder' || level === 'elementary'
    ? SUBJECT_IDEAS.young
    : level === 'jhs' || level === 'shs'
      ? SUBJECT_IDEAS.school
      : level === 'college' || level === 'graduate'
        ? SUBJECT_IDEAS.higher
        : SUBJECT_IDEAS.other
