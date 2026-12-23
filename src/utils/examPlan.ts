import { isoDate } from './classUpdates'

/** One day of an exam study plan. */
export interface PlanDay {
  date: string // YYYY-MM-DD
  title: string // short, becomes the task title
  description: string // what to do and why
  priority: 'low' | 'medium' | 'high'
}

export interface ExamPlan {
  daysLeft: number
  days: PlanDay[]
  advice: string[] // the best methods for the time that is left
}

export interface PlanInput {
  subject: string
  examTitle: string
  examDate: string // YYYY-MM-DD
  topics: string[] // from the announcement; may be empty
  weakTopics: string[] // topics of this subject with low scores
  cardCount: number // flashcards in the subject
  questionCount: number // quiz questions in the subject
  weakestHabit?: string // the plain-language advice of the lowest habit in the check-up
  today?: Date
}

const DAY = 86_400_000
const at = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/**
 * Builds a study plan from today to the day before the exam. The plan follows four stages that research
 * on learning supports: first learn and organise the material, then test yourself (retrieval practice),
 * then mixed timed practice, and finally a light review the day before. Days far from the exam get one
 * short check-in a week instead of a task every day.
 */
export function buildExamPlan(input: PlanInput): ExamPlan {
  const today = input.today ?? new Date()
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const [y, m, d] = input.examDate.split('-').map(Number)
  const exam = new Date(y, m - 1, d)
  const daysLeft = Math.round((exam.getTime() - start.getTime()) / DAY)
  const days: PlanDay[] = []
  if (daysLeft < 1) return { daysLeft, days, advice: [] }

  const subject = input.subject || 'this subject'
  const topics = input.topics.length ? input.topics : input.weakTopics
  let topicNo = 0
  const nextTopic = () => (topics.length ? topics[topicNo++ % topics.length] : '')

  for (let r = daysLeft; r >= 1; r--) {
    const date = isoDate(at(start, daysLeft - r))
    // Far from the exam: one check-in a week keeps the memory warm without overloading the calendar.
    if (r > 14 && r % 7 !== 0 && r !== daysLeft) continue
    if (r >= 8) {
      const t = nextTopic()
      days.push({
        date,
        title: `${subject}: learn${t ? ` ${t}` : ' and organise'}`,
        description: `Read or watch the material${t ? ` on ${t}` : ''}, then turn it into flashcards and a short note. Review any flashcards that are due.`,
        priority: 'low',
      })
    } else if (r >= 4) {
      const t = nextTopic()
      days.push({
        date,
        title: `${subject}: quiz yourself${t ? ` on ${t}` : ''}`,
        description: `Take a quiz without looking at your notes${t ? `, focusing on ${t}` : ''}. Then explain the hardest topic out loud in Teach-Back and fix what you missed.`,
        priority: 'medium',
      })
    } else if (r >= 2) {
      days.push({
        date,
        title: `${subject}: mixed timed practice`,
        description:
          'Take a mixed quiz of the whole subject in a timed full-screen session, as in the real exam. Review every mistake afterwards.',
        priority: 'high',
      })
    } else {
      days.push({
        date,
        title: `${subject}: light review before the ${input.examTitle.toLowerCase()}`,
        description: `Go over your weakest topics${input.weakTopics.length ? ` (${input.weakTopics.slice(0, 3).join(', ')})` : ''} and the flashcards that are due. Stop early and sleep well.`,
        priority: 'high',
      })
    }
  }

  // The best methods for how much time is left, and what the person has to work with.
  const advice: string[] = []
  if (daysLeft >= 8)
    advice.push(
      `You have ${daysLeft} days: spread your study over many short sessions. Spaced sessions beat one long cram, so keep each one under an hour.`,
    )
  else if (daysLeft >= 4)
    advice.push(
      `You have ${daysLeft} days: move from reading to testing yourself. Quizzing from memory teaches more than re-reading.`,
    )
  else
    advice.push(
      `Only ${daysLeft} day${daysLeft === 1 ? '' : 's'} left: skip new material. Practise mixed questions under time and review your mistakes.`,
    )
  if (input.cardCount < 10)
    advice.push(
      `Make flashcards first: ${subject} has only ${input.cardCount} card${input.cardCount === 1 ? '' : 's'}. Import your notes or slides in Study Session and the app writes cards and quiz questions for you.`,
    )
  else if (input.questionCount < 10)
    advice.push(
      'Import your notes or slides to get proper quiz questions, so you can test yourself before the exam.',
    )
  if (input.weakTopics.length)
    advice.push(`Spend extra time on your weak topics: ${input.weakTopics.slice(0, 4).join(', ')}.`)
  if (input.weakestHabit) advice.push(input.weakestHabit)
  advice.push(
    'Do your practice quizzes in exam mode (full screen), so you get used to exam conditions and see how focused you are.',
  )
  return { daysLeft, days, advice }
}
