import { useEffect, useMemo, useRef, useState } from 'react'
import Button from '../../components/common/Button'
import Formulas from '../../components/common/Formulas'
import TopicPath from '../../components/common/TopicPath'
import { aiAvailable, aiGrade, type AiGrade } from '../../services/aiService'
import { markService } from '../../services/focusService'
import type { ActiveFocus, Mark } from '../../types/focus'
import type { ReadingDoc } from '../../utils/focusMaterials'
import { readMinutes, splitIntoTopics } from '../../utils/topics'
import {
  XP_TEACH_BONUS,
  completeTopic,
  getProgress,
  teachBackCheck,
} from '../../utils/topicProgress'

interface Props {
  session: ActiveFocus
  docs: ReadingDoc[] // the materials to read
  update: (change: (s: ActiveFocus) => ActiveFocus) => void
  onFinish: () => void // end the session early (the student is done)
}

/** A piece of the text, either plain or covered by a highlight/annotation. */
interface Piece {
  text: string
  mark?: Mark
}

/**
 * Cuts the part of the text between `from` and `to` into plain and marked pieces.
 * Marks keep their positions in the WHOLE text; marks that are not fully inside this part are skipped.
 */
function toPieces(text: string, marks: Mark[], from: number, to: number): Piece[] {
  const pieces: Piece[] = []
  let cursor = from
  const inside = marks.filter((m) => m.start >= from && m.end <= to && m.end > m.start)
  for (const mark of inside.sort((a, b) => a.start - b.start)) {
    if (mark.start < cursor) continue // overlapping marks are skipped
    if (mark.start > cursor) pieces.push({ text: text.slice(cursor, mark.start) })
    pieces.push({ text: text.slice(mark.start, mark.end), mark })
    cursor = mark.end
  }
  if (cursor < to) pieces.push({ text: text.slice(cursor, to) })
  return pieces
}

/**
 * The notes part of a focus session: a distraction-free reading page. Each material is divided into
 * topics; the student reads one topic at a time (like a book chapter), moves with Previous/Next or the
 * topic list, and can highlight text and add personal annotations.
 * Highlights and annotations are saved with the material, so they appear again in later sessions.
 */
