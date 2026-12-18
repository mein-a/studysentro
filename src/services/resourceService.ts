import type { Resource } from '../types/resource'
import { createCollection } from './store'

/** Library resources (links, notes, file references): list, add, update, remove. */
export const resourceService = createCollection<Resource>('resource')
