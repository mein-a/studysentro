import type { AssessmentResult } from '../types/assessment'
import { createCollection } from './store'

/** Finished starting tests (knowledge test and thinking-skills check), synced like the other data. */
export const assessmentService = createCollection<AssessmentResult>('assessment')
