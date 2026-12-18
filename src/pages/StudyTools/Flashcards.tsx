import { useEffect, useState, type FormEvent } from 'react'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import Input from '../../components/common/Input'
import Modal from '../../components/common/Modal'
import EmptyState from '../../components/feedback/EmptyState'
import { useAuth } from '../../hooks/useAuth'
import {
  cardService,
  deckService,
  logReview,
  newCardFields,
  todayString,
} from '../../services/studyService'
import {
  RATINGS,
  previewInterval,
  recallProbability,
  schedule,
  smartQueue,
  state,
  type Rating,
} from '../../utils/recall'
import { arrange } from '../../utils/quiz'
import { subjectService } from '../../services/subjectService'
import type { Deck, Flashcard } from '../../types/study'

/** Which screen is showing: the deck list, one deck's card editor, or a review session. */
type View =
  { page: 'decks' } | { page: 'manage'; deckId: string } | { page: 'study'; deckId: string }

/** deckId used for the "Smart review" session that mixes every deck. */
const ALL = '*'

/** Flashcards tab: create decks, add cards, and review the cards that are due. */
export default function Flashcards() {
  const { user } = useAuth()
  const userId = user!.id

  const [view, setView] = useState<View>({ page: 'decks' })
  const [decks, setDecks] = useState<Deck[]>(() => deckService.list(userId))
  const [cards, setCards] = useState<Flashcard[]>(() => cardService.list(userId))
  const [deckDialog, setDeckDialog] = useState(false)
  const [error, setError] = useState('')

  /** Re-reads decks and cards from storage after any change. */
  const reload = () => {
    setDecks(deckService.list(userId))
    setCards(cardService.list(userId))
  }

  /** Runs a storage action and shows its error message (if any) instead of crashing. */
  const runSafely = (action: () => void) => {
    try {
      setError('')
      action()
      reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const today = todayString()
  const isAll = view.page === 'study' && view.deckId === ALL
  const deck = view.page === 'decks' || isAll ? undefined : decks.find((d) => d.id === view.deckId)

  // If the deck was deleted while open, go back to the list.
  if (view.page !== 'decks' && !isAll && !deck)
    return <button onClick={() => setView({ page: 'decks' })}>Back</button>

  if (view.page === 'study')
    return (
      <StudySession
        title={deck ? deck.name : 'Smart review (all decks, mixed)'}
        cards={
          deck
            ? smartQueue(cards.filter((c) => c.deckId === deck.id))
            : // Mixed review: due cards from every deck, alternating decks (interleaving).
              arrange(smartQueue(cards, 60), (c) => c.deckId, 30, true)
        }
        onRate={(card, rating) => {
          // The rating is saved by the engine; the review is also logged for retention stats.
          runSafely(() => {
            cardService.update(userId, card.id, schedule(card, rating))
            logReview(userId, {
              itemType: 'card',
              itemId: card.id,
              deckId: card.deckId,
              subjectId: decks.find((d) => d.id === card.deckId)?.subjectId ?? '',
              rating,
              correct: rating !== 'again',
              mode: 'flashcards',
            })
          })
        }}
        onExit={() => setView({ page: 'decks' })}
      />
    )

  if (view.page === 'manage' && deck)
    return (
      <ManageDeck
        deck={deck}
        cards={cards.filter((c) => c.deckId === deck.id)}
        error={error}
        onBack={() => setView({ page: 'decks' })}
        onAdd={(front, back) =>
          runSafely(() =>
            cardService.add(userId, { deckId: deck.id, front, back, ...newCardFields() }),
          )
        }
        onEdit={(id, front, back) =>
          runSafely(() => cardService.update(userId, id, { front, back }))
        }
        onDelete={(id) => runSafely(() => cardService.remove(userId, id))}
      />
    )

  const dueAll = smartQueue(cards, 60).length

  return (
    <Card
      title="Decks and smart review"
      action={
        <div className="row" style={{ margin: 0 }}>
          <Button
            variant="primary"
            size="sm"
            disabled={dueAll === 0}
            onClick={() => setView({ page: 'study', deckId: ALL })}
          >
            Smart review{dueAll ? ` (${dueAll})` : ''}
          </Button>
          <Button variant="accent" size="sm" onClick={() => setDeckDialog(true)}>
            + New deck
          </Button>
        </div>
      }
    >
      {error && (
        <p className="err small" role="alert">
          {error}
        </p>
      )}
      {decks.length === 0 ? (
        <EmptyState title="No decks yet" text="Create a deck, add cards, then review them here." />
      ) : (
        decks.map((d) => {
          const deckCards = cards.filter((c) => c.deckId === d.id)
          const due = deckCards.filter((c) => c.due <= today).length
          return (
            <div className="list-item" key={d.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{d.name}</strong>
                <div className="small muted">
                  {deckCards.length} cards · {due} due today
                  {deckCards.some((c) => state(c).lastReviewed) &&
                    ` · ${Math.round(
                      (deckCards
                        .filter((c) => state(c).lastReviewed)
                        .reduce((a, c) => a + recallProbability(c), 0) /
                        deckCards.filter((c) => state(c).lastReviewed).length) *
                        100,
                    )}% recall`}
                </div>
              </div>
              <Button
                size="sm"
                variant="primary"
                disabled={due === 0}
                onClick={() => setView({ page: 'study', deckId: d.id })}
              >
                Study{due ? ` (${due})` : ''}
              </Button>
              <Button size="sm" onClick={() => setView({ page: 'manage', deckId: d.id })}>
                Cards
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  if (!confirm(`Delete "${d.name}" and its ${deckCards.length} cards?`)) return
                  runSafely(() => {
                    deckCards.forEach((c) => cardService.remove(userId, c.id))
                    deckService.remove(userId, d.id)
                  })
                }}
              >
                Delete
              </Button>
            </div>
          )
        })
      )}
      {deckDialog && (
        <NewDeckModal
          userId={userId}
          onClose={() => setDeckDialog(false)}
          onSave={(name, subjectId) => {
            runSafely(() =>
              deckService.add(userId, { name, subjectId, createdAt: new Date().toISOString() }),
            )
            setDeckDialog(false)
          }}
        />
      )}
    </Card>
  )
}

/** Pop-up asking for a deck name and (optionally) its subject. */
function NewDeckModal({
  userId,
  onClose,
  onSave,
}: {
  userId: string
  onClose: () => void
  onSave: (name: string, subjectId: string) => void
}) {
  const [name, setName] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [error, setError] = useState('')
  const subjects = subjectService.list(userId)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Deck name is required.')
    onSave(name.trim(), subjectId)
  }

  return (
    <Modal title="New deck" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Input
          label="Deck name"
          value={name}
          error={error}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <div className="field">
          <label>
            <span>Subject (optional)</span>
            <select
              className="input"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
            >
              <option value="">No subject</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">
            Create deck
          </Button>
        </div>
      </form>
    </Modal>
  )
}

