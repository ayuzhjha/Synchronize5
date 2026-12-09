// Shared audio engine for Hero intro, scroll-synced forward/reverse glitch SFX,
// and timer-hover grandfather clock ambiance.

let sharedAudioCtx = null
let unlockBound = false
let sfxMasterGain = null
let otherAudioMuted = false
const otherAudioElements = new Set()
const unlockPreloaders = new Set()

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function getAudioContextClass() {
  if (typeof window === 'undefined') return null
  return window.AudioContext || window.webkitAudioContext || null
}

function bindGlobalUnlock() {
  if (unlockBound || typeof window === 'undefined') return
  unlockBound = true

  const unlock = () => {
    if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {})
    }
    for (const preloadFn of unlockPreloaders) {
      preloadFn()
    }
  }

  window.addEventListener('pointerdown', unlock, { capture: true, passive: true })
  window.addEventListener('keydown', unlock, { capture: true, passive: true })
  window.addEventListener('touchstart', unlock, { capture: true, passive: true })
}

export function ensureAudioContext() {
  if (typeof window === 'undefined') return null
  bindGlobalUnlock()

  if (!sharedAudioCtx) {
    const AudioCtx = getAudioContextClass()
    if (!AudioCtx) return null
    sharedAudioCtx = new AudioCtx()
    sfxMasterGain = null
  }

  return sharedAudioCtx
}

function getSfxDestination(ctx) {
  if (!ctx) return null
  if (!sfxMasterGain || sfxMasterGain.context !== ctx) {
    sfxMasterGain = ctx.createGain()
    sfxMasterGain.gain.setValueAtTime(otherAudioMuted ? 0 : 1, ctx.currentTime)
    sfxMasterGain.connect(ctx.destination)
  }
  return sfxMasterGain
}

/**
 * Mutes or unmutes all non-clock hero audio (intro, TV glitch SFX, rock/smallglitch SFX).
 */
export function setOtherAudioMuted(muted) {
  const nextMuted = Boolean(muted)
  if (otherAudioMuted === nextMuted) return
  otherAudioMuted = nextMuted

  if (sharedAudioCtx && sfxMasterGain) {
    const now = sharedAudioCtx.currentTime
    sfxMasterGain.gain.cancelScheduledValues(now)
    sfxMasterGain.gain.setTargetAtTime(nextMuted ? 0 : 1, now, 0.025)
  }

  for (const el of otherAudioElements) {
    try {
      el.muted = nextMuted
    } catch {
      // Ignore detached elements
    }
  }
}

function createReversedBuffer(ctx, sourceBuffer) {
  const reversed = ctx.createBuffer(
    sourceBuffer.numberOfChannels,
    sourceBuffer.length,
    sourceBuffer.sampleRate
  )

  for (let ch = 0; ch < sourceBuffer.numberOfChannels; ch += 1) {
    const src = sourceBuffer.getChannelData(ch)
    const dst = reversed.getChannelData(ch)
    for (let i = 0, len = src.length; i < len; i += 1) {
      dst[i] = src[len - 1 - i]
    }
  }

  return reversed
}

function createScrollBufferPair(src) {
  let forwardBuffer = null
  let reverseBuffer = null
  let loadPromise = null

  const preload = () => {
    const ctx = ensureAudioContext()
    if (!ctx || (forwardBuffer && reverseBuffer)) {
      return Promise.resolve()
    }

    if (!loadPromise) {
      loadPromise = fetch(src)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          return res.arrayBuffer()
        })
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((decoded) => {
          forwardBuffer = decoded
          reverseBuffer = createReversedBuffer(ctx, decoded)
        })
        .catch((err) => {
          console.warn(`Scroll audio load error (${src}):`, err)
          loadPromise = null
        })
    }

    return loadPromise
  }

  unlockPreloaders.add(preload)

  return {
    preload,
    getBuffers: () => ({ forwardBuffer, reverseBuffer }),
  }
}

const scrollGlitchBuffers = createScrollBufferPair('/audio/sfx/scroll-glitch.mp3')
const scrollRocksBuffers = createScrollBufferPair('/audio/sfx/rocks-in-out.mp3')

