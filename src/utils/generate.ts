import { extractTermPairs, pickKeySentences, splitSentences, topKeywords } from './noteTools'

/** A flashcard made from a document. */
export interface GeneratedCard {
  front: string
  back: string
  /** how it was made: from a "Term: definition" line, a "X is ..." sentence, or a fill-in-the-blank */
  kind: 'term' | 'definition' | 'blank'
  /** for 'term' and 'definition' cards: the term and its meaning on their own (used to write quiz questions) */
  term?: string
  definition?: string
}

/** Escapes text for use inside a regular expression. */
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Makes up to `max` flashcards from text, with three rule-based methods (no AI):
 *  1. "Term: definition" / "Term - definition" lines become term -> definition cards.
 *  2. Sentences like "X is/are/means ..." become "What is X?" cards.
 *  3. Remaining key sentences become fill-in-the-blank cards (the answer is the sentence's key word).
 * Because the fill-in-the-blank answers are single words, they also make good quiz questions.
 */
export function makeFlashcardSet(text: string, max = 24): GeneratedCard[] {
  const cards: GeneratedCard[] = []
  const used = new Set<string>() // lower-case fronts, so no card is made twice
  const add = (card: GeneratedCard) => {
    const key = card.front.toLowerCase()
    if (cards.length < max && !used.has(key) && card.front.length > 1 && card.back.length > 1) {
      used.add(key)
      cards.push(card)
    }
  }

  // 1. Term lines.
  for (const p of extractTermPairs(text))
    add({ front: p.front, back: p.back, kind: 'term', term: p.front, definition: p.back })

  // 2. Definition sentences.
  const defRule =
    /^(?:The |A |An )?([A-Za-z][\w\s-]{1,40}?)\s+(?:is|are|refers to|means|is defined as|is called)\s+(.{12,})$/
  for (const sentence of splitSentences(text)) {
    const m = sentence.match(defRule)
    if (m && m[1].split(' ').length <= 5 && !/^(it|this|that|there|he|she|they|which)$/i.test(m[1]))
      add({
        front: `What ${/\sare\s/.test(sentence) ? 'are' : 'is'} ${m[1].trim()}?`,
        back: sentence,
        kind: 'definition',
      })
  }

  // 3. Fill-in-the-blank from the most important sentences.
  const remaining = Math.max(0, max - cards.length)
  if (remaining > 0) {
    const frequent = new Set(topKeywords(text, 40))
    const termBacks = cards.filter((c) => c.kind === 'term').map((c) => c.back)
    for (const sentence of pickKeySentences(text, remaining * 2)) {
      if (termBacks.some((b) => sentence.includes(b))) continue // already covered by a term card
      // The blanked word is the frequent keyword that appears in this sentence, preferring longer words.
      const word = (sentence.toLowerCase().match(/[a-z][a-z'-]{3,}/g) ?? [])
        .filter((w) => frequent.has(w))
        .sort((a, b) => b.length - a.length)[0]
      if (!word) continue
      const blanked = sentence.replace(new RegExp(`\\b${escapeRegex(word)}\\b`, 'gi'), '_____')
      add({ front: `Fill in the blank: ${blanked}`, back: word, kind: 'blank' })
    }
  }
  return cards
}
