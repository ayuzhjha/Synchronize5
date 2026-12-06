import { SITE_ASSETS } from 'virtual:site-assets'
import { isLowEndDevice, isSaveDataEnabled } from './devicePerf'

const CONCURRENCY = 4
const BACKGROUND_CONCURRENCY = 2
const CORE_SHELL_WEIGHT = 120 * 1024
const FONTS_WEIGHT = 80 * 1024
const SLOW_ELAPSED_MS = 6000
const VERY_SLOW_ELAPSED_MS = 14000
const SLOW_SPEED_THRESHOLD_BPS = 420 * 1024
const STALL_THRESHOLD_MS = 3800

const CRITICAL_ASSETS = SITE_ASSETS.filter((asset) => (asset.priority ?? 2) <= 1)
const DEFERRED_ASSETS = SITE_ASSETS.filter((asset) => (asset.priority ?? 2) > 1)

const warmedImages = []

function waitForDocumentComplete(timeoutMs = 5000) {
  if (typeof document === 'undefined' || document.readyState === 'complete') {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      window.removeEventListener('load', finish)
      window.clearTimeout(timer)
      resolve()
    }
    const timer = window.setTimeout(finish, timeoutMs)
    window.addEventListener('load', finish, { once: true })
  })
}

function waitForFontsReady(timeoutMs = 3000) {
  if (typeof document === 'undefined' || !document.fonts) {
    return Promise.resolve()
  }

  const tasks = [document.fonts.ready]
  if (typeof document.fonts.load === 'function') {
    tasks.push(
      document.fonts.load('700 1em "ITC Benguiat Condensed Bold"').catch(() => []),
      document.fonts.load('700 1em "Montserrat"').catch(() => []),
      document.fonts.load('400 1em "Black Ops One"').catch(() => []),
      document.fonts.load('400 1em "Skranji"').catch(() => []),
      document.fonts.load('700 1em "Skranji"').catch(() => []),
    )
  }

  return Promise.race([
    Promise.allSettled(tasks),
    new Promise((resolve) => window.setTimeout(resolve, timeoutMs)),
  ])
}

function warmImageDecode(url, timeoutMs = 900) {
  if (typeof Image === 'undefined' || isSaveDataEnabled()) return Promise.resolve()
  return new Promise((resolve) => {
    const img = new Image()
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      resolve()
    }
    const timer = window.setTimeout(finish, timeoutMs)
    img.onload = () => {
      if (typeof img.decode === 'function' && !isLowEndDevice()) {
        img.decode().then(finish, finish)
      } else {
        finish()
      }
    }
    img.onerror = finish
    img.src = url
    warmedImages.push(img)
  })
}

