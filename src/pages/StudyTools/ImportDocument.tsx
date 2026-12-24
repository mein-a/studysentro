import { useEffect, useMemo, useRef, useState } from 'react'
import Button from '../../components/common/Button'
import Card from '../../components/common/Card'
import { useAuth } from '../../hooks/useAuth'
import {
  activeProvider,
  aiAvailable,
  aiCards,
  aiNotes,
  aiQuestions,
  friendlyAiError,
  providerLabel,
} from '../../services/aiService'
import {
  cardService,
  deckService,
  newCardFields,
  noteService,
  questionService,
} from '../../services/studyService'
import { resourceService } from '../../services/resourceService'
import { subjectService } from '../../services/subjectService'
import { makeFlashcardSet, type GeneratedCard } from '../../utils/generate'
import { extractColumnTables, makeTermTable } from '../../utils/noteTable'
import { makeRuleQuestions, type QuestionDraft } from '../../utils/ruleQuestions'
import { makeSummary } from '../../utils/noteTools'
import { MIN_QUIZ_CARDS } from '../../utils/quiz'
import { ACCEPTED, readDocument, type ReadResult } from '../../utils/readDocument'
import { checkLearningMaterial } from '../../utils/relevance'
import { cleanBullets, readMinutes, splitIntoTopics, toTopicMarkdown } from '../../utils/topics'

interface Props {
  subjectId: string // the subject the document is imported into (chosen at the top of the page)
  /** Switches the Study Tools tab (used by the buttons after a deck is created). */
  onOpen: (tab: 'flashcards' | 'quizzes' | 'notes', deckId: string) => void
}

/** Runs one job and reports success or failure instead of throwing. */
const settle = <T,>(job: () => Promise<T>): Promise<PromiseSettledResult<T>> =>
  job().then(
    (value) => ({ status: 'fulfilled', value }) as const,
    (reason) => ({ status: 'rejected', reason }) as const,
  )

interface AiResult {
  cards: GeneratedCard[]
  questions: QuestionDraft[]
  notes: string
}

/**
 * Asks the cloud AI for questions, flashcards and notes (the three jobs run together). A part that fails comes back empty (and `failed` says why)
 * so the caller can use the rule-based tools for it.
 */
async function runAi(title: string, text: string): Promise<{ ai: AiResult; failed: string }> {
  const questionsJob = () => aiQuestions(title, text, 12)
  const cardsJob = () => aiCards(title, text, 16)
  const notesJob = () => aiNotes(title, text)
  const [q, c, n] = await Promise.all([settle(questionsJob), settle(cardsJob), settle(notesJob)])
  const bad = [q, c, n].find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined
  return {
    failed: bad ? friendlyAiError(String(bad.reason?.message ?? 'unknown error')) : '',
    ai: {
      questions: q.status === 'fulfilled' ? q.value : [],
      cards:
        c.status === 'fulfilled'
          ? c.value.map((x) => ({ front: x.front, back: x.back, kind: 'term' as const }))
          : [],
      notes: n.status === 'fulfilled' ? n.value : '',
    },
  }
}

/** The rule-based note: key points, the text divided into topics, and any tables found. */
function ruleNotes(text: string, title: string): string {
  // Table rows are taken out of the running text and shown once, as real tables.
  const { tables: found, rest } = extractColumnTables(text)
  const terms = makeTermTable(rest)
  const tables = terms ? [...found, terms] : found
  return (
    `## Key points\n${makeSummary(rest, 6)}\n\n${toTopicMarkdown(rest, title)}` +
    (tables.length ? `\n\n## Tables\n${tables.join('\n\n')}` : '')
  )
}

/** Human-readable name for how the text was read. */
const METHOD_LABEL: Record<ReadResult['method'], string> = {
  text: 'a text file',
  docx: 'a Word document',
  pdf: 'a PDF',
  ocr: 'a picture or scan (read with OCR)',
}

