import { NavLink } from 'react-router-dom'
import Button from '../common/Button'
import Icon from '../common/Icon'
import sun from '../../assets/icons/sun.svg'
import moon from '../../assets/icons/moon.svg'
import { TOP_NAV } from './nav'
import { useAuth } from '../../hooks/useAuth'
/**
 * The bar across the top of the app: the Study Planner / Study Tools links, the light/dark button,
 * and (on phones only) the ☰ button that opens the sidebar.
 */
export default function Header({ onMenu }: { onMenu: () => void }) {
  const { theme, toggleTheme } = useAuth()
  return (
    <header className="header">
      {/* ☰ button: only visible on small screens (see layout.css) */}
      <Button className="menu-btn" size="sm" onClick={onMenu} aria-label="Open menu">
        ☰
      </Button>
      <nav className="topnav" aria-label="Study">
        {TOP_NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            className={({ isActive }) => `tn ${isActive ? 'active' : ''}`}
          >
            {n.label}
          </NavLink>
        ))}
      </nav>
      <Button
        size="sm"
        onClick={() => window.dispatchEvent(new Event('ss:tour'))}
        aria-label="Open the tutorial"
        title="Tutorial: what each button does"
      >
        ?
      </Button>
      <Button
        size="sm"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
      >
        <Icon src={theme === 'dark' ? sun : moon} size={18} />
      </Button>
    </header>
  )
}