export const preloadScrollGlitchAudio = scrollGlitchBuffers.preload
export const preloadScrollRocksAudio = scrollRocksBuffers.preload

const ACTIVE_TABS_KEY = 'sync5_active_tabs_v1'
const INTRO_PLAYED_KEY = 'sync5_intro_audio_played_v1'
const SESSION_TAB_ID_KEY = 'sync5_tab_id_v1'
const SESSION_INTRO_PLAYED_KEY = 'sync5_intro_played_session_v1'
const TAB_TTL_MS = 4500

let trackerInitialized = false
let currentTabId = null
let inMemoryIntroPlayed = false

function readActiveTabs() {
  try {
    const raw = window.localStorage.getItem(ACTIVE_TABS_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    if (!parsed || typeof parsed !== 'object') return {}
    const now = Date.now()
    const live = {}
    for (const [id, ts] of Object.entries(parsed)) {
      if (typeof ts === 'number' && now - ts <= TAB_TTL_MS) {
        live[id] = ts
      }
    }
    return live
  } catch {
    return {}
  }
}

function writeActiveTabs(tabs) {
  try {
    if (Object.keys(tabs).length === 0) {
      window.localStorage.removeItem(ACTIVE_TABS_KEY)
    } else {
      window.localStorage.setItem(ACTIVE_TABS_KEY, JSON.stringify(tabs))
    }
  } catch {
    // Ignore storage quota/privacy errors
  }
}

function getOrCreateTabId() {
  if (currentTabId) return currentTabId
  try {
    let id = window.sessionStorage.getItem(SESSION_TAB_ID_KEY)
    if (!id) {
      id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
      window.sessionStorage.setItem(SESSION_TAB_ID_KEY, id)
    }
    currentTabId = id
    return id
  } catch {
    currentTabId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
    return currentTabId
  }
}

/**
 * Registers this tab as active across the site and resets the intro-played flag
 * only when all tabs of the website were previously closed.
 */
export function initIntroSessionTracker() {
  if (typeof window === 'undefined' || trackerInitialized) return
  trackerInitialized = true

  const tabId = getOrCreateTabId()
  const liveTabs = readActiveTabs()
  const hasOtherLiveTabs = Object.keys(liveTabs).some((id) => id !== tabId)
  let playedInTab = false
  try {
    playedInTab = window.sessionStorage.getItem(SESSION_INTRO_PLAYED_KEY) === '1'
  } catch {
    playedInTab = false
  }

  if (playedInTab) {
    inMemoryIntroPlayed = true
  } else if (!hasOtherLiveTabs) {
    try {
      window.localStorage.removeItem(INTRO_PLAYED_KEY)
    } catch {
      // Ignore storage errors
    }
  }

  const touchTab = () => {
    const nextTabs = readActiveTabs()
    nextTabs[tabId] = Date.now()
    writeActiveTabs(nextTabs)
  }

  const removeTab = () => {
    const nextTabs = readActiveTabs()
    delete nextTabs[tabId]
    writeActiveTabs(nextTabs)
  }

  touchTab()
  window.setInterval(touchTab, 1500)
  window.addEventListener('visibilitychange', touchTab)
  window.addEventListener('focus', touchTab)
  window.addEventListener('pageshow', touchTab)
  window.addEventListener('pagehide', removeTab)
  window.addEventListener('beforeunload', removeTab)
}

export function shouldPlayHeroIntro() {
  if (typeof window === 'undefined') return false
  initIntroSessionTracker()
  if (inMemoryIntroPlayed) return false

  try {
    if (window.sessionStorage.getItem(SESSION_INTRO_PLAYED_KEY) === '1') {
      inMemoryIntroPlayed = true
      return false
    }
    if (window.localStorage.getItem(INTRO_PLAYED_KEY) === '1') {
      return false
    }
  } catch {
    return !inMemoryIntroPlayed
  }
  return true
}

export function markHeroIntroPlayed() {
  inMemoryIntroPlayed = true
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(SESSION_INTRO_PLAYED_KEY, '1')
    window.localStorage.setItem(INTRO_PLAYED_KEY, '1')
  } catch {
    // Ignore storage errors
  }
}