export default function NotesReader({ session, docs, update, onFinish }: Props) {
  const userId = session.userId
  const doc = docs[Math.min(session.docIndex, docs.length - 1)]
  const paneRef = useRef<HTMLDivElement>(null)

  // The topics of the open material (worked out again only when the text changes).
  const topics = useMemo(() => splitIntoTopics(doc.text, doc.title), [doc.key, doc.text, doc.title])
  const topicIndex = Math.min(session.topicIndex ?? 0, topics.length - 1)
  const topic = topics[topicIndex]
  const totalWords = topics.reduce((sum, t) => sum + t.words, 0)

  const [marks, setMarks] = useState<Mark[]>(() => markService.list(userId))
  const [selection, setSelection] = useState<{ start: number; end: number; text: string } | null>(
    null,
  )
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(() => getProgress(userId, doc.key))
  const [teach, setTeach] = useState('')
  const [checked, setChecked] = useState<ReturnType<typeof teachBackCheck> | null>(null)
  const [cheer, setCheer] = useState('')
  const [graded, setGraded] = useState<AiGrade | null>(null)
  const [grading, setGrading] = useState(false)

  // Load the saved progress of whichever material is open.
  useEffect(() => {
    setProgress(getProgress(userId, doc.key))
  }, [userId, doc.key])

  const docMarks = marks.filter((m) => m.docKey === doc.key)
  const pieces = useMemo(
    () => toPieces(doc.text, docMarks, topic.start, topic.end),
    [doc, docMarks, topic],
  )

  /** Opens another topic of the same material and scrolls to the top of the page. */
  const goTopic = (i: number) => {
    setSelection(null)
    setTeach('')
    setChecked(null)
    setGraded(null)
    setCheer('')
    update((s) => ({ ...s, topicIndex: Math.max(0, Math.min(topics.length - 1, i)) }))
    window.scrollTo({ top: 0 })
  }

  /** Grades the explanation with AI when it is available; otherwise with the word-match check. */
  const checkExplanation = async () => {
    const topicText = doc.text.slice(topic.start, topic.end)
    setGraded(null)
    setChecked(null)
    if (aiAvailable()) {
      setGrading(true)
      try {
        setGraded(await aiGrade(topic.title, topicText, teach))
        return
      } catch {
        /* AI not reachable: fall back to the word-match check below */
      } finally {
        setGrading(false)
      }
    }
    setChecked(teachBackCheck(topicText, teach))
  }

  /** Finishes the open topic: XP (with a bonus for a good teach-back), then on to the next topic. */
  const finishTopic = () => {
    const bonus = graded
      ? graded.score >= 60
        ? XP_TEACH_BONUS
        : 0
      : checked && checked.covered.length >= Math.ceil(checked.terms.length / 2)
        ? XP_TEACH_BONUS
        : 0
    const { progress: next, gained } = completeTopic(userId, doc.key, topic.title, bonus)
    setProgress(next)
    const last = next.done.length >= topics.length
    const msg = gained
      ? `+${gained} XP${bonus ? ' (teach-back bonus!)' : ''}${last ? ' · Material complete! 🎉' : ''}`
      : 'Already finished earlier.'
    if (topicIndex < topics.length - 1) {
      goTopic(topicIndex + 1)
    }
    setCheer(msg)
  }

  /** Remembers which characters the student selected inside the reading pane. */
  const captureSelection = () => {
    const sel = window.getSelection()
    const pane = paneRef.current
    if (
      !sel ||
      sel.isCollapsed ||
      !pane ||
      !pane.contains(sel.anchorNode) ||
      !pane.contains(sel.focusNode)
    ) {
      return setSelection(null)
    }
    const range = sel.getRangeAt(0)
    // Count the characters before the selection, then add where this topic starts in the whole text.
    const before = document.createRange()
    before.selectNodeContents(pane)
    before.setEnd(range.startContainer, range.startOffset)
    const start = topic.start + before.toString().length
    const text = range.toString()
    if (text.trim()) setSelection({ start, end: start + text.length, text })
    else setSelection(null)
  }

  // Touch screens have no "mouse up" when the student drags the selection handles, so also listen to
  // selection changes. A collapsed selection is ignored here, so tapping the Highlight button keeps the text.
  useEffect(() => {
    const onChange = () => {
      const sel = window.getSelection()
      if (sel && !sel.isCollapsed) captureSelection()
    }
    document.addEventListener('selectionchange', onChange)
    return () => document.removeEventListener('selectionchange', onChange)
    // captureSelection only reads refs and the topic start, so it is re-created with the topic.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic.start])

  /** Saves a new mark (highlight when `note` is empty). */
  const addMark = (start: number, end: number, note: string) => {
    try {
      const mark = markService.add(userId, {
        docKey: doc.key,
        start,
        end,
        comment: note,
        createdAt: new Date().toISOString(),
      })
      setMarks([...marks, mark])
      setSelection(null)
      setComment('')
      setError('')
      window.getSelection()?.removeAllRanges()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const highlight = () => {
    if (!selection) return setError('Select some text first, then press Highlight.')
    addMark(selection.start, selection.end, '')
  }

  const annotate = () => {
    if (!comment.trim()) return setError('Write your annotation first.')
    // Attach to the selected text, or to the whole material when nothing is selected.
    if (selection) addMark(selection.start, selection.end, comment.trim())
    else addMark(-1, -1, comment.trim())
  }

  const remove = (id: string) => {
    markService.remove(userId, id)
    setMarks(marks.filter((m) => m.id !== id))
  }

  /** The topic a mark belongs to (used to jump to it from the list). */
  const topicOf = (m: Mark) => topics.findIndex((t) => m.start >= t.start && m.end <= t.end)

  return (
    <div className="focus-reader">
      <aside className="card focus-docs" aria-label="Materials and topics">
        <h3 style={{ marginTop: 0 }}>Materials</h3>
        {docs.map((d, i) => (
          <div key={d.key}>
            <button
              className="chip"
              style={{ display: 'block', width: '100%', textAlign: 'left', marginBottom: 6 }}
              aria-pressed={i === session.docIndex}
              onClick={() => {
                setSelection(null)
                update((s) => ({ ...s, docIndex: i, topicIndex: 0 }))
              }}
            >
              {d.title}
            </button>
            {i === session.docIndex && (
              <TopicPath
                topics={topics}
                done={progress.done}
                currentIndex={topicIndex}
                xp={progress.xp}
                onPick={goTopic}
              />
            )}
          </div>
        ))}
        <Button
          variant="accent"
          size="sm"
          onClick={() => confirm('Finish the session now?') && onFinish()}
        >
          I'm done: finish session
        </Button>
      </aside>

      <article className="card focus-pane read-page">
        <div className="read-kicker">
          Read · Topic {topicIndex + 1} of {topics.length}
        </div>
        <h2 className="read-title">
          <span className="hl-title">{topic.title}</span>
        </h2>
        <div className="read-meta small muted">
          {readMinutes(topic.words)} min read · {doc.title} ({readMinutes(totalWords)} min in total)
        </div>
        <div
          ref={paneRef}
          className="reading-text"
          onMouseUp={captureSelection}
          onKeyUp={captureSelection}
        >
          {pieces.map((p, i) =>
            p.mark ? (
              <mark
                key={i}
                className={p.mark.comment ? 'note' : 'hl'}
                title={p.mark.comment || 'Highlight'}
              >
                {p.text}
              </mark>
            ) : (
              <Formulas key={i} text={p.text} />
            ),
          )}
        </div>
        {cheer && (
          <div className="celebrate" role="status">
            {cheer}
          </div>
        )}
        <div className="card teach-card">
          <strong>Teach it back (optional)</strong>
          <p className="small muted">
            Close your eyes on the text and explain this topic in your own words. Active recall
            sticks better than re-reading. Finishing the topic gives {10} XP.
          </p>
          <textarea
            className="input"
            rows={3}
            value={teach}
            placeholder="In my own words…"
            onChange={(e) => {
              setTeach(e.target.value)
              setChecked(null)
              setGraded(null)
            }}
          />
          <div className="row" style={{ marginTop: 8 }}>
            <Button
              size="sm"
              disabled={teach.trim().length < 20 || grading}
              onClick={checkExplanation}
            >
              {grading ? 'Checking…' : 'Check my explanation'}
            </Button>
            <Button size="sm" variant="accent" onClick={finishTopic}>
              {progress.done.includes(topic.title) ? 'Next topic' : 'Finish topic'} ✓
            </Button>
          </div>
          {graded && (
            <div className="small" style={{ marginTop: 8 }}>
              <strong>AI check: {graded.score}/100.</strong> {graded.feedback}
              {graded.covered.length > 0 && <div>✓ Got: {graded.covered.join('; ')}</div>}
              {graded.missing.length > 0 && <div>○ Missing: {graded.missing.join('; ')}</div>}
              {graded.wrong.length > 0 && <div>✗ Check: {graded.wrong.join('; ')}</div>}
            </div>
          )}
          {checked && (
            <p className="small" style={{ marginTop: 8 }}>
              You used {checked.covered.length} of {checked.terms.length} key terms.
              {checked.missed.length > 0 && (
                <>
                  {' '}
                  Not mentioned yet: <strong>{checked.missed.join(', ')}</strong>.
                </>
              )}{' '}
              <span className="muted">
                (Word match only, not AI: other words can be right too.)
              </span>
            </p>
          )}
        </div>
        <div className="read-nav">
          <Button size="sm" disabled={topicIndex === 0} onClick={() => goTopic(topicIndex - 1)}>
            ← Previous topic
          </Button>
          <Button
            size="sm"
            variant="primary"
            disabled={topicIndex === topics.length - 1}
            onClick={() => goTopic(topicIndex + 1)}
          >
            Next topic →
          </Button>
        </div>
      </article>

      <aside className="card focus-tools">
        <h3 style={{ marginTop: 0 }}>Highlight and annotate</h3>
        <p className="small muted">
          {selection
            ? `Selected: “${selection.text.slice(0, 70)}${selection.text.length > 70 ? '…' : ''}”`
            : 'Select text in the reading pane.'}
        </p>
        <Button size="sm" variant="accent" onClick={highlight}>
          Highlight selection
        </Button>
        <label className="field" style={{ marginTop: 12 }}>
          <span>Annotation</span>
          <textarea
            className="input"
            rows={3}
            value={comment}
            placeholder="Your own note about the selection (or the whole text)"
            onChange={(e) => setComment(e.target.value)}
          />
        </label>
        <Button size="sm" variant="primary" onClick={annotate}>
          Add annotation
        </Button>
        {error && (
          <p className="err small" role="alert">
            {error}
          </p>
        )}

        <h3>On this material ({docMarks.length})</h3>
        {docMarks.length === 0 && <p className="small muted">No highlights or annotations yet.</p>}
        {docMarks.map((m) => {
          const at = m.start >= 0 ? topicOf(m) : -1
          return (
            <div
              className="dl"
              key={m.id}
              style={{ borderLeftColor: m.comment ? 'var(--primary)' : '#e6b800' }}
            >
              <div className="small muted">
                {m.start >= 0
                  ? `“${doc.text.slice(m.start, m.end).slice(0, 60)}”`
                  : 'Whole material'}
                {at >= 0 && ` · ${topics[at].title}`}
              </div>
              {m.comment || 'Highlight'}
              <div>
                {at >= 0 && at !== topicIndex && (
                  <button className="chip" onClick={() => goTopic(at)}>
                    Go to topic
                  </button>
                )}{' '}
                <button className="chip" onClick={() => remove(m.id)}>
                  Remove
                </button>
              </div>
            </div>
          )
        })}
      </aside>
    </div>
  )
}
