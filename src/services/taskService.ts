import type { Task } from '../types/task'
import { createCollection } from './store'

/** Study tasks: list, add, update, remove (see createCollection). */
export const taskService = createCollection<Task>('task')