/**
 * Plays /audio/sfx/intro-audio.mp3 once when the loader exits and the hero section appears.
 * If browser autoplay blocks playback (e.g. ?skip without prior interaction),
 * waits for the first user gesture unless cancelled.
 */
export function playHeroIntroAudio({ volume = 0.9, onPlay, onEnded } = {}) {
  if (typeof window === 'undefined') return () => {}

  const audio = new Audio('/audio/sfx/intro-audio.mp3')
  audio.preload = 'auto'
  audio.volume = volume
  audio.muted = otherAudioMuted
  otherAudioElements.add(audio)

  let cancelled = false
  let gestureListenerBound = false

  const handleEnded = () => {
    otherAudioElements.delete(audio)
    if (cancelled) return
    onEnded?.()
  }

  audio.addEventListener('ended', handleEnded)

  const removeGestureListeners = () => {
    if (!gestureListenerBound) return
    gestureListenerBound = false
    window.removeEventListener('pointerdown', retryOnGesture, { capture: true })
    window.removeEventListener('keydown', retryOnGesture, { capture: true })
  }

  const retryOnGesture = () => {
    if (cancelled) {
      removeGestureListeners()
      return
    }
    audio.currentTime = 0
    audio
      .play()
      .then(() => {
        removeGestureListeners()
        if (!cancelled) onPlay?.()
      })
      .catch(() => {})
  }

  audio
    .play()
    .then(() => {
      if (cancelled) return
      onPlay?.()
    })
    .catch(() => {
      if (cancelled) return
      gestureListenerBound = true
      window.addEventListener('pointerdown', retryOnGesture, { capture: true, passive: true })
      window.addEventListener('keydown', retryOnGesture, { capture: true, passive: true })
    })

  return () => {
    cancelled = true
    otherAudioElements.delete(audio)
    audio.removeEventListener('ended', handleEnded)
    removeGestureListeners()
    audio.pause()
    audio.currentTime = 0
  }
}

/**
 * Creates a bidirectional Web Audio controller synced to a normalized [0..1] scroll progress.
 * Plays forward when scrolling forward, reverses when scrolling backward, and stops cleanly on idle.
 */
