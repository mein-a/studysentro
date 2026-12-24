import { lazy, Suspense } from 'react'
import { HashRouter, Route, Routes, Navigate } from 'react-router-dom'
import { LoadingScreen } from './components/common/RunningMascot'
import { AuthProvider } from './hooks/useAuth'
import MainLayout from './components/layout/MainLayout'
import PublicLayout from './components/layout/PublicLayout'
import Landing from './pages/public/Landing'
const About = lazy(() => import('./pages/public/About'))
const Support = lazy(() => import('./pages/public/Support'))
const Privacy = lazy(() => import('./pages/public/Privacy'))
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
const Logbook = lazy(() => import('./pages/Logbook/Logbook'))
import Dashboard from './pages/Dashboard/Dashboard'
const Library = lazy(() => import('./pages/Library/Library'))
const Pet = lazy(() => import('./pages/Pet/Pet'))
import { FEATURES } from './data/features'
const StudyTools = lazy(() => import('./pages/StudyTools/StudyTools'))
const PlanAndProgress = lazy(() => import('./pages/Plan/PlanAndProgress'))
const Settings = lazy(() => import('./pages/Settings/Settings'))
const FocusSession = lazy(() => import('./pages/Focus/FocusSession'))
const NotePage = lazy(() => import('./pages/Notes/NotePage'))

/**
 * The page map of the whole app.
 *  - Public pages (/, /about, /support, /login, /register) share PublicLayout.
 *  - Logged-in pages (/app/...) share MainLayout, which also blocks people who are not logged in.
 * HashRouter keeps addresses like /#/app/planner, so it works on any static host.
 */
export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <Suspense fallback={<LoadingScreen text="Loading…" />}>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<Landing />} />
              <Route path="/about" element={<About />} />
              <Route path="/support" element={<Support />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
            </Route>
            <Route path="/app" element={<MainLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="library" element={<Library />} />
              {FEATURES.pet && <Route path="pet" element={<Pet />} />}
              <Route path="study-tools" element={<StudyTools />} />
              <Route path="notes/:id" element={<NotePage />} />
              <Route path="progress" element={<Navigate to="/app/plan?tab=progress" replace />} />
              <Route path="plan" element={<PlanAndProgress />} />
              <Route path="planner" element={<Navigate to="/app/plan" replace />} />
              <Route path="settings" element={<Settings />} />
              <Route path="logbook" element={<Logbook />} />
            </Route>
            {/* Focus Lock workspace: full screen, no sidebar or header */}
            <Route path="/focus" element={<FocusSession />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </HashRouter>
    </AuthProvider>
  )
}
