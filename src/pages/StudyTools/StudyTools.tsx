import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ImportDocument from './ImportDocument'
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

  return (
    <div className="grid study-page">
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
          onOpen={(next, deckId) => {
            setQuizDeckId(next === 'quizzes' ? deckId : '')
            setTab('study')
          }}
        />
      )}
      {tab === 'study' && <StudyHub presetNoteId={presetNoteId} quizDeckId={quizDeckId} />}
    </div>
  )
}