function createScrollSyncedAudioController(bufferPair, { maxGain = 0.85 } = {}) {
  bufferPair.preload()

  let activeSource = null
  let activeGain = null
  let activeDir = 0 // 1 forward, -1 reverse, 0 stopped
  let voiceRate = 1
  let lastCtxTime = 0
  let lastAudioPos = 0

  let lastGp = null
  let lastFrameMs = 0
  let lastMotionMs = 0

  const stopVoice = () => {
    const ctx = sharedAudioCtx
    const source = activeSource
    const gain = activeGain

    activeSource = null
    activeGain = null
    activeDir = 0

    if (!source || !gain || !ctx) return

    try {
      const now = ctx.currentTime
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028)
      source.stop(now + 0.032)
    } catch {
      try {
        source.stop()
      } catch {
        // Ignore already stopped source
      }
    }
  }

  const startVoice = (dir, normalizedPos, rate) => {
    const ctx = ensureAudioContext()
    if (!ctx || ctx.state !== 'running') return
    const { forwardBuffer, reverseBuffer } = bufferPair.getBuffers()
    if (!forwardBuffer || !reverseBuffer) return

    stopVoice()

    const duration = forwardBuffer.duration
    if (!duration || duration <= 0) return

    const buffer = dir === 1 ? forwardBuffer : reverseBuffer
    const clampedPos = clamp(normalizedPos, 0, 0.992)
    const offsetSec =
      dir === 1 ? clampedPos * duration : clamp(1 - normalizedPos, 0, 0.992) * duration

    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate

    const gain = ctx.createGain()
    const now = ctx.currentTime
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(maxGain, now + 0.012)

    source.connect(gain)
    gain.connect(getSfxDestination(ctx) || ctx.destination)

    source.onended = () => {
      if (activeSource === source) {
        activeSource = null
        activeGain = null
        activeDir = 0
      }
      try {
        source.disconnect()
        gain.disconnect()
      } catch {
        // Ignore cleanup errors
      }
    }

    source.start(0, offsetSec)

    activeSource = source
    activeGain = gain
    activeDir = dir
    voiceRate = rate
    lastCtxTime = now
    lastAudioPos = normalizedPos
  }

  const update = (gp, nowMs, isSettled = false) => {
    const ctx = ensureAudioContext()
    const { forwardBuffer, reverseBuffer } = bufferPair.getBuffers()

    if (activeDir !== 0 && activeSource && ctx && forwardBuffer) {
      const dtAudio = Math.max(0, ctx.currentTime - lastCtxTime)
      lastAudioPos = clamp(
        lastAudioPos + activeDir * ((dtAudio * voiceRate) / forwardBuffer.duration),
        0,
        1
      )
      lastCtxTime = ctx.currentTime
    }

    if (lastGp === null) {
      lastGp = gp
      lastAudioPos = gp
      lastFrameMs = nowMs
      return
    }

    const dgp = gp - lastGp
    const rawDtSec = (nowMs - lastFrameMs) / 1000
    const dtSec = rawDtSec > 0.12 ? 0.016 : Math.max(0.004, rawDtSec)
    lastGp = gp
    lastFrameMs = nowMs

    const MOVING_EPS = 0.00018
    const isMoving = Math.abs(dgp) > MOVING_EPS

    if (!isMoving) {
      if (isSettled || nowMs - lastMotionMs > 65) {
        stopVoice()
        lastAudioPos = gp
      }
      return
    }

    lastMotionMs = nowMs
    const desiredDir = dgp > 0 ? 1 : -1

    if ((desiredDir === 1 && gp >= 0.998) || (desiredDir === -1 && gp <= 0.002)) {
      stopVoice()
      lastAudioPos = gp
      return
    }

    if (!ctx || !forwardBuffer || !reverseBuffer) {
      lastAudioPos = gp
      return
    }

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
      lastAudioPos = gp
      return
    }

    if (ctx.state !== 'running') {
      lastAudioPos = gp
      return
    }

    const duration = forwardBuffer.duration
    const velRate = (Math.abs(dgp) / dtSec) * duration
    const posError = desiredDir === 1 ? gp - lastAudioPos : lastAudioPos - gp
    const targetRate = clamp(velRate + posError * 4.5, 0.25, 1.85)

    if (activeDir !== desiredDir || !activeSource) {
      startVoice(desiredDir, gp, clamp(velRate, 0.65, 1.65))
      return
    }

    voiceRate += (targetRate - voiceRate) * 0.35
    activeSource.playbackRate.setTargetAtTime(voiceRate, ctx.currentTime, 0.02)
  }

  const dispose = () => {
    stopVoice()
    lastGp = null
  }

  return { update, stop: stopVoice, dispose }
}

/**
 * Bidirectional Web Audio controller synced to the hero portal glitch progress [0..1].
 */
export function createScrollGlitchController() {
  return createScrollSyncedAudioController(scrollGlitchBuffers, { maxGain: 0.85 })
}

/**
 * Bidirectional Web Audio controller synced to the hero rocks coming in/out [0..1].
 */
export function createScrollRocksAudioController() {
  return createScrollSyncedAudioController(scrollRocksBuffers, { maxGain: 0.8 })
}

/**
 * Manages /audio/sfx/clock.mp3 playback with smooth fade-in/out while the hero countdown is hovered.
 */
