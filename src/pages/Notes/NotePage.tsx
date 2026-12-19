import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import Button from '../../components/common/Button'
import RichText, {
  DIAGRAM_TEMPLATE,
  TABLE_TEMPLATE,
  MERMAID_TEMPLATE,
} from '../../components/common/RichText'
import TopicPath from '../../components/common/TopicPath'
import { useAuth } from '../../hooks/useAuth'
import { noteService } from '../../services/studyService'
import { subjectService } from '../../services/subjectService'
import { completeTopic, getProgress } from '../../utils/topicProgress'
import { cleanBullets, readMinutes, splitIntoTopics } from '../../utils/topics'

/**
 * A saved note on its own page (/app/notes/:id): a calm reading layout with the title highlighted, the
 * topics in a side list, formulas highlighted and diagrams drawn. "Edit" switches to a text box.
 */
export default function NotePage() {
  const { id = '' } = useParams()
  const [query] = useSearchParams()
  const { user } = useAuth()
  const userId = user!.id
  const navigate = useNavigate()

  const [note, setNote] = useState(() => noteService.list(userId).find((n) => n.id === id))
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(note?.title ?? '')
  const [body, setBody] = useState(note?.body ?? '')
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(() => getProgress(userId, `note:${id}`))

  const text = useMemo(() => cleanBullets(note?.body ?? ''), [note])
  const topics = useMemo(() => splitIntoTopics(text, note?.title ?? 'Notes'), [text, note])

  // Coming from the study path (?topic=3): scroll to that topic.
  const wantedTopic = Number(query.get('topic'))
  useEffect(() => {
    if (!query.has('topic') || !topics[wantedTopic]) return
    const t = setTimeout(
      () =>
        document
          .getElementById(`${id}-${topics[wantedTopic].id}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      150,
    )
    return () => clearTimeout(t)
  }, [id, topics, wantedTopic, query])

  if (!note) return <Navigate to="/app/study-tools?tab=study" replace />

  const subject = subjectService.list(userId).find((s) => s.id === note.subjectId)?.name
  const words = text.split(/\s+/).filter(Boolean).length

  const save = () => {
    if (!title.trim() || !body.trim()) return setError('The note needs a title and some content.')
    try {
      noteService.update(userId, note.id, { title: title.trim(), body })
      setNote(noteService.list(userId).find((n) => n.id === id))
      setEditing(false)
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="note-page">
      <div className="row sb note-top">
        <Link to="/app/study-tools?tab=study">← Back to Study Tools</Link>
        <div className="row">
          <Button
            variant="accent"
            size="sm"
            onClick={() => navigate(`/app/study-tools?tab=study&note=${note.id}`)}
          >
            Study in a focus session
          </Button>
          <Button size="sm" onClick={() => setEditing(!editing)}>
            {editing ? 'Cancel' : 'Edit'}
          </Button>
          <Button
            size="sm"
            variant="danger"
            onClick={() => {
              if (!confirm(`Delete "${note.title}"?`)) return
              noteService.remove(userId, note.id)
              navigate('/app/study-tools?tab=study', { replace: true })
            }}
          >
            Delete
          </Button>
        </div>
      </div>

      <header className="note-head">
        <h1>
          <span className="hl-title">{note.title}</span>
        </h1>
        <p className="muted small">
          {subject ?? 'No subject'} · {new Date(note.createdAt).toLocaleDateString()} ·{' '}
          {readMinutes(words)} min read · {topics.length} topic{topics.length === 1 ? '' : 's'}
        </p>
      </header>

      {editing ? (
        <div className="card note-edit">
          <label className="field">
            <span>Title</span>
            <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field">
            <span>Content</span>
            <textarea
              className="input"
              rows={18}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          <p className="small muted">
            Tips: a line starting with <code>## </code> makes a topic. Wrap important words in{' '}
            <code>**double stars**</code>. Draw a diagram with a <code>[diagram]</code> block.
          </p>
          {error && (
            <p className="err small" role="alert">
              {error}
            </p>
          )}
          <div className="row">
            <Button variant="primary" onClick={save}>
              Save changes
            </Button>
            <Button onClick={() => setBody(body + DIAGRAM_TEMPLATE)}>Insert diagram</Button>
            <Button onClick={() => setBody(body + TABLE_TEMPLATE)}>Insert table</Button>
            <Button onClick={() => setBody(body + MERMAID_TEMPLATE)}>Insert Mermaid</Button>
          </div>
        </div>
      ) : (
        <div className="note-layout">
          <nav className="card note-toc" aria-label="Topics">
            <TopicPath
              topics={topics}
              done={progress.done}
              currentIndex={topics.findIndex((t) => !progress.done.includes(t.title))}
              xp={progress.xp}
              onPick={(i) =>
                document
                  .getElementById(`${id}-${topics[i].id}`)
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
            />
          </nav>
          <article className="card note-article">
            {topics.map((t) => (
              <section key={t.id} id={`${id}-${t.id}`} className="note-topic">
                <h2>{t.title}</h2>
                <RichText text={text.slice(t.start, t.end)} />
                <Button
                  size="sm"
                  disabled={progress.done.includes(t.title)}
                  onClick={() => setProgress(completeTopic(userId, `note:${id}`, t.title).progress)}
                >
                  {progress.done.includes(t.title) ? '✓ Finished' : 'Mark topic finished (+10 XP)'}
                </Button>
              </section>
            ))}
          </article>
        </div>
      )}
    </div>
  )
}
