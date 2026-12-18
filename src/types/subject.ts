/** A school subject (for example "Digital Logic Design") that tasks and resources belong to. */
export interface Subject {
  id: string
  userId: string // the account that owns it
  name: string
  description: string
  createdAt: string // ISO timestamp
}