export function createClockAudioController({ targetVolume = 0.85 } = {}) {
  if (typeof window === 'undefined') {
    return { start: () => {}, stop: () => {}, dispose: () => {} }
  }

  const audio = new Audio('/audio/sfx/clock.mp3')
  audio.preload = 'auto'
  audio.loop = true
  audio.volume = 0

  let fadeRaf = 0
  let isDesiredActive = false
  let pendingGestureBound = false

  const cancelFade = () => {
    if (fadeRaf) {
      window.cancelAnimationFrame(fadeRaf)
      fadeRaf = 0
    }
  }

  const unbindPendingGesture = () => {
    if (!pendingGestureBound) return
    pendingGestureBound = false
    window.removeEventListener('pointerdown', retryOnGesture, { capture: true })
    window.removeEventListener('keydown', retryOnGesture, { capture: true })
  }

  const rampVolume = (toVolume, durationMs, onComplete) => {
    cancelFade()
    const fromVolume = audio.volume
    const startTime = performance.now()

    const step = (now) => {
      const t = Math.min(1, (now - startTime) / Math.max(1, durationMs))
      try {
        audio.volume = clamp(fromVolume + (toVolume - fromVolume) * t, 0, 1)
      } catch {
        // Some mobile browsers treat HTMLMediaElement.volume as read-only
      }

      if (t < 1) {
        fadeRaf = window.requestAnimationFrame(step)
      } else {
        fadeRaf = 0
        onComplete?.()
      }
    }

    fadeRaf = window.requestAnimationFrame(step)
  }

  const retryOnGesture = () => {
    if (!isDesiredActive) {
      unbindPendingGesture()
      return
    }
    audio.currentTime = 0
    audio
      .play()
      .then(() => {
        unbindPendingGesture()
        rampVolume(targetVolume, 220)
      })
      .catch(() => {})
  }

  const start = () => {
    isDesiredActive = true
    cancelFade()

    if (audio.paused) {
      audio.currentTime = 0
    }

    audio
      .play()
      .then(() => {
        unbindPendingGesture()
        if (isDesiredActive) {
          rampVolume(targetVolume, 240)
        }
      })
      .catch(() => {
        if (!isDesiredActive || pendingGestureBound) return
        pendingGestureBound = true
        window.addEventListener('pointerdown', retryOnGesture, { capture: true, passive: true })
        window.addEventListener('keydown', retryOnGesture, { capture: true, passive: true })
      })
  }

  const stop = () => {
    isDesiredActive = false
    unbindPendingGesture()

    if (audio.paused) {
      cancelFade()
      audio.currentTime = 0
      return
    }

    rampVolume(0, 240, () => {
      if (!isDesiredActive) {
        audio.pause()
        audio.currentTime = 0
      }
    })
  }

  const dispose = () => {
    isDesiredActive = false
    unbindPendingGesture()
    cancelFade()
    audio.pause()
    audio.currentTime = 0
  }

  return { start, stop, dispose }
}

function createOneShotSfx(src) {
  let buffer = null
  let loadPromise = null

  const preload = () => {
    const ctx = ensureAudioContext()
    if (!ctx || buffer) return Promise.resolve()

    if (!loadPromise) {
      loadPromise = fetch(src)
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          return res.arrayBuffer()
        })
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((decoded) => {
          buffer = decoded
        })
        .catch(() => {
          loadPromise = null
        })
    }

    return loadPromise
  }

  const play = ({ volume = 0.75, offset = 0, duration } = {}) => {
    if (typeof window === 'undefined') return () => {}

    const ctx = ensureAudioContext()
    if (ctx && buffer) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {})
      }
      const source = ctx.createBufferSource()
      source.buffer = buffer
      const gain = ctx.createGain()
      const now = ctx.currentTime
      const clampedOffset = Math.min(offset, Math.max(0, buffer.duration - 0.1))
      const maxRemaining = Math.max(0.1, buffer.duration - clampedOffset)
      const playDur = duration ? Math.min(duration, maxRemaining) : maxRemaining

      gain.gain.setValueAtTime(volume, now)
      if (duration) {
        gain.gain.linearRampToValueAtTime(0.001, now + playDur)
      }
      source.connect(gain)
      gain.connect(getSfxDestination(ctx) || ctx.destination)
      source.start(0, clampedOffset, playDur)
      return () => {
        try {
          source.stop()
        } catch {
          // Ignore already stopped source
        }
      }
    }

    const audio = new Audio(src)
    audio.volume = volume
    audio.muted = otherAudioMuted
    otherAudioElements.add(audio)
    const cleanupAudio = () => {
      otherAudioElements.delete(audio)
    }
    audio.addEventListener('ended', cleanupAudio, { once: true })
    const startPlayback = () => {
      if (offset > 0) {
        try {
          audio.currentTime = offset
        } catch {
          // Ignore unseekable fallback
        }
      }
      audio.play().catch(() => {})
    }
    if (audio.readyState >= 1) {
      startPlayback()
    } else {
      audio.addEventListener('loadedmetadata', startPlayback, { once: true })
    }
    return () => {
      otherAudioElements.delete(audio)
      audio.removeEventListener('ended', cleanupAudio)
      audio.removeEventListener('loadedmetadata', startPlayback)
      audio.pause()
    }
  }

  return { preload, play }
}

