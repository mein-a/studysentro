import { useState, type FormEvent } from 'react'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import {
  WEB_SOURCES,
  fetchPage,
  searchWeb,
  type WebResult,
  type WebSource,
} from '../../services/webSources'
import type { Subject } from '../../types/subject'

/** Ideas to start from, so the box is never blank. */
const SUGGESTIONS = [
  'Digital logic',
  'Data structure',
  'Algorithm',
  'Cell biology',
  'Photosynthesis',
  'Supply and demand',
]

export interface Picked {
  title: string
  text: string
  url: string
  subjectId: string // '' = create a new subject named after the page
}

/**
 * "Browse the web": search Wikipedia, Wikibooks or Wikiversity, then add a page to one of your subjects
 * (or start a new subject from it). The page text is imported like an uploaded document, so the
 * flashcards, questions, notes and study path are made for you, and the link is kept in the Library.
 */
export default function BrowseWeb({
  subjects,
  defaultSubjectId,
  onPick,
  onClose,
}: {
  subjects: Subject[]
  defaultSubjectId: string
  onPick: (p: Picked) => void
  onClose: () => void
}) {
  const [source, setSource] = useState<WebSource>('wikipedia')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<WebResult[] | null>(null)
  const [busy, setBusy] = useState('') // 'search' or the title being added
  const [error, setError] = useState('')
  const [target, setTarget] = useState(defaultSubjectId || subjects[0]?.id || '')

  const search = async (q = query, src = source) => {
    if (!q.trim()) return setError('Type a topic to search for.')
    setBusy('search')
    setError('')
    try {
      setResults(await searchWeb(src, q.trim()))
    } catch (e) {
      setResults(null)
      setError((e as Error).message)
    } finally {
      setBusy('')
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    void search()
  }

  const add = async (r: WebResult) => {
    setBusy(r.title)
    setError('')
    try {
      const page = await fetchPage(source, r.title)
      onPick({ ...page, subjectId: target })
    } catch (e) {
      setError((e as Error).message)
      setBusy('')
    }
  }

  return (
    <Modal title="Browse the web for study material" onClose={onClose}>
      <p className="small muted">
        Search free educational sites, then add a page to a subject. It is imported like a document:
        flashcards, quiz questions, notes and a study path are made from it, and the link is saved
        in your Library.
      </p>
      <div className="chips" role="tablist" aria-label="Where to search">
        {WEB_SOURCES.map((s) => (
          <button
            key={s.id}
            role="tab"
            className="chip"
            aria-selected={source === s.id}
            aria-pressed={source === s.id}
            onClick={() => {
              setSource(s.id)
              setResults(null)
            }}
            title={s.about}
          >
            {s.label}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="row" noValidate style={{ margin: '10px 0' }}>
        <input
          className="input"
          style={{ flex: 1, minWidth: 180 }}
          aria-label="Search topic"
          placeholder={`Search ${WEB_SOURCES.find((s) => s.id === source)!.label}, e.g. Binary search`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
        <Button type="submit" variant="primary" disabled={busy === 'search'}>
          {busy === 'search' ? 'Searching…' : 'Search'}
        </Button>
      </form>
      <div className="chips" style={{ marginBottom: 8 }}>
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            className="chip"
            onClick={() => {
              setQuery(s)
              void search(s)
            }}
          >
            {s}
          </button>
        ))}
      </div>
      <label className="field">
        <span>Add the page to</span>
        <select className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          <option value="">➕ A new subject named after the page</option>
        </select>
      </label>
      {error && (
        <p className="err small" role="alert">
          {error}
        </p>
      )}
      {results && results.length === 0 && (
        <p className="small muted">No pages found. Try other words.</p>
      )}
      <div style={{ maxHeight: 280, overflowY: 'auto' }}>
        {results?.map((r) => (
          <div className="list-item" key={r.url} style={{ alignItems: 'flex-start' }}>
            <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
              <a href={r.url} target="_blank" rel="noopener noreferrer">
                <strong>{r.title}</strong>
              </a>
              <div className="small muted">{r.snippet}</div>
            </div>
            <Button size="sm" variant="accent" disabled={!!busy} onClick={() => add(r)}>
              {busy === r.title ? 'Adding…' : 'Add'}
            </Button>
          </div>
        ))}
      </div>
      <p className="small muted">
        Text from Wikipedia, Wikibooks and Wikiversity is free to use under the CC BY-SA licence;
        the Library keeps the link to the original page. Other websites can't be read from the
        browser, so for those use “+ Add link or note”.
      </p>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <Button onClick={onClose}>Close</Button>
      </div>
    </Modal>
  )
}
