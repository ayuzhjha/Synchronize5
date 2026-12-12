import { useEffect, useState } from 'react'

const STORAGE_KEY = 'sync5_site_settings'
const SETTINGS_EVENT = 'sync5:site-settings-change'

export const DEFAULT_SITE_SETTINGS = {
  customCursor: true,
  liteMode: false,
  liteAnimations: true,
  lite3d: true,
  liteEffects: true,
}

export function readSiteSettings() {
  if (typeof window === 'undefined') return { ...DEFAULT_SITE_SETTINGS }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SITE_SETTINGS }
    const parsed = JSON.parse(raw)
    return { ...DEFAULT_SITE_SETTINGS, ...parsed }
  } catch {
    return { ...DEFAULT_SITE_SETTINGS }
  }
}

export function writeSiteSettings(patch) {
  const next = { ...readSiteSettings(), ...patch }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Storage may be blocked in private browsing; in-memory event still updates live state.
    }
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }))
  }
  return next
}

export function useSiteSettings() {
  const [settings, setSettings] = useState(readSiteSettings)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const handleChange = (e) => {
      setSettings(e.detail || readSiteSettings())
    }
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        setSettings(readSiteSettings())
      }
    }

    window.addEventListener(SETTINGS_EVENT, handleChange)
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener(SETTINGS_EVENT, handleChange)
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  const updateSettings = (patch) => {
    const next = writeSiteSettings(patch)
    setSettings(next)
  }

  return [settings, updateSettings]
}
