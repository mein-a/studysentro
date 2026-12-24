/**
 * Reads the text out of an uploaded file, entirely inside the browser (nothing is uploaded anywhere).
 *
 *  - .txt / .md      -> read as plain text
 *  - .docx           -> text extracted with "mammoth"
 *  - .pdf            -> text extracted with "pdf.js"; pages with no text (scans) are read with OCR
 *  - photos / images -> OCR (optical character recognition) with "tesseract.js"
 *
 * OCR works well on clear printed text and only fairly on neat handwriting, so callers should let
 * the student check and correct the result.
 */

/** What reading a file produced. */
export interface ReadResult {
  text: string
  method: 'text' | 'docx' | 'pdf' | 'ocr'
  /** OCR only: average confidence from 0 to 100 (higher is better). */
  confidence?: number
  /** PDF only: how many pages were read. */
  pages?: number
}

/** Reports progress to the screen: a message and a 0-1 fraction. */
export type Progress = (message: string, fraction: number) => void

/** File extensions that can be imported, for the file picker. */
export const ACCEPTED = '.txt,.md,.docx,.pdf,.png,.jpg,.jpeg,.webp,.bmp,image/*'

/** Most PDF pages we will OCR (scans are slow). */
const MAX_OCR_PAGES = 8
/** Largest file we accept. */
const MAX_BYTES = 25 * 1024 * 1024

/** Reads any supported file. Throws an Error with a readable message if it cannot. */
export async function readDocument(file: File, onProgress: Progress): Promise<ReadResult> {
  if (file.size > MAX_BYTES) throw new Error('That file is larger than 25 MB. Try a smaller one.')
  const name = file.name.toLowerCase()

  if (/\.(txt|md)$/.test(name) || file.type.startsWith('text/')) {
    onProgress('Reading text…', 0.5)
    return { text: await file.text(), method: 'text' }
  }
  if (name.endsWith('.docx')) return readDocx(file, onProgress)
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return readPdf(file, onProgress)
  if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/.test(name)) {
    const { text, confidence } = await ocrImage(file, onProgress, 'Reading the image', 0, 1)
    return { text, method: 'ocr', confidence }
  }
  throw new Error(
    'This file type is not supported. Use .txt, .md, .docx, .pdf or a photo (.png, .jpg).',
  )
}

/** Word documents. */
async function readDocx(file: File, onProgress: Progress): Promise<ReadResult> {
  onProgress('Reading the Word document…', 0.3)
  const mammoth = await import('mammoth')
  const buffer = await file.arrayBuffer()
  try {
    // HTML keeps the tables, so each table row can become one line with tab-separated cells.
    const { value: html } = await mammoth.convertToHtml({ arrayBuffer: buffer })
    const text = htmlToText(html)
    if (text.trim()) return { text, method: 'docx' }
  } catch {
    /* fall back to plain text below */
  }
  const { value } = await mammoth.extractRawText({ arrayBuffer: buffer })
  return { text: value, method: 'docx' }
}

/** Turns mammoth's HTML into text: paragraphs and headings on their own lines, table rows as "a<TAB>b<TAB>c". */
function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const lines: string[] = []
  const walk = (node: Element) => {
    for (const child of Array.from(node.children)) {
      const tag = child.tagName.toLowerCase()
      if (tag === 'table') {
        child.querySelectorAll('tr').forEach((tr) => {
          const cells = Array.from(tr.querySelectorAll('th,td')).map((c) =>
            (c.textContent ?? '').replace(/\s+/g, ' ').trim(),
          )
          if (cells.some(Boolean)) lines.push(cells.join('\t'))
        })
        lines.push('')
      } else if (tag === 'ul' || tag === 'ol') {
        child
          .querySelectorAll('li')
          .forEach((li) => lines.push('- ' + (li.textContent ?? '').trim()))
        lines.push('')
      } else if (/^h[1-6]$/.test(tag) || tag === 'p') {
        lines.push((child.textContent ?? '').trim(), '')
      } else walk(child)
    }
  }
  walk(doc.body)
  return lines.join('\n').replace(/\n{3,}/g, '\n\n')
}

/** The parts of a pdf.js text item that are used here. */
type PdfItem = { str?: string; transform?: number[]; width?: number; hasEOL?: boolean }

/**
 * Builds a page's text from pdf.js pieces using their positions: pieces on the same line are joined with a
 * space, or with a TAB when there is a wide gap (a table column), and a new line starts when the height changes.
 * Tabs are what the note table finder looks for.
 */
export function pdfPageText(items: PdfItem[]): string {
  let out = ''
  let lastY: number | null = null
  let lastEnd = 0
  for (const it of items) {
    if (typeof it.str !== 'string' || !it.transform) continue
    const x = it.transform[4]
    const y = it.transform[5]
    const size = Math.abs(it.transform[3]) || 10
    if (lastY !== null && Math.abs(y - lastY) > size * 0.5) out += '\n'
    else if (lastY !== null && it.str.trim()) out += x - lastEnd > size * 1.2 ? '\t' : ' '
    out += it.str
    if (it.str.trim()) {
      lastY = y
      lastEnd = x + (it.width ?? 0)
    }
    if (it.hasEOL) {
      out += '\n'
      lastY = null
    }
  }
  return out
}

