import { cloudEnabled, supabase } from './cloud'
import type { QuestionDraft } from '../utils/ruleQuestions'

/**
 * Client for the "study-ai" Edge Function (Claude runs there; the Anthropic key never reaches the browser).
 * Every call can fail (not signed in to the cloud, key not set up, daily limit, no internet). Callers
 * catch the error and fall back to the rule-based tools, so importing always keeps working.
 */

/** True when AI generation can be tried (the app is connected to Supabase). */
export const aiAvailable = cloudEnabled

/** Calls one task of the function and returns its JSON reply. */
async function call<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('AI needs the cloud connection (see .env.example).')
  const { data, error } = await supabase.functions.invoke('study-ai', { body })
  if (error) {
    // The function replies with { error: "…" } and a non-2xx status; show that message when we can.
    let message = error.message
    try {
      const detail = await (error as { context?: Response }).context?.json()
      if (detail?.error) message = detail.error
    } catch {
      /* keep the default message */
    }
    throw new Error(message)
  }
  if (data?.error) throw new Error(data.error)
  return data as T
}

export interface AiCard {
  topic: string
  front: string
  back: string
}

/** Multiple-choice questions written from the text. */
export async function aiQuestions(
  title: string,
  text: string,
  count = 12,
): Promise<QuestionDraft[]> {
  const out = await call<{ questions: Omit<QuestionDraft, 'origin'>[] }>({
    task: 'quiz',
    title,
    text,
    count,
  })
  return out.questions.map((q) => ({ ...q, origin: 'ai' as const }))
}

/** Flashcards written from the text. */
export async function aiCards(title: string, text: string, count = 16): Promise<AiCard[]> {
  return (await call<{ cards: AiCard[] }>({ task: 'cards', title, text, count })).cards
}

/** Structured notes (headings, bullets, tables and diagrams) as StudySentro note markdown. */
export async function aiNotes(title: string, text: string): Promise<string> {
  return (await call<{ markdown: string }>({ task: 'notes', title, text })).markdown
}

export interface AiGrade {
  score: number
  covered: string[]
  missing: string[]
  wrong: string[]
  feedback: string
}

/** Grades a teach-back explanation against the topic text. */
export async function aiGrade(title: string, text: string, answer: string): Promise<AiGrade> {
  return call<AiGrade>({ task: 'grade', title, text, answer })
}