async function fetchAssetWithProgress(asset, onChunk, decodeImage = true) {
  const attemptFetch = async () => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
    let idleTimer = 0
    const resetIdleTimer = () => {
      if (!controller) return
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(() => controller.abort(), 16000)
    }

    resetIdleTimer()
    try {
      const response = await fetch(asset.url, {
        cache: 'default',
        signal: controller?.signal,
      })
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${asset.url}`)
      }

      const headerLen = Number(response.headers.get('content-length')) || 0
      const expectedStreamBytes = headerLen > 0 ? headerLen : asset.size || 65536

      if (response.body && typeof response.body.getReader === 'function') {
        const reader = response.body.getReader()
        let received = 0
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          resetIdleTimer()
          const chunkLen = value ? value.byteLength : 0
          received += chunkLen
          onChunk(received, expectedStreamBytes, chunkLen)
        }
        return received
      }

      const buf = await response.arrayBuffer()
      onChunk(buf.byteLength, buf.byteLength || expectedStreamBytes, buf.byteLength)
      return buf.byteLength
    } finally {
      window.clearTimeout(idleTimer)
    }
  }

  try {
    await attemptFetch()
  } catch {
    await new Promise((resolve) => window.setTimeout(resolve, 350))
    await attemptFetch()
  }

  if (decodeImage && asset.type === 'image') {
    await warmImageDecode(asset.url)
  }
}

export function formatMb(bytes) {
  const mb = Math.max(0, bytes) / (1024 * 1024)
  return `${mb.toFixed(1)} MB`
}

const listeners = new Set()
let started = false
let deferredStarted = false
let startTimestamp = 0
let lastAdvanceTimestamp = 0
let rawBytesTransferred = 0
let slowMonitorTimer = 0

const itemWeights = new Map()
const itemLoaded = new Map()
const completedIds = new Set()
const failedIds = new Set()

const coreItems = [
  { id: 'core-bundle', name: 'App Bundles & Stylesheets', weight: CORE_SHELL_WEIGHT },
  { id: 'typography-fonts', name: 'Hawkins Typography & Fonts', weight: FONTS_WEIGHT },
]

for (const item of coreItems) {
  itemWeights.set(item.id, item.weight)
  itemLoaded.set(item.id, 0)
}

for (const asset of CRITICAL_ASSETS) {
  const weight = Math.max(4096, asset.size || 65536)
  itemWeights.set(asset.url, weight)
  itemLoaded.set(asset.url, 0)
}

const totalBytes = Array.from(itemWeights.values()).reduce((sum, w) => sum + w, 0)
const totalCount = itemWeights.size

let currentSnapshot = buildSnapshot('INITIALIZING PORTAL MANIFEST...')

function buildSnapshot(activeLabel) {
  let loadedBytes = 0
  for (const val of itemLoaded.values()) {
    loadedBytes += val
  }

  const now = Date.now()
  const elapsedMs = started ? Math.max(0, now - startTimestamp) : 0
  const stallMs = started ? Math.max(0, now - lastAdvanceTimestamp) : 0
  const transferBytesPerSec =
    elapsedMs > 400 ? Math.round(rawBytesTransferred / (elapsedMs / 1000)) : 0

  const loadedCount = completedIds.size
  const complete = loadedCount >= totalCount
  const progress = complete
    ? 1
    : Math.min(0.994, totalBytes > 0 ? loadedBytes / totalBytes : 0)

  const connType =
    typeof navigator !== 'undefined' ? navigator.connection?.effectiveType : undefined
  const hasSlowConnectionHint = connType === 'slow-2g' || connType === '2g'

  const isSlowNetwork =
    !complete &&
    started &&
    (elapsedMs >= SLOW_ELAPSED_MS ||
      (elapsedMs >= 3500 &&
        rawBytesTransferred > 0 &&
        transferBytesPerSec < SLOW_SPEED_THRESHOLD_BPS) ||
      stallMs >= STALL_THRESHOLD_MS ||
      (hasSlowConnectionHint && elapsedMs >= 2500))

  const isVerySlowNetwork = !complete && started && elapsedMs >= VERY_SLOW_ELAPSED_MS

  return {
    loadedBytes: complete ? totalBytes : Math.min(totalBytes, Math.round(loadedBytes)),
    totalBytes,
    loadedCount,
    totalCount,
    progress,
    currentFile: complete ? 'ALL WEBSITE FILES SYNCED' : activeLabel,
    elapsedMs,
    transferBytesPerSec,
    isSlowNetwork,
    isVerySlowNetwork,
    complete,
    failedCount: failedIds.size,
  }
}

function emit(activeLabel) {
  currentSnapshot = buildSnapshot(activeLabel ?? currentSnapshot.currentFile)
  for (const listener of listeners) {
    listener(currentSnapshot)
  }
}

function startDeferredWarmup() {
  if (deferredStarted || DEFERRED_ASSETS.length === 0 || isSaveDataEnabled() || isLowEndDevice()) {
    return
  }
  deferredStarted = true

  const scheduleRun = () => {
    let cursor = 0
    const workerCount = Math.min(BACKGROUND_CONCURRENCY, DEFERRED_ASSETS.length)
    const runBgWorker = async () => {
      while (cursor < DEFERRED_ASSETS.length) {
        const asset = DEFERRED_ASSETS[cursor]
        cursor += 1
        try {
          await fetchAssetWithProgress(asset, () => {}, false)
        } catch {
          // Non-critical warmup failure is ignored; browser fetches on demand
        }
      }
    }
    for (let i = 0; i < workerCount; i += 1) {
      runBgWorker()
    }
  }

  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(scheduleRun, { timeout: 3000 })
  } else {
    window.setTimeout(scheduleRun, 1400)
  }
}

export function getSitePreloadSnapshot() {
  return currentSnapshot
}

export function subscribeToSitePreload(listener) {
  listeners.add(listener)
  listener(currentSnapshot)
  return () => {
    listeners.delete(listener)
  }
}

export function startSitePreload() {
  if (typeof window === 'undefined' || started) {
    return
  }

  started = true
  startTimestamp = Date.now()
  lastAdvanceTimestamp = startTimestamp

  slowMonitorTimer = window.setInterval(() => {
    if (currentSnapshot.complete) {
      window.clearInterval(slowMonitorTimer)
      slowMonitorTimer = 0
      startDeferredWarmup()
      return
    }
    emit()
  }, 300)

  const markItemDone = (id, label, failed = false) => {
    const weight = itemWeights.get(id) || 0
    itemLoaded.set(id, weight)
    completedIds.add(id)
    if (failed) failedIds.add(id)
    lastAdvanceTimestamp = Date.now()
    emit(label)

    if (completedIds.size >= totalCount) {
      if (slowMonitorTimer) {
        window.clearInterval(slowMonitorTimer)
        slowMonitorTimer = 0
      }
      startDeferredWarmup()
    }
  }

  waitForDocumentComplete().then(() => {
    markItemDone('core-bundle', 'CORE BUNDLES READY')
  })

  waitForFontsReady().then(() => {
    markItemDone('typography-fonts', 'TYPOGRAPHY LOADED')
  })

  let cursor = 0
  const workerCount = Math.min(isLowEndDevice() ? 3 : CONCURRENCY, CRITICAL_ASSETS.length)

  const runWorker = async () => {
    while (cursor < CRITICAL_ASSETS.length) {
      const idx = cursor
      cursor += 1
      const asset = CRITICAL_ASSETS[idx]
      const weight = itemWeights.get(asset.url) || 0
      let prevReceived = 0

      emit(`SYNCING ${asset.name}`)

      try {
        await fetchAssetWithProgress(
          asset,
          (received, expectedStreamBytes, chunkLen) => {
            const delta = Math.max(0, chunkLen || received - prevReceived)
            prevReceived = received
            rawBytesTransferred += delta
            lastAdvanceTimestamp = Date.now()

            const ratio =
              expectedStreamBytes > 0 ? Math.min(0.98, received / expectedStreamBytes) : 0.5
            itemLoaded.set(asset.url, Math.round(weight * ratio))
            emit(`SYNCING ${asset.name}`)
          },
          true,
        )
        markItemDone(asset.url, `SYNCED ${asset.name}`, false)
      } catch {
        markItemDone(asset.url, `SYNCED ${asset.name}`, true)
      }
    }
  }

  if (CRITICAL_ASSETS.length === 0) {
    emit()
  } else {
    for (let i = 0; i < workerCount; i += 1) {
      runWorker()
    }
  }
}
