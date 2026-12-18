import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { LoadingScreen } from '../components/common/RunningMascot'
import type { User } from '../types/user'
import { authService } from '../services/authService'
import { restoreSession } from '../services/authCloud'
import { cloudEnabled, supabase } from '../services/cloud'
import { useTheme } from './useTheme'

type Theme = 'light' | 'dark'

/** What any component can read through useAuth(). */
interface AuthContext {
  user: User | null // null when nobody is logged in
  setUser: (user: User | null) => void
  logout: () => void
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

const Context = createContext<AuthContext>(null!)

/**
 * Wrap the whole app in this. It keeps track of who is logged in and the current theme,
 * and remembers each person's theme separately so it comes back when they log in again.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => authService.current())
  const themeState = useTheme()
  // With Supabase, wait until the saved login has been checked and the data loaded before showing the app.
  const [ready, setReady] = useState(!cloudEnabled)
  // Show the start-up screen for at least 1.6 s the first time the app opens in a tab,
  // even when the data loads faster, so it does not just flash.
  const [splash, setSplash] = useState(() => {
    try {
      return !sessionStorage.getItem('ss.splashSeen')
    } catch {
      return false
    }
  })
  useEffect(() => {
    if (!splash) return
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem('ss.splashSeen', '1')
      } catch {
        /* private mode: the splash shows again next time, which is fine */
      }
      setSplash(false)
    }, 1600)
    return () => window.clearTimeout(timer)
  }, [splash])
  const userId = user?.id

  // Supabase only: check the saved login when the app opens, and follow logins/logouts from other tabs.
  useEffect(() => {
    if (!cloudEnabled || !supabase) return
    let alive = true
    restoreSession()
      .then((restored) => alive && setUser(restored))
      .catch(() => undefined)
      .finally(() => alive && setReady(true))
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setUser(null)
    })
    return () => {
      alive = false
      data.subscription.unsubscribe()
    }
  }, [])

  /** Ends the session. */
  const logout = () => {
    authService.logout()
    setUser(null)
  }

  // When someone logs in (or the page loads while logged in), restore the theme they used last time.
  useEffect(() => {
    if (!userId) return
    try {
      const saved = localStorage.getItem('ss.theme.' + userId)
      if (saved === 'light' || saved === 'dark') themeState.setTheme(saved)
    } catch {
      /* ignore */
    }
  }, [userId]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Changes the theme and, if logged in, saves it for this account. */
  const setTheme = (theme: Theme) => {
    themeState.setTheme(theme)
    if (!userId) return
    try {
      localStorage.setItem('ss.theme.' + userId, theme)
    } catch {
      /* ignore */
    }
  }

  const value: AuthContext = {
    user,
    setUser,
    logout,
    theme: themeState.theme,
    setTheme,
    toggleTheme: () => setTheme(themeState.theme === 'dark' ? 'light' : 'dark'),
  }
  return (
    <Context.Provider value={value}>
      {ready && !splash ? children : <LoadingScreen text="Loading your study data…" />}
    </Context.Provider>
  )
}

/** Read the current user, theme and logout/theme functions from any component. */
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(Context)
