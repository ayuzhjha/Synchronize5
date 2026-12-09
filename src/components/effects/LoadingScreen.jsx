import { memo, useEffect, useState, useRef, useCallback, useMemo } from 'react'
import LoaderCanvas from './LoaderCanvas'
import {
  LOADER_MESSAGES,
  SLOW_NETWORK_MESSAGES,
  VERY_SLOW_NETWORK_MESSAGE,
} from '../../data/loaderMessages'
import {
  formatMb,
  getSitePreloadSnapshot,
  startSitePreload,
  subscribeToSitePreload,
} from '../../utils/sitePreloader'
import {
  boostJumpscarePreload,
  getJumpscarePreloadSnapshot,
  subscribeToJumpscarePreload,
} from '../../utils/jumpscarePreloader'
import './LoadingScreen.css'

const FUR_COUNT = 31
const LAMP_COUNT = 28
const MIN_VISUAL_LOAD_MS = 550
const READY_TRANSITION_DELAY_MS = 180
const PLAY_BACKDROP_GUARD_MS = 320
const MESSAGE_ROTATE_MS = 3400

const furIndices = Array.from({ length: FUR_COUNT }, (_, i) => FUR_COUNT - i)
const lampIndices = Array.from({ length: LAMP_COUNT }, (_, i) => i + 1)

