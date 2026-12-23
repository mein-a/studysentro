import { cloudEnabled, supabase } from './cloud'
import type { Found } from '../utils/classUpdates'
import type { QuestionDraft } from '../utils/ruleQuestions'

/**
 * Client for the "study-ai" Edge Function (Claude runs there; the Anthropic key never reaches the browser).
 * Every call can fail (not signed in to the cloud, key not set up, daily limit, no internet). Callers
 * catch the error and fall back to the rule-based tools, so importing always keeps working.
 */

/** Where AI work is done. */
export type AiSource = 'auto' | 'off'
const SOURCE_KEY = 'ss.aiSource'

export const getAiSource = (): AiSource => {
  try {
    const v = localStorage.getItem(SOURCE_KEY)
    if (v === 'off') return v
  } catch {
    /* ignore */
  }
  return 'auto'
}
export const setAiSource = (v: AiSource) => {
  try {
    localStorage.setItem(SOURCE_KEY, v)
  } catch {
    /* ignore */
  }
}

/**
 * Which AI will be used right now: 'cloud' (Gemini through the Edge Function) or null (no AI: the
 * rule-based tools are used). It is null when the cloud connection is not set up or AI is switched off.
 */
export function activeProvider(): 'cloud' | null {
  if (getAiSource() === 'off') return null
  return cloudEnabled ? 'cloud' : null
}

/** True when AI generation can be tried. */
export const aiAvailable = () => activeProvider() !== null

/** A short name of the AI in use, for labels. */
export const providerLabel = () => (activeProvider() === 'cloud' ? 'cloud AI' : 'rule-based tools')

/** Turns an AI error into a short sentence a student can read. */
export function friendlyAiError(message: string): string {
  return /limit|quota|429/i.test(message)
    ? "today's free AI limit is used up, so the rule-based tools wrote the rest (the AI works again tomorrow)"
    : message
}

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

/** Reads a message from a teacher or class and returns the exams, scores and due dates in it. */
export async function aiExtract(text: string, subjects: string[], today: string): Promise<Found[]> {
  const out = await call<{ items: Omit<Found, 'snippet'>[] }>({
    task: 'extract',
    text,
    subjects,
    today,
  })
  return out.items.map((i) => ({ ...i, topics: i.topics ?? [], snippet: '' }))
}
