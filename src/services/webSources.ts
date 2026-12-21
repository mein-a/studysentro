/**
 * Browse the web for study material. Only sources that allow requests from a web page (CORS) can be used
 * straight from the browser: the Wikimedia sites (Wikipedia, Wikibooks, Wikiversity) do. Other websites
 * cannot be read this way; for those, add a link in My Library.
 */
export type WebSource = 'wikipedia' | 'wikibooks' | 'wikiversity'

export const WEB_SOURCES: { id: WebSource; label: string; host: string; about: string }[] = [
  { id: 'wikipedia', label: 'Wikipedia', host: 'en.wikipedia.org', about: 'encyclopedia articles' },
  { id: 'wikibooks', label: 'Wikibooks', host: 'en.wikibooks.org', about: 'open textbooks' },
  {
    id: 'wikiversity',
    label: 'Wikiversity',
    host: 'en.wikiversity.org',
    about: 'lessons and courses',
  },
]

export interface WebResult {
  title: string
  snippet: string
  url: string
}

const host = (s: WebSource) => WEB_SOURCES.find((x) => x.id === s)!.host

/** Calls the MediaWiki API of a source. `origin=*` is what allows the call from a web page. */
async function api(source: WebSource, params: Record<string, string>, signal?: AbortSignal) {
  const qs = new URLSearchParams({ format: 'json', origin: '*', ...params })
  let res: Response
  try {
    res = await fetch(`https://${host(source)}/w/api.php?${qs}`, { signal })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new Error('Could not reach the website. Check your internet connection and try again.')
  }
  if (!res.ok) throw new Error(`The website answered with an error (${res.status}).`)
  return res.json()
}

/** Plain text of a snippet that contains a few HTML tags and entities. */
const plain = (html: string) =>
  new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''

/** Searches a source and returns up to 8 pages. */
export async function searchWeb(
  source: WebSource,
  query: string,
  signal?: AbortSignal,
): Promise<WebResult[]> {
  const data = await api(
    source,
    { action: 'query', list: 'search', srsearch: query, srlimit: '8', srprop: 'snippet' },
    signal,
  )
  const hits = (data?.query?.search ?? []) as { title: string; snippet: string }[]
  return hits.map((h) => ({
    title: h.title,
    snippet: plain(h.snippet),
    url: `https://${host(source)}/wiki/${encodeURIComponent(h.title.replace(/ /g, '_'))}`,
  }))
}

/** Sections that are lists of links, not study text. Everything from the first of these on is dropped. */
const TAIL =
  /^(see also|references|external links|further reading|notes|bibliography|sources|footnotes)$/i
const MAX_CHARS = 15_000

/**
 * Turns the plain text MediaWiki gives ("== Heading ==") into StudySentro's heading style ("# Heading"),
 * removes the link-list sections at the end and keeps it to a size the AI can handle.
 */
export function cleanWikiText(title: string, raw: string): string {
  const lines = raw.replace(/\r/g, '').split('\n')
  const out: string[] = [`# ${title}`]
  for (const line of lines) {
    const m = line.match(/^=+\s*(.+?)\s*=+\s*$/)
    if (m) {
      if (TAIL.test(m[1])) break
      out.push('', `# ${m[1]}`)
    } else out.push(line)
  }
  let text = out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  if (text.length > MAX_CHARS) {
    text = text.slice(0, MAX_CHARS)
    text = text.slice(0, Math.max(text.lastIndexOf('\n\n'), MAX_CHARS * 0.8)).trim()
  }
  return text
}

/** Downloads the full text of one page, ready to be imported. */
export async function fetchPage(
  source: WebSource,
  title: string,
  signal?: AbortSignal,
): Promise<{ title: string; text: string; url: string }> {
  const data = await api(
    source,
    {
      action: 'query',
      prop: 'extracts',
      explaintext: '1',
      exsectionformat: 'wiki',
      redirects: '1',
      titles: title,
    },
    signal,
  )
  const pages = Object.values(data?.query?.pages ?? {}) as { title: string; extract?: string }[]
  const page = pages[0]
  if (!page?.extract) throw new Error('That page has no readable text.')
  return {
    title: page.title,
    text: cleanWikiText(page.title, page.extract),
    url: `https://${host(source)}/wiki/${encodeURIComponent(page.title.replace(/ /g, '_'))}`,
  }
}
