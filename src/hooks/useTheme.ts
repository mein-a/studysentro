import { useEffect, useState } from 'react'

type Theme = 'light' | 'dark'

/** Picks the starting theme: the one saved on this device, otherwise the device's own setting. */
function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem('ss.theme')
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* storage unavailable: fall through to the device setting */
  }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

/**
 * Holds the current theme and applies it to the page.
 * Setting `data-theme` on <html> is what switches the CSS colour variables (see styles/variables.css).
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(initialTheme)

  // Whenever the theme changes: apply it to the page and remember it on this device.
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('ss.theme', theme)
    } catch {
      /* ignore: the theme just will not be remembered */
    }
  }, [theme])

  return { theme, setTheme, toggle: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) }
}
