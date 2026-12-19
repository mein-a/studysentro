import { HashRouter, Route, Routes, Navigate } from 'react-router-dom'
import { AuthProvider } from './hooks/useAuth'
import MainLayout from './components/layout/MainLayout'
import PublicLayout from './components/layout/PublicLayout'
import Landing from './pages/public/Landing'
import About from './pages/public/About'
import Support from './pages/public/Support'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import Dashboard from './pages/Dashboard/Dashboard'
import Library from './pages/Library/Library'
import Pet from './pages/Pet/Pet'
import { FEATURES } from './data/features'
import StudyTools from './pages/StudyTools/StudyTools'
import PlanAndProgress from './pages/Plan/PlanAndProgress'
import Settings from './pages/Settings/Settings'
import FocusSession from './pages/Focus/FocusSession'
import NotePage from './pages/Notes/NotePage'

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
        <Routes>
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Landing />} />
            <Route path="/about" element={<About />} />
            <Route path="/support" element={<Support />} />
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
          </Route>
          {/* Focus Lock workspace: full screen, no sidebar or header */}
          <Route path="/focus" element={<FocusSession />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  )
}
