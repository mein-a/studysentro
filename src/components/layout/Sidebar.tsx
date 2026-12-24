import { NavLink } from 'react-router-dom'
import ProfileMenu from './ProfileMenu'
import Icon from '../common/Icon'
import collapseIcon from '../../assets/icons/collapse.svg'
import { SIDE_NAV, BOTTOM_NAV } from './nav'
import { useAuth } from '../../hooks/useAuth'
import { useEffect, useState } from 'react'
import { hasNewLogbook } from '../../utils/logbookSeen'
// open: phone drawer is showing. collapsed: desktop sidebar is icons-only.
type Props = { open: boolean; collapsed: boolean; onNavigate: () => void; onToggle: () => void }
/**
 * The left panel: collapse button, profile picture (click for your profile), your name,
 * then Dashboard and My Library, with Settings at the bottom.
 */
export default function Sidebar({ open, collapsed, onNavigate, onToggle }: Props) {
  const { user } = useAuth()
  // A dot on "Log book" until the newest version has been opened.
  const [fresh, setFresh] = useState(() => (user ? hasNewLogbook(user.id) : false))
  useEffect(() => {
    const update = () => user && setFresh(hasNewLogbook(user.id))
    window.addEventListener('ss-logbook-seen', update)
    return () => window.removeEventListener('ss-logbook-seen', update)
  }, [user])
  // Builds one navigation link (icon + label). The label is hidden when the sidebar is collapsed.
  const link = (n: { to: string; label: string; icon: string; end?: boolean }) => (
    <NavLink
      key={n.to}
      to={n.to}
      end={n.end}
      title={n.label}
      onClick={onNavigate}
      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
    >
      <span className="ico">
        <Icon src={n.icon} />
      </span>
      <span className="lbl">{n.label}</span>
      {n.to === '/app/logbook' && fresh && <span className="nav-dot" title="New updates" />}
    </NavLink>
  )
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Sidebar">
      <button
        className="collapse-btn"
        onClick={onToggle}
        aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        aria-expanded={!collapsed}
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <Icon src={collapseIcon} size={18} />
      </button>
      <ProfileMenu />
      <div className="side-name">
        {user?.firstName} {user?.lastName}
      </div>
      <nav className="side-links" aria-label="Main">
        {SIDE_NAV.map(link)}
      </nav>
      <nav className="side-links side-bottom" aria-label="Account">
        {BOTTOM_NAV.map(link)}
      </nav>
    </aside>
  )
}
