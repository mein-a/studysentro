export type Priority = 'low' | 'medium' | 'high'

/** A study task shown in the Study Planner and on the Dashboard. */
export interface Task {
  id: string
  userId: string
  subjectId: string // empty string when the task has no subject
  title: string
  description: string
  dueDate: string // YYYY-MM-DD
  priority: Priority
  status: 'pending' | 'completed'
}
