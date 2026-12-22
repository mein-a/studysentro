import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Header from './Header'
import AnnouncementBanner from '../common/AnnouncementBanner'
import Tour from '../common/Tour'
import { NAV } from './nav'
import { useAuth } from '../../hooks/useAuth'
import { focusService } from '../../services/focusService'
import { profileService } from '../../services/profileService'
import { assessmentService } from '../../services/assessmentService'
import { kindOf } from '../../types/assessment'
import Onboarding from '../../pages/Onboarding/Onboarding'
/**
 * The frame around every logged-in page: sidebar on the left, header on top, the page itself below.
 * Sends people who are not logged in to the login page.
 */
export default function MainLayout() {
  // Who is logged in, and which page we are on.
  const { user } = useAuth()
  const { pathname, search } = useLocation()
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
  // Set to true the moment the welcome setup is finished, so the page updates at once.
  const [onboarded, setOnboarded] = useState(false)
  // The first-time tutorial: opens by itself once per user, and again from the ? button or Settings.
  const tourKey = user ? `ss.tourDone.${user.id}` : ''
  const [tour, setTour] = useState(() => {
    try {
      return !!tourKey && !localStorage.getItem(tourKey)
    } catch {
      return false
    }
  })
  useEffect(() => {
    const open = () => setTour(true)
    window.addEventListener('ss:tour', open)
    return () => window.removeEventListener('ss:tour', open)
  }, [])
  const closeTour = () => {
    setTour(false)
    try {
      localStorage.setItem(tourKey, '1')
    } catch {
      /* ignore */
    }
  }
  // Not logged in: go to the login page instead.
  if (!user) return <Navigate to="/login" replace />
  // First visit: the welcome setup comes before the dashboard (and before the tutorial).
  if (!onboarded && !profileService.get(user.id))
    return <Onboarding onDone={() => setOnboarded(true)} />
  // The starting test is part of the setup: until the thinking-skills check is done, only the test page opens.
  const onTestPage = pathname === '/app/plan' && search.includes('tab=test')
  if (!onTestPage && !assessmentService.list(user.id).some((r) => kindOf(r) === 'skills'))
    return <Onboarding testOnly onDone={() => setOnboarded(true)} />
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
          {!(tour && !onTestPage) && <AnnouncementBanner userId={user.id} />}
          <Outlet />
        </main>
      </div>
      {/* The tutorial waits until the starting test is finished. */}
      {tour && !onTestPage && <Tour onClose={closeTour} />}
    </div>
  )
}
