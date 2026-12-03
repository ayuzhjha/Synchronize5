// Shared audio engine for Hero intro, scroll-synced forward/reverse glitch SFX,
// and timer-hover grandfather clock ambiance.

let sharedAudioCtx = null
let unlockBound = false

let glitchForwardBuffer = null
let glitchReverseBuffer = null
let glitchLoadPromise = null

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
    preloadScrollGlitchAudio()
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
  }

  return sharedAudioCtx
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

export function preloadScrollGlitchAudio() {
  const ctx = ensureAudioContext()
  if (!ctx || (glitchForwardBuffer && glitchReverseBuffer)) {
    return Promise.resolve()
  }

  if (!glitchLoadPromise) {
    glitchLoadPromise = fetch('/scrollglitch.mp3')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.arrayBuffer()
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((decoded) => {
        glitchForwardBuffer = decoded
        glitchReverseBuffer = createReversedBuffer(ctx, decoded)
      })
      .catch((err) => {
        console.warn('Scroll glitch audio load error:', err)
        glitchLoadPromise = null
      })
  }

  return glitchLoadPromise
}

/**
 * Plays /introaudio.mp3 once when the loader exits and the hero section appears.
 * If browser autoplay blocks playback (e.g. ?skip without prior interaction),
 * waits for the first user gesture unless cancelled.
 */
export function playHeroIntroAudio({ volume = 0.9, onEnded } = {}) {
  if (typeof window === 'undefined') return () => {}

  const audio = new Audio('/introaudio.mp3')
  audio.preload = 'auto'
  audio.volume = volume

  let cancelled = false
  let gestureListenerBound = false

  const handleEnded = () => {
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
      })
      .catch(() => {})
  }

  audio.play().catch(() => {
    if (cancelled) return
    gestureListenerBound = true
    window.addEventListener('pointerdown', retryOnGesture, { capture: true, passive: true })
    window.addEventListener('keydown', retryOnGesture, { capture: true, passive: true })
  })

  return () => {
    cancelled = true
    audio.removeEventListener('ended', handleEnded)
    removeGestureListeners()
    audio.pause()
    audio.currentTime = 0
  }
}

/**
 * Creates a bidirectional Web Audio controller synced to the hero portal glitch progress [0..1].
 * Plays forward when scrolling forward, reverses when scrolling backward, and stops cleanly on idle.
 */
export function createScrollGlitchController() {
  preloadScrollGlitchAudio()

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
    if (!glitchForwardBuffer || !glitchReverseBuffer) return

    stopVoice()

    const duration = glitchForwardBuffer.duration
    if (!duration || duration <= 0) return

    const buffer = dir === 1 ? glitchForwardBuffer : glitchReverseBuffer
    const clampedPos = clamp(normalizedPos, 0, 0.992)
    const offsetSec =
      dir === 1 ? clampedPos * duration : clamp(1 - normalizedPos, 0, 0.992) * duration

    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate

    const gain = ctx.createGain()
    const now = ctx.currentTime
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(0.85, now + 0.012)

    source.connect(gain)
    gain.connect(ctx.destination)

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

    if (activeDir !== 0 && activeSource && ctx && glitchForwardBuffer) {
      const dtAudio = Math.max(0, ctx.currentTime - lastCtxTime)
      lastAudioPos = clamp(
        lastAudioPos + activeDir * ((dtAudio * voiceRate) / glitchForwardBuffer.duration),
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

    if (!ctx || !glitchForwardBuffer || !glitchReverseBuffer) {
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

    const duration = glitchForwardBuffer.duration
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
 * Manages /clock.mp3 playback with smooth fade-in/out while the hero countdown is hovered.
 */
export function createClockAudioController({ targetVolume = 0.85 } = {}) {
  if (typeof window === 'undefined') {
    return { start: () => {}, stop: () => {}, dispose: () => {} }
  }

  const audio = new Audio('/clock.mp3')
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

let smallGlitchBuffer = null
let smallGlitchLoadPromise = null

export function preloadSmallGlitchAudio() {
  const ctx = ensureAudioContext()
  if (!ctx || smallGlitchBuffer) return Promise.resolve()

  if (!smallGlitchLoadPromise) {
    smallGlitchLoadPromise = fetch('/smallglitch.wav')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.arrayBuffer()
      })
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((decoded) => {
        smallGlitchBuffer = decoded
      })
      .catch(() => {
        smallGlitchLoadPromise = null
      })
  }

  return smallGlitchLoadPromise
}

/**
 * Plays /smallglitch.wav starting right at the audible crackle onset (0.68s)
 * synced to the left-stand glitch morph.
 */
export function playSmallGlitchAudio({ volume = 0.8, offset = 0.68, duration = 0.85 } = {}) {
  if (typeof window === 'undefined') return () => {}

  const ctx = ensureAudioContext()
  if (ctx && smallGlitchBuffer) {
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    const source = ctx.createBufferSource()
    source.buffer = smallGlitchBuffer
    const gain = ctx.createGain()
    const now = ctx.currentTime
    gain.gain.setValueAtTime(volume, now)
    gain.gain.linearRampToValueAtTime(0.001, now + duration)
    source.connect(gain)
    gain.connect(ctx.destination)
    const clampedOffset = Math.min(offset, Math.max(0, smallGlitchBuffer.duration - 0.1))
    const playDur = Math.min(duration, Math.max(0.1, smallGlitchBuffer.duration - clampedOffset))
    source.start(0, clampedOffset, playDur)
    return () => {
      try {
        source.stop()
      } catch {
        // Ignore already stopped source
      }
    }
  }

  const audio = new Audio('/smallglitch.wav')
  audio.volume = volume
  const startPlayback = () => {
    try {
      audio.currentTime = offset
    } catch {
      // Ignore unseekable fallback
    }
    audio.play().catch(() => {})
  }
  if (audio.readyState >= 1) {
    startPlayback()
  } else {
    audio.addEventListener('loadedmetadata', startPlayback, { once: true })
  }
  return () => {
    audio.removeEventListener('loadedmetadata', startPlayback)
    audio.pause()
  }
}