/**
 * Import tab: choose a document or a photo of notes (printed or handwritten), check that it looks like
 * study material, then turn it into a flashcard deck, a quiz and a note. Files that don't look like
 * learning material are rejected with the reasons. Reading the file happens in the browser; only the text is sent to the AI (Gemini) when it is on. The AI is optional; the rule-based fallback is not AI.
 */
export default function ImportDocument({ onOpen, subjectId }: Props) {
  const { user } = useAuth()
  const userId = user!.id
  const subjects = subjectService.list(userId)
  const fileRef = useRef<HTMLInputElement>(null)

  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState({ message: '', fraction: 0 })
  const [error, setError] = useState('')
  const [file, setFile] = useState<{ name: string; read: ReadResult } | null>(null)
  const [text, setText] = useState('') // the extracted text; the student can correct it
  const [override, setOverride] = useState(false) // "use it anyway" after a rejection
  const [skipped, setSkipped] = useState<Set<string>>(new Set()) // fronts of cards that were unticked
  const [deckName, setDeckName] = useState('')
  const [saveNote, setSaveNote] = useState(true)
  const [createdDeckId, setCreatedDeckId] = useState('')
  const [auto, setAuto] = useState(false) // automatic import is running
  const [autoMsg, setAutoMsg] = useState('')
  // "Review before saving" keeps the old step-by-step flow; off (default) saves everything automatically.
  const [review, setReview] = useState(() => localStorage.getItem('ss.importReview') === '1')
  const [result, setResult] = useState<{
    cards: number
    questions: number
    topics: number
    source: string
    note: string
  } | null>(null)
  // Result of "Generate with AI" (null = not used; the rule-based drafts are shown instead).
  const [ai, setAi] = useState<AiResult | null>(null)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiNote, setAiNote] = useState('') // what happened with the AI (shown under the button)
  const [skippedQ, setSkippedQ] = useState<Set<string>>(new Set()) // prompts of unticked questions

  // The checks and the card drafts are recomputed whenever the text is edited.
  const verdict = useMemo(
    () => (file ? checkLearningMaterial(text, file.read.confidence) : null),
    [file, text],
  )
  const accepted = !!verdict && (verdict.ok || override)
  const ruleDrafts = useMemo(() => (accepted ? makeFlashcardSet(text) : []), [accepted, text])
  const drafts = ai?.cards.length ? ai.cards : ruleDrafts
  // Quiz questions: written by AI when it was used, otherwise built by the rule-based writer.
  const ruleQuestions = useMemo(
    () => (accepted ? makeRuleQuestions(text, deckName.trim() || file?.name || 'Notes') : []),
    [accepted, text, deckName, file],
  )
  const questions = ai?.questions.length ? ai.questions : ruleQuestions
  const keptQuestions = questions.filter((q) => !skippedQ.has(q.prompt))
  // The topics the text will be divided into when it is saved as a note.
  const topics = useMemo(
    () => (accepted ? splitIntoTopics(text, deckName.trim() || file?.name || 'Notes') : []),
    [accepted, text, deckName, file],
  )
  const kept = drafts.filter((d) => !skipped.has(d.front))
  const quizReady =
    keptQuestions.length > 0 ||
    new Set(kept.map((d) => d.back.trim().toLowerCase())).size >= MIN_QUIZ_CARDS

  /** Asks the AI for questions, flashcards and structured notes. Each part falls back to the rules if it fails. */
  const generateWithAi = async () => {
    setAiBusy(true)
    setAiNote('')
    const title = deckName.trim() || file?.name || 'Notes'
    const provider = providerLabel()
    const { ai: result, failed } = await runAi(title, text)
    setAi(result)
    setSkipped(new Set())
    setSkippedQ(new Set())
    setAiNote(
      failed
        ? `Part of the AI request failed: ${failed}.`
        : `Written by the ${provider}. Read them through and untick anything wrong.`,
    )
    setAiBusy(false)
  }

  /**
   * A page picked in My Library › Browse the web arrives as text (not a file). It goes through the same
   * steps as an uploaded document: shown for review, or imported automatically.
   */
  useEffect(() => {
    let raw: string | null = null
    try {
      raw = sessionStorage.getItem('ss.pendingImport')
      sessionStorage.removeItem('ss.pendingImport')
    } catch {
      /* ignore */
    }
    if (!raw) return
    try {
      const p = JSON.parse(raw) as { name: string; text: string; url: string }
      setFile({ name: p.name, read: { text: p.text, method: 'text' } })
      setText(p.text)
      setDeckName(p.name)
      if (!review && checkLearningMaterial(p.text).ok) void autoImport(p.text, p.name, p.url)
    } catch {
      /* ignore a damaged hand-over */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Reads the chosen file (OCR for pictures) and shows its text for review. */
  const handleFile = async (chosen: File) => {
    setBusy(true)
    setError('')
    setFile(null)
    setOverride(false)
    setSkipped(new Set())
    setCreatedDeckId('')
    setResult(null)
    setAi(null)
    setAiNote('')
    setSkippedQ(new Set())
    try {
      const read = await readDocument(chosen, (message, fraction) =>
        setProgress({ message, fraction }),
      )
      setFile({ name: chosen.name, read })
      setText(
        cleanBullets(read.text)
          .replace(/\r/g, '')
          .replace(/[ \t]+\n/g, '\n')
          .trim(),
      )
      const name = chosen.name.replace(/\.[^.]+$/, '')
      setDeckName(name)
      const cleaned = cleanBullets(read.text)
        .replace(/\r/g, '')
        .replace(/[ \t]+\n/g, '\n')
        .trim()
      // A study document is imported automatically; anything else shows the rejection below.
      if (!review && checkLearningMaterial(cleaned, read.confidence).ok) {
        setBusy(false)
        await autoImport(cleaned, name, chosen.name)
      }
    } catch (e) {
      setError((e as Error).message || 'Could not read that file.')
    } finally {
      setBusy(false)
      if (fileRef.current) fileRef.current.value = '' // allow choosing the same file again
    }
  }

  /** Saves a deck, its flashcards, quiz questions and (optionally) a note into the current subject. */
  const saveAll = (content: {
    name: string
    cards: GeneratedCard[]
    questions: QuestionDraft[]
    notes: string // '' = no note
    fileName: string // the imported file, listed in My Library
  }) => {
    const deck = deckService.add(userId, {
      name: content.name,
      subjectId,
      createdAt: new Date().toISOString(),
    })
    content.cards.forEach((c) =>
      cardService.add(userId, {
        deckId: deck.id,
        front: c.front,
        back: c.back,
        ...newCardFields(),
      }),
    )
    let noteId = ''
    if (content.notes) {
      noteId = noteService.add(userId, {
        title: content.name,
        subjectId,
        body: content.notes,
        createdAt: new Date().toISOString(),
      }).id
    }
    // The question bank: complete questions with four choices, kept apart from the flashcards.
    content.questions.forEach((q) =>
      questionService.add(userId, {
        ...q,
        subjectId,
        deckId: deck.id,
        noteId,
        createdAt: new Date().toISOString(),
      }),
    )
    // The file is also listed in My Library under the same subject, so the two pages stay connected.
    if (content.fileName)
      resourceService.add(userId, {
        subjectId,
        title: content.name,
        description: `Imported in Study Session: ${content.cards.length} flashcards, ${content.questions.length} questions`,
        type: /^https?:\/\//i.test(content.fileName) ? 'link' : 'file',
        location: content.fileName,
      })
    return deck.id
  }

  /** Creates the deck from the ticked cards, plus a note if chosen (the review-first path). */
  const createDeck = () => {
    if (!deckName.trim()) return setError('Give the deck a name.')
    if (kept.length === 0) return setError('Tick at least one card to keep.')
    try {
      // AI notes already have headings, bullets, tables and diagrams; otherwise use the rule-based note.
      const notes = saveNote ? ai?.notes || ruleNotes(text, deckName.trim() || 'Notes') : ''
      setResult({
        cards: kept.length,
        questions: keptQuestions.length,
        topics: topics.length,
        source: ai ? providerLabel() : 'rule-based tools',
        note: '',
      })
      setCreatedDeckId(
        saveAll({
          name: deckName.trim(),
          cards: kept,
          questions: keptQuestions,
          notes,
          fileName: file?.name ?? '',
        }),
      )
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  /**
   * Automatic import: writes the cards, questions and notes with the AI (when one is on) and saves them
   * straight into the subject. Any part the AI could not write is made by the rule-based tools instead.
   */
  const autoImport = async (body: string, name: string, fileName: string) => {
    setAuto(true)
    setError('')
    try {
      const title = name.trim() || 'Notes'
      const usingAi = aiAvailable()
      const provider = providerLabel()
      let made: AiResult = { cards: [], questions: [], notes: '' }
      let failed = ''
      if (usingAi) {
        setAutoMsg('AI is writing your flashcards, questions and notes…')
        const r = await runAi(title, body)
        made = r.ai
        failed = r.failed
      }
      setAutoMsg('Saving into your subject…')
      const cards = made.cards.length ? made.cards : makeFlashcardSet(body)
      const questions = made.questions.length ? made.questions : makeRuleQuestions(body, title)
      const notes = made.notes || ruleNotes(body, title)
      if (cards.length === 0 && questions.length === 0 && !notes)
        throw new Error('Nothing usable could be made from this text.')
      const deckId = saveAll({ name: title, cards, questions, notes, fileName })
      const parts = [
        made.cards.length ? 'flashcards' : '',
        made.questions.length ? 'questions' : '',
        made.notes ? 'notes' : '',
      ].filter(Boolean)
      setResult({
        cards: cards.length,
        questions: questions.length,
        topics: splitIntoTopics(body, title).length,
        source: !usingAi
          ? 'rule-based tools'
          : parts.length === 3
            ? provider
            : parts.length
              ? `${provider} (${parts.join(', ')}) and rule-based tools for the rest`
              : 'rule-based tools',
        note: failed
          ? `The AI could not write everything (${failed}), so the rules filled the gaps.`
          : '',
      })
      setCreatedDeckId(deckId)
    } catch (e) {
      setError((e as Error).message || 'Automatic import failed.')
    } finally {
      setAuto(false)
      setAutoMsg('')
    }
  }

  const wordCount = text.split(/\s+/).filter(Boolean).length

  return (
    <div className="grid">
      <Card title="Import a document or notes">
        <p className="small muted">
          Choose a .txt, .md, .docx or .pdf file, or a <strong>photo or scan of notes</strong>{' '}
          (printed or handwritten). StudySentro reads the text, checks that it looks like study
          material, then makes flashcards, quiz questions and a note. Reading the file happens in
          your browser. You can then write the questions, cards and notes with AI (needs the cloud
          connection), or use the built-in rule-based tools, which are not AI. Handwriting is read
          less accurately than print, so check the text and cards before keeping them.
        </p>
        {aiAvailable() && (
          <p className="small muted">
            Privacy: when the AI is on, the text of your document is sent to Google Gemini to write
            the cards, questions and notes. Don't import anything private.
          </p>
        )}
        <label className="small" style={{ display: 'block', margin: '8px 0' }}>
          <input
            type="checkbox"
            checked={review}
            onChange={(e) => {
              setReview(e.target.checked)
              localStorage.setItem('ss.importReview', e.target.checked ? '1' : '0')
            }}
          />{' '}
          Let me review the cards and questions before saving (otherwise a study document is saved
          into this subject automatically
          {aiAvailable() ? `, written by the ${providerLabel()}` : ''})
        </label>
        <input
          ref={fileRef}
          type="file"
          accept={ACCEPTED}
          hidden
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />
        <Button variant="accent" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? 'Reading…' : 'Choose file or photo'}
        </Button>
        {auto && (
          <div style={{ marginTop: 12 }} role="status">
            <progress style={{ width: '100%' }} />
            <div className="small muted">{autoMsg}</div>
          </div>
        )}
        {busy && (
          <div style={{ marginTop: 12 }} role="status">
            <progress value={progress.fraction} max={1} style={{ width: '100%' }} />
            <div className="small muted">{progress.message}</div>
          </div>
        )}
        {error && (
          <p className="err small" role="alert">
            {error}
          </p>
        )}
      </Card>

      {file && verdict && !createdDeckId && (
        <Card title={`Text found in ${file.name}`}>
          <p className="small muted">
            Read from {METHOD_LABEL[file.read.method]} · {wordCount} words
            {file.read.confidence !== undefined &&
              ` · OCR confidence ${Math.round(file.read.confidence)}%`}
          </p>
          {file.read.method === 'ocr' && (
            <p className="small">
              Look for misread words (especially in handwriting) and fix them below. The cards and
              the check update as you edit.
            </p>
          )}
          <textarea
            className="input"
            rows={10}
            aria-label="Extracted text"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Card>
      )}

      {file && verdict && !verdict.ok && !override && !createdDeckId && !auto && (
        <Card title="Document rejected">
          <p role="alert">
            <strong>{file.name}</strong> doesn't look like study material, so no cards were made.
          </p>
          <ul>
            {verdict.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
          <p className="small muted">
            The check counts study-style wording, definitions and headings. It can be wrong, so if
            this is real study material you can correct the text above or use it anyway.
          </p>
          <Button
            size="sm"
            onClick={() => {
              setOverride(true)
              if (!review) void autoImport(text, deckName, file?.name ?? '')
            }}
          >
            It is study material — use it anyway
          </Button>
        </Card>
      )}

      {accepted && !createdDeckId && !auto && (review || !verdict?.ok) && (
        <Card title={verdict?.ok ? 'Looks like study material' : 'Using it anyway'}>
          <p className="small muted">
            {drafts.length} cards suggested ({kept.length} ticked). Untick any you don't want.
          </p>
          <div className="row two">
            <label className="field">
              <span>Deck name</span>
              <input
                className="input"
                value={deckName}
                onChange={(e) => setDeckName(e.target.value)}
              />
            </label>
            <div className="field">
              <span>Subject</span>
              <div className="input" style={{ display: 'flex', alignItems: 'center' }}>
                {subjects.find((x) => x.id === subjectId)?.name ?? 'Choose a subject above'}
              </div>
            </div>
          </div>
          <div className="card-soft" style={{ margin: '12px 0' }}>
            <div className="row" style={{ alignItems: 'center' }}>
              <Button variant="accent" disabled={!aiAvailable() || aiBusy} onClick={generateWithAi}>
                {aiBusy
                  ? 'AI is writing…'
                  : ai
                    ? `Write again with AI (${providerLabel()})`
                    : `Generate with AI (${providerLabel()})`}
              </Button>
              <span className="small muted" style={{ flex: 1 }}>
                {activeProvider() === 'cloud'
                  ? 'Proper questions with four plausible choices, flashcards and notes with tables and diagrams.'
                  : 'No AI is on (not connected to the cloud, or switched off in Settings › AI source): the rule-based tools are used.'}
              </span>
            </div>
            {aiNote && (
              <p className="small" role="status">
                {aiNote}
              </p>
            )}
          </div>
          {topics.length > 0 && !ai?.notes && (
            <>
              <h3>
                Topics found ({topics.length}){' '}
                <span className="small muted">· {readMinutes(wordCount)} min read in total</span>
              </h3>
              <ol className="small">
                {topics.map((t) => (
                  <li key={t.id}>
                    <strong>{t.title}</strong>{' '}
                    <span className="muted">
                      · {t.words} words{t.auto ? ' · named from its main words' : ''}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="small muted">
                The note is saved divided like this. Headings in your file (like “# Title”, “1.
                Title” or CAPITAL LETTERS) start a new topic; text without headings is split into
                parts of about 170 words.
              </p>
            </>
          )}
          <h3>
            Quiz questions ({keptQuestions.length}){' '}
            <span className="tag">{ai?.questions.length ? 'AI' : 'rule-based'}</span>
          </h3>
          {questions.length === 0 && (
            <p className="small muted">
              No clear questions could be made by the rules from this text (it needs several “Term:
              definition” lines). Use “Generate with AI” for proper questions.
            </p>
          )}
          {questions.map((q) => (
            <label
              className="list-item"
              key={q.prompt}
              style={{ cursor: 'pointer', alignItems: 'flex-start' }}
            >
              <input
                type="checkbox"
                checked={!skippedQ.has(q.prompt)}
                onChange={(e) => {
                  const next = new Set(skippedQ)
                  if (e.target.checked) next.delete(q.prompt)
                  else next.add(q.prompt)
                  setSkippedQ(next)
                }}
              />
              <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                <strong>{q.prompt}</strong>
                <ol type="A" className="small" style={{ margin: '4px 0' }}>
                  {q.options.map((o) => (
                    <li key={o} className={o === q.answer ? 'ok-text' : undefined}>
                      {o}
                      {o === q.answer ? ' ✓' : ''}
                    </li>
                  ))}
                </ol>
                {q.explanation && <div className="small muted">{q.explanation}</div>}
              </div>
            </label>
          ))}
          <h3>Flashcards ({kept.length})</h3>
          {drafts.length === 0 && (
            <p className="err small">No usable cards could be made from this text.</p>
          )}
          {drafts.map((d) => (
            <label className="list-item" key={d.front} style={{ cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={!skipped.has(d.front)}
                onChange={(e) => {
                  const next = new Set(skipped)
                  if (e.target.checked) next.delete(d.front)
                  else next.add(d.front)
                  setSkipped(next)
                }}
              />
              <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                <strong>{d.front}</strong>
                <div className="small muted">{d.back}</div>
              </div>
            </label>
          ))}
          <label className="small" style={{ display: 'block', margin: '12px 0' }}>
            <input
              type="checkbox"
              checked={saveNote}
              onChange={(e) => setSaveNote(e.target.checked)}
            />{' '}
            Also save a note (
            {ai?.notes
              ? 'written by AI, with tables and diagrams'
              : 'key points, the text divided into topics, and any tables found'}
            )
          </label>
          {!quizReady && (
            <p className="small muted">
              A quiz needs at least {MIN_QUIZ_CARDS} questions or cards with different answers.
            </p>
          )}
          <Button variant="primary" disabled={kept.length === 0} onClick={createDeck}>
            Create deck, questions and note ({kept.length} cards, {keptQuestions.length} questions)
          </Button>
        </Card>
      )}

      {createdDeckId && (
        <Card title="Saved">
          <p>
            Added to{' '}
            <strong>{subjects.find((x) => x.id === subjectId)?.name ?? 'your subject'}</strong>:{' '}
            {result?.cards ?? 0} flashcards, {result?.questions ?? 0} quiz questions and a note
            divided into {result?.topics ?? 0} topics (the study path). Written by{' '}
            {result?.source ?? 'the rule-based tools'}.
          </p>
          {result?.note && <p className="small muted">{result.note}</p>}
          <p className="small muted">
            Open the note to read it, or edit or delete any card or question in the Study tab.
          </p>
          <div className="row">
            <Button variant="primary" onClick={() => onOpen('flashcards', createdDeckId)}>
              Study flashcards
            </Button>
            <Button variant="accent" onClick={() => onOpen('quizzes', createdDeckId)}>
              Take a quiz
            </Button>
            <Button onClick={() => onOpen('notes', createdDeckId)}>View notes</Button>
          </div>
        </Card>
      )}
    </div>
  )
}
