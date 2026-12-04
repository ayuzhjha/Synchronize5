import { JUMPSCARE_FRAMES, JUMPSCARE_MANIFEST } from 'virtual:jumpscare-frames'
import { registerJumpscareFullAudioBytes } from './heroAudio'

const BG_CONCURRENCY = 3
const BOOSTED_CONCURRENCY = 6
const SLOW_ELAPSED_MS = 8000
const VERY_SLOW_ELAPSED_MS = 18000
const SLOW_SPEED_THRESHOLD_BPS = 360 * 1024
const STALL_THRESHOLD_MS = 4500

const frameBlobs = new Array(JUMPSCARE_FRAMES.length).fill(null)
const decodedCache = new Map()
const decodingInFlight = new Map()
const readyListeners = new Set()
const snapshotListeners = new Set()

const itemWeights = new Map()
const itemLoaded = new Map()
const completedIds = new Set()
const failedIds = new Set()
const retryIndices = []

for (const item of JUMPSCARE_MANIFEST) {
  const weight = Math.max(4096, item.size || 65536)
  itemWeights.set(item.url, weight)
  itemLoaded.set(item.url, 0)
}

const totalBytes = Array.from(itemWeights.values()).reduce((sum, w) => sum + w, 0)
const totalCount = itemWeights.size

let readyState = JUMPSCARE_MANIFEST.length === 0
let started = false
let boosted = false
let startTimestamp = 0
let lastAdvanceTimestamp = 0
let rawBytesTransferred = 0
let slowMonitorTimer = 0
let cursor = 0
let activeWorkers = 0
let targetConcurrency = BG_CONCURRENCY
let audioLoaded = !JUMPSCARE_MANIFEST.some((item) => item.type === 'audio')

function isCompactDevice() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(max-width: 860px), (pointer: coarse)').matches
}

function getHeadWarmCount() {
  return isCompactDevice() ? 10 : 18
}

function getLookaheadWindow() {
  return isCompactDevice() ? 10 : 16
}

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
  const complete = readyState && loadedCount >= totalCount
  const progress = complete
    ? 1
    : Math.min(0.994, totalBytes > 0 ? loadedBytes / totalBytes : 0)

  const connType =
    typeof navigator !== 'undefined' ? navigator.connection?.effectiveType : undefined
  const hasSlowConnectionHint = connType === 'slow-2g' || connType === '2g'

  const isSlowNetwork =
    !complete &&
    boosted &&
    started &&
    (elapsedMs >= SLOW_ELAPSED_MS ||
      (elapsedMs >= 4200 &&
        rawBytesTransferred > 0 &&
        transferBytesPerSec < SLOW_SPEED_THRESHOLD_BPS) ||
      stallMs >= STALL_THRESHOLD_MS ||
      (hasSlowConnectionHint && elapsedMs >= 2500))

  const isVerySlowNetwork = !complete && boosted && started && elapsedMs >= VERY_SLOW_ELAPSED_MS

  return {
    loadedBytes: complete ? totalBytes : Math.min(totalBytes, Math.round(loadedBytes)),
    totalBytes,
    loadedCount,
    totalCount,
    progress,
    currentFile: complete ? 'ANOMALY PAYLOAD SYNCED' : activeLabel,
    elapsedMs,
    transferBytesPerSec,
    isSlowNetwork,
    isVerySlowNetwork,
    complete,
    failedCount: failedIds.size,
  }
}

let currentSnapshot = buildSnapshot('STANDBY // PORTAL ANOMALY')

function emitSnapshot(activeLabel) {
  currentSnapshot = buildSnapshot(activeLabel ?? currentSnapshot.currentFile)
  for (const listener of snapshotListeners) {
    listener(currentSnapshot)
  }
}

function notifyReadyListeners() {
  for (const listener of readyListeners) {
    listener(readyState)
  }
}

function disposeDecodedEntry(entry) {
  if (!entry) return
  try {
    if (entry.bitmap && typeof entry.bitmap.close === 'function') {
      entry.bitmap.close()
    }
  } catch {
    // Ignore closed bitmap errors
  }
  if (entry.objectUrl) {
    try {
      URL.revokeObjectURL(entry.objectUrl)
    } catch {
      // Ignore revoke errors
    }
  }
}

async function decodeBlobToSource(blob) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob)
      return { bitmap, img: null, objectUrl: null, width: bitmap.width, height: bitmap.height }
    } catch {
      // Fall back to HTMLImageElement if createImageBitmap fails on a browser/codec
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      const finish = () => {
        resolve({
          bitmap: null,
          img,
          objectUrl,
          width: img.naturalWidth || 960,
          height: img.naturalHeight || 540,
        })
      }
      if (typeof img.decode === 'function') {
        img.decode().then(finish, finish)
      } else {
        finish()
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Failed to decode jumpscare frame image'))
    }
    img.src = objectUrl
  })
}

