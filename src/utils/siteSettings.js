import { useEffect, useState } from 'react'

const STORAGE_KEY = 'sync5_site_settings'
const SETTINGS_EVENT = 'sync5:site-settings-change'

export const DEFAULT_SITE_SETTINGS = {
  customCursor: false,
  liteMode: false,
  liteAnimations: true,
  lite3d: true,
  liteEffects: true,
}

function normalizeSettings(rawObj) {
  const merged = { ...DEFAULT_SITE_SETTINGS, ...(rawObj && typeof rawObj === 'object' ? rawObj : {}) }
  const customCursor = Boolean(merged.customCursor)
  const liteAnimations = Boolean(merged.liteAnimations)
  const lite3d = Boolean(merged.lite3d)
  const liteEffects = Boolean(merged.liteEffects)
  const liteMode = !liteAnimations && !lite3d && !liteEffects
  return {
    customCursor,
    liteMode,
    liteAnimations,
    lite3d,
    liteEffects,
  }
}

export function syncSiteSettingsToDom(settings) {
  if (typeof document === 'undefined') return
  const html = document.documentElement
  html.classList.toggle('no-custom-cursor', !settings.customCursor)
  html.classList.toggle('lite-no-animations', !settings.liteAnimations)
  html.classList.toggle('lite-no-3d', !settings.lite3d)
  html.classList.toggle('lite-no-effects', !settings.liteEffects)
  html.classList.toggle(
    'lite-mode-active',
    !settings.liteAnimations || !settings.lite3d || !settings.liteEffects,
  )
}

export function readSiteSettings() {
  if (typeof window === 'undefined') return { ...DEFAULT_SITE_SETTINGS }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SITE_SETTINGS }
    return normalizeSettings(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_SITE_SETTINGS }
  }
}

export function writeSiteSettings(patch) {
  const next = normalizeSettings({ ...readSiteSettings(), ...patch })
  if (typeof window !== 'undefined') {
    syncSiteSettingsToDom(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Storage may be blocked in private browsing; in-memory event still updates live state.
    }
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }))
  }
  return next
}

if (typeof window !== 'undefined') {
  syncSiteSettingsToDom(readSiteSettings())
}

export function useSiteSettings() {
  const [settings, setSettings] = useState(readSiteSettings)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    syncSiteSettingsToDom(readSiteSettings())

    const handleChange = (e) => {
      const next = e.detail ? normalizeSettings(e.detail) : readSiteSettings()
      syncSiteSettingsToDom(next)
      setSettings(next)
    }
    const handleStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        const next = readSiteSettings()
        syncSiteSettingsToDom(next)
        setSettings(next)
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