/** The card editor for one deck: add one card, paste many, edit or delete. */
function ManageDeck({
  deck,
  cards,
  error,
  onBack,
  onAdd,
  onEdit,
  onDelete,
}: {
  deck: Deck
  cards: Flashcard[]
  error: string
  onBack: () => void
  onAdd: (front: string, back: string) => void
  onEdit: (id: string, front: string, back: string) => void
  onDelete: (id: string) => void
}) {
  const [front, setFront] = useState('')
  const [back, setBack] = useState('')
  const [bulk, setBulk] = useState('')
  const [formError, setFormError] = useState('')
  const [editing, setEditing] = useState<Flashcard | null>(null)

  /** Adds the single card typed in the form. */
  const addOne = (e: FormEvent) => {
    e.preventDefault()
    if (!front.trim() || !back.trim())
      return setFormError('Both the front and the back are required.')
    setFormError('')
    onAdd(front.trim(), back.trim())
    setFront('')
    setBack('')
  }

  /** Adds many cards from pasted lines written as "front :: back". */
  const addBulk = () => {
    const lines = bulk.split('\n').map((l) => l.split('::').map((p) => p.trim()))
    const valid = lines.filter((p) => p.length >= 2 && p[0] && p[1])
    if (valid.length === 0) return setFormError('Write one card per line like:  question :: answer')
    setFormError('')
    valid.forEach(([f, ...rest]) => onAdd(f, rest.join(' :: ')))
    setBulk('')
  }

  return (
    <div className="grid">
      <Card
        title={deck.name}
        action={
          <Button size="sm" onClick={onBack}>
            ← Back to decks
          </Button>
        }
      >
        {(error || formError) && (
          <p className="err small" role="alert">
            {error || formError}
          </p>
        )}
        <form onSubmit={addOne} noValidate>
          <div className="row two">
            <Input
              label="Front (question)"
              value={front}
              onChange={(e) => setFront(e.target.value)}
            />
            <Input label="Back (answer)" value={back} onChange={(e) => setBack(e.target.value)} />
          </div>
          <Button type="submit" variant="primary" size="sm">
            Add card
          </Button>
        </form>
        <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '16px 0' }} />
        <Input
          label="Or paste many cards (one per line: question :: answer)"
          multiline
          rows={4}
          value={bulk}
          onChange={(e) => setBulk(e.target.value)}
        />
        <Button size="sm" onClick={addBulk}>
          Add pasted cards
        </Button>
      </Card>

      <Card title={`Cards (${cards.length})`}>
        {cards.length === 0 ? (
          <EmptyState title="No cards yet" text="Add your first card above." />
        ) : (
          cards.map((c) => (
            <div className="list-item" key={c.id}>
              <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                <strong>{c.front}</strong>
                <div className="small muted">{c.back}</div>
              </div>
              <span className="tag">Level {c.box}</span>
              <Button size="sm" onClick={() => setEditing(c)}>
                Edit
              </Button>
              <Button size="sm" variant="danger" onClick={() => onDelete(c.id)}>
                Delete
              </Button>
            </div>
          ))
        )}
      </Card>

      {editing && (
        <EditCardModal
          card={editing}
          onClose={() => setEditing(null)}
          onSave={(f, b) => {
            onEdit(editing.id, f, b)
            setEditing(null)
          }}
        />
      )}
    </div>
  )
}

