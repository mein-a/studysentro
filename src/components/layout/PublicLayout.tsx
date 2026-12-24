import { Link, NavLink, Outlet } from 'react-router-dom'
import logo from '../../assets/images/logo.png'
import Button from '../common/Button'
import Icon from '../common/Icon'
import sun from '../../assets/icons/sun.svg'
import moon from '../../assets/icons/moon.svg'
import { APP_VERSION } from '../../data/logbook'
import { useAuth } from '../../hooks/useAuth'
/**
 * The frame around the public pages (home, about, support, login, sign up):
 * top bar with the logo, links and theme button, then the page, then the footer.
 */
export default function PublicLayout() {
  const { theme, toggleTheme } = useAuth()
  // Gives the link of the page we are on an "active" style.
  const cls = ({ isActive }: { isActive: boolean }) => `l ${isActive ? 'active' : ''}`
  return (
    <div className="public">
      <header className="pub-nav">
        <Link to="/" className="brand">
          <img src={logo} alt="StudySentro" />
        </Link>
        <nav className="links" aria-label="Site">
          <NavLink to="/about" className={cls}>
            About Us
          </NavLink>
          <NavLink to="/support" className={cls}>
            Support
          </NavLink>
        </nav>
        <div className="right">
          <Button
            size="sm"
            variant="ghost"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            <Icon src={theme === 'dark' ? sun : moon} size={18} />
          </Button>
          <Link className="btn accent sm" to="/register">
            Sign up
          </Link>
          <Link className="btn ghost sm" to="/login">
            Log in
          </Link>
        </div>
      </header>
      <Outlet />
      <footer className="pub-foot">
        © {new Date().getFullYear()} StudySentro. A personal learning project. ·{' '}
        <Link to="/privacy">Privacy</Link> · v{APP_VERSION}
      </footer>
    </div>
  )
}