export function getJumpscareFrameCount() {
  return JUMPSCARE_FRAMES.length
}

export function isJumpscareReady() {
  return readyState
}

export function getJumpscarePreloadSnapshot() {
  return currentSnapshot
}

export function subscribeToJumpscarePreload(listener) {
  snapshotListeners.add(listener)
  listener(currentSnapshot)
  return () => {
    snapshotListeners.delete(listener)
  }
}

export function subscribeJumpscareReady(listener) {
  readyListeners.add(listener)
  listener(readyState)
  return () => {
    readyListeners.delete(listener)
  }
}

export function decodeJumpscareFrame(index) {
  if (index < 0 || index >= JUMPSCARE_FRAMES.length) {
    return Promise.resolve(null)
  }
  const existing = decodedCache.get(index)
  if (existing) {
    return Promise.resolve(existing)
  }
  const pending = decodingInFlight.get(index)
  if (pending) {
    return pending
  }

  const blob = frameBlobs[index]
  if (!blob) {
    return Promise.resolve(null)
  }

  const task = decodeBlobToSource(blob)
    .then((entry) => {
      decodingInFlight.delete(index)
      decodedCache.set(index, entry)
      return entry
    })
    .catch(() => {
      decodingInFlight.delete(index)
      return null
    })

  decodingInFlight.set(index, task)
  return task
}

export function getDecodedJumpscareFrame(index) {
  return decodedCache.get(index) || null
}

export function warmInitialJumpscareFrames(count = getHeadWarmCount()) {
  if (typeof window === 'undefined' || JUMPSCARE_FRAMES.length === 0) {
    return Promise.resolve()
  }
  const limit = Math.min(JUMPSCARE_FRAMES.length, count)
  const tasks = []
  for (let i = 0; i < limit; i += 1) {
    if (frameBlobs[i]) {
      tasks.push(decodeJumpscareFrame(i))
    }
  }
  return Promise.allSettled(tasks)
}

export function advanceJumpscarePlaybackWindow(currentIndex) {
  const total = JUMPSCARE_FRAMES.length
  if (total === 0) return

  const lookahead = getLookaheadWindow()
  const maxIdx = Math.min(total - 1, currentIndex + lookahead)

  for (const [idx, entry] of decodedCache.entries()) {
    if (idx < currentIndex - 1) {
      disposeDecodedEntry(entry)
      decodedCache.delete(idx)
    }
  }

  for (let i = Math.max(0, currentIndex); i <= maxIdx; i += 1) {
    if (!decodedCache.has(i) && !decodingInFlight.has(i) && frameBlobs[i]) {
      decodeJumpscareFrame(i)
    }
  }
}

export function resetJumpscarePlaybackWindow() {
  const headCount = getHeadWarmCount()
  for (const [idx, entry] of decodedCache.entries()) {
    if (idx >= headCount) {
      disposeDecodedEntry(entry)
      decodedCache.delete(idx)
    }
  }
  warmInitialJumpscareFrames(headCount)
}

function haveAllAssetsLoaded() {
  if (!audioLoaded) return false
  for (let i = 0; i < frameBlobs.length; i += 1) {
    if (!frameBlobs[i]) return false
  }
  return true
}

