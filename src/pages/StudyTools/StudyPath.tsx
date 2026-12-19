import { useNavigate } from 'react-router-dom'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import TopicPath from '../../components/common/TopicPath'
import { useAuth } from '../../hooks/useAuth'
import { noteService } from '../../services/studyService'
import { getProgress } from '../../utils/topicProgress'
import { cleanBullets, splitIntoTopics } from '../../utils/topics'

/**
 * The study path of a subject: every note of the subject is divided into topics and shown as a
 * Duolingo-style trail with a progress bar and XP. Tapping a topic opens it in the note.
 */
export default function StudyPath({
  subjectId,
  onImport,
}: {
  subjectId: string
  onImport: () => void
}) {
  const { user } = useAuth()
  const userId = user!.id
  const navigate = useNavigate()
  const notes = noteService.list(userId).filter((n) => n.subjectId === subjectId)

  if (notes.length === 0)
    return (
      <Card title="Study path">
        <p className="small muted">
          No notes in this subject yet. Import a document into it and the notes, a study path,
          flashcards and quiz questions are made for you.
        </p>
        <Button variant="primary" onClick={onImport}>
          Import a document
        </Button>
      </Card>
    )

  const rows = notes.map((n) => {
    const topics = splitIntoTopics(cleanBullets(n.body), n.title)
    const progress = getProgress(userId, `note:${n.id}`)
    return { note: n, topics, progress }
  })
  const total = rows.reduce((sum, r) => sum + r.topics.length, 0)
  const done = rows.reduce(
    (sum, r) => sum + r.topics.filter((t) => r.progress.done.includes(t.title)).length,
    0,
  )
  const xp = rows.reduce((sum, r) => sum + r.progress.xp, 0)
  const pct = Math.round((done / Math.max(1, total)) * 100)

  return (
    <Card title="Study path">
      <div className="tp-head">
        <strong>
          {done}/{total} topics in this subject
        </strong>
        <span className="tp-xp">⚡ {xp} XP</span>
      </div>
      <div
        className="tp-bar"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ width: `${pct}%` }} />
      </div>
      {rows.map(({ note, topics, progress }) => (
        <div key={note.id} style={{ marginTop: 18 }}>
          <div className="row sb" style={{ alignItems: 'center' }}>
            <strong>{note.title}</strong>
            <Button
              size="sm"
              onClick={() => navigate(`/app/study-tools?tab=study&note=${note.id}`)}
            >
              Study in a focused session
            </Button>
          </div>
          <TopicPath
            topics={topics}
            done={progress.done}
            currentIndex={topics.findIndex((t) => !progress.done.includes(t.title))}
            xp={progress.xp}
            onPick={(i) => navigate(`/app/notes/${note.id}?topic=${i}`)}
          />
        </div>
      ))}
    </Card>
  )
}
