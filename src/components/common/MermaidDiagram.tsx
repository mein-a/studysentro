import { useEffect, useId, useState } from 'react'

/**
 * Draws a Mermaid diagram (flowcharts, sequence diagrams, mind maps...) from the text of a
 * [mermaid] block. The Mermaid library is large, so it is only downloaded the first time a note
 * with such a block is opened. "strict" security mode stops notes from running scripts.
 * If the text is not valid Mermaid, the error and the source are shown instead of a broken picture.
 */
export default function MermaidDiagram({ source }: { source: string }) {
  const id = 'mmd' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const [svg, setSvg] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    const dark = document.documentElement.dataset.theme === 'dark'
    import('mermaid')
      .then(async ({ default: mermaid }) => {
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: dark ? 'dark' : 'neutral',
        })
        const out = await mermaid.render(id, source)
        if (!cancelled) {
          setSvg(out.svg)
          setError('')
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Could not draw this diagram.')
      })
    return () => {
      cancelled = true
    }
  }, [id, source])

  if (error)
    return (
      <div className="mermaid-box">
        <p className="err small">This Mermaid diagram could not be drawn: {error.split('\n')[0]}</p>
        <pre>{source}</pre>
      </div>
    )
  // The SVG comes from Mermaid in strict mode (sanitised), not from the note text directly.
  return svg ? (
    <div
      className="mermaid-box"
      role="img"
      aria-label="Diagram"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  ) : (
    <div className="mermaid-box small muted">Drawing diagram…</div>
  )
}
