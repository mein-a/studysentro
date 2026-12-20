import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import SubjectPopup from '../../components/common/SubjectPopup'
import ImportDocument from './ImportDocument'
import SubjectBar from './SubjectBar'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import { useAuth } from '../../hooks/useAuth'
import { subjectService } from '../../services/subjectService'
import StudyHub from './StudyHub'

/** The tabs of the Study Tools page. */
const TABS = [
  { id: 'study', label: 'Study' },
  { id: 'import', label: 'Import document' },
] as const

/**
 * Study Tools page: tabs for flashcards (spaced repetition), quizzes (made from decks) and
 * the note generator. The AI Study Assistant is still planned for a later version.
 */
export default function StudyTools() {
  // /app/study-tools?tab=focus opens the Focus sessions tab directly (used by the sidebar and Dashboard).
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  // Older links (?tab=focus, quizzes, notes) now open the combined Study tab.
  const asked = params.get('tab')
  const wanted = TABS.find(
    (t) =>
      t.id ===
      (['focus', 'quizzes', 'notes', 'flashcards'].includes(asked ?? '') ? 'study' : asked),
  )?.id
  const presetNoteId = params.get('note') ?? ''
  const [tab, setTabState] = useState<(typeof TABS)[number]['id']>(wanted ?? 'study')
  // The address can change while this page stays open (e.g. clicking the sidebar link again).
  const [seen, setSeen] = useState(wanted)
  if (wanted && wanted !== seen) {
    setSeen(wanted)
    setTabState(wanted)
  }
  const setTab = (id: (typeof TABS)[number]['id']) => {
    setTabState(id)
    setSeen(undefined)
    if (params.has('tab') || params.has('note')) setParams({}, { replace: true })
  }
  // The deck the Quizzes tab should open with (set after importing a document).
  const [quizDeckId, setQuizDeckId] = useState('')

  // The subject everything on this page belongs to. It is remembered between visits.
  const { user } = useAuth()
  const userId = user!.id
  const saved = `ss.activeSubject.${userId}`
  const [subjects, setSubjects] = useState(() => subjectService.list(userId))
  const [subjectChoice, setSubjectChoice] = useState(() => {
    try {
      return localStorage.getItem(saved) ?? ''
    } catch {
      return ''
    }
  })
  const subjectId = subjects.some((s) => s.id === subjectChoice)
    ? subjectChoice
    : (subjects[0]?.id ?? '')
  const pickSubject = (id: string) => {
    setSubjectChoice(id)
    setQuizDeckId('')
    try {
      localStorage.setItem(saved, id)
    } catch {
      /* ignore */
    }
  }
  const [askSubject, setAskSubject] = useState(true) // the "create a subject first" pop-up
  const [version, setVersion] = useState(0) // bumps after older items are moved into the subject

  // No subject yet: nothing to study or import until one is created, so a pop-up asks for one first.
  if (subjects.length === 0)
    return (
      <div className="grid study-page">
        <Card title="Create a subject to begin">
          <p>
            Flashcards, quizzes, notes and study paths are made from the documents you import into a
            subject, so there is nothing to study until you create one.
          </p>
          <Button variant="primary" onClick={() => setAskSubject(true)}>
            Create a subject
          </Button>
        </Card>
        {askSubject && (
          <SubjectPopup
            closeLabel="Back to dashboard"
            onClose={() => navigate('/app')}
            onCreated={(s) => {
              setSubjects(subjectService.list(userId))
              pickSubject(s.id)
            }}
          />
        )}
      </div>
    )

  return (
    <div className="grid study-page">
      <SubjectBar
        subjects={subjects}
        subjectId={subjectId}
        onPick={pickSubject}
        onCreated={(s) => {
          setSubjects(subjectService.list(userId))
          pickSubject(s.id)
        }}
        onMoved={() => setVersion((v) => v + 1)}
      />
      <div className="chips" role="tablist" aria-label="Study tools">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            className="chip"
            aria-selected={tab === t.id}
            aria-pressed={tab === t.id}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'import' && (
        <ImportDocument
          key={subjectId}
          subjectId={subjectId}
          onOpen={(next, deckId) => {
            setQuizDeckId(next === 'quizzes' ? deckId : '')
            setTab('study')
          }}
        />
      )}
      {tab === 'study' && (
        <StudyHub
          key={`${subjectId}-${version}`}
          presetNoteId={presetNoteId}
          quizDeckId={quizDeckId}
          subjectId={subjectId}
          onImport={() => setTab('import')}
        />
      )}
    </div>
  )
}
