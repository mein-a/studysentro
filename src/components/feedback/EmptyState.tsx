import type { ReactNode } from 'react'

interface Props {
  title: string
  text?: string
  action?: ReactNode // e.g. a button that creates the first item
}

/** The dashed box shown when a list has nothing in it yet, so the page never looks broken. */
export default function EmptyState({ title, text, action }: Props) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}
