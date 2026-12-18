import type { ReactNode } from 'react'

interface Props {
  title?: string
  action?: ReactNode // optional buttons/links shown at the right of the title
  children: ReactNode
  className?: string
}

/** A white (or dark) panel with an optional title row. Used to group content on every page. */
export default function Card({ title, action, children, className = '' }: Props) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <div className="row sb" style={{ marginBottom: 12 }}>
          {title && <h2 style={{ margin: 0 }}>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