const smallGlitchSfx = createOneShotSfx('/audio/sfx/small-glitch.wav')
const rockHoverSfx = createOneShotSfx('/audio/sfx/rock.mp3')
const portalJumpSfx = createOneShotSfx('/audio/sfx/portal-jump.mp3')
const glassTukSfx = createOneShotSfx('/audio/sfx/glass-tuk.mp3')
const rippleSfx = createOneShotSfx('/audio/sfx/ripple.mp3')

unlockPreloaders.add(portalJumpSfx.preload)
unlockPreloaders.add(glassTukSfx.preload)
unlockPreloaders.add(rippleSfx.preload)

export const preloadSmallGlitchAudio = smallGlitchSfx.preload

/**
 * Plays /audio/sfx/small-glitch.wav starting right at the audible crackle onset (0.68s)
 * synced to the left-stand glitch morph.
 */
export function playSmallGlitchAudio({ volume = 0.8, offset = 0.68, duration = 0.85 } = {}) {
  return smallGlitchSfx.play({ volume, offset, duration })
}

export const preloadRockAudio = rockHoverSfx.preload

export function playRockAudio({ volume = 0.65 } = {}) {
  return rockHoverSfx.play({ volume })
}

export const preloadPortalJumpAudio = portalJumpSfx.preload

export function playPortalJumpAudio({ volume = 0.9 } = {}) {
  return portalJumpSfx.play({ volume })
}

export const preloadGlassTukAudio = glassTukSfx.preload

export function playGlassTukAudio({ volume = 0.72 } = {}) {
  return glassTukSfx.play({ volume })
}

export const preloadRippleAudio = rippleSfx.preload

export function playRippleAudio({ volume = 0.88 } = {}) {
  return rippleSfx.play({ volume })
}

let jumpscareFullBuffer = null
let jumpscareFullRawBytes = null
let jumpscareFullBlobUrl = null
let jumpscareFullDecodePromise = null

export function unlockJumpscareFullAudio() {
  const ctx = ensureAudioContext()
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {})
  }
}

export function registerJumpscareFullAudioBytes(arrayBuffer) {
  if (!arrayBuffer || typeof window === 'undefined') return Promise.resolve()
  jumpscareFullRawBytes = arrayBuffer.slice(0)
  if (!jumpscareFullBlobUrl) {
    try {
      jumpscareFullBlobUrl = URL.createObjectURL(
        new Blob([jumpscareFullRawBytes], { type: 'audio/mpeg' })
      )
    } catch {
      jumpscareFullBlobUrl = null
    }
  }

  const ctx = ensureAudioContext()
  if (!ctx || jumpscareFullBuffer) return Promise.resolve()

  if (!jumpscareFullDecodePromise) {
    jumpscareFullDecodePromise = ctx
      .decodeAudioData(jumpscareFullRawBytes.slice(0))
      .then((decoded) => {
        jumpscareFullBuffer = decoded
      })
      .catch(() => {
        jumpscareFullDecodePromise = null
      })
  }
  return jumpscareFullDecodePromise
}

