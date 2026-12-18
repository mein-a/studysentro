import Flashcards from './Flashcards'
import FocusSetup from './FocusSetup'
import Notes from './Notes'
import Quizzes from './Quizzes'

interface Props {
  presetNoteId?: string // open the session setup with just this note ticked
  quizDeckId?: string // open the deck quiz with this deck chosen
}

/**
 * The one "Study Session" tab: focused sessions (quiz or notes with Focus Lock), flashcards (decks and
 * smart review), your notes and the note generator, and a quick practice quiz, all on one page.
 */
export default function StudyHub({ presetNoteId = '', quizDeckId = '' }: Props) {
  return (
    <div className="study-stack">
      <section>
        <h2 className="sec-title">
          <span className="hl-title">Focused session</span>
        </h2>
        <FocusSetup key={presetNoteId} presetNoteId={presetNoteId} />
      </section>
      <section>
        <h2 className="sec-title">
          <span className="hl-title">Flashcards</span>
        </h2>
        <Flashcards />
      </section>
      <section>
        <h2 className="sec-title">
          <span className="hl-title">Notes</span>
        </h2>
        <Notes />
      </section>
      <details className="fold" key={quizDeckId} open={!!quizDeckId}>
        <summary>Practice quiz from a flashcard deck (no timer lock)</summary>
        <Quizzes presetDeckId={quizDeckId} />
      </details>
    </div>
  )
}