/** Pop-up to change the front and back of one card. */
function EditCardModal({
  card,
  onClose,
  onSave,
}: {
  card: Flashcard
  onClose: () => void
  onSave: (front: string, back: string) => void
}) {
  const [front, setFront] = useState(card.front)
  const [back, setBack] = useState(card.back)
  const [error, setError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!front.trim() || !back.trim()) return setError('Both sides are required.')
    onSave(front.trim(), back.trim())
  }

  return (
    <Modal title="Edit card" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Input
          label="Front"
          multiline
          value={front}
          error={error}
          onChange={(e) => setFront(e.target.value)}
        />
        <Input label="Back" multiline value={back} onChange={(e) => setBack(e.target.value)} />
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">
            Save
          </Button>
        </div>
      </form>
    </Modal>
  )
}

/**
 * A review session: shows each due card, reveals the answer on request, and records how well
 * the student knew it. Keys: Space = show answer, 1 = Again, 2 = Hard, 3 = Good, 4 = Easy.
 */
function StudySession({
  title,
  cards,
  onRate,
  onExit,
}: {
  title: string
  cards: Flashcard[]
  onRate: (card: Flashcard, rating: Rating) => void
  onExit: () => void
}) {
  // The queue is fixed when the session starts (cards.length changes as cards are rated).
  const [queue] = useState(() => cards)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [knew, setKnew] = useState(0)

  const card = queue[index]

  /** Saves the rating and moves to the next card. */
  const rate = (rating: Rating) => {
    if (!card) return
    onRate(card, rating)
    if (rating !== 'again') setKnew((n) => n + 1)
    setRevealed(false)
    setIndex((i) => i + 1)
  }

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!card || (e.target as HTMLElement).closest('input,textarea,select')) return
      if (e.key === ' ') {
        e.preventDefault()
        setRevealed(true)
      } else if (revealed) {
        const r = RATINGS.find((x) => x.key === e.key)
        if (r) rate(r.id)
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  return (
    <Card
      title={`Studying: ${title}`}
      action={
        <Button size="sm" onClick={onExit}>
          Exit
        </Button>
      }
    >
      {!card ? (
        <EmptyState
          title="Session complete"
          text={`You reviewed ${queue.length} card${queue.length === 1 ? '' : 's'} and knew ${knew} of them. Cards you missed come back today; the others return later.`}
        />
      ) : (
        <>
          <p className="small muted">
            Card {index + 1} of {queue.length}
          </p>
          <div className="flashcard" aria-live="polite">
            <div className="flashcard-side">
              <span className="small muted">Question</span>
              <p>{card.front}</p>
            </div>
            {revealed && (
              <div className="flashcard-side answer">
                <span className="small muted">Answer</span>
                <p>{card.back}</p>
              </div>
            )}
          </div>
          {!revealed ? (
            <Button variant="primary" onClick={() => setRevealed(true)}>
              Show answer (Space)
            </Button>
          ) : (
            <div className="row">
              {RATINGS.map((r) => (
                <Button
                  key={r.id}
                  variant={
                    r.id === 'again'
                      ? 'danger'
                      : r.id === 'easy'
                        ? 'accent'
                        : r.id === 'good'
                          ? 'primary'
                          : undefined
                  }
                  onClick={() => rate(r.id)}
                >
                  {r.label} ({r.key})
                  <span className="small muted" style={{ display: 'block' }}>
                    {previewInterval(card, r.id)}
                  </span>
                </Button>
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  )
}
