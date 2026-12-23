import Flashcards from './Flashcards'
import FocusSetup from './FocusSetup'
import Notes from './Notes'
import Quizzes from './Quizzes'
import StudyPath from './StudyPath'

interface Props {
  presetNoteId?: string // open the session setup with just this note ticked
  quizDeckId?: string // open the deck quiz with this deck chosen
  subjectId: string // everything on this page belongs to this subject
  onImport: () => void // go to the Import tab
}

/**
 * The one "Study Session" tab, for one subject: the study path, focused sessions (quiz or notes with Focus Lock), flashcards (decks and
 * smart review), your notes and the note generator, and a quick practice quiz, all on one page.
 */
export default function StudyHub({
  presetNoteId = '',
  quizDeckId = '',
  subjectId,
  onImport,
}: Props) {
  return (
    <div className="study-stack">
      <section>
        <StudyPath subjectId={subjectId} onImport={onImport} />
      </section>
      <section>
        <h2 className="sec-title">
          <span className="hl-title">Focused session</span>
        </h2>
        <FocusSetup key={presetNoteId} presetNoteId={presetNoteId} subjectId={subjectId} />
      </section>
      <section>
        <h2 className="sec-title">
          <span className="hl-title">Flashcards</span>
        </h2>
        <Flashcards subjectId={subjectId} />
      </section>
      <section>
        <h2 className="sec-title">
          <span className="hl-title">Notes</span>
        </h2>
        <Notes subjectId={subjectId} />
      </section>
      <details className="fold" key={quizDeckId} open={!!quizDeckId}>
        <summary>Quick quiz from a flashcard deck (opens full screen)</summary>
        <Quizzes presetDeckId={quizDeckId} subjectId={subjectId} />
      </details>
    </div>
  )
}