async function fetchItemWithProgress(item, onChunk) {
  const attempt = async () => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
    let idleTimer = 0
    const resetIdleTimer = () => {
      if (!controller) return
      window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(() => controller.abort(), 20000)
    }

    resetIdleTimer()
    try {
      const response = await fetch(item.url, {
        cache: 'default',
        signal: controller?.signal,
      })
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${item.url}`)
      }

      const headerLen = Number(response.headers.get('content-length')) || 0
      const expectedBytes = headerLen > 0 ? headerLen : item.size || 65536

      if (response.body && typeof response.body.getReader === 'function') {
        const reader = response.body.getReader()
        const chunks = []
        let received = 0
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          resetIdleTimer()
          const chunkLen = value ? value.byteLength : 0
          if (value) chunks.push(value)
          received += chunkLen
          onChunk(received, expectedBytes, chunkLen)
        }
        return new Blob(chunks, {
          type: item.type === 'audio' ? 'audio/mpeg' : 'image/png',
        })
      }

      const buf = await response.arrayBuffer()
      onChunk(buf.byteLength, buf.byteLength || expectedBytes, buf.byteLength)
      return new Blob([buf], {
        type: item.type === 'audio' ? 'audio/mpeg' : 'image/png',
      })
    } finally {
      window.clearTimeout(idleTimer)
    }
  }

  for (let i = 0; i < 3; i += 1) {
    try {
      return await attempt()
    } catch (err) {
      if (i === 2) throw err
      await new Promise((resolve) => window.setTimeout(resolve, 350 * (i + 1)))
    }
  }
  return null
}

let finalizing = false

async function checkCompletion() {
  if (readyState || finalizing) return
  if (!haveAllAssetsLoaded()) {
    if (retryIndices.length > 0 && boosted) {
      // Retry any transiently failed items once boosted
      const toRetry = retryIndices.splice(0, retryIndices.length)
      for (const rIdx of toRetry) {
        const item = JUMPSCARE_MANIFEST[rIdx]
        try {
          const blob = await fetchItemWithProgress(item, () => {})
          if (item.type === 'audio' && blob) {
            await registerJumpscareFullAudioBytes(await blob.arrayBuffer())
            audioLoaded = true
          } else if (item.type === 'frame' && blob) {
            frameBlobs[item.frameIndex] = blob
          }
          failedIds.delete(item.url)
        } catch {
          // Leave in failedIds if offline
        }
      }
    }
    if (!haveAllAssetsLoaded()) return
  }
  finalizing = true
  try {
    await warmInitialJumpscareFrames(getHeadWarmCount())
    if (!readyState && haveAllAssetsLoaded()) {
      readyState = true
      if (slowMonitorTimer) {
        window.clearInterval(slowMonitorTimer)
        slowMonitorTimer = 0
      }
      emitSnapshot('ANOMALY PAYLOAD SYNCED')
      notifyReadyListeners()
    }
  } finally {
    finalizing = false
  }
}

async function runWorker() {
  activeWorkers += 1
  try {
    while (cursor < JUMPSCARE_MANIFEST.length) {
      const idx = cursor
      cursor += 1
      const item = JUMPSCARE_MANIFEST[idx]
      const weight = itemWeights.get(item.url) || 0
      let prevReceived = 0

      emitSnapshot(`SYNCING ${item.name}`)

      try {
        const blob = await fetchItemWithProgress(item, (received, expectedBytes, chunkLen) => {
          const delta = Math.max(0, chunkLen || received - prevReceived)
          prevReceived = received
          rawBytesTransferred += delta
          lastAdvanceTimestamp = Date.now()
          const ratio = expectedBytes > 0 ? Math.min(0.98, received / expectedBytes) : 0.5
          itemLoaded.set(item.url, Math.round(weight * ratio))
          emitSnapshot(`SYNCING ${item.name}`)
        })

        if (item.type === 'audio' && blob) {
          const buf = await blob.arrayBuffer()
          await registerJumpscareFullAudioBytes(buf)
          audioLoaded = true
        } else if (item.type === 'frame' && blob) {
          frameBlobs[item.frameIndex] = blob
          if (item.frameIndex < getHeadWarmCount()) {
            decodeJumpscareFrame(item.frameIndex)
          }
        }

        itemLoaded.set(item.url, weight)
        completedIds.add(item.url)
        lastAdvanceTimestamp = Date.now()
        emitSnapshot(`SYNCED ${item.name}`)
      } catch {
        itemLoaded.set(item.url, weight)
        completedIds.add(item.url)
        failedIds.add(item.url)
        retryIndices.push(idx)
        lastAdvanceTimestamp = Date.now()
        emitSnapshot(`SYNCED ${item.name}`)
      }
    }
  } finally {
    activeWorkers -= 1
    if (activeWorkers === 0) {
      await checkCompletion()
    }
  }
}

function spawnMissingWorkers() {
  const needed = Math.min(targetConcurrency, Math.max(0, JUMPSCARE_MANIFEST.length - cursor))
  while (activeWorkers < needed) {
    runWorker()
  }
}

export function startBackgroundJumpscarePreload() {
  if (typeof window === 'undefined' || JUMPSCARE_MANIFEST.length === 0) {
    readyState = true
    return
  }

  if (readyState) {
    emitSnapshot('ANOMALY PAYLOAD SYNCED')
    return
  }

  if (!started) {
    started = true
    startTimestamp = Date.now()
    lastAdvanceTimestamp = startTimestamp
    slowMonitorTimer = window.setInterval(() => {
      if (readyState) {
        window.clearInterval(slowMonitorTimer)
        slowMonitorTimer = 0
        return
      }
      emitSnapshot()
    }, 300)
  }

  spawnMissingWorkers()
}

export function boostJumpscarePreload() {
  boosted = true
  targetConcurrency = BOOSTED_CONCURRENCY
  if (!started) {
    startBackgroundJumpscarePreload()
  } else if (!readyState) {
    startTimestamp = Math.min(startTimestamp || Date.now(), Date.now())
    lastAdvanceTimestamp = Date.now()
    spawnMissingWorkers()
    if (activeWorkers === 0 && retryIndices.length > 0) {
      checkCompletion()
    }
    emitSnapshot()
  }
}
