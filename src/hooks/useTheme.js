import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'weightflow-theme'

function getInitialTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

function applyThemeToDom(theme) {
  const isDark = theme === 'dark'
  document.documentElement.classList.toggle('dark', isDark)
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

export function useTheme() {
  const [theme, setThemeState] = useState(getInitialTheme)

  useEffect(() => {
    applyThemeToDom(theme)
  }, [theme])

  useEffect(() => {
    let active = true
    async function syncFromElectron() {
      try {
        if (window.weightflow?.settings?.getTheme) {
          const saved = await window.weightflow.settings.getTheme()
          if (active && (saved === 'light' || saved === 'dark')) {
            setThemeState(saved)
            applyThemeToDom(saved)
          }
        }
      } catch {
        // Keep localStorage value if IPC is unavailable.
      }
    }
    syncFromElectron()
    return () => {
      active = false
    }
  }, [])

  const setTheme = useCallback(async (nextTheme) => {
    const normalized = nextTheme === 'dark' ? 'dark' : 'light'
    setThemeState(normalized)
    applyThemeToDom(normalized)
    try {
      if (window.weightflow?.settings?.setTheme) {
        await window.weightflow.settings.setTheme(normalized)
      }
    } catch {
      // Ignore IPC errors in browser preview mode.
    }
  }, [])

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark')
  }, [theme, setTheme])

  return { theme, setTheme, toggleTheme }
}

