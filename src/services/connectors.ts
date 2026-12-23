/**
 * Connectors read class data from a school account and return it as the same "found items" the message
 * reader produces, so the person reviews everything before it is added. Nothing runs in the background:
 * each connector works only when the person presses "Sync now".
 *
 * Both connectors need credentials that only the app's owner can create (see .env.example). They were
 * written against the providers' public documentation; they cannot be tried without a real school account.
 */
import { isoDate, readMessage, type Found } from '../utils/classUpdates'

const env = import.meta.env as Record<string, string | undefined>
export const googleConfigured = () => !!env.VITE_GOOGLE_CLIENT_ID
export const microsoftConfigured = () => !!env.VITE_MS_CLIENT_ID

const dateOf = (d?: { year: number; month: number; day: number }) =>
  d ? `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}` : ''
const timeOf = (t?: { hours?: number; minutes?: number }) =>
  t ? `${String(t.hours ?? 0).padStart(2, '0')}:${String(t.minutes ?? 0).padStart(2, '0')}` : ''

async function getJson<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok)
    throw new Error(
      `${new URL(url).hostname} answered ${res.status}. ${res.status === 403 ? 'Your school may need to allow this app.' : ''}`,
    )
  return (await res.json()) as T
}

// ---------------------------------------------------------------- Google Classroom

interface GoogleToken {
  access_token?: string
  error?: string
}
declare global {
  interface Window {
    google?: {
      accounts: {
        oauth2: {
          initTokenClient(c: {
            client_id: string
            scope: string
            callback: (r: GoogleToken) => void
            error_callback?: (e: { type: string }) => void
          }): { requestAccessToken(): void }
        }
      }
    }
  }
}

const GOOGLE_SCOPES = [
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
  'https://www.googleapis.com/auth/classroom.student-submissions.me.readonly',
  'https://www.googleapis.com/auth/classroom.announcements.readonly',
].join(' ')

function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('Could not load Google sign-in.'))
    document.head.appendChild(s)
  })
}

async function googleToken(): Promise<string> {
  await loadGoogleScript()
  return new Promise((resolve, reject) => {
    window
      .google!.accounts.oauth2.initTokenClient({
        client_id: env.VITE_GOOGLE_CLIENT_ID!,
        scope: GOOGLE_SCOPES,
        callback: (r) =>
          r.access_token
            ? resolve(r.access_token)
            : reject(new Error(r.error ?? 'Sign-in failed.')),
        error_callback: (e) => reject(new Error(`Google sign-in was closed (${e.type}).`)),
      })
      .requestAccessToken()
  })
}

/** Reads scores, due dates and announcements from every active Google Classroom course. */
export async function syncGoogleClassroom(subjectNames: string[]): Promise<Found[]> {
  const token = await googleToken()
  const base = 'https://classroom.googleapis.com/v1'
  const courses =
    (
      await getJson<{ courses?: { id: string; name: string }[] }>(
        `${base}/courses?studentId=me&courseStates=ACTIVE`,
        token,
      )
    ).courses ?? []
  const out: Found[] = []
  const today = isoDate(new Date())
  for (const c of courses.slice(0, 12)) {
    const work =
      (
        await getJson<{
          courseWork?: {
            id: string
            title: string
            maxPoints?: number
            dueDate?: { year: number; month: number; day: number }
            dueTime?: { hours?: number; minutes?: number }
          }[]
        }>(`${base}/courses/${c.id}/courseWork?pageSize=50`, token)
      ).courseWork ?? []
    const subs =
      (
        await getJson<{
          studentSubmissions?: {
            courseWorkId: string
            assignedGrade?: number
            state?: string
            updateTime?: string
          }[]
        }>(`${base}/courses/${c.id}/courseWork/-/studentSubmissions?userId=me&pageSize=100`, token)
      ).studentSubmissions ?? []
    const graded = new Map(
      subs.filter((s) => s.assignedGrade !== undefined).map((s) => [s.courseWorkId, s]),
    )
    const submitted = new Set(
      subs
        .filter((s) => s.state === 'TURNED_IN' || s.state === 'RETURNED')
        .map((s) => s.courseWorkId),
    )
    for (const w of work) {
      const date = dateOf(w.dueDate)
      const g = graded.get(w.id)
      if (g && w.maxPoints) {
        out.push({
          kind: 'score',
          title: w.title,
          subjectName: c.name,
          date: g.updateTime?.slice(0, 10) || date || today,
          time: '',
          score: g.assignedGrade,
          max: w.maxPoints,
          topics: [],
          snippet: `Google Classroom: ${c.name}`,
        })
      } else if (date && date >= today && !submitted.has(w.id)) {
        out.push({
          kind: 'due',
          title: w.title,
          subjectName: c.name,
          date,
          time: timeOf(w.dueTime),
          topics: [],
          snippet: `Google Classroom: ${c.name}`,
        })
      }
    }
    const ann =
      (
        await getJson<{ announcements?: { text?: string }[] }>(
          `${base}/courses/${c.id}/announcements?pageSize=15`,
          token,
        )
      ).announcements ?? []
    for (const a of ann) {
      if (!a.text) continue
      readMessage(a.text, [c.name, ...subjectNames]).forEach((f) => {
        if (f.kind === 'exam') out.push({ ...f, subjectName: f.subjectName || c.name })
      })
    }
  }
  return dedupe(out)
}