/** PDFs: real text first; pages that have none are treated as scans and read with OCR. */
async function readPdf(file: File, onProgress: Progress): Promise<ReadResult> {
  const pdfjs = await import('pdfjs-dist')
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const parts: string[] = []
  const confidences: number[] = []
  let usedOcr = false
  let ocrPages = 0

  for (let n = 1; n <= pdf.numPages; n++) {
    onProgress(`Reading page ${n} of ${pdf.numPages}…`, (n - 1) / pdf.numPages)
    const page = await pdf.getPage(n)
    const content = await page.getTextContent()
    // Join the text pieces, starting a new line where the PDF says a line ends.
    let pageText = pdfPageText(content.items as PdfItem[])

    if (pageText.replace(/\s/g, '').length < 20 && ocrPages < MAX_OCR_PAGES) {
      // No text layer: draw the page to a picture and run OCR on it.
      usedOcr = true
      ocrPages++
      const viewport = page.getViewport({ scale: 2 })
      const canvas = document.createElement('canvas')
      canvas.width = viewport.width
      canvas.height = viewport.height
      await page.render({ canvas, viewport }).promise
      const blob = await new Promise<Blob>((resolve) =>
        canvas.toBlob((b) => resolve(b!), 'image/png'),
      )
      const { text, confidence } = await ocrImage(
        blob,
        onProgress,
        `Scanning page ${n}`,
        (n - 1) / pdf.numPages,
        n / pdf.numPages,
      )
      pageText = text
      confidences.push(confidence)
    }
    parts.push(pageText)
  }

  const average = confidences.length
    ? confidences.reduce((a, b) => a + b, 0) / confidences.length
    : undefined
  return {
    text: parts.join('\n\n'),
    method: usedOcr ? 'ocr' : 'pdf',
    confidence: average,
    pages: pdf.numPages,
  }
}

/** Shared OCR worker (created once, because loading the language data takes a moment). */
let workerPromise: Promise<import('tesseract.js').Worker> | null = null
/** Which progress callback the current OCR run should report to. */
let currentProgress: ((fraction: number) => void) | null = null

/** Starts the OCR engine from the files in /ocr (copied there by scripts/copy-ocr-assets.mjs). */
function getWorker() {
  if (!workerPromise) {
    workerPromise = import('tesseract.js').then(({ createWorker }) => {
      const base = new URL('ocr/', document.baseURI).href
      return createWorker('eng', 1, {
        workerPath: base + 'worker.min.js',
        corePath: base,
        langPath: base,
        gzip: true,
        logger: (m) => {
          if (m.status === 'recognizing text') currentProgress?.(m.progress)
        },
      })
    })
    workerPromise.catch(() => (workerPromise = null)) // allow a retry after a failure
  }
  return workerPromise
}

/**
 * Cleans a picture so the OCR engine reads it better: scales small images up and
 * stretches the contrast between ink and paper (useful for phone photos of notebooks).
 */
async function prepareImage(source: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(source)
  const scale = Math.min(3, Math.max(1, 1800 / Math.max(bitmap.width, bitmap.height)))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

  // Grey-scale, then stretch so the 2nd and 98th percentile brightness become black and white.
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const grey = new Uint8ClampedArray(canvas.width * canvas.height)
  const histogram = new Array(256).fill(0)
  for (let i = 0; i < grey.length; i++) {
    const v =
      0.299 * image.data[i * 4] + 0.587 * image.data[i * 4 + 1] + 0.114 * image.data[i * 4 + 2]
    grey[i] = v
    histogram[v | 0]++
  }
  const percentile = (p: number) => {
    let seen = 0
    for (let v = 0; v < 256; v++) if ((seen += histogram[v]) >= grey.length * p) return v
    return 255
  }
  const low = percentile(0.02)
  const high = Math.max(low + 1, percentile(0.98))
  for (let i = 0; i < grey.length; i++) {
    const v = Math.max(0, Math.min(255, ((grey[i] - low) * 255) / (high - low)))
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = v
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

/** Runs OCR on one picture. `from`/`to` place this picture inside the overall progress bar. */
async function ocrImage(
  source: Blob,
  onProgress: Progress,
  label: string,
  from: number,
  to: number,
): Promise<{ text: string; confidence: number }> {
  onProgress(`${label}: loading the reader…`, from)
  const worker = await getWorker()
  const canvas = await prepareImage(source)
  currentProgress = (fraction) =>
    onProgress(`${label}: recognising text…`, from + (to - from) * fraction)
  try {
    const { data } = await worker.recognize(canvas)
    return { text: data.text, confidence: data.confidence }
  } finally {
    currentProgress = null
  }
}
