/**
 * Decides whether a document looks like study material.
 *
 * This is a set of simple rules (it counts study-related words, definitions and headings, and looks
 * for signs of receipts, CVs, letters and so on). It is NOT AI, so it can be wrong either way;
 * the import screen lets the student correct the text and override a rejection.
 */

/** The result of the check. */
export interface Verdict {
  ok: boolean
  score: number // higher = more like study material
  reasons: string[] // short explanations shown to the student
}

/** Words that appear a lot in lessons, textbooks and class notes. */
const STUDY_TERMS = [
  'definition',
  'define',
  'defined',
  'concept',
  'theory',
  'principle',
  'law',
  'formula',
  'equation',
  'example',
  'chapter',
  'lesson',
  'unit',
  'topic',
  'objective',
  'summary',
  'review',
  'process',
  'function',
  'method',
  'system',
  'cause',
  'effect',
  'because',
  'therefore',
  'however',
  'structure',
  'types',
  'type',
  'characteristics',
  'properties',
  'advantages',
  'disadvantages',
  'difference',
  'compare',
  'analysis',
  'hypothesis',
  'experiment',
  'result',
  'data',
  'algorithm',
  'variable',
  'cell',
  'energy',
  'history',
  'century',
  'government',
  'economy',
  'theorem',
  'proof',
  'solve',
  'calculate',
  'value',
  'model',
  'network',
  'logic',
  'binary',
  'circuit',
  'organism',
  'reaction',
  'molecule',
  'force',
  'society',
  'culture',
  'policy',
  'research',
  'study',
  'learn',
  'student',
  'important',
  'known',
  'called',
  'refers',
  'consists',
  'includes',
  'used',
  'allows',
  'between',
]

/** Phrases typical of non-study documents, grouped by what they suggest. */
const NOT_STUDY: { label: string; words: string[] }[] = [
  {
    label: 'a receipt or invoice',
    words: [
      'invoice',
      'receipt',
      'subtotal',
      'amount due',
      'total due',
      'balance due',
      'bill to',
      'qty',
      'unit price',
      'order number',
      'tracking number',
      'payment method',
      'vat',
      'change due',
    ],
  },
  {
    label: 'a CV or resume',
    words: [
      'curriculum vitae',
      'work experience',
      'references available',
      'objective statement',
      'employment history',
      'career objective',
    ],
  },
  {
    label: 'a letter or contract',
    words: [
      'dear sir',
      'dear madam',
      'yours sincerely',
      'yours faithfully',
      'hereby',
      'party of the first part',
      'terms and conditions',
      'privacy policy',
      'lease agreement',
      'whereas',
    ],
  },
  {
    label: 'a ticket, menu or advert',
    words: [
      'boarding pass',
      'check-in',
      'itinerary',
      'add to cart',
      'unsubscribe',
      'limited time offer',
      'buy now',
      'appetizer',
      'special offer',
    ],
  },
]

/** Smallest number of words a document needs. */
const MIN_WORDS = 40

/** Counts how many of the given terms occur in the (lower-case) text as whole words/phrases. */
const countHits = (lower: string, terms: string[]): string[] =>
  terms.filter((t) =>
    new RegExp(`(^|[^a-z])${t.replace(/[-\s]/g, '[-\\s]')}([^a-z]|$)`).test(lower),
  )

/**
 * Checks the text. `ocrConfidence` (0-100) is passed for scanned/photographed documents so that
 * unreadable photos are rejected with a helpful message.
 */
export function checkLearningMaterial(text: string, ocrConfidence?: number): Verdict {
  const reasons: string[] = []
  const lower = text.toLowerCase()
  const tokens = lower.match(/[^\s]+/g) ?? []

  if (tokens.length < MIN_WORDS)
    return {
      ok: false,
      score: 0,
      reasons: [
        `Only ${tokens.length} words were found; at least ${MIN_WORDS} are needed to make study material.`,
      ],
    }

  // Is it readable text? (Bad photos produce mostly nonsense.)
  const plausible = tokens.filter(
    (t) => /^[a-z][a-z'-]{1,}[.,;:!?)]*$/.test(t) && /[aeiouy]/.test(t),
  ).length
  if (plausible / tokens.length < 0.55 || (ocrConfidence !== undefined && ocrConfidence < 35))
    return {
      ok: false,
      score: 0,
      reasons: [
        'The text could not be read clearly. Try a sharper, well-lit photo, or type the text in the box.',
      ],
    }

  // Mostly numbers and symbols (price lists, spreadsheets, forms)?
  const symbols = (text.match(/[0-9$€£%#@]/g) ?? []).length
  const numberHeavy = symbols / text.replace(/\s/g, '').length > 0.3

  const studyHits = countHits(lower, STUDY_TERMS)
  const sentences = text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/)
  const lines = text.split('\n').map((l) => l.replace(/^[\s•*\-–\d.)]+/, '').trim())
  const definitions =
    lines.filter(
      (l) => /^.{2,60}?\s*(?:::|:|\s[-–—]\s|\s=\s)\s*.{8,}$/.test(l) && l.split(' ').length < 30,
    ).length +
    sentences.filter(
      (s) =>
        /\b(is|are|refers to|means|is defined as|is called|consists of)\b/i.test(s) &&
        s.split(' ').length > 6,
    ).length
  const headings = lines.filter(
    (l) => l.length > 2 && l.length <= 50 && !/[.!?]$/.test(l) && /^[A-Z0-9]/.test(l),
  ).length
  const questions = lines.filter((l) => l.endsWith('?')).length

  let score =
    Math.min(studyHits.length, 10) +
    Math.min(definitions, 6) * 1.5 +
    Math.min(headings, 4) * 0.5 +
    Math.min(questions, 3)

  const bad = NOT_STUDY.map((group) => ({
    label: group.label,
    hits: countHits(lower, group.words),
  })).filter((g) => g.hits.length > 0)
  const worst = bad.sort((a, b) => b.hits.length - a.hits.length)[0]
  if (worst) score -= worst.hits.length * 4
  if (numberHeavy) score -= 5

  const ok = score >= 6
  if (!ok) {
    if (worst && worst.hits.length >= 2)
      reasons.push(`It looks like ${worst.label} (found: ${worst.hits.slice(0, 3).join(', ')}).`)
    if (numberHeavy) reasons.push('It is mostly numbers and symbols rather than sentences.')
    if (studyHits.length < 3)
      reasons.push(
        'It has few of the words found in lessons or class notes (definitions, examples, concepts, processes…).',
      )
    if (definitions === 0)
      reasons.push('No definitions or explanations ("X is…", "Term: meaning") were found.')
  }
  return { ok, score: Math.round(score * 10) / 10, reasons }
}