function buildTaperedCrescentPath({
  cx = 60,
  cy = 60,
  radius = 48,
  startDeg = 180,
  sweepDeg = 175,
  headHalfWidth = 3.9,
  tailHalfWidth = 0.08,
  steps = 44,
} = {}) {
  const outer = []
  const inner = []

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const angle = ((startDeg - t * sweepDeg) * Math.PI) / 180
    const w = tailHalfWidth + (headHalfWidth - tailHalfWidth) * Math.pow(1 - t, 1.55)
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    outer.push([cx + (radius + w) * cos, cy + (radius + w) * sin])
    inner.push([cx + (radius - w) * cos, cy + (radius - w) * sin])
  }

  const fmt = ([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`
  const parts = [`M ${fmt(outer[0])}`]
  for (let i = 1; i <= steps; i += 1) {
    parts.push(`L ${fmt(outer[i])}`)
  }
  for (let i = steps; i >= 0; i -= 1) {
    parts.push(`L ${fmt(inner[i])}`)
  }
  parts.push(
    `A ${headHalfWidth.toFixed(2)} ${headHalfWidth.toFixed(2)} 0 0 0 ${fmt(outer[0])}`
  )
  parts.push('Z')
  return parts.join(' ')
}

const EffectBrush = memo(function EffectBrush() {
  return (
    <div className="effect-brush">
      {furIndices.map((n) => (
        <span key={n} className={`fur-${n}`} />
      ))}
    </div>
  )
})

const EffectLumieres = memo(function EffectLumieres() {
  return (
    <div className="effect-lumieres">
      {lampIndices.map((n) => (
        <span key={n} className={`lamp-${n}`} />
      ))}
    </div>
  )
})

const LetterIntro = memo(function LetterIntro({ letter }) {
  return (
    <netflixintro letter={letter}>
      <div className="helper-1">
        <EffectBrush />
        <EffectLumieres />
      </div>
      <div className="helper-2">
        <EffectBrush />
      </div>
      <div className="helper-3">
        <EffectBrush />
      </div>
      <div className="helper-4">
        <EffectBrush />
      </div>
    </netflixintro>
  )
})

export default function LoadingScreen({
  text = 'XIM',
  letter,
  duration = 4200,
  loaderOnly = false,
  preloadSource = 'site',
  onFadeStart,
  onComplete,
}) {
  const isJumpscareLoader = preloadSource === 'jumpscare'
  const [phase, setPhase] = useState('loading') // 'loading' | 'ready' | 'playing'
  const [fading, setFading] = useState(false)
  const [preload, setPreload] = useState(() =>
    isJumpscareLoader ? getJumpscarePreloadSnapshot() : getSitePreloadSnapshot()
  )
  const [displayProgress, setDisplayProgress] = useState(() =>
    isJumpscareLoader ? Math.min(0.99, getJumpscarePreloadSnapshot().progress) : 0
  )
  const [messageIndex, setMessageIndex] = useState(0)
  const [slowMsgIndex, setSlowMsgIndex] = useState(0)
  const [isRingHovered, setIsRingHovered] = useState(false)
  const [pulseCount, setPulseCount] = useState(0)
  const [isGlitching, setIsGlitching] = useState(false)

  const audioRef = useRef(null)
  const pulseCtxRef = useRef(null)
  const startedRef = useRef(false)
  const readyEnteredAtRef = useRef(0)
  const pointerRef = useRef({ x: -9999, y: -9999, active: false })
  const pulseQueueRef = useRef([])
  const isRingHoveredRef = useRef(false)
  const isReadyRef = useRef(false)
  const preloadRef = useRef(preload)
  const glitchTimerRef = useRef(0)

  const crescentPath = useMemo(() => buildTaperedCrescentPath(), [])

  useEffect(() => {
    preloadRef.current = preload
  }, [preload])

  useEffect(() => {
    isRingHoveredRef.current = isRingHovered
  }, [isRingHovered])

  useEffect(() => {
    isReadyRef.current = phase === 'ready'
  }, [phase])

  const getAudio = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio('/audio/sfx/intro.mp3')
      audio.preload = 'auto'
      audio.volume = 1.0
      audioRef.current = audio
    }
    return audioRef.current
  }, [])

  const playPulsePing = useCallback((boost = 0) => {
    if (typeof window === 'undefined') return
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) return
      if (!pulseCtxRef.current) {
        pulseCtxRef.current = new AudioCtx()
      }
      const ctx = pulseCtxRef.current
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => { })
      }
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const now = ctx.currentTime
      const baseFreq = 190 + (boost % 6) * 32
      osc.type = 'sine'
      osc.frequency.setValueAtTime(baseFreq, now)
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.65, now + 0.14)
      gain.gain.setValueAtTime(0.045, now)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now)
      osc.stop(now + 0.17)
    } catch {
      // Ignore Web Audio errors when blocked
    }
  }, [])

  // Start real site-wide (or jumpscare catch-up) file preloading and prepare intro audio
  useEffect(() => {
    if (!loaderOnly) {
      getAudio()
    }
    if (isJumpscareLoader) {
      boostJumpscarePreload()
    } else {
      startSitePreload()
    }
    const unsubscribe = isJumpscareLoader
      ? subscribeToJumpscarePreload((snapshot) => setPreload(snapshot))
      : subscribeToSitePreload((snapshot) => setPreload(snapshot))

    return () => {
      unsubscribe()
      if (audioRef.current) {
        audioRef.current.pause()
      }
      if (pulseCtxRef.current) {
        pulseCtxRef.current.close().catch(() => { })
        pulseCtxRef.current = null
      }
      window.clearTimeout(glitchTimerRef.current)
    }
  }, [getAudio, isJumpscareLoader, loaderOnly])

  // Smoothly animate displayed percentage toward actual loaded byte ratio
  useEffect(() => {
    if (phase !== 'loading') return undefined

    let rafId = 0
    let lastTime = performance.now()
    let current = isJumpscareLoader ? Math.min(0.99, preloadRef.current.progress) : 0
    const minVisualMs = loaderOnly ? 480 : MIN_VISUAL_LOAD_MS
    const maxStepRate = 1 / (minVisualMs / 1000)

    const step = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now

      const snap = preloadRef.current
      const target = snap.complete ? 1 : Math.min(0.99, snap.progress)
      const diff = target - current

      if (diff > 0) {
        const desiredStep = Math.max(diff * Math.min(1, dt * 8.5), dt * 0.15)
        const cappedStep = Math.min(diff, Math.min(desiredStep, dt * maxStepRate))
        current = Math.min(target, current + cappedStep)
      }

      setDisplayProgress(current)

      if (snap.complete && current >= 0.998) {
        setDisplayProgress(1)
        return
      }
      rafId = window.requestAnimationFrame(step)
    }

    rafId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(rafId)
  }, [phase, isJumpscareLoader, loaderOnly])

  const onFadeStartRef = useRef(onFadeStart)

  useEffect(() => {
    onFadeStartRef.current = onFadeStart
  }, [onFadeStart])

  const displayPercent =
    preload.complete && displayProgress >= 0.998
      ? 100
      : Math.min(99, Math.floor(displayProgress * 100))

  // Transition to Play button page (or fade back out if loaderOnly) ONLY after all files are loaded (100%)
  useEffect(() => {
    if (phase !== 'loading' || !preload.complete || displayPercent < 100) {
      return undefined
    }

    const timer = window.setTimeout(() => {
      if (loaderOnly) {
        onFadeStartRef.current?.()
        setFading(true)
        return
      }
      readyEnteredAtRef.current = performance.now()
      setPhase('ready')
    }, loaderOnly ? 220 : READY_TRANSITION_DELAY_MS)

    return () => window.clearTimeout(timer)
  }, [phase, preload.complete, displayPercent, loaderOnly])

  // Rotate interactive hints, Stranger Things quotes, and TechFest messages
  useEffect(() => {
    if (phase !== 'loading') return undefined

    const timer = window.setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % LOADER_MESSAGES.length)
      if (preloadRef.current.isSlowNetwork) {
        setSlowMsgIndex((prev) => (prev + 1) % SLOW_NETWORK_MESSAGES.length)
      }
    }, MESSAGE_ROTATE_MS)

    return () => window.clearInterval(timer)
  }, [phase])

  const startIntro = useCallback(() => {
    if (startedRef.current || phase !== 'ready') return
    startedRef.current = true
    setPhase('playing')

    const audio = getAudio()
    audio.currentTime = 0
    audio.play().catch((err) => {
      console.warn('Audio play error:', err)
    })
  }, [getAudio, phase])

  // Allow Enter or Space to start once the Play button page is visible
  useEffect(() => {
    if (phase !== 'ready') return undefined

    const handleKeyDown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        startIntro()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [phase, startIntro])

  // Countdown duration starts only once audio & animation actually start
  useEffect(() => {
    if (phase !== 'playing') return undefined

    const timer = setTimeout(() => {
      onFadeStartRef.current?.()
      setFading(true)
    }, duration)

    return () => clearTimeout(timer)
  }, [phase, duration])

  useEffect(() => {
    if (!fading) return undefined

    const fadeTimer = setTimeout(() => {
      if (onComplete) {
        onComplete()
      }
    }, 600)

    return () => clearTimeout(fadeTimer)
  }, [fading, onComplete])

  const triggerInteractivePulse = useCallback(
    (clientX, clientY) => {
      pulseQueueRef.current.push({ x: clientX, y: clientY })
      setPulseCount((prev) => {
        const next = prev + 1
        playPulsePing(next)
        return next
      })
      setMessageIndex((prev) => (prev + 1) % LOADER_MESSAGES.length)
      setIsGlitching(true)
      window.clearTimeout(glitchTimerRef.current)
      glitchTimerRef.current = window.setTimeout(() => {
        setIsGlitching(false)
      }, 240)
    },
    [playPulsePing]
  )

  const handleContainerPointerMove = useCallback((e) => {
    pointerRef.current = { x: e.clientX, y: e.clientY, active: true }
  }, [])

  const handleContainerPointerLeave = useCallback(() => {
    pointerRef.current = { x: -9999, y: -9999, active: false }
  }, [])

  const handleContainerClick = useCallback(
    (e) => {
      if (phase === 'loading') {
        const x = e.clientX || (window.innerWidth || 1280) * 0.5
        const y = e.clientY || (window.innerHeight || 720) * 0.5
        triggerInteractivePulse(x, y)
        return
      }
      if (phase === 'ready') {
        if (performance.now() - readyEnteredAtRef.current >= PLAY_BACKDROP_GUARD_MS) {
          startIntro()
        }
      }
    },
    [phase, startIntro, triggerInteractivePulse]
  )

  const activeMessage = LOADER_MESSAGES[messageIndex % LOADER_MESSAGES.length]
  const slowNoticeText = preload.isVerySlowNetwork
    ? VERY_SLOW_NETWORK_MESSAGE
    : SLOW_NETWORK_MESSAGES[slowMsgIndex % SLOW_NETWORK_MESSAGES.length]

  const isTelekineticBoost = pulseCount >= 5
  const characters = (text || letter || 'XIM').split('')

  return (
    <div
      id="container"
      className={`${fading ? 'fade-out' : ''} ${phase === 'loading' ? 'is-interactive-void' : ''}`}
      onPointerMove={phase !== 'playing' ? handleContainerPointerMove : undefined}
      onPointerLeave={phase !== 'playing' ? handleContainerPointerLeave : undefined}
      onClick={phase !== 'playing' ? handleContainerClick : undefined}
      style={{ cursor: phase === 'ready' ? 'pointer' : phase === 'loading' ? 'crosshair' : 'default' }}
    >
      {phase !== 'playing' && (
        <LoaderCanvas
          pointerRef={pointerRef}
          pulseQueueRef={pulseQueueRef}
          isRingHoveredRef={isRingHoveredRef}
          isReadyRef={isReadyRef}
        />
      )}

      {phase === 'loading' && (
        <div className="loader-stage">
          <div
            className={`loader-ring-wrap ${isRingHovered ? 'is-hovered' : ''} ${displayPercent === 100 ? 'is-complete' : ''
              } ${isGlitching ? 'is-glitching' : ''}`}
            role="progressbar"
            aria-valuenow={displayPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Loading Synchronize Season 5 website files"
            onMouseEnter={() => setIsRingHovered(true)}
            onMouseLeave={() => setIsRingHovered(false)}
          >
            <div className="loader-ring-aura" aria-hidden="true" />
            <svg
              className="loader-orbit-svg"
              viewBox="0 0 120 120"
              aria-hidden="true"
            >
              <circle
                className="loader-orbit-ring"
                cx="60"
                cy="60"
                r="55"
              />
            </svg>
            <svg
              className="loader-arc-svg"
              viewBox="0 0 120 120"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="loader-arc-grad" x1="0%" y1="50%" x2="100%" y2="50%">
                  <stop offset="0%" stopColor="#ff1e27" stopOpacity="1" />
                  <stop offset="52%" stopColor="#e40913" stopOpacity="0.94" />
                  <stop offset="100%" stopColor="#9d030a" stopOpacity="0.16" />
                </linearGradient>
              </defs>
              <path d={crescentPath} fill="url(#loader-arc-grad)" />
            </svg>
            <span className="loader-percent-text" data-text={`${displayPercent}%`}>
              {displayPercent}%
            </span>
          </div>

          <div className="loader-telemetry-wrap" aria-live="polite">
            <div className={`loader-file-status ${isRingHovered ? 'is-expanded' : ''}`}>
              <span className="loader-file-count">
                {preload.loadedCount} / {preload.totalCount} FILES
              </span>
              <span className="loader-file-sep" aria-hidden="true">
                ·
              </span>
              <span className="loader-file-bytes">
                {formatMb(preload.loadedBytes)} / {formatMb(preload.totalBytes)}
              </span>
            </div>

            <p className="loader-active-file">
              {isRingHovered
                ? isTelekineticBoost
                  ? 'ELEVEN LINK ACTIVE // ALL TELEMETRY LOCKED'
                  : 'SIGNAL LOCKED // HOVER MAGIC WORKS SITE-WIDE'
                : preload.currentFile}
            </p>

            {preload.isSlowNetwork && (
              <div className="loader-slow-banner" role="status">
                <span className="loader-slow-dot" aria-hidden="true" />
                <span>{slowNoticeText}</span>
              </div>
            )}

            <button
              type="button"
              className={`loader-message-card ${isGlitching ? 'is-glitching' : ''}`}
              onClick={(e) => {
                e.stopPropagation()
                triggerInteractivePulse(
                  e.clientX || (window.innerWidth || 1280) * 0.5,
                  e.clientY || (window.innerHeight || 720) * 0.65
                )
              }}
              aria-label="Next transmission message"
            >
              <span className="loader-message-tag">
                {isTelekineticBoost && pulseCount % 3 === 0
                  ? 'TELEKINESIS'
                  : activeMessage.tag}
              </span>
              <span key={messageIndex} className="loader-message-text">
                {isTelekineticBoost && pulseCount % 3 === 0
                  ? 'Curiosity door unlocked — hover & drag anything inside the portal!'
                  : activeMessage.text}
              </span>
            </button>

            <p className="loader-interaction-hint">
              MOVE CURSOR TO STIR SPORES · HOVER RING TO INSPECT · CLICK FOR NEXT CLUE
            </p>
          </div>
        </div>
      )}

      {phase === 'ready' && (
        <div className="loader-ready-stage">
          <div className="loader-play-wrap">
            <button
              type="button"
              className="intro-play-btn"
              onClick={(e) => {
                e.stopPropagation()
                startIntro()
              }}
              aria-label="Play Synchronize Season 5 intro"
            >
              <svg viewBox="0 0 24 24" width="46" height="46" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </button>
          </div>
          <div className="loader-ready-copy">
            <span className="loader-ready-badge">
              100% SYNCED · {preload.totalCount} / {preload.totalCount} FILES READY
            </span>
            <p className="loader-ready-prompt">CLICK PLAY TO ENTER SYNCHRONIZE SEASON 5</p>
          </div>
        </div>
      )}

      {phase === 'playing' && (
        characters.length > 1 ? (
          <div className="intro-word">
            {characters.map((char, idx) => (
              <LetterIntro key={`${char}-${idx}`} letter={char} />
            ))}
          </div>
        ) : (
          <LetterIntro letter={characters[0] || 'X'} />
        )
      )}
    </div>
  )
}
