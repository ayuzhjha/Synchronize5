/**
 * Lightweight device capability & data-saver heuristics to reduce lag
 * and bandwidth usage on low-end hardware without degrading desktop UX.
 */
export function isSaveDataEnabled() {
  if (typeof navigator === 'undefined') return false
  const conn = navigator.connection
  if (!conn) return false
  if (conn.saveData) return true
  return conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g'
}

export function isLowEndDevice() {
  if (typeof window === 'undefined') return false

  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return true
  }
  if (isSaveDataEnabled()) {
    return true
  }

  const nav = typeof navigator !== 'undefined' ? navigator : null
  const cores = nav?.hardwareConcurrency
  const memory = nav?.deviceMemory

  if (typeof memory === 'number' && memory <= 4) return true
  if (typeof cores === 'number' && cores <= 4) return true

  return false
}
