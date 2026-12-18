import { useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import { NAV } from './nav'
import { useAuth } from '../../hooks/useAuth'
import { focusService } from '../../services/focusService'
/**
 * The frame around every logged-in page: sidebar on the left, header on top, the page itself below.
 * Sends people who are not logged in to the login page.
 */
export default function MainLayout() {
  // Who is logged in, and which page we are on.
  const { user } = useAuth()
  const { pathname } = useLocation()
  // Phone only: is the sidebar drawer open?
  const [open, setOpen] = useState(false)
  // Desktop only: is the sidebar shrunk to icons? The choice is remembered on this device.
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('ss.sidebar') === 'collapsed'
    } catch {
      return false
    }
  })
  // Collapse or expand the sidebar and remember the choice.
  const toggle = () =>
    setCollapsed((c) => {
      const n = !c
      try {
        localStorage.setItem('ss.sidebar', n ? 'collapsed' : 'open')
      } catch {
        /* ignore */
      }
      return n
    })
  // Not logged in: go to the login page instead.
  if (!user) return <Navigate to="/login" replace />
  // A focus session is running: every other section is locked, so go back to the session.
  if (focusService.active(user.id)) return <Navigate to="/focus" replace />
  // The page name, used as a hidden heading for screen readers.
  const title =
    [...NAV].reverse().find((n) => pathname === n.to || pathname.startsWith(n.to + '/'))?.label ??
    'StudySentro'
  return (
    <div className={`app ${collapsed ? 'collapsed' : ''}`}>
      <Sidebar
        open={open}
        collapsed={collapsed}
        onNavigate={() => setOpen(false)}
        onToggle={toggle}
      />
      <div className={`scrim ${open ? 'open' : ''}`} onClick={() => setOpen(false)} />
      <div className="main">
        <Header onMenu={() => setOpen(true)} />
        <main className="content">
          <h1 className="sr-only">{title}</h1>
          <Outlet />
        </main>
      </div>
    </div>
  )
}
