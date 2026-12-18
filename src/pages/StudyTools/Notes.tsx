import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import Input from '../../components/common/Input'
import EmptyState from '../../components/feedback/EmptyState'
import { useAuth } from '../../hooks/useAuth'
import { cardService, deckService, newCardFields, noteService } from '../../services/studyService'
import { subjectService } from '../../services/subjectService'
import { extractTermPairs, makeCornell, makeOutline, makeSummary } from '../../utils/noteTools'
import { readMinutes, splitIntoTopics } from '../../utils/topics'
import TopicPreview from './TopicPreview'
import { DIAGRAM_TEMPLATE, TABLE_TEMPLATE } from '../../components/common/RichText'

/** The ways the generator can turn pasted text into notes. */
type Style = 'summary' | 'outline' | 'cornell'

const STYLES: { id: Style; label: string }[] = [
  { id: 'summary', label: 'Key points' },
  { id: 'outline', label: 'Outline' },
  { id: 'cornell', label: 'Cornell notes' },
]

/** Notes tab: paste text, generate notes or flashcards from it (rule-based, no AI), save and reuse notes. */
export default function Notes() {
  const { user } = useAuth()
  const userId = user!.id
  const subjects = subjectService.list(userId)
  const navigate = useNavigate()

  const [notes, setNotes] = useState(() => noteService.list(userId))
  const [source, setSource] = useState('') // the pasted text
  const [style, setStyle] = useState<Style>('summary')
  const [length, setLength] = useState(5) // how many key sentences to keep
  const [title, setTitle] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [result, setResult] = useState('') // the generated (and editable) note
  const [mode, setMode] = useState<'preview' | 'edit'>('preview') // how "Your note" is shown
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  /** Shows a message and clears any error, or the reverse. */
  const say = (ok: string, bad = '') => {
    setMessage(ok)
    setError(bad)
  }

  /** Makes notes from the pasted text in the chosen style. */
  const generate = () => {
    if (source.trim().split(/\s+/).length < 30)
      return say(
        '',
        'Paste at least a few sentences (about 30 words) so there is something to work with.',
      )
    const text =
      style === 'summary'
        ? makeSummary(source, length)
        : style === 'outline'
          ? makeOutline(source)
          : makeCornell(source, length)
    setResult(text || '')
    if (!text) return say('', 'Could not find enough full sentences. Try pasting longer text.')
    setMode('preview')
    say('Draft ready. Check the preview, switch to Edit to change it, then save it.')
  }

  /** Saves the current result as a note. */
  const save = () => {
    if (!title.trim() || !result.trim())
      return say('', 'Give the note a title and generate or write some content first.')
    try {
      noteService.add(userId, {
        title: title.trim(),
        subjectId,
        body: result,
        createdAt: new Date().toISOString(),
      })
      setNotes(noteService.list(userId))
      say('Note saved.')
    } catch (e) {
      say('', (e as Error).message)
    }
  }

  /** Looks for "Term: definition" lines in the pasted text and turns them into flashcards in a new deck. */
  const makeFlashcards = () => {
    const pairs = extractTermPairs(source)
    if (pairs.length === 0)
      return say(
        '',
        'No definition lines found. Write lines like "Term: definition" or "Term - definition".',
      )
    try {
      const deck = deckService.add(userId, {
        name: title.trim() || 'Generated deck',
        subjectId,
        createdAt: new Date().toISOString(),
      })
      pairs.forEach((p) =>
        cardService.add(userId, {
          deckId: deck.id,
          front: p.front,
          back: p.back,
          ...newCardFields(),
        }),
      )
      say(`Created deck "${deck.name}" with ${pairs.length} cards. Find it in the Flashcards tab.`)
    } catch (e) {
      say('', (e as Error).message)
    }
  }

  return (
    <div className="grid">
      <Card title={`Saved notes (${notes.length})`}>
        {notes.length === 0 ? (
          <EmptyState title="No notes yet" text="Generate or write a note above and save it." />
        ) : (
          notes.map((n) => (
            <div className="list-item" key={n.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{n.title}</strong>
                <div className="small muted">
                  {subjects.find((s) => s.id === n.subjectId)?.name ?? 'No subject'} ·{' '}
                  {new Date(n.createdAt).toLocaleDateString()} ·{' '}
                  {splitIntoTopics(n.body, n.title).length} topics ·{' '}
                  {readMinutes(n.body.split(/\s+/).length)} min read
                </div>
              </div>
              <Button size="sm" variant="primary" onClick={() => navigate(`/app/notes/${n.id}`)}>
                Open
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  navigator.clipboard?.writeText(n.body).then(() => say('Copied to clipboard.'))
                }
              >
                Copy
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  if (!confirm(`Delete "${n.title}"?`)) return
                  noteService.remove(userId, n.id)
                  setNotes(noteService.list(userId))
                }}
              >
                Delete
              </Button>
            </div>
          ))
        )}
      </Card>
      <details className="fold" open={notes.length === 0}>
        <summary>Create a note (generator, preview and diagrams)</summary>
        <div className="grid" style={{ marginTop: 16 }}>
          <Card title="Note generator">
            <p className="small muted">
              This tool picks the most important sentences by counting words. It is{' '}
              <strong>not AI</strong> and does not understand your text, so always read and fix the
              result.
            </p>
            <Input
              label="Paste your text (lecture notes, textbook section, article)"
              multiline
              rows={8}
              value={source}
              onChange={(e) => setSource(e.target.value)}
            />
            <div className="chips" role="group" aria-label="Note style">
              {STYLES.map((s) => (
                <button
                  key={s.id}
                  className="chip"
                  aria-pressed={style === s.id}
                  onClick={() => setStyle(s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
            {style !== 'outline' && (
              <label className="small">
                Key sentences to keep{' '}
                <input
                  className="input"
                  style={{ width: 80 }}
                  type="number"
                  min={2}
                  max={15}
                  value={length}
                  onChange={(e) => setLength(Math.min(15, Math.max(2, +e.target.value || 2)))}
                />
              </label>
            )}
            <div className="row" style={{ marginTop: 12 }}>
              <Button variant="primary" onClick={generate}>
                Generate notes
              </Button>
              <Button onClick={makeFlashcards}>
                Make flashcards from “Term: definition” lines
              </Button>
            </div>
            {error && (
              <p className="err small" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="small" role="status">
                {message}
              </p>
            )}
          </Card>

          <Card title="Your note">
            <div className="row two">
              <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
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
            </div>
            <div className="chips" role="group" aria-label="Note view">
              <button
                className="chip"
                aria-pressed={mode === 'preview'}
                onClick={() => setMode('preview')}
              >
                Preview
              </button>
              <button
                className="chip"
                aria-pressed={mode === 'edit'}
                onClick={() => setMode('edit')}
              >
                Edit
              </button>
            </div>
            {mode === 'preview' ? (
              <TopicPreview title={title} text={result} />
            ) : (
              <Input
                label="Content"
                multiline
                rows={10}
                value={result}
                onChange={(e) => setResult(e.target.value)}
              />
            )}
            <div className="row">
              <Button variant="primary" onClick={save}>
                Save note
              </Button>
              <Button
                onClick={() => {
                  setResult(result + DIAGRAM_TEMPLATE)
                  setMode('edit')
                }}
              >
                Insert diagram
              </Button>
              <Button
                onClick={() => {
                  setResult(result + TABLE_TEMPLATE)
                  setMode('edit')
                }}
              >
                Insert table
              </Button>
            </div>
          </Card>
        </div>
      </details>
    </div>
  )
}