export function playJumpscareFullAudio({ volume = 1.0 } = {}) {
  if (typeof window === 'undefined') return () => {}

  const ctx = ensureAudioContext()
  if (ctx) {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    if (jumpscareFullBuffer) {
      const source = ctx.createBufferSource()
      source.buffer = jumpscareFullBuffer
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(clamp(volume, 0, 1), ctx.currentTime)
      source.connect(gain)
      gain.connect(ctx.destination)
      source.start(0)
      return () => {
        try {
          source.stop()
        } catch {
          // Ignore already stopped source
        }
        try {
          source.disconnect()
          gain.disconnect()
        } catch {
          // Ignore disconnect errors
        }
      }
    }
  }

  const audio = new Audio(jumpscareFullBlobUrl || '/audio/sfx/jumpscare-full.mp3')
  audio.volume = clamp(volume, 0, 1)
  audio.currentTime = 0
  audio.play().catch(() => {})
  return () => {
    audio.pause()
    audio.currentTime = 0
  }
}

let magneticBuffer = null
let magneticLoadPromise = null

export function preloadMagneticPullAudio() {
  const ctx = ensureAudioContext()
  if (!ctx || magneticBuffer) return Promise.resolve()

  if (!magneticLoadPromise) {
    magneticLoadPromise = fetch('/audio/sfx/magnetic-pulling.mp3')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.arrayBuffer()
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((decoded) => {
        magneticBuffer = decoded
      })
      .catch((err) => {
        console.warn('Magnetic pull audio load error:', err)
        magneticLoadPromise = null
      })
  }

  return magneticLoadPromise
}

unlockPreloaders.add(preloadMagneticPullAudio)

/**
 * Looping Web Audio controller for /audio/sfx/magnetic-pulling.mp3 whose volume, pitch/rate,
 * and low-pass brightness scale with proximity [0..1] to the portal.
 */
export function createMagneticPullController() {
  preloadMagneticPullAudio()

  let activeSource = null
  let activeGain = null
  let activeFilter = null
  let currentStrength = 0

  const stop = () => {
    currentStrength = 0
    const ctx = sharedAudioCtx
    const source = activeSource
    const gain = activeGain
    const filter = activeFilter

    activeSource = null
    activeGain = null
    activeFilter = null

    if (!source || !gain || !ctx) return

    try {
      const now = ctx.currentTime
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08)
      source.stop(now + 0.09)
    } catch {
      try {
        source.stop()
      } catch {
        // Ignore already stopped source
      }
    }

    window.setTimeout(() => {
      try {
        source.disconnect()
        filter?.disconnect()
        gain.disconnect()
      } catch {
        // Ignore cleanup errors
      }
    }, 120)
  }

  const startLoop = (strength) => {
    const ctx = ensureAudioContext()
    if (!ctx || !magneticBuffer) return
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    if (ctx.state !== 'running') return

    const source = ctx.createBufferSource()
    source.buffer = magneticBuffer
    source.loop = true
    source.playbackRate.value = 0.78 + strength * 0.68

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 650 + strength * 4200

    const gain = ctx.createGain()
    const now = ctx.currentTime
    const targetGain = 0.14 + strength * 0.8
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(targetGain, now + 0.05)

    source.connect(filter)
    filter.connect(gain)
    gain.connect(getSfxDestination(ctx) || ctx.destination)
    source.start(0)

    activeSource = source
    activeFilter = filter
    activeGain = gain
  }

  const setPull = (rawStrength) => {
    const strength = clamp(rawStrength, 0, 1)
    if (strength <= 0.01) {
      if (activeSource || currentStrength > 0) {
        stop()
      }
      return
    }

    currentStrength = strength
    const ctx = ensureAudioContext()
    if (!ctx || !magneticBuffer) return

    if (!activeSource) {
      startLoop(strength)
      return
    }

    const now = ctx.currentTime
    const targetGain = 0.14 + strength * 0.8
    const targetRate = 0.78 + strength * 0.68
    const targetFreq = 650 + strength * 4200

    activeGain.gain.setTargetAtTime(targetGain, now, 0.035)
    activeSource.playbackRate.setTargetAtTime(targetRate, now, 0.04)
    activeFilter.frequency.setTargetAtTime(targetFreq, now, 0.04)
  }

  const dispose = () => {
    stop()
  }

  return { setPull, stop, dispose }
}
