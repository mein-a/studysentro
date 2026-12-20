import { useState, type FormEvent } from 'react'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import { useAuth } from '../../hooks/useAuth'
import { deckService, noteService, questionService } from '../../services/studyService'
import { subjectService } from '../../services/subjectService'
import type { Subject } from '../../types/subject'

/** Everything the student has that is not filed under any subject yet. */
const unfiled = (userId: string) => ({
  decks: deckService.list(userId).filter((d) => !d.subjectId),
  notes: noteService.list(userId).filter((n) => !n.subjectId),
  questions: questionService.list(userId).filter((q) => !q.subjectId),
})

/** The form that creates a subject. */
export function NewSubjectForm({
  onCreated,
  onCancel,
  cancelLabel = 'Cancel',
}: {
  onCreated: (s: Subject) => void
  onCancel?: () => void
  cancelLabel?: string
}) {
  const { user } = useAuth()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Give the subject a name.')
    try {
      onCreated(subjectService.add(user!.id, { name: name.trim(), description: '' }))
    } catch (err) {
      setError((err as Error).message)
    }
  }
  return (
    <form onSubmit={submit} className="row" noValidate style={{ alignItems: 'flex-start' }}>
      <label className="field" style={{ flex: 1, minWidth: 200, margin: 0 }}>
        <span className="sr-only">Subject name</span>
        <input
          className="input"
          placeholder="Subject name, e.g. Digital Logic Design"
          value={name}
          maxLength={60}
          autoFocus
          onChange={(e) => {
            setName(e.target.value)
            setError('')
          }}
        />
        {error && (
          <span className="small" style={{ color: 'var(--danger, #c62828)' }}>
            {error}
          </span>
        )}
      </label>
      <Button type="submit" variant="primary">
        Create subject
      </Button>
      {onCancel && <Button onClick={onCancel}>{cancelLabel}</Button>}
    </form>
  )
}

/**
 * Shown instead of the study tools when there is no subject yet: every document, deck, note and quiz
 * belongs to a subject, so the first thing to do is to create one.
 */
export function SubjectGate({ onCreated }: { onCreated: (s: Subject) => void }) {
  return (
    <Card title="Create a subject to begin">
      <p>
        StudySentro keeps your flashcards, quizzes, notes and study paths inside a{' '}
        <strong>subject</strong> (for example “Digital Logic Design”). Flashcards, quizzes and notes
        are made from the documents you import into that subject, so there is nothing to study until
        you create one.
      </p>
      <NewSubjectForm onCreated={onCreated} />
    </Card>
  )
}

interface Props {
  subjects: Subject[]
  subjectId: string
  onPick: (id: string) => void
  onCreated: (s: Subject) => void
  onMoved: () => void
}

/** The bar at the top of the Study page: pick the subject you are working in, or create another. */
export default function SubjectBar({ subjects, subjectId, onPick, onCreated, onMoved }: Props) {
  const { user } = useAuth()
  const userId = user!.id
  const [adding, setAdding] = useState(false)
  const loose = unfiled(userId)
  const looseCount = loose.decks.length + loose.notes.length + loose.questions.length

  /** Files the older, subject-less items under the chosen subject. */
  const moveHere = () => {
    loose.decks.forEach((d) => deckService.update(userId, d.id, { subjectId }))
    loose.notes.forEach((n) => noteService.update(userId, n.id, { subjectId }))
    loose.questions.forEach((q) => questionService.update(userId, q.id, { subjectId }))
    onMoved()
  }

  return (
    <div className="subject-bar card">
      {adding ? (
        <NewSubjectForm
          onCreated={(s) => {
            setAdding(false)
            onCreated(s)
          }}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <div className="row" style={{ alignItems: 'center' }}>
          <label className="row" style={{ alignItems: 'center', gap: 8, flex: 1 }}>
            <strong>Subject</strong>
            <select
              className="input"
              style={{ maxWidth: 320 }}
              value={subjectId}
              onChange={(e) => onPick(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <Button size="sm" onClick={() => setAdding(true)}>
            + New subject
          </Button>
        </div>
      )}
      {looseCount > 0 && !adding && (
        <p className="small muted" style={{ margin: '8px 0 0' }}>
          {looseCount} older item{looseCount === 1 ? '' : 's'} (decks, notes or questions) are not
          in any subject, so they are hidden here.{' '}
          <button className="linklike" onClick={moveHere}>
            Move them into this subject
          </button>
        </p>
      )}
    </div>
  )
}
