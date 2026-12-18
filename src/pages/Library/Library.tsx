import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import Card from '../../components/common/Card'
import Button from '../../components/common/Button'
import Input from '../../components/common/Input'
import Modal from '../../components/common/Modal'
import SearchBar from '../../components/common/SearchBar'
import EmptyState from '../../components/feedback/EmptyState'
import ErrorMessage from '../../components/feedback/ErrorMessage'
import { useAuth } from '../../hooks/useAuth'
import { subjectService } from '../../services/subjectService'
import { resourceService } from '../../services/resourceService'
import type { Subject } from '../../types/subject'
import type { Resource } from '../../types/resource'

// What is typed in the subject form.
type SubjectFormValues = { name: string; description: string }
// What is typed in the resource form. `location` is the URL, note text or file name, depending on `type`.
type ResourceFormValues = {
  title: string
  description: string
  type: Resource['type']
  location: string
  subjectId: string
}
/** True for addresses starting with http:// or https:// (so we never make a clickable link from anything else). */
const isWebLink = (u: string) => /^https?:\/\//i.test(u)

/**
 * My Library: your subjects, and the documents, links and notes filed under them.
 * Import Document records a file's name (the file itself is not uploaded yet).
 */
export default function Library() {
  // Who is logged in; `uid` is the key all data is saved under.
  const { user } = useAuth()
  const uid = user!.id
  // Saved subjects and resources.
  const [subjects, setSubjects] = useState(() => subjectService.list(uid))
  const [resources, setResources] = useState(() => resourceService.list(uid))
  // The subject chosen in the filter drop-down ('' = all subjects).
  const [filter, setFilter] = useState('')
  // Text typed in the search box.
  const [searchText, setSearchText] = useState('')
  // A message shown at the top of the page if saving fails.
  const [pageError, setPageError] = useState('')
  // The subject pop-up: a Subject being edited, 'new' for a new one, or null when closed.
  const [subjectDialog, setSubjectDialog] = useState<Subject | 'new' | null>(null)
  // The resource pop-up: same idea as above.
  const [resourceDialog, setResourceDialog] = useState<Resource | 'new' | null>(null)
  // What is currently typed in each form.
  const [subjectForm, setSubjectForm] = useState<SubjectFormValues>({ name: '', description: '' })
  const [resourceForm, setResourceForm] = useState<ResourceFormValues>({
    title: '',
    description: '',
    type: 'link',
    location: '',
    subjectId: '',
  })
  // Validation messages for the form fields.
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  // A hidden file input that the Import Document button clicks for us.
  const fileRef = useRef<HTMLInputElement>(null)
  /** The label shown on a document card, e.g. "PDF Document" or "Link". */
  const kind = (r: Resource) =>
    r.type === 'link'
      ? 'Link'
      : r.type === 'note'
        ? 'Note'
        : /\.pdf$/i.test(r.location)
          ? 'PDF Document'
          : 'Study Material'
  // Only the file name is recorded for now; the file itself is not uploaded until storage is connected.
  /** A file was chosen: open the resource form pre-filled with its name so the user picks a subject. */
  const onImport = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    setFieldErrors({})
    setResourceForm({
      title: f.name.replace(/\.[^.]+$/, ''),
      description: '',
      type: 'file',
      location: f.name,
      subjectId: filter,
    })
    setResourceDialog('new')
  }
  /** Re-reads subjects and resources after a change so the page updates. */
  const reload = () => {
    setSubjects(subjectService.list(uid))
    setResources(resourceService.list(uid))
  }
  /** Runs a save action, then reloads. If it fails, shows the error instead of crashing. */
  const runSafely = (fn: () => void) => {
    try {
      fn()
      reload()
      setPageError('')
    } catch (e) {
      setPageError((e as Error).message)
    }
  }

  /** Subject form submitted: needs a name that is not already used, then creates or updates it. */
  const saveSubject = (e: FormEvent) => {
    e.preventDefault()
    if (!subjectForm.name.trim()) return setFieldErrors({ name: 'Subject name is required.' })
    if (
      subjects.some(
        (s) =>
          s.name.toLowerCase() === subjectForm.name.trim().toLowerCase() &&
          (subjectDialog === 'new' || s.id !== (subjectDialog as Subject).id),
      )
    )
      return setFieldErrors({ name: 'You already have a subject with this name.' })
    runSafely(() =>
      subjectDialog === 'new'
        ? subjectService.add(uid, {
            name: subjectForm.name.trim(),
            description: subjectForm.description,
          })
        : subjectService.update(uid, (subjectDialog as Subject).id, {
            name: subjectForm.name.trim(),
            description: subjectForm.description,
          }),
    )
    setSubjectDialog(null)
  }
  /** Resource form submitted: needs a title and subject (and a valid web address for links). */
  const saveResource = (e: FormEvent) => {
    e.preventDefault()
    const x: Record<string, string> = {}
    if (!resourceForm.title.trim()) x.title = 'Title is required.'
    if (!resourceForm.subjectId)
      x.subjectId = subjects.length ? 'Choose a subject.' : 'Create a subject first.'
    if (resourceForm.type === 'link' && !isWebLink(resourceForm.location))
      x.location = 'Enter a link starting with http:// or https://'
    setFieldErrors(x)
    if (Object.keys(x).length) return
    runSafely(() =>
      resourceDialog === 'new'
        ? resourceService.add(uid, { ...resourceForm, title: resourceForm.title.trim() })
        : resourceService.update(uid, (resourceDialog as Resource).id, {
            ...resourceForm,
            title: resourceForm.title.trim(),
          }),
    )
    setResourceDialog(null)
  }
  /** Deletes a subject after confirming, together with all the resources filed under it. */
  const deleteSubject = (s: Subject) =>
    confirm(`Delete "${s.name}" and its resources?`) &&
    runSafely(() => {
      resources
        .filter((r) => r.subjectId === s.id)
        .forEach((r) => resourceService.remove(uid, r.id))
      subjectService.remove(uid, s.id)
      if (filter === s.id) setFilter('')
    })
  // The resources to display: matching the chosen subject and the search text.
  const shown = resources.filter(
    (r) =>
      (!filter || r.subjectId === filter) &&
      (r.title + r.description).toLowerCase().includes(searchText.toLowerCase()),
  )
  /** Looks up a subject's name from its id. */
  const subjectName = (id: string) => subjects.find((s) => s.id === id)?.name ?? '—'

  return (
    <div className="grid">
      <ErrorMessage message={pageError} />
      {/* Subjects: cards with Edit and Delete */}
      <Card
        title="Subjects"
        action={
          <Button
            variant="accent"
            size="sm"
            onClick={() => {
              setFieldErrors({})
              setSubjectForm({ name: '', description: '' })
              setSubjectDialog('new')
            }}
          >
            + New subject
          </Button>
        }
      >
        {subjects.length === 0 ? (
          <EmptyState
            title="No subjects yet"
            text="Subjects group your resources, tasks and study tools."
          />
        ) : (
          <div className="grid g3">
            {subjects.map((s) => (
              <div className="card" key={s.id} style={{ boxShadow: 'none' }}>
                <h3>{s.name}</h3>
                <p className="small muted">{s.description || 'No description'}</p>
                <p className="small">
                  {resources.filter((r) => r.subjectId === s.id).length} resources
                </p>
                <div className="row">
                  <Button
                    size="sm"
                    onClick={() => {
                      setFieldErrors({})
                      setSubjectForm({ name: s.name, description: s.description })
                      setSubjectDialog(s)
                    }}
                  >
                    Edit
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => deleteSubject(s)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      {/* Documents: search, subject filter, Import Document and Add link or note, then cards */}
      <Card
        title="Your Documents"
        action={
          <div className="row">
            <span className="muted small">
              {resources.length} file{resources.length === 1 ? '' : 's'}
            </span>
            <input
              ref={fileRef}
              type="file"
              hidden
              accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md"
              onChange={onImport}
              aria-label="Import document"
            />
            <Button variant="accent" size="sm" onClick={() => fileRef.current?.click()}>
              ⬆ Import Document
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setFieldErrors({})
                setResourceForm({
                  title: '',
                  description: '',
                  type: 'link',
                  location: '',
                  subjectId: filter,
                })
                setResourceDialog('new')
              }}
            >
              + Add link or note
            </Button>
          </div>
        }
      >
        <div className="row" style={{ marginBottom: 12 }}>
          <SearchBar
            value={searchText}
            onChange={setSearchText}
            placeholder="Search your documents…"
          />
          <select
            className="input"
            style={{ maxWidth: 220 }}
            aria-label="Filter by subject"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        {shown.length === 0 ? (
          <EmptyState
            title={resources.length ? 'No matches' : 'No documents yet'}
            text={
              resources.length
                ? 'Try another search or subject.'
                : 'Import a document, or add a link or note.'
            }
          />
        ) : (
          <div className="grid g3">
            {shown.map((r) => (
              <div className="card doc" key={r.id} style={{ boxShadow: 'none' }}>
                <h3>
                  {r.type === 'link' && isWebLink(r.location) ? (
                    <a href={r.location} target="_blank" rel="noopener noreferrer">
                      {r.title}
                    </a>
                  ) : (
                    r.title
                  )}
                </h3>
                <span className="small muted">{kind(r)}</span>
                <span className="small muted">
                  {subjectName(r.subjectId)}
                  {r.description ? ` · ${r.description}` : ''}
                </span>
                <div className="row" style={{ marginTop: 6 }}>
                  <Button
                    size="sm"
                    onClick={() => {
                      setFieldErrors({})
                      setResourceForm({
                        title: r.title,
                        description: r.description,
                        type: r.type,
                        location: r.location,
                        subjectId: r.subjectId,
                      })
                      setResourceDialog(r)
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    aria-label={`Delete ${r.title}`}
                    onClick={() =>
                      confirm(`Delete "${r.title}"?`) &&
                      runSafely(() => resourceService.remove(uid, r.id))
                    }
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
      {/* Pop-up form for adding or editing a subject */}
      {subjectDialog && (
        <Modal
          title={subjectDialog === 'new' ? 'New subject' : 'Edit subject'}
          onClose={() => setSubjectDialog(null)}
        >
          <form onSubmit={saveSubject} noValidate>
            <Input
              label="Name"
              value={subjectForm.name}
              onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
              error={fieldErrors.name}
              autoFocus
            />
            <Input
              label="Description"
              multiline
              value={subjectForm.description}
              onChange={(e) => setSubjectForm({ ...subjectForm, description: e.target.value })}
            />
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <Button onClick={() => setSubjectDialog(null)}>Cancel</Button>
              <Button type="submit" variant="primary">
                Save
              </Button>
            </div>
          </form>
        </Modal>
      )}
      {/* Pop-up form for adding or editing a document, link or note */}
      {resourceDialog && (
        <Modal
          title={resourceDialog === 'new' ? 'Add resource' : 'Edit resource'}
          onClose={() => setResourceDialog(null)}
        >
          <form onSubmit={saveResource} noValidate>
            <Input
              label="Title"
              value={resourceForm.title}
              onChange={(e) => setResourceForm({ ...resourceForm, title: e.target.value })}
              error={fieldErrors.title}
              autoFocus
            />
            <label className="field">
              <span>Subject</span>
              <select
                className="input"
                value={resourceForm.subjectId}
                onChange={(e) => setResourceForm({ ...resourceForm, subjectId: e.target.value })}
              >
                <option value="">Choose…</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              {fieldErrors.subjectId && (
                <div className="err" role="alert">
                  {fieldErrors.subjectId}
                </div>
              )}
            </label>
            <label className="field">
              <span>Type</span>
              <select
                className="input"
                value={resourceForm.type}
                onChange={(e) =>
                  setResourceForm({ ...resourceForm, type: e.target.value as Resource['type'] })
                }
              >
                <option value="link">Link</option>
                <option value="note">Note</option>
                <option value="file">File reference</option>
              </select>
            </label>
            <Input
              label={
                resourceForm.type === 'link'
                  ? 'URL'
                  : resourceForm.type === 'file'
                    ? 'File name or location'
                    : 'Note text'
              }
              multiline={resourceForm.type === 'note'}
              value={resourceForm.location}
              onChange={(e) => setResourceForm({ ...resourceForm, location: e.target.value })}
              error={fieldErrors.location}
            />
            <Input
              label="Description"
              value={resourceForm.description}
              onChange={(e) => setResourceForm({ ...resourceForm, description: e.target.value })}
            />
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <Button onClick={() => setResourceDialog(null)}>Cancel</Button>
              <Button type="submit" variant="primary">
                Save
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  )
}
