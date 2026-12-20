import Modal from './Modal'
import { NewSubjectForm } from '../../pages/StudyTools/SubjectBar'
import type { Subject } from '../../types/subject'

/**
 * A pop-up card shown when there is no subject yet. Subjects are shared by My Library and the Study
 * Session: documents, flashcards, quizzes, notes and study paths all live inside a subject, so the first
 * step is always to create one.
 */
export default function SubjectPopup({
  onCreated,
  onClose,
  closeLabel = 'Not now',
}: {
  onCreated: (s: Subject) => void
  onClose: () => void
  closeLabel?: string
}) {
  return (
    <Modal title="Create a subject first" onClose={onClose}>
      <p>
        A <strong>subject</strong> (for example “Digital Logic Design”) holds your documents,
        flashcards, quizzes, notes and study path. The same subjects appear in My Library and in the
        Study Session, so create one to get started.
      </p>
      <NewSubjectForm onCreated={onCreated} onCancel={onClose} cancelLabel={closeLabel} />
    </Modal>
  )
}