// ---------------------------------------------------------------- Microsoft Teams (Education)

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

/** OAuth 2.0 authorization code flow with PKCE in a popup (works for a browser-only app, no secret). */
async function microsoftToken(): Promise<string> {
  const tenant = env.VITE_MS_TENANT || 'common'
  const clientId = env.VITE_MS_CLIENT_ID!
  const redirect = `${location.origin}/oauth-callback.html`
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(32)).buffer)
  const challenge = b64url(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)),
  )
  const state = b64url(crypto.getRandomValues(new Uint8Array(12)).buffer)
  const scope =
    'https://graph.microsoft.com/EduAssignments.ReadBasic https://graph.microsoft.com/User.Read'
  const url =
    `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize?client_id=${clientId}&response_type=code` +
    `&redirect_uri=${encodeURIComponent(redirect)}&scope=${encodeURIComponent(scope)}&state=${state}` +
    `&code_challenge=${challenge}&code_challenge_method=S256`
  const popup = window.open(url, 'ms-login', 'width=520,height=680')
  if (!popup) throw new Error('The sign-in window was blocked. Allow pop-ups and try again.')
  const search = await new Promise<string>((resolve, reject) => {
    const done = (fn: () => void) => {
      window.removeEventListener('message', onMsg)
      clearInterval(timer)
      fn()
    }
    const onMsg = (e: MessageEvent) => {
      if (e.origin === location.origin && e.data?.type === 'studysentro-oauth')
        done(() => resolve(e.data.search))
    }
    const timer = setInterval(() => {
      if (popup.closed) done(() => reject(new Error('Microsoft sign-in was closed.')))
    }, 600)
    window.addEventListener('message', onMsg)
  })
  const p = new URLSearchParams(search)
  if (p.get('state') !== state) throw new Error('Sign-in answer did not match. Try again.')
  if (!p.get('code')) throw new Error(p.get('error_description') ?? 'Microsoft sign-in failed.')
  const res = await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: 'authorization_code',
      code: p.get('code')!,
      redirect_uri: redirect,
      code_verifier: verifier,
      scope,
    }),
  })
  const json = await res.json()
  if (!json.access_token) throw new Error(json.error_description ?? 'Microsoft sign-in failed.')
  return json.access_token as string
}

interface GraphAssignment {
  id: string
  displayName: string
  dueDateTime?: string
  classId: string
  grading?: { maxPoints?: number }
  submissions?: {
    outcomes?: { '@odata.type': string; points?: { points?: number } }[]
    status?: string
  }[]
}

/** Reads assignments, due dates and returned scores from Microsoft Teams (Education). */
export async function syncMicrosoftTeams(): Promise<Found[]> {
  const token = await microsoftToken()
  const g = 'https://graph.microsoft.com/v1.0'
  const classes = (
    await getJson<{ value: { id: string; displayName: string }[] }>(
      `${g}/education/me/classes`,
      token,
    )
  ).value
  const out: Found[] = []
  const today = isoDate(new Date())
  for (const c of classes.slice(0, 12)) {
    const list = (
      await getJson<{ value: GraphAssignment[] }>(
        `${g}/education/classes/${c.id}/assignments?$expand=submissions`,
        token,
      )
    ).value
    for (const a of list) {
      const date = a.dueDateTime?.slice(0, 10) ?? ''
      const sub = a.submissions?.[0]
      const pts = sub?.outcomes?.find((o) => o['@odata.type']?.includes('educationPointsOutcome'))
        ?.points?.points
      if (pts !== undefined && a.grading?.maxPoints) {
        out.push({
          kind: 'score',
          title: a.displayName,
          subjectName: c.displayName,
          date: date || today,
          time: '',
          score: pts,
          max: a.grading.maxPoints,
          topics: [],
          snippet: `Teams: ${c.displayName}`,
        })
      } else if (
        date &&
        date >= today &&
        sub?.status !== 'submitted' &&
        sub?.status !== 'returned'
      ) {
        out.push({
          kind: 'due',
          title: a.displayName,
          subjectName: c.displayName,
          date,
          time: a.dueDateTime?.slice(11, 16) ?? '',
          topics: [],
          snippet: `Teams: ${c.displayName}`,
        })
      }
    }
  }
  return dedupe(out)
}

const dedupe = (list: Found[]) => {
  const seen = new Set<string>()
  return list.filter((f) => {
    const k = [f.kind, f.subjectName, f.title, f.date, f.score ?? ''].join('|')
    return seen.has(k) ? false : (seen.add(k), true)
  })
}
