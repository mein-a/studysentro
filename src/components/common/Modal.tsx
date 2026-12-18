import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface Props {
  title: string
  onClose: () => void // called on Escape or when the dark background is clicked
  children: ReactNode
}

/**
 * A pop-up window over a dimmed background.
 * It is drawn straight into <body> (a "portal") so it always covers the whole screen,
 * even when it is opened from inside the sidebar.
 */
export default function Modal({ title, onClose, children }: Props) {
  // Close when the Escape key is pressed.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>,
    document.body,
  )
}
