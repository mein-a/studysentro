import dashboard from '../../assets/icons/dashboard.svg'
import library from '../../assets/icons/library.svg'
import { FEATURES } from '../../data/features'
import tools from '../../assets/icons/tools.svg'
import logbook from '../../assets/icons/logbook.svg'
import settings from '../../assets/icons/settings.svg'
// Links shown in the sidebar (top group).
export const SIDE_NAV = [
  { to: '/app', label: 'Dashboard', icon: dashboard, end: true },
  { to: '/app/library', label: 'My Library', icon: library },
  // The study pet: feed it with study XP, clean it, play a game.
  ...(FEATURES.pet ? [{ to: '/app/pet', label: 'Pet', icon: tools }] : []),
]
// Links pinned to the bottom of the sidebar.
export const BOTTOM_NAV = [
  { to: '/app/logbook', label: 'Log book', icon: logbook },
  { to: '/app/settings', label: 'Settings', icon: settings },
]
// Shortcut links shown in the header.
export const TOP_NAV = [
  // Calendar, tasks, retention score, today's plan and the study method audit.
  { to: '/app/plan', label: 'Plan & Progress' },
  { to: '/app/study-tools', label: 'Study Session' },
]
// All links together (used for route lookups).
export const NAV = [...SIDE_NAV, ...BOTTOM_NAV, ...TOP_NAV]
