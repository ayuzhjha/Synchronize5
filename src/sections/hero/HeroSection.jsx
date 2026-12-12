import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { SONGS_LIST } from 'virtual:public-songs'
import PortalLightning from './PortalLightning'
import PortalPlasmaTether from './PortalPlasmaTether'
import PortalRipple from './PortalRipple'
import HeroClockOverlay from './HeroClockOverlay'
import DepthText from '../../components/effects/DepthText'
import {
  ArrowUpRightIcon,
  BrandMarkX,
  CodeBrickIcon,
  CyberBrickIcon,
  DoubleChevronIcon,
  GamepadBrickIcon,
  InnovationBrickIcon,
  MediaDesignBrickIcon,
  NextTrackIcon,
  PauseTrackIcon,
  PlayTrackIcon,
  PrevTrackIcon,
  RobotArmBrickIcon,
  VolumeMuteIcon,
  VolumeOnIcon,
} from './HeroIcons'
import {
  createClockAudioController,
  createMagneticPullController,
  createScrollGlitchController,
  createScrollRocksAudioController,
  markHeroIntroPlayed,
  playHeroIntroAudio,
  playJumpscareFullAudio,
  playPortalJumpAudio,
  playRockAudio,
  preloadMagneticPullAudio,
  preloadPortalJumpAudio,
  preloadRippleAudio,
  preloadRockAudio,
  setOtherAudioMuted,
  shouldPlayHeroIntro,
  unlockJumpscareFullAudio,
} from '../../utils/heroAudio'
import {
  isJumpscareReady,
  startBackgroundJumpscarePreload,
} from '../../utils/jumpscarePreloader'
import { isLowEndDevice } from '../../utils/devicePerf'
import { readSiteSettings, useSiteSettings } from '../../utils/siteSettings'
import './HeroSection.css'

const PortalJumpscare = lazy(() => import('./PortalJumpscare'))
const LoadingScreen = lazy(() => import('../../components/effects/LoadingScreen'))

// Set an explicit ISO timestamp (e.g. '2026-12-15T18:00:00+05:30') once the fest date is finalized.
const FEST_TARGET_ISO = null
const DEFAULT_OFFSET_MS = ((12 * 24 + 6) * 3600 + 34 * 60 + 27) * 1000
const COUNTDOWN_STORAGE_KEY = 'sync5_hero_countdown_target'

const COUNTDOWN_GLITCH_GLYPHS = '01234567890123456789?$X#%*&!@/'

function randomGlitchPair() {
  const a = COUNTDOWN_GLITCH_GLYPHS[Math.floor(Math.random() * COUNTDOWN_GLITCH_GLYPHS.length)]
  const b = COUNTDOWN_GLITCH_GLYPHS[Math.floor(Math.random() * COUNTDOWN_GLITCH_GLYPHS.length)]
  return `${a}${b}`
}

function createGlitchCountdown() {
  return {
    days: randomGlitchPair(),
    hours: randomGlitchPair(),
    minutes: randomGlitchPair(),
    seconds: randomGlitchPair(),
  }
}

let eventsChunkPrefetched = false
function preloadEventsPageChunk() {
  if (eventsChunkPrefetched) return
  eventsChunkPrefetched = true
  import('../../pages/EventsPage').catch(() => {})
}

const HERO_QUOTES = [
  'Hold and drag a stone into portal',
  'Registrations Open',
  "Don't click inside theportal",
  'Hover things to see magic',
]

const FLOATING_BRICKS = [
  {
    id: 'technical',
    category: 'TECHNICAL',
    title: 'Technical',
    detail: '24-Hour Hybrid Hackathon & DSA-Based Coding Competition.',
    img: '/images/hero/bricks/brick-4.png',
    slotClass: 'brick-slot-technical',
    side: 'left',
    Icon: CodeBrickIcon,
  },
  {
    id: 'robotics',
    category: 'ROBOTICS',
    title: 'Robotics',
    detail: 'Robo Sumo War, Robo Line Follower & Robo Soccer.',
    img: '/images/hero/bricks/brick-2.png',
    slotClass: 'brick-slot-robotics',
    side: 'left',
    Icon: RobotArmBrickIcon,
  },
  {
    id: 'esports',
    category: 'ESPORTS',
    title: 'Esports',
    detail: 'BGMI Tournament & Free Fire survival squad brackets.',
    img: '/images/hero/bricks/brick-1.png',
    slotClass: 'brick-slot-esports',
    side: 'left',
    Icon: GamepadBrickIcon,
  },
  {
    id: 'cultural',
    category: 'CULTURAL',
    title: 'Cultural',
    detail: 'Singing & Dancing showcases on the main stage.',
    img: '/images/hero/bricks/brick-3.png',
    slotClass: 'brick-slot-cultural',
    side: 'right',
    Icon: MediaDesignBrickIcon,
  },
  {
    id: 'sports',
    category: 'SPORTS',
    title: 'Sports',
    detail: 'Fast-paced Futsal Tournament under the floodlights.',
    img: '/images/hero/bricks/brick-5.png',
    slotClass: 'brick-slot-sports',
    side: 'right',
    Icon: CyberBrickIcon,
  },
  {
    id: 'entrepreneurship',
    category: 'IDEATHON & QUESTS',
    title: 'Ideathon & More',
    detail: 'Startup Ideathon pitches & themed Escape Room quests.',
    img: '/images/hero/bricks/brick-2.png',
    slotClass: 'brick-slot-nontech',
    side: 'right',
    Icon: InnovationBrickIcon,
  },
]

const AMBIENT_SHARDS = [
  { src: '/images/hero/bricks/brick-10.png', className: 'shard-1 shard-left' },
  { src: '/images/hero/bricks/brick-11.png', className: 'shard-2 shard-right' },
  { src: '/images/hero/bricks/brick-12.png', className: 'shard-3 shard-right' },
]

const CRT_SIGNALS = [
  {
    header: 'SYNC // S5',
    line1: '> HOVER ITEMS',
    alert: '> FIND SECRETS',
  },
  {
    header: 'CH.011 // ?',
    line1: '> HOVER ALL UI',
    alert: '> RANDOM CLUES',
  },
  {
    header: 'ANOMALY // 5',
    line1: '> PROBE TIMER',
    alert: '> GLITCHES ON',
  },
  {
    header: 'SIGNAL // X',
    line1: '> CURSOR SCANS',
    alert: '> HIDDEN LORE_',
  },
]

const GLITCH_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*!?/\\_'

function scrambleLine(text, ratio) {
  if (ratio <= 0) return text
  let out = ''
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    if (ch === ' ' || ch === '>' || Math.random() > ratio) {
      out += ch
    } else {
      out += GLITCH_GLYPHS[Math.floor(Math.random() * GLITCH_GLYPHS.length)]
    }
  }
  return out
}

const EMBERS = Array.from({ length: 16 }, (_, idx) => ({
  id: idx,
  left: `${10 + ((idx * 19) % 82)}%`,
  delay: `${(idx * 0.45).toFixed(2)}s`,
  duration: `${4.6 + (idx % 4) * 1.1}s`,
  size: `${2 + (idx % 3)}px`,
}))

function getCountdownTargetMs() {
  if (FEST_TARGET_ISO) {
    const parsed = Date.parse(FEST_TARGET_ISO)
    if (!Number.isNaN(parsed)) return parsed
  }

  try {
    const saved = window.sessionStorage.getItem(COUNTDOWN_STORAGE_KEY)
    if (saved) {
      const parsed = Number(saved)
      if (!Number.isNaN(parsed) && parsed > Date.now()) {
        return parsed
      }
    }
    const next = Date.now() + DEFAULT_OFFSET_MS
    window.sessionStorage.setItem(COUNTDOWN_STORAGE_KEY, String(next))
    return next
  } catch {
    return Date.now() + DEFAULT_OFFSET_MS
  }
}

function formatRemaining(targetMs) {
  const diff = Math.max(0, targetMs - Date.now())
  const totalSeconds = Math.floor(diff / 1000)
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  const pad = (n) => String(n).padStart(2, '0')
  return {
    days: pad(days),
    hours: pad(hours),
    minutes: pad(minutes),
    seconds: pad(seconds),
  }
}

function scrollToTarget(selector) {
  const behavior = readSiteSettings().liteAnimations ? 'smooth' : 'auto'
  if (selector === '#hero') {
    window.scrollTo({ top: 0, behavior })
    return
  }
  const target = document.querySelector(selector)
  if (target) {
    target.scrollIntoView({ behavior, block: 'start' })
  }
}

const HeroCountdownBox = memo(function HeroCountdownBox({
  isDateUndecided,
  targetMs,
  isTimerHovered,
  liteAnimations,
  isPaused,
  onHoverChange,
}) {
  const [countdown, setCountdown] = useState(() =>
    isDateUndecided
      ? (liteAnimations ? createGlitchCountdown() : { days: '??', hours: '??', minutes: '??', seconds: '??' })
      : formatRemaining(targetMs),
  )

  useEffect(() => {
    if (!isDateUndecided) {
      const timer = window.setInterval(() => {
        if (!isPaused) {
          setCountdown(formatRemaining(targetMs))
        }
      }, 1000)
      return () => window.clearInterval(timer)
    }

    if (isTimerHovered || !liteAnimations || isPaused) return undefined

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    let timer = 0
    const tickGlitch = () => {
      if (!document.hidden) {
        setCountdown(createGlitchCountdown())
      }
      const nextDelay = reducedMotion ? 850 : 26 + Math.floor(Math.random() * 22)
      timer = window.setTimeout(tickGlitch, nextDelay)
    }

    timer = window.setTimeout(tickGlitch, reducedMotion ? 850 : 30)
    return () => window.clearTimeout(timer)
  }, [isDateUndecided, isPaused, isTimerHovered, liteAnimations, targetMs])

  const isStaticHold = isDateUndecided && (isTimerHovered || !liteAnimations)
  const view = isStaticHold
    ? { days: '??', hours: '??', minutes: '??', seconds: '??' }
    : countdown

  return (
    <aside className="hero-countdown-wrap" aria-label="Countdown to Synchronize Season 5">
      <div
        className={`hero-countdown-box ${isTimerHovered ? 'is-hovered' : ''} ${
          isDateUndecided && !isTimerHovered && liteAnimations ? 'is-glitching' : ''
        }`}
        onMouseEnter={() => onHoverChange(true)}
        onMouseLeave={() => onHoverChange(false)}
      >
        <div className="countdown-inner">
          <p className="countdown-heading">FEST BEGINS IN</p>
          <div className="countdown-grid" aria-live="off">
            <div className="countdown-cell">
              <span className="countdown-val">{view.days}</span>
              <span className="countdown-unit">DAYS</span>
            </div>
            <span className="countdown-colon" aria-hidden="true">:</span>
            <div className="countdown-cell">
              <span className="countdown-val">{view.hours}</span>
              <span className="countdown-unit">HRS</span>
            </div>
            <span className="countdown-colon" aria-hidden="true">:</span>
            <div className="countdown-cell">
              <span className="countdown-val">{view.minutes}</span>
              <span className="countdown-unit">MIN</span>
            </div>
            <span className="countdown-colon" aria-hidden="true">:</span>
            <div className="countdown-cell">
              <span className="countdown-val">{view.seconds}</span>
              <span className="countdown-unit">SEC</span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
})

export default function HeroSection({
  heroReady = true,
  playIntroOnLoad = true,
  onOpenRegister,
  onInspectBrick,
  onOpenBrickLink,
  onPortalJumpStart,
  onTimerHoverChange,
  onJumpscareModeChange,
}) {
  const runwayRef = useRef(null)
  const stageRef = useRef(null)
  const bgPhotoRef = useRef(null)
  const portalWrapRef = useRef(null)
  const plasmaTetherRef = useRef(null)
  const plasmaStateRef = useRef({
    active: false,
    pull: 0,
    stoneX: 0,
    stoneY: 0,
    portalX: 0,
    portalY: 0,
  })
  const turbRef = useRef(null)
  const dispRef = useRef(null)
  const portalLogoRef = useRef(null)
  const portalAuraRef = useRef(null)
  const rippleTurbRef = useRef(null)
  const rippleDispRef = useRef(null)
  const portalDisturbRef = useRef({ intensity: 0 })
  const clockAudioRef = useRef(null)
  const magneticAudioRef = useRef(null)
  const clockMessageTimerRef = useRef(0)
  const brickPulseTimerRef = useRef(0)
  const dragHintTimerRef = useRef(0)
  const jumpTimersRef = useRef({ expandTimer: 0, openTimer: 0 })
  const onTimerHoverChangeRef = useRef(onTimerHoverChange)
  const onOpenBrickLinkRef = useRef(onOpenBrickLink)
  const onPortalJumpStartRef = useRef(onPortalJumpStart)
  const onJumpscareModeChangeRef = useRef(onJumpscareModeChange)
  const portalClickCountRef = useRef(0)
  const jumpscareBuildupRef = useRef(false)
  const [siteSettings, updateSiteSettings] = useSiteSettings()
  const { liteAnimations, lite3d, liteEffects } = siteSettings
  const isOptimizedMode = !liteAnimations || !lite3d || !liteEffects
  const liteSettingsRef = useRef(siteSettings)
  useEffect(() => {
    liteSettingsRef.current = siteSettings
  }, [siteSettings])
  const [isHeroTvHovered, setIsHeroTvHovered] = useState(false)
  const [heroTvPhase, setHeroTvPhase] = useState('idle') // 'idle' | 'loading' | 'glitching'
  const [isSettingsPanelOpen, setIsSettingsPanelOpen] = useState(false)
  const heroTvWrapRef = useRef(null)
  const heroTvLastClosedAtRef = useRef(0)
  const heroTvRequireLeaveRef = useRef(false)
  const heroTvLastPointerRef = useRef({ x: -9999, y: -9999 })
  const heroTvLoaderAudioRef = useRef(null)
  const heroTvSeqTimersRef = useRef({ fallback: 0, glitch: 0 })

  const stopJumpscareAudioRef = useRef(null)
  const resumeTvAfterJumpscareRef = useRef(false)
  const enteredFullscreenRef = useRef(false)
  const catchupResumeTimerRef = useRef(0)

  const isDateUndecided = !FEST_TARGET_ISO
  const targetMs = useMemo(() => getCountdownTargetMs(), [])
  const [crtSignalIndex, setCrtSignalIndex] = useState(0)
  const [crtGlitchText, setCrtGlitchText] = useState(null)
  const [isCrtGlitching, setIsCrtGlitching] = useState(false)
  const [songQueue, setSongQueue] = useState(() => ({
    history: SONGS_LIST.length > 0 ? [Math.floor(Math.random() * SONGS_LIST.length)] : [],
    cursor: 0,
  }))
  const [isSongPlaying, setIsSongPlaying] = useState(false)
  const [songVolume, setSongVolume] = useState(0.3)
  const [isSongMuted, setIsSongMuted] = useState(false)
  const [isHeroScrolledOut, setIsHeroScrolledOut] = useState(false)
  const [isTimerHovered, setIsTimerHovered] = useState(false)
  const [showClockMessage, setShowClockMessage] = useState(false)
  const [pulsingBrickId, setPulsingBrickId] = useState(null)
  const [dragHintBrickId, setDragHintBrickId] = useState(null)
  const [portalJumpState, setPortalJumpState] = useState(null)
  const [portalClickCount, setPortalClickCount] = useState(0)
  const [quoteIndex, setQuoteIndex] = useState(() => Math.floor(Math.random() * HERO_QUOTES.length))
  const [jumpscareStage, setJumpscareStage] = useState('idle') // 'idle' | 'catchup' | 'buildup' | 'blackout' | 'monster' | 'revealing'
  const crtIndexRef = useRef(0)
  const crtTimersRef = useRef({ scrambleInterval: 0, settleTimer: 0 })
  const tvAudioRef = useRef(null)
  const autoPlayNextSrcRef = useRef(false)
  const manualSongOverrideRef = useRef(false)
  const heroScrolledOutRef = useRef(false)
  const stopRockAudioRef = useRef(null)
  const brickOffsetsRef = useRef({})
  const dragSessionRef = useRef(null)
  const scrollProgressRef = useRef(0)
  const magnetEffectsRafRef = useRef(0)

  const currentTrackIndex = songQueue.history[songQueue.cursor] ?? 0
  const currentSong = SONGS_LIST[currentTrackIndex] || null
  const effectiveSongVolume = isHeroScrolledOut ? Math.min(0.15, songVolume * 0.5) : songVolume

  const pickRandomSongIndex = useCallback((excludeIdx) => {
    if (SONGS_LIST.length <= 1) return 0
    let candidate = Math.floor(Math.random() * SONGS_LIST.length)
    if (candidate === excludeIdx) {
      candidate =
        (excludeIdx + 1 + Math.floor(Math.random() * (SONGS_LIST.length - 1))) % SONGS_LIST.length
    }
    return candidate
  }, [])

  const triggerCrtCycle = useCallback((forceRandom = true) => {
    window.clearInterval(crtTimersRef.current.scrambleInterval)
    window.clearTimeout(crtTimersRef.current.settleTimer)

    const prevIdx = crtIndexRef.current
    const nextIdx = forceRandom
      ? (prevIdx + 1 + Math.floor(Math.random() * (CRT_SIGNALS.length - 1))) % CRT_SIGNALS.length
      : (prevIdx + 1) % CRT_SIGNALS.length
    crtIndexRef.current = nextIdx
    const nextSignal = CRT_SIGNALS[nextIdx]

    setCrtSignalIndex(nextIdx)
    if (!liteSettingsRef.current.liteAnimations) {
      setCrtGlitchText(null)
      setIsCrtGlitching(false)
      return
    }

    setIsCrtGlitching(true)

    crtTimersRef.current.scrambleInterval = window.setInterval(() => {
      setCrtGlitchText({
        header: scrambleLine(nextSignal.header, 0.45),
        line1: scrambleLine(nextSignal.line1, 0.38),
        alert: scrambleLine(nextSignal.alert, 0.48),
      })
    }, 55)

    crtTimersRef.current.settleTimer = window.setTimeout(() => {
      window.clearInterval(crtTimersRef.current.scrambleInterval)
      crtTimersRef.current.scrambleInterval = 0
      setCrtGlitchText(null)
      setIsCrtGlitching(false)
    }, 320)
  }, [])

  const isJumpscareBlocking = jumpscareStage !== 'idle'
  const isJumpscareOverlayActive =
    jumpscareStage === 'blackout' || jumpscareStage === 'monster' || jumpscareStage === 'revealing'

  useEffect(() => {
    preloadRockAudio()
    preloadMagneticPullAudio()
    preloadPortalJumpAudio()
    preloadRippleAudio()
    const magnetCtrl = createMagneticPullController()
    magneticAudioRef.current = magnetCtrl

    const crtTimers = crtTimersRef.current
    const jumpTimers = jumpTimersRef.current
    const tvAudio = tvAudioRef.current
    const autoCycle = liteAnimations
      ? window.setInterval(() => {
          triggerCrtCycle(true)
        }, 3800)
      : 0

    return () => {
      if (autoCycle) window.clearInterval(autoCycle)
      window.clearInterval(crtTimers.scrambleInterval)
      window.clearTimeout(crtTimers.settleTimer)
      window.clearTimeout(brickPulseTimerRef.current)
      window.clearTimeout(dragHintTimerRef.current)
      window.clearTimeout(jumpTimers.expandTimer)
      window.clearTimeout(jumpTimers.openTimer)
      window.clearTimeout(catchupResumeTimerRef.current)
      if (magnetEffectsRafRef.current) {
        window.cancelAnimationFrame(magnetEffectsRafRef.current)
        magnetEffectsRafRef.current = 0
      }
      magnetCtrl.dispose()
      magneticAudioRef.current = null
      stopRockAudioRef.current?.()
      stopJumpscareAudioRef.current?.()
      stopJumpscareAudioRef.current = null
      onJumpscareModeChangeRef.current?.('idle')
      tvAudio?.pause()
    }
  }, [liteAnimations, triggerCrtCycle])

  // Start loading jumpscare contents ONLY in the background once the website is loaded & presented
  // Skip eager background download in optimize mode or on low-end / data-saver devices
  useEffect(() => {
    if (!heroReady || isOptimizedMode || isLowEndDevice()) return undefined
    let idleId = 0
    let timerId = 0
    const begin = () => {
      startBackgroundJumpscarePreload()
    }
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(begin, { timeout: 3000 })
    } else {
      timerId = window.setTimeout(begin, 2200)
    }
    return () => {
      if (idleId && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId)
      }
      if (timerId) window.clearTimeout(timerId)
    }
  }, [heroReady, isOptimizedMode])

  // Rotate random atmospheric quote in the hero sky until portal is clicked
  useEffect(() => {
    if (!liteAnimations || portalClickCount > 0 || jumpscareStage !== 'idle') return undefined
    const timer = window.setInterval(() => {
      setQuoteIndex((prev) => {
        if (HERO_QUOTES.length <= 1) return 0
        return (prev + 1 + Math.floor(Math.random() * (HERO_QUOTES.length - 1))) % HERO_QUOTES.length
      })
    }, 4200)
    return () => window.clearInterval(timer)
  }, [jumpscareStage, liteAnimations, portalClickCount])

  useEffect(() => {
    onOpenBrickLinkRef.current = onOpenBrickLink
    onPortalJumpStartRef.current = onPortalJumpStart
    onJumpscareModeChangeRef.current = onJumpscareModeChange
  }, [onJumpscareModeChange, onOpenBrickLink, onPortalJumpStart])

  const stopMagnetEffects = useCallback(() => {
    if (magnetEffectsRafRef.current) {
      window.cancelAnimationFrame(magnetEffectsRafRef.current)
      magnetEffectsRafRef.current = 0
    }
    const stage = stageRef.current
    const bgPhoto = bgPhotoRef.current
    if (stage) {
      stage.classList.remove('is-magnet-active')
      stage.style.setProperty('--magnet-pull', '0')
      if (scrollProgressRef.current <= 0.003) {
        stage.style.setProperty('--glitch-op', '0')
        stage.style.setProperty('--glitch-x', '0px')
        stage.style.setProperty('--glitch-skew', '0deg')
      }
    }
    if (bgPhoto && scrollProgressRef.current <= 0.003) {
      bgPhoto.style.filter = 'none'
    }
  }, [])

  const startMagnetEffects = useCallback(() => {
    if (magnetEffectsRafRef.current) return
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

    const step = (now) => {
      const pState = plasmaStateRef.current
      const stage = stageRef.current
      const bgPhoto = bgPhotoRef.current

      if (!pState.active || pState.pull <= 0.01 || !stage) {
        magnetEffectsRafRef.current = 0
        stopMagnetEffects()
        return
      }

      const pull = pState.pull
      const t = now * 0.001
      const { liteAnimations: animOn, liteEffects: fxOn } = liteSettingsRef.current
      stage.classList.add('is-magnet-active')
      stage.style.setProperty('--magnet-pull', pull.toFixed(3))

      // Water-like displacement on background synced with stone distance
      if (!reduceMotion && animOn && fxOn && scrollProgressRef.current <= 0.04 && bgPhoto && dispRef.current && turbRef.current) {
        const waterScale = 82 * Math.pow(pull, 0.85)
        const freqX = 0.008 + pull * 0.012 + Math.sin(t * 2.1) * 0.0018
        const freqY = 0.02 + pull * 0.025 + Math.cos(t * 1.7) * 0.0024
        dispRef.current.setAttribute('scale', waterScale.toFixed(1))
        turbRef.current.setAttribute('baseFrequency', `${freqX.toFixed(4)} ${freqY.toFixed(4)}`)
        bgPhoto.style.filter = 'url(#hero-water-drift)'
      }

      // Glowing portal glitch effects synced with distance from rock
      if (!reduceMotion && animOn && fxOn && scrollProgressRef.current <= 0.04) {
        const burst = Math.sin(t * 24) * Math.cos(t * 53)
        const jitterX = burst * (3 + pull * 28)
        const skew = Math.sin(t * 36) * (0.8 + pull * 9.5)
        const glitchOp = Math.min(1, 0.14 + pull * 0.92)
        const sliceA = 14 + Math.floor((t * 180 + pull * 310) % 48)
        const sliceB = 18 + Math.floor((t * 145 + pull * 235) % 46)

        stage.style.setProperty('--glitch-x', `${jitterX.toFixed(1)}px`)
        stage.style.setProperty('--glitch-skew', `${skew.toFixed(2)}deg`)
        stage.style.setProperty('--glitch-op', glitchOp.toFixed(3))
        stage.style.setProperty('--slice-a-top', `${sliceA}%`)
        stage.style.setProperty('--slice-a-bot', `${Math.max(10, 82 - sliceA - 18)}%`)
        stage.style.setProperty('--slice-b-top', `${sliceB}%`)
        stage.style.setProperty('--slice-b-bot', `${Math.max(10, 80 - sliceB - 16)}%`)
      }

      magnetEffectsRafRef.current = window.requestAnimationFrame(step)
    }

    magnetEffectsRafRef.current = window.requestAnimationFrame(step)
  }, [stopMagnetEffects])

  const triggerPortalJump = useCallback((brick) => {
    preloadEventsPageChunk()

    if (!liteSettingsRef.current.liteAnimations) {
      portalClickCountRef.current = 0
      stopMagnetEffects()
      magneticAudioRef.current?.stop()
      setDragHintBrickId((prev) => (prev ? null : prev))
      onOpenBrickLinkRef.current?.(brick)
      return
    }

    window.clearTimeout(jumpTimersRef.current.expandTimer)
    window.clearTimeout(jumpTimersRef.current.openTimer)

    portalClickCountRef.current = 0
    stopMagnetEffects()
    magneticAudioRef.current?.stop()
    playPortalJumpAudio({ volume: 0.92 })
    onPortalJumpStartRef.current?.(brick)
    setDragHintBrickId(null)
    setPortalJumpState({ brickId: brick.id, phase: 'glitch' })

    jumpTimersRef.current.expandTimer = window.setTimeout(() => {
      setPortalJumpState({ brickId: brick.id, phase: 'expand' })
    }, 280)

    jumpTimersRef.current.openTimer = window.setTimeout(() => {
      onOpenBrickLinkRef.current?.(brick)
      setPortalJumpState(null)
    }, 960)
  }, [stopMagnetEffects])

  const handleBrickPointerDown = useCallback(
    (e, brick) => {
      if ((e.pointerType !== 'touch' && e.button !== 0) || portalJumpState || isJumpscareBlocking) return
      e.preventDefault()
      preloadEventsPageChunk()

      const el = e.currentTarget
      const stage = stageRef.current
      if (!stage) return

      const activePointerId = e.pointerId
      try {
        el.setPointerCapture?.(activePointerId)
      } catch {
        // Ignore if pointer capture is unsupported for this event
      }

      const saved = brickOffsetsRef.current[brick.id] || { x: 0, y: 0 }
      const session = {
        id: brick.id,
        brick,
        el,
        startClientX: e.clientX,
        startClientY: e.clientY,
        baseX: saved.x,
        baseY: saved.y,
        curX: saved.x,
        curY: saved.y,
        moved: false,
        pull: 0,
        dropReady: false,
        stoneX: 0,
        stoneY: 0,
        portalX: 0,
        portalY: 0,
      }
      dragSessionRef.current = session
      el.classList.add('is-dragging')

      const onPointerMove = (moveEvent) => {
        if (moveEvent.pointerId !== activePointerId) return
        const s = dragSessionRef.current
        if (!s || s.id !== brick.id) return

        const rawDx = moveEvent.clientX - s.startClientX
        const rawDy = moveEvent.clientY - s.startClientY
        if (!s.moved && Math.hypot(rawDx, rawDy) > 6) {
          s.moved = true
          setDragHintBrickId((prev) => (prev ? null : prev))
        }

        const stageRect = stage.getBoundingClientRect()
        const maxX = Math.max(120, stageRect.width * 0.44)
        const maxY = Math.max(120, stageRect.height * 0.42)
        const nextX = Math.min(maxX, Math.max(-maxX, s.baseX + rawDx))
        const nextY = Math.min(maxY, Math.max(-maxY, s.baseY + rawDy))
        s.curX = nextX
        s.curY = nextY

        el.style.setProperty('--drag-x', `${nextX.toFixed(1)}px`)
        el.style.setProperty('--drag-y', `${nextY.toFixed(1)}px`)

        const portalEl = portalWrapRef.current
        if (portalEl) {
          const stoneRect = el.getBoundingClientRect()
          const portalRect = portalEl.getBoundingClientRect()
          const stoneCx = stoneRect.left + stoneRect.width * 0.5
          const stoneCy = stoneRect.top + stoneRect.height * 0.5
          const portalCx = portalRect.left + portalRect.width * 0.5
          const portalCy = portalRect.top + portalRect.height * 0.5

          const dist = Math.hypot(portalCx - stoneCx, portalCy - stoneCy)
          const portalRadius = Math.max(portalRect.width, portalRect.height) * 0.5
          const dropRadius = Math.max(58, portalRadius * 0.68)
          const magnetRange = Math.max(360, portalRadius * 2.6)

          const pull =
            dist <= magnetRange
              ? Math.min(
                1,
                Math.max(0, 1 - (dist - dropRadius) / Math.max(1, magnetRange - dropRadius))
              )
              : 0

          s.pull = pull
          s.dropReady = s.moved && dist <= dropRadius
          const sx = stoneCx - stageRect.left
          const sy = stoneCy - stageRect.top
          const px = portalCx - stageRect.left
          const py = portalCy - stageRect.top

          plasmaStateRef.current = {
            active: pull > 0.01,
            pull,
            stoneX: sx,
            stoneY: sy,
            portalX: px,
            portalY: py,
          }

          el.style.setProperty('--stone-pull', pull.toFixed(3))
          const cfg = liteSettingsRef.current
          if (cfg.liteAnimations && cfg.lite3d && cfg.liteEffects) {
            magneticAudioRef.current?.setPull(pull)
          }

          if (pull > 0.01) {
            plasmaTetherRef.current?.wake()
            startMagnetEffects()
          } else {
            stopMagnetEffects()
          }
        }
      }

      const endDrag = (endEvent) => {
        if (endEvent && endEvent.pointerId !== activePointerId) return
        window.removeEventListener('pointermove', onPointerMove)
        window.removeEventListener('pointerup', endDrag)
        window.removeEventListener('pointercancel', endDrag)
        try {
          if (el.hasPointerCapture?.(activePointerId)) {
            el.releasePointerCapture(activePointerId)
          }
        } catch {
          // Ignore if already released
        }

        const s = dragSessionRef.current
        dragSessionRef.current = null
        el.classList.remove('is-dragging')
        el.style.setProperty('--stone-pull', '0')
        magneticAudioRef.current?.setPull(0)
        plasmaStateRef.current.active = false
        plasmaStateRef.current.pull = 0
        stopMagnetEffects()

        if (!s) return

        if (!s.moved) {
          const cfg = liteSettingsRef.current
          if (!cfg.liteAnimations || !cfg.lite3d || !cfg.liteEffects) {
            onOpenBrickLinkRef.current?.(brick)
            return
          }

          window.clearTimeout(brickPulseTimerRef.current)
          window.clearTimeout(dragHintTimerRef.current)
          setPulsingBrickId(brick.id)
          setDragHintBrickId(brick.id)
          brickPulseTimerRef.current = window.setTimeout(() => {
            setPulsingBrickId(null)
          }, 480)
          dragHintTimerRef.current = window.setTimeout(() => {
            setDragHintBrickId((prev) => (prev === brick.id ? null : prev))
          }, 2400)
          onInspectBrick?.({
            ...brick,
            detail: 'Drag me into the portal',
          })
          return
        }

        if (s.dropReady) {
          brickOffsetsRef.current[brick.id] = { x: 0, y: 0 }
          el.style.setProperty('--drag-x', '0px')
          el.style.setProperty('--drag-y', '0px')
          triggerPortalJump(brick)
          return
        }

        brickOffsetsRef.current[brick.id] = { x: s.curX, y: s.curY }
      }

      window.addEventListener('pointermove', onPointerMove)
      window.addEventListener('pointerup', endDrag)
      window.addEventListener('pointercancel', endDrag)
    },
    [
      isJumpscareBlocking,
      onInspectBrick,
      portalJumpState,
      startMagnetEffects,
      stopMagnetEffects,
      triggerPortalJump,
    ]
  )

  useEffect(() => {
    const audio = tvAudioRef.current
    if (!audio) return
    audio.volume = effectiveSongVolume
    audio.muted = isSongMuted || isTimerHovered
  }, [effectiveSongVolume, isSongMuted, isTimerHovered])

  useEffect(() => {
    const audio = tvAudioRef.current
    if (!audio || !currentSong?.src) return
    if (!autoPlayNextSrcRef.current) return
    autoPlayNextSrcRef.current = false
    audio.currentTime = 0
    audio.play().catch(() => { })
  }, [currentSong?.src])

  const handleToggleSongPlay = useCallback(() => {
    const audio = tvAudioRef.current
    if (!audio || !currentSong) return
    manualSongOverrideRef.current = true
    if (!audio.paused) {
      audio.pause()
      return
    }
    audio.play().catch(() => { })
  }, [currentSong])

  const handleNextSong = useCallback(() => {
    const audio = tvAudioRef.current
    if (SONGS_LIST.length === 0) return

    manualSongOverrideRef.current = true
    triggerCrtCycle(true)
    if (SONGS_LIST.length === 1) {
      if (audio) {
        audio.currentTime = 0
        audio.play().catch(() => { })
      }
      return
    }

    autoPlayNextSrcRef.current = true
    setSongQueue((prev) => {
      if (prev.cursor < prev.history.length - 1) {
        return { ...prev, cursor: prev.cursor + 1 }
      }
      const activeIdx = prev.history[prev.cursor] ?? 0
      const nextIdx = pickRandomSongIndex(activeIdx)
      const nextHistory = [...prev.history, nextIdx]
      return { history: nextHistory, cursor: nextHistory.length - 1 }
    })
  }, [pickRandomSongIndex, triggerCrtCycle])

  const handlePrevSong = useCallback(() => {
    const audio = tvAudioRef.current
    if (SONGS_LIST.length === 0) return

    manualSongOverrideRef.current = true
    triggerCrtCycle(true)
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0
      audio.play().catch(() => { })
      return
    }

    if (SONGS_LIST.length === 1) {
      if (audio) {
        audio.currentTime = 0
        audio.play().catch(() => { })
      }
      return
    }

    autoPlayNextSrcRef.current = true
    setSongQueue((prev) => {
      if (prev.cursor > 0) {
        return { ...prev, cursor: prev.cursor - 1 }
      }
      const activeIdx = prev.history[prev.cursor] ?? 0
      const randomPrevIdx = pickRandomSongIndex(activeIdx)
      return { history: [randomPrevIdx, ...prev.history], cursor: 0 }
    })
  }, [pickRandomSongIndex, triggerCrtCycle])

  useEffect(() => {
    onTimerHoverChangeRef.current = onTimerHoverChange
  }, [onTimerHoverChange])

  const setTimerHoverActive = useCallback((hovered) => {
    window.clearTimeout(clockMessageTimerRef.current)
    clockMessageTimerRef.current = 0

    if (hovered) {
      const s = liteSettingsRef.current
      const optimized = !s.liteAnimations || !s.lite3d || !s.liteEffects
      setIsTimerHovered(true)
      onTimerHoverChangeRef.current?.(true)
      if (optimized) {
        setShowClockMessage(true)
      } else {
        clockMessageTimerRef.current = window.setTimeout(() => {
          setShowClockMessage(true)
          clockMessageTimerRef.current = 0
        }, 4500)
      }
    } else {
      setIsTimerHovered(false)
      setShowClockMessage(false)
      onTimerHoverChangeRef.current?.(false)
    }
  }, [])

  const enterFullscreenSafely = useCallback(() => {
    if (typeof document === 'undefined' || document.fullscreenElement) return
    const rootEl = document.documentElement
    const req =
      rootEl.requestFullscreen ||
      rootEl.webkitRequestFullscreen ||
      rootEl.mozRequestFullScreen ||
      rootEl.msRequestFullscreen
    if (typeof req === 'function') {
      try {
        const res = req.call(rootEl)
        if (res && typeof res.then === 'function') {
          res
            .then(() => {
              enteredFullscreenRef.current = true
            })
            .catch(() => { })
        } else {
          enteredFullscreenRef.current = true
        }
      } catch {
        // Ignore fullscreen blocks
      }
    }
  }, [])

  const exitFullscreenSafely = useCallback(() => {
    if (typeof document === 'undefined' || !enteredFullscreenRef.current) return
    enteredFullscreenRef.current = false
    if (!document.fullscreenElement && !document.webkitFullscreenElement) return
    const exit = document.exitFullscreen || document.webkitExitFullscreen
    if (typeof exit === 'function') {
      try {
        const res = exit.call(document)
        if (res && typeof res.catch === 'function') {
          res.catch(() => { })
        }
      } catch {
        // Ignore fullscreen exit errors
      }
    }
  }, [])

  const startJumpscareSequence = useCallback(() => {
    setTimerHoverActive(false)
    setOtherAudioMuted(false)
    stopRockAudioRef.current?.()
    stopMagnetEffects()
    magneticAudioRef.current?.stop()
    setDragHintBrickId(null)

    const tvAudio = tvAudioRef.current
    if (tvAudio && !tvAudio.paused) {
      resumeTvAfterJumpscareRef.current = true
      tvAudio.pause()
    } else {
      resumeTvAfterJumpscareRef.current = false
    }

    stopJumpscareAudioRef.current?.()
    stopJumpscareAudioRef.current = playJumpscareFullAudio({ volume: 1.0 })

    jumpscareBuildupRef.current = true
    setJumpscareStage('buildup')
    onJumpscareModeChangeRef.current?.('buildup')
  }, [setTimerHoverActive, stopMagnetEffects])

  const handlePortalTriggerClick = useCallback(() => {
    const cfg = liteSettingsRef.current
    if (!cfg.liteAnimations || !cfg.lite3d || !cfg.liteEffects) {
      return false
    }
    if (jumpscareStage !== 'idle' || portalJumpState || isHeroScrolledOut) return false

    unlockJumpscareFullAudio()

    const nextCount = portalClickCountRef.current + 1
    portalClickCountRef.current = nextCount
    setPortalClickCount(nextCount)

    if (nextCount < 3) {
      return false
    }

    if (!isJumpscareReady()) {
      setJumpscareStage('catchup')
      onJumpscareModeChangeRef.current?.('catchup')
      return true
    }

    startJumpscareSequence()
    return true
  }, [isHeroScrolledOut, jumpscareStage, portalJumpState, startJumpscareSequence])

  const handleCatchupComplete = useCallback(() => {
    setJumpscareStage('idle')
    onJumpscareModeChangeRef.current?.('idle')
    window.clearTimeout(catchupResumeTimerRef.current)
    catchupResumeTimerRef.current = window.setTimeout(() => {
      startJumpscareSequence()
    }, 160)
  }, [startJumpscareSequence])

  const handleJumpscareMonsterStart = useCallback(() => {
    setJumpscareStage('monster')
    onJumpscareModeChangeRef.current?.('monster')
  }, [])

  const handleJumpscareReveal = useCallback(() => {
    setJumpscareStage('revealing')
    onJumpscareModeChangeRef.current?.('idle')
  }, [])

  const handleJumpscareComplete = useCallback(() => {
    stopJumpscareAudioRef.current?.()
    stopJumpscareAudioRef.current = null
    jumpscareBuildupRef.current = false
    portalClickCountRef.current = 0
    setPortalClickCount(0)
    setJumpscareStage('idle')
    onJumpscareModeChangeRef.current?.('idle')
    exitFullscreenSafely()

    if (resumeTvAfterJumpscareRef.current) {
      resumeTvAfterJumpscareRef.current = false
      tvAudioRef.current?.play().catch(() => { })
    }
  }, [exitFullscreenSafely])

  // 3-second buildup choreography: hero glitching + BG water liquid displacement + portal shaking
  useEffect(() => {
    if (jumpscareStage !== 'buildup') return undefined
    const stage = stageRef.current
    const bgPhoto = bgPhotoRef.current
    const portalWrap = portalWrapRef.current
    if (!stage || !bgPhoto) return undefined

    jumpscareBuildupRef.current = true
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const startMs = performance.now()
    const BUILDUP_MS = 3000
    let rafId = 0
    let completed = false

    const resetBuildupVisuals = () => {
      jumpscareBuildupRef.current = false
      if (portalDisturbRef.current) {
        portalDisturbRef.current.intensity = 0
      }
      if (portalWrap) {
        portalWrap.style.removeProperty('--portal-shake-x')
        portalWrap.style.removeProperty('--portal-shake-y')
        portalWrap.style.removeProperty('--portal-shake-rot')
        portalWrap.style.removeProperty('--portal-shake-scale')
      }
      if (scrollProgressRef.current <= 0.003 && !plasmaStateRef.current.active) {
        bgPhoto.style.filter = ''
        stage.style.setProperty('--glitch-op', '0')
        stage.style.setProperty('--glitch-x', '0px')
        stage.style.setProperty('--glitch-skew', '0deg')
      }
      stage.style.removeProperty('--buildup-p')
      stage.style.removeProperty('--hero-glitch-x')
      stage.style.removeProperty('--hero-glitch-y')
      stage.style.removeProperty('--hero-glitch-skew')
    }

    const tick = (now) => {
      if (completed) return
      const elapsed = Math.max(0, now - startMs)
      const p = Math.min(1, elapsed / BUILDUP_MS)
      const t = now * 0.001

      stage.style.setProperty('--buildup-p', p.toFixed(3))

      // Background water-liquid displacement (matching rock-drag effect)
      if (!reduceMotion && dispRef.current && turbRef.current) {
        const pull = 0.24 + 0.76 * Math.pow(p, 0.72)
        const waterScale = 94 * pull
        const freqX = 0.008 + pull * 0.014 + Math.sin(t * 2.6) * 0.0024
        const freqY = 0.02 + pull * 0.028 + Math.cos(t * 2.1) * 0.003
        dispRef.current.setAttribute('scale', waterScale.toFixed(1))
        turbRef.current.setAttribute('baseFrequency', `${freqX.toFixed(4)} ${freqY.toFixed(4)}`)
        bgPhoto.style.filter = 'url(#hero-water-drift)'
      }

      // Whole hero section glitching + portal RGB slices
      if (!reduceMotion) {
        const intensity = 0.22 + 0.78 * Math.pow(p, 0.8)
        const burst = Math.sin(t * 31) * Math.cos(t * 67)
        const jitterX = burst * (5 + intensity * 32)
        const skew = Math.sin(t * 42) * (1.2 + intensity * 10.5)
        const sliceA = 12 + Math.floor((t * 240 + p * 380) % 52)
        const sliceB = 16 + Math.floor((t * 195 + p * 290) % 48)

        stage.style.setProperty('--glitch-x', `${jitterX.toFixed(1)}px`)
        stage.style.setProperty('--glitch-skew', `${skew.toFixed(2)}deg`)
        stage.style.setProperty('--glitch-op', Math.min(1, 0.35 + intensity * 0.65).toFixed(3))
        stage.style.setProperty('--slice-a-top', `${sliceA}%`)
        stage.style.setProperty('--slice-a-bot', `${Math.max(10, 82 - sliceA - 18)}%`)
        stage.style.setProperty('--slice-b-top', `${sliceB}%`)
        stage.style.setProperty('--slice-b-bot', `${Math.max(10, 80 - sliceB - 16)}%`)

        const heroJx = Math.sin(t * 47) * Math.cos(t * 73) * (3 + intensity * 11)
        const heroJy = Math.cos(t * 53) * (2 + intensity * 7)
        const heroSkew = Math.sin(t * 38) * (0.4 + intensity * 2.4)
        stage.style.setProperty('--hero-glitch-x', `${heroJx.toFixed(1)}px`)
        stage.style.setProperty('--hero-glitch-y', `${heroJy.toFixed(1)}px`)
        stage.style.setProperty('--hero-glitch-skew', `${heroSkew.toFixed(2)}deg`)

        // Portal violent shake + lightning agitation
        if (portalDisturbRef.current) {
          portalDisturbRef.current.intensity = Math.min(1, 0.35 + p * 0.65)
        }
        if (portalWrap) {
          const shakeAmp = 3.5 + Math.pow(p, 1.2) * 18
          const psx = (Math.sin(t * 58) * 0.6 + Math.cos(t * 91) * 0.4) * shakeAmp
          const psy = (Math.cos(t * 63) * 0.6 + Math.sin(t * 83) * 0.4) * shakeAmp
          const psr = Math.sin(t * 49) * (0.6 + p * 3.2)
          const pss = 1 + Math.sin(t * 28) * 0.025 + p * 0.05
          portalWrap.style.setProperty('--portal-shake-x', `${psx.toFixed(1)}px`)
          portalWrap.style.setProperty('--portal-shake-y', `${psy.toFixed(1)}px`)
          portalWrap.style.setProperty('--portal-shake-rot', `${psr.toFixed(2)}deg`)
          portalWrap.style.setProperty('--portal-shake-scale', pss.toFixed(3))
        }
      }

      if (elapsed >= BUILDUP_MS) {
        completed = true
        resetBuildupVisuals()
        setJumpscareStage('blackout')
        onJumpscareModeChangeRef.current?.('blackout')
        return
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)

    return () => {
      completed = true
      if (rafId) window.cancelAnimationFrame(rafId)
      resetBuildupVisuals()
    }
  }, [jumpscareStage])

  // Play /audio/sfx/intro-audio.mp3 only on first load until all tabs are closed (TV songs only play when triggered from TV)
  useEffect(() => {
    if (!playIntroOnLoad || !shouldPlayHeroIntro()) return undefined
    return playHeroIntroAudio({
      onPlay: () => {
        markHeroIntroPlayed()
      },
    })
  }, [playIntroOnLoad])

  const clearHeroTvBoot = useCallback(() => {
    window.clearTimeout(heroTvSeqTimersRef.current.fallback)
    window.clearTimeout(heroTvSeqTimersRef.current.glitch)
    heroTvSeqTimersRef.current.fallback = 0
    heroTvSeqTimersRef.current.glitch = 0

    const audio = heroTvLoaderAudioRef.current
    if (audio) {
      audio.onended = null
      audio.onerror = null
      audio.pause()
      audio.currentTime = 0
    }
    setHeroTvPhase('idle')
  }, [])

  useEffect(() => {
    const loaderAudio = new Audio('/audio/sfx/loader.wav')
    loaderAudio.preload = 'auto'
    loaderAudio.volume = 0.78
    heroTvLoaderAudioRef.current = loaderAudio

    const trackPointer = (e) => {
      heroTvLastPointerRef.current = { x: e.clientX, y: e.clientY }
    }
    window.addEventListener('pointermove', trackPointer, { passive: true })
    return () => {
      window.removeEventListener('pointermove', trackPointer)
      clearHeroTvBoot()
      heroTvLoaderAudioRef.current = null
    }
  }, [clearHeroTvBoot])

  const triggerHeroTvBootSequence = useCallback(() => {
    if (isSettingsPanelOpen || heroTvPhase !== 'idle') return

    if (!liteSettingsRef.current.liteAnimations || !liteSettingsRef.current.liteEffects) {
      setIsSettingsPanelOpen(true)
      return
    }

    const enterGlitchThenPanel = () => {
      window.clearTimeout(heroTvSeqTimersRef.current.fallback)
      heroTvSeqTimersRef.current.fallback = 0
      setHeroTvPhase('glitching')

      heroTvSeqTimersRef.current.glitch = window.setTimeout(() => {
        heroTvSeqTimersRef.current.glitch = 0
        setHeroTvPhase('idle')
        setIsSettingsPanelOpen(true)
      }, 480)
    }

    setHeroTvPhase('loading')

    const audio = heroTvLoaderAudioRef.current
    if (audio) {
      audio.onended = () => {
        audio.onended = null
        enterGlitchThenPanel()
      }
      audio.onerror = () => {
        audio.onerror = null
        enterGlitchThenPanel()
      }
      audio.currentTime = 0
      audio.play().catch(() => {
        // Fallback timing synced to loader.wav length if unmuted hover play is blocked
        heroTvSeqTimersRef.current.fallback = window.setTimeout(enterGlitchThenPanel, 960)
      })
    } else {
      heroTvSeqTimersRef.current.fallback = window.setTimeout(enterGlitchThenPanel, 960)
    }
  }, [heroTvPhase, isSettingsPanelOpen])

  const handleCloseSettingsPanel = useCallback(() => {
    clearHeroTvBoot()
    heroTvLastClosedAtRef.current = performance.now()
    setIsSettingsPanelOpen(false)
    setIsHeroTvHovered(false)

    const rect = heroTvWrapRef.current?.getBoundingClientRect()
    const { x, y } = heroTvLastPointerRef.current
    const insideTv =
      Boolean(rect) &&
      x >= rect.left &&
      x <= rect.right &&
      y >= rect.top &&
      y <= rect.bottom

    heroTvRequireLeaveRef.current = insideTv
  }, [clearHeroTvBoot])

  useEffect(() => {
    if (!isSettingsPanelOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') {
        handleCloseSettingsPanel()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [handleCloseSettingsPanel, isSettingsPanelOpen])

  const handleHeroTvPointerOver = useCallback(
    (e) => {
      const s = liteSettingsRef.current
      if (!s.liteAnimations || !s.lite3d || !s.liteEffects) return
      const insideInner =
        e.target instanceof Element && Boolean(e.target.closest('.hero-crt-screen'))
      if (insideInner) {
        setIsHeroTvHovered(false)
        clearHeroTvBoot()
        return
      }
      if (isSettingsPanelOpen || isJumpscareBlocking) return
      setIsHeroTvHovered(true)
      if (heroTvRequireLeaveRef.current) return
      if (performance.now() - heroTvLastClosedAtRef.current < 450) return
      triggerHeroTvBootSequence()
    },
    [clearHeroTvBoot, isJumpscareBlocking, isSettingsPanelOpen, triggerHeroTvBootSequence],
  )

  const handleHeroTvClick = useCallback(
    (e) => {
      const insideInner =
        e.target instanceof Element && Boolean(e.target.closest('.hero-crt-screen'))
      if (insideInner || isSettingsPanelOpen) return
      clearHeroTvBoot()
      setIsSettingsPanelOpen(true)
    },
    [clearHeroTvBoot, isSettingsPanelOpen],
  )

  const handleHeroTvMouseLeave = useCallback(() => {
    setIsHeroTvHovered(false)
    heroTvRequireLeaveRef.current = false
    clearHeroTvBoot()
  }, [clearHeroTvBoot])

  // Manage /audio/sfx/clock.mp3 lifecycle and tab-blur safety for countdown hover
  useEffect(() => {
    const controller = createClockAudioController()
    clockAudioRef.current = controller

    const handleBlurOrHide = () => {
      if (document.hidden || !document.hasFocus()) {
        setTimerHoverActive(false)
      }
    }

    window.addEventListener('blur', handleBlurOrHide)
    document.addEventListener('visibilitychange', handleBlurOrHide)

    return () => {
      window.removeEventListener('blur', handleBlurOrHide)
      document.removeEventListener('visibilitychange', handleBlurOrHide)
      window.clearTimeout(clockMessageTimerRef.current)
      clockMessageTimerRef.current = 0
      onTimerHoverChangeRef.current?.(false)
      setOtherAudioMuted(false)
      controller.dispose()
      clockAudioRef.current = null
    }
  }, [setTimerHoverActive])

  useEffect(() => {
    setOtherAudioMuted(isTimerHovered)
    const controller = clockAudioRef.current
    if (!controller) return
    if (isTimerHovered) {
      controller.start()
    } else {
      controller.stop()
    }
  }, [isTimerHovered])

  // Scroll-driven choreography (water drift bg, left/right bricks/tv/timer split, portal glitch away)
  useEffect(() => {
    const runway = runwayRef.current
    const stage = stageRef.current
    const bgPhoto = bgPhotoRef.current
    if (!runway || !stage || !bgPhoto) return undefined

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const glitchAudio = createScrollGlitchController()
    const rocksAudio = createScrollRocksAudioController()

    let targetP = 0
    let currentP = 0
    let rafId = 0
    let initialized = false

    const applyProgress = (p, nowMs, isSettled) => {
      const { liteAnimations: animOn, liteEffects: fxOn } = liteSettingsRef.current
      scrollProgressRef.current = p
      stage.style.setProperty('--sp', p.toFixed(4))

      if (p <= 0.003) {
        if (!plasmaStateRef.current.active && !jumpscareBuildupRef.current) {
          bgPhoto.style.filter = 'none'
          stage.style.setProperty('--glitch-op', '0')
          stage.style.setProperty('--glitch-x', '0px')
          stage.style.setProperty('--glitch-skew', '0deg')
        }
        stage.style.setProperty('--portal-op', '1')
        stage.style.setProperty('--portal-sx', '1')
        stage.style.setProperty('--portal-sy', '1')
        if (animOn) {
          glitchAudio.update(0, nowMs, isSettled)
          rocksAudio.update(0, nowMs, isSettled)
        }
        return
      }

      // Water drift displacement on background
      if (!reduceMotion && animOn && fxOn && dispRef.current && turbRef.current) {
        const waterScale = 96 * Math.pow(p, 0.85)
        const freqX = 0.007 + p * 0.011
        const freqY = 0.019 + p * 0.028
        dispRef.current.setAttribute('scale', waterScale.toFixed(1))
        turbRef.current.setAttribute('baseFrequency', `${freqX.toFixed(4)} ${freqY.toFixed(4)}`)
        bgPhoto.style.filter = 'url(#hero-water-drift)'
      } else {
        bgPhoto.style.filter = 'none'
      }

      // Portal dimensional exit: fade cleanly in sync while bricks go left/right & hero bg fades away
      const gp = Math.min(1, Math.max(0, (p - 0.04) / 0.48))
      if (animOn) {
        glitchAudio.update(gp, nowMs, isSettled)
        const rp = Math.min(1, Math.max(0, p / 0.72))
        rocksAudio.update(rp, nowMs, isSettled)
      }

      if (reduceMotion || !animOn || !fxOn) {
        stage.style.setProperty('--portal-op', Math.max(0, 1 - gp).toFixed(3))
        stage.style.setProperty('--portal-sx', '1')
        stage.style.setProperty('--portal-sy', '1')
        stage.style.setProperty('--glitch-op', '0')
        stage.style.setProperty('--glitch-x', '0px')
        stage.style.setProperty('--glitch-skew', '0deg')
        return
      }

      const burst = Math.sin(gp * 34) * Math.cos(gp * 83)
      const jitterX = burst * (10 + gp * 38)
      const skew = Math.sin(gp * 52) * (3.5 + gp * 14)
      const glitchOp = gp < 0.88 ? Math.min(1, 0.25 + gp * 1.15) : Math.max(0, (1 - gp) * 8)

      const flicker =
        gp < 0.42
          ? 1
          : Math.max(0, 1 - (gp - 0.42) / 0.54) * (0.42 + 0.58 * Math.abs(Math.cos(gp * 48)))
      const portalOp = gp >= 0.96 ? 0 : flicker

      const collapse = Math.max(0, (gp - 0.62) / 0.38)
      const portalSx = 1 + collapse * 0.48
      const portalSy = Math.max(0.02, 1 - Math.pow(collapse, 1.35) * 0.97)

      const sliceA = 16 + Math.floor((gp * 410) % 46)
      const sliceB = 18 + Math.floor((gp * 290) % 44)

      stage.style.setProperty('--glitch-x', `${jitterX.toFixed(1)}px`)
      stage.style.setProperty('--glitch-skew', `${skew.toFixed(2)}deg`)
      stage.style.setProperty('--glitch-op', glitchOp.toFixed(3))
      stage.style.setProperty('--portal-op', portalOp.toFixed(3))
      stage.style.setProperty('--portal-sx', portalSx.toFixed(3))
      stage.style.setProperty('--portal-sy', portalSy.toFixed(3))
      stage.style.setProperty('--slice-a-top', `${sliceA}%`)
      stage.style.setProperty('--slice-a-bot', `${Math.max(10, 82 - sliceA - 18)}%`)
      stage.style.setProperty('--slice-b-top', `${sliceB}%`)
      stage.style.setProperty('--slice-b-bot', `${Math.max(10, 80 - sliceB - 16)}%`)
    }

    const tick = (now) => {
      if (reduceMotion || !liteSettingsRef.current.liteAnimations) {
        currentP = targetP
      } else {
        currentP += (targetP - currentP) * 0.38
      }

      const isSettled = Math.abs(targetP - currentP) <= 0.0008
      if (isSettled) {
        currentP = targetP
      }

      applyProgress(currentP, now, isSettled)

      if (!isSettled) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        rafId = 0
      }
    }

    const updateTarget = () => {
      const rect = runway.getBoundingClientRect()
      const scrollable = Math.max(1, runway.offsetHeight - window.innerHeight)
      targetP = Math.min(1, Math.max(0, -rect.top / scrollable))

      const scrolledOut =
        scrollable > 40 ? targetP > 0.45 : -rect.top > (window.innerHeight || 900) * 0.42
      if (scrolledOut !== heroScrolledOutRef.current) {
        heroScrolledOutRef.current = scrolledOut
        window.requestAnimationFrame(() => {
          setIsHeroScrolledOut(heroScrolledOutRef.current)
        })
      }

      if (targetP > 0.45) {
        setTimerHoverActive(false)
      }

      if (!initialized) {
        initialized = true
        currentP = targetP
        applyProgress(currentP, performance.now(), true)
        return
      }

      if (!rafId) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    updateTarget()
    window.addEventListener('scroll', updateTarget, { passive: true })
    window.addEventListener('resize', updateTarget)

    return () => {
      window.removeEventListener('scroll', updateTarget)
      window.removeEventListener('resize', updateTarget)
      if (rafId) window.cancelAnimationFrame(rafId)
      glitchAudio.dispose()
      rocksAudio.dispose()
    }
  }, [liteAnimations, liteEffects, setTimerHoverActive])

  return (
    <div id="hero" ref={runwayRef} className="hero-scroll-runway">
      {liteEffects && liteAnimations && (
        <svg width="0" height="0" className="hero-svg-defs" aria-hidden="true">
          <defs>
            <filter id="hero-water-drift" x="-12%" y="-12%" width="124%" height="124%">
              <feTurbulence
                ref={turbRef}
                type="fractalNoise"
                baseFrequency="0.008 0.022"
                numOctaves="2"
                seed="7"
                result="waterNoise"
              />
              <feDisplacementMap
                ref={dispRef}
                in="SourceGraphic"
                in2="waterNoise"
                scale="0"
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
            <filter id="portal-ripple-distort" x="-16%" y="-16%" width="132%" height="132%">
              <feTurbulence
                ref={rippleTurbRef}
                type="fractalNoise"
                baseFrequency="0.024 0.028"
                numOctaves="2"
                seed="11"
                result="portalNoise"
              />
              <feDisplacementMap
                ref={rippleDispRef}
                in="SourceGraphic"
                in2="portalNoise"
                scale="0"
                xChannelSelector="R"
                yChannelSelector="G"
              />
            </filter>
          </defs>
        </svg>
      )}

      <section
        ref={stageRef}
        className={`hero-stage ${isTimerHovered ? 'is-timer-hovered' : ''} ${
          portalJumpState ? `is-portal-jumping is-jump-${portalJumpState.phase}` : ''
        } ${jumpscareStage === 'buildup' ? 'is-jumpscare-buildup' : ''} ${
          jumpscareStage === 'blackout' || jumpscareStage === 'catchup'
            ? 'is-jumpscare-blackout'
            : jumpscareStage === 'monster'
              ? 'is-jumpscare-red-blur'
              : ''
        }`}
        aria-label="Synchronize Season 5"
      >
        <div ref={bgPhotoRef} className="hero-bg-photo" aria-hidden="true" />
        <div className="hero-vignette" aria-hidden="true" />
        <div className="hero-bottom-fade" aria-hidden="true" />
        <div className="hero-hover-dimmer" aria-hidden="true" />

        {liteEffects && liteAnimations && (
          <div className="hero-embers" aria-hidden="true">
            {EMBERS.map((ember) => (
              <span
                key={ember.id}
                className="hero-ember"
                style={{
                  left: ember.left,
                  width: ember.size,
                  height: ember.size,
                  animationDelay: ember.delay,
                  animationDuration: ember.duration,
                }}
              />
            ))}
          </div>
        )}

        {/* Mobile Top-Left Brand + Top-Right Register Action */}
        <a
          href="#hero"
          className="hero-mobile-brand"
          onClick={(e) => {
            e.preventDefault()
            scrollToTarget('#hero')
          }}
        >
          <BrandMarkX className="mobile-brand-icon" />
          <span className="mobile-brand-text">
            <span className="mobile-brand-uni">XIM UNIVERSITY</span>
            <span className="mobile-brand-dept">SCSE</span>
          </span>
        </a>

        <div className="hero-top-action">
          <button
            type="button"
            className="hero-register-btn"
            onClick={onOpenRegister}
          >
            <span className="chamfer-inner">
              <span>REGISTER</span>
              <ArrowUpRightIcon className="btn-arrow-icon" />
            </span>
          </button>
        </div>

        {/* Top-Left HUD Status (positioned clear of the Netflix rail) */}
        <aside className="hero-status-hud" aria-label="System telemetry">
          <div className="hero-status-inner">
            <p className="hud-line">&gt; SYNCHRONIZE.S5...</p>
            <p className="hud-line">&gt; XIM_SCSE... ACTIVE</p>
            <p className="hud-line">
              &gt; REGISTRATIONS: <span className="hud-online">OPEN</span>
            </p>
          </div>
        </aside>

        <div className="hero-center-stage">
          {/* Center Header Typography */}
          <div className="hero-title-cluster">
            <p className="hero-uni-heading">XIM UNIVERSITY</p>
            <p className="hero-fest-kicker">
              <span className="kicker-rule" aria-hidden="true" />
              <span>A SCSE ORIGINAL TECH FEST</span>
              <span className="kicker-rule" aria-hidden="true" />
            </p>

            <div className="title-wrapper hero-st-wrap">
              <div className="st-bar st-bar-top" />
              <h1 className="st-title hero-depth-heading" aria-label="Synchronize — Annual Technical Fest of XIM University (SCSE)">
                <DepthText
                  text="SYNCHRONIZE"
                  className="hero-depth-title"
                  layers={34}
                  depth={2.4}
                  faceColor="#f02c11"
                  depthColor="#6e0b05"
                  gradientDepth={false}
                  hoverPush={0.5}
                  float={false}
                  tilt={7.5}
                  pointerTracking
                  smoothing={0.14}
                  perspective={900}
                  autoOrbit
                  orbitSpeed={0.35}
                  fontSize="clamp(2.15rem, min(7vw, 9.2vh), 5.8rem)"
                  fontWeight={900}
                  shadow
                  outline
                  intro
                  disable3d={!lite3d}
                  disableMotion={!liteAnimations}
                />
              </h1>
              <div className="st-bar st-bar-bottom" />
            </div>

            <p className="hero-season-tag">SEASON 5</p>

            {(() => {
              const displayQuote = isOptimizedMode
                ? 'Click a stone to explore tracks'
                : portalClickCount === 1
                  ? 'DONT CLICK ON THE PORTAL'
                  : portalClickCount >= 2
                    ? 'THIS IS LAST WARNING, I SAID DONT'
                    : HERO_QUOTES[quoteIndex]
              const quoteVariantClass =
                !isOptimizedMode && portalClickCount === 1
                  ? 'black-ops-one-regular is-warning-1'
                  : !isOptimizedMode && portalClickCount >= 2
                    ? 'black-ops-one-regular is-warning-2'
                    : 'black-ops-one-regular'
              return (
                <p
                  className={`hero-portal-quote ${quoteVariantClass}`}
                  aria-live="polite"
                >
                  {`“ ${displayQuote} ”`}
                </p>
              )
            })()}
          </div>

          {/* Central Portal Over Campus Building + Centered Main Logo + Glitch Layers */}
          <div ref={portalWrapRef} className="hero-portal-wrap">
            <div className="portal-glitch-stage">
              {liteEffects && <div className="portal-ground-glow" aria-hidden="true" />}
              <img
                ref={portalLogoRef}
                src="/images/brand/main-logo.png"
                alt=""
                aria-hidden="true"
                className="portal-main-logo"
                draggable="false"
              />
              {liteEffects && <div ref={portalAuraRef} className="portal-inner-aura" aria-hidden="true" />}
              <img
                src="/images/hero/portal.png"
                alt=""
                aria-hidden="true"
                className="hero-portal-img"
                draggable="false"
              />
              {liteEffects && <div className="portal-electric-corona" aria-hidden="true" />}
              {liteEffects && liteAnimations && <PortalLightning disturbRef={portalDisturbRef} />}
              {liteEffects ? (
                <PortalRipple
                  disabled={Boolean(portalJumpState) || isHeroScrolledOut || isJumpscareBlocking}
                  onPortalClick={handlePortalTriggerClick}
                  disturbRef={portalDisturbRef}
                  portalWrapRef={portalWrapRef}
                  logoRef={portalLogoRef}
                  auraRef={portalAuraRef}
                  turbRef={rippleTurbRef}
                  dispRef={rippleDispRef}
                />
              ) : (
                <button
                  type="button"
                  className="portal-inner-trigger"
                  disabled={Boolean(portalJumpState) || isHeroScrolledOut || isJumpscareBlocking}
                  tabIndex={Boolean(portalJumpState) || isHeroScrolledOut || isJumpscareBlocking ? -1 : 0}
                  onClick={handlePortalTriggerClick}
                  aria-label="Touch the portal core"
                />
              )}
              {liteEffects && liteAnimations && (
                <>
                  <img
                    src="/images/hero/portal.png"
                    alt=""
                    aria-hidden="true"
                    className="portal-glitch-layer portal-glitch-r"
                    draggable="false"
                  />
                  <img
                    src="/images/hero/portal.png"
                    alt=""
                    aria-hidden="true"
                    className="portal-glitch-layer portal-glitch-c"
                    draggable="false"
                  />
                </>
              )}
            </div>
          </div>

          {/* Bottom-Center CTAs & Scroll Cue */}
          <div className="hero-cta-cluster">
            <div className="hero-cta-row">
              <button
                type="button"
                className="hero-cta-primary"
                onClick={() => scrollToTarget('#about')}
              >
                <span className="chamfer-inner">
                  <span>ENTER THE FEST</span>
                  <ArrowUpRightIcon className="btn-arrow-icon" />
                </span>
              </button>

              <button
                type="button"
                className="hero-cta-secondary"
                onClick={() => scrollToTarget('#events')}
              >
                <span className="chamfer-inner">
                  <span>EXPLORE EVENTS</span>
                </span>
              </button>
            </div>

            <a
              href="#about"
              className="hero-scroll-cue"
              onClick={(e) => {
                e.preventDefault()
                scrollToTarget('#about')
              }}
            >
              <span>SCROLL TO EXPLORE</span>
              <DoubleChevronIcon className="scroll-chevron-icon" />
            </a>
          </div>
        </div>

        {lite3d && liteEffects && (
          <PortalPlasmaTether ref={plasmaTetherRef} stateRef={plasmaStateRef} />
        )}

        {/* Ghostly Wireframe Clock Apparition (visible on countdown hover) */}
        <HeroClockOverlay
          active={isTimerHovered && !isJumpscareBlocking}
          showDaysText={isTimerHovered && !isJumpscareBlocking && showClockMessage}
          daysRemaining={!isDateUndecided ? Number(formatRemaining(targetMs).days) : 12}
        />

        {!isOptimizedMode && isJumpscareOverlayActive && (
          <Suspense fallback={null}>
            <PortalJumpscare
              active={isJumpscareOverlayActive}
              blackoutMs={2000}
              onBlackoutActive={enterFullscreenSafely}
              onMonsterStart={handleJumpscareMonsterStart}
              onRevealHomepage={handleJumpscareReveal}
              onComplete={handleJumpscareComplete}
            />
          </Suspense>
        )}

        {!isOptimizedMode && jumpscareStage === 'catchup' &&
          typeof document !== 'undefined' &&
          createPortal(
            <Suspense fallback={null}>
              <LoadingScreen
                loaderOnly
                preloadSource="jumpscare"
                onComplete={handleCatchupComplete}
              />
            </Suspense>,
            document.body
          )}

        {/* Floating Volcanic Bricks with Tech Icons */}
        <div className="hero-bricks-layer">
          {AMBIENT_SHARDS.map((shard) => (
            <img
              key={shard.className}
              src={shard.src}
              alt=""
              aria-hidden="true"
              className={`ambient-shard ${shard.className}`}
              draggable="false"
            />
          ))}

          {FLOATING_BRICKS.map((brick) => {
            const { id, title, img, slotClass, side, Icon } = brick
            const isPulsing = pulsingBrickId === id
            const showDragHint = dragHintBrickId === id
            const isJumpingIn = portalJumpState?.brickId === id
            return (
              <button
                key={id}
                type="button"
                className={`floating-brick ${slotClass} brick-side-${side} ${isPulsing ? 'is-pulsing' : ''} ${
                  isJumpingIn ? 'is-jumping-in' : ''
                }`}
                onMouseEnter={() => {
                  if (isOptimizedMode) return
                  stopRockAudioRef.current?.()
                  stopRockAudioRef.current = playRockAudio({ volume: 0.65 })
                }}
                onMouseMove={(e) => {
                  if (!lite3d || !liteAnimations || dragSessionRef.current) return
                  const rect = e.currentTarget.getBoundingClientRect()
                  if (!rect.width || !rect.height) return
                  const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
                  const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 2
                  e.currentTarget.style.setProperty('--rx', `${(-dy * 12).toFixed(2)}deg`)
                  e.currentTarget.style.setProperty('--ry', `${(dx * 14).toFixed(2)}deg`)
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.setProperty('--rx', '0deg')
                  e.currentTarget.style.setProperty('--ry', '0deg')
                }}
                onPointerDown={(e) => handleBrickPointerDown(e, brick)}
                onContextMenu={(e) => {
                  e.preventDefault()
                  if (portalJumpState) return
                  onOpenBrickLinkRef.current?.(brick)
                }}
                aria-label={
                  isOptimizedMode
                    ? `${title} track — click to open`
                    : `${title} track — left click or drag into portal, right click to open`
                }
              >
                {showDragHint && (
                  <span className="brick-drag-hint" role="status">
                    DRAG ME INTO THE PORTAL
                  </span>
                )}
                <span className="brick-float-inner">
                  <span className="brick-tilt-plane">
                    <span className="brick-pulse-ring" aria-hidden="true" />
                    <img src={img} alt="" className="brick-rock-img" draggable="false" />
                    <span className="brick-icon-overlay" aria-hidden="true">
                      <Icon />
                    </span>
                  </span>
                </span>
                <span className="brick-hover-label" aria-hidden="true">
                  <span className="brick-hover-label-inner">{title}</span>
                </span>
              </button>
            )
          })}
        </div>

        {/* Bottom-Left Retro CRT Screen: Larger Glitching Text + On-Screen Player */}
        {(() => {
          const activeSignal = crtGlitchText || CRT_SIGNALS[crtSignalIndex]
          const volumePct = isSongMuted ? 0 : Math.round(songVolume * 100)
          return (
            <div
              ref={heroTvWrapRef}
              className={`hero-tv-wrap ${isHeroTvHovered || isSettingsPanelOpen ? 'is-glowing' : ''} ${
                heroTvPhase === 'loading' ? 'is-loading' : ''
              } ${heroTvPhase === 'glitching' ? 'is-glitching' : ''}`}
              onMouseOver={handleHeroTvPointerOver}
              onMouseLeave={handleHeroTvMouseLeave}
              onClick={handleHeroTvClick}
            >
              <audio
                ref={tvAudioRef}
                src={currentSong?.src || undefined}
                preload="auto"
                onPlay={() => setIsSongPlaying(true)}
                onPause={() => setIsSongPlaying(false)}
                onEnded={handleNextSong}
              />

              <img src="/images/hero/tv.png" alt="Synchronize Season 5 retro CRT terminal at XIM University" className="hero-tv-img" draggable="false" />
              {heroTvPhase === 'glitching' && (
                <span className="hero-tv-glitch-scan" aria-hidden="true" />
              )}

              <div className={`hero-crt-screen ${isCrtGlitching ? 'is-glitching' : ''}`}>
                <span className="crt-scanlines" aria-hidden="true" />
                <span className="crt-glitch-streak" aria-hidden="true" />

                <div className="crt-terminal-content">
                  <button
                    type="button"
                    className="crt-copy-trigger"
                    onClick={() => triggerCrtCycle(true)}
                    onMouseEnter={() => triggerCrtCycle(true)}
                    aria-label="Synchronize field terminal — hover elements around the page to uncover hidden signals"
                  >
                    <span className="crt-header">{activeSignal.header}</span>
                    <span className="crt-line">{activeSignal.line1}</span>
                    <span className="crt-line crt-awaiting">{activeSignal.alert}</span>
                  </button>

                  {currentSong && (
                    <div
                      className="crt-player-zone"
                      role="region"
                      aria-label="TV radio MP3 player"
                      style={{ '--vol-pct': `${volumePct}%` }}
                    >
                      <div className="crt-track-status">
                        <span className={`crt-eq ${isSongPlaying ? 'is-playing' : ''}`} aria-hidden="true">
                          <span />
                          <span />
                          <span />
                        </span>
                        <span className="crt-track-name">{currentSong.title}</span>
                      </div>

                      <div className="crt-player-transport">
                        <button
                          type="button"
                          className="crt-deck-btn"
                          onClick={handlePrevSong}
                          title="Previous song"
                          aria-label="Previous song"
                        >
                          <PrevTrackIcon />
                        </button>
                        <button
                          type="button"
                          className={`crt-deck-btn is-play ${isSongPlaying ? 'is-active' : ''}`}
                          onClick={handleToggleSongPlay}
                          title={isSongPlaying ? 'Pause' : 'Play'}
                          aria-label={isSongPlaying ? `Pause ${currentSong.title}` : `Play ${currentSong.title}`}
                        >
                          {isSongPlaying ? <PauseTrackIcon /> : <PlayTrackIcon />}
                        </button>
                        <button
                          type="button"
                          className="crt-deck-btn"
                          onClick={handleNextSong}
                          title="Next random song"
                          aria-label="Next random song"
                        >
                          <NextTrackIcon />
                        </button>
                      </div>

                      <div className="crt-player-volume">
                        <button
                          type="button"
                          className="crt-deck-btn is-mute"
                          onClick={() => setIsSongMuted((m) => !m)}
                          title={isSongMuted ? 'Unmute' : 'Mute'}
                          aria-label={isSongMuted ? 'Unmute audio' : 'Mute audio'}
                        >
                          {isSongMuted || songVolume === 0 ? <VolumeMuteIcon /> : <VolumeOnIcon />}
                        </button>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.01"
                          value={isSongMuted ? 0 : songVolume}
                          onChange={(e) => {
                            const nextVal = Number(e.target.value)
                            setSongVolume(nextVal)
                            if (nextVal > 0 && isSongMuted) {
                              setIsSongMuted(false)
                            }
                          }}
                          className="crt-volume-slider"
                          aria-label="TV player volume"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )
        })()}

        <HeroCountdownBox
          isDateUndecided={isDateUndecided}
          targetMs={targetMs}
          isTimerHovered={isTimerHovered}
          liteAnimations={liteAnimations}
          isPaused={Boolean(portalJumpState)}
          onHoverChange={setTimerHoverActive}
        />
      </section>

      {isSettingsPanelOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="hero-settings-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Terminal System Settings"
            onClick={(e) => {
              if (e.target === e.currentTarget) handleCloseSettingsPanel()
            }}
          >
            <div className="hero-settings-modal">
              <header className="hero-settings-head">
                <div>
                  <span className="hero-settings-kicker">HAWKINS TERMINAL // OVERRIDES</span>
                  <h2 className="hero-settings-title">SITE SETTINGS</h2>
                </div>
                <button
                  type="button"
                  className="hero-settings-close"
                  onClick={handleCloseSettingsPanel}
                  aria-label="Close site settings"
                >
                  &times;
                </button>
              </header>

              <div className="hero-settings-body">
                {/* Working Custom Cursor Toggle */}
                <div className="hero-setting-row">
                  <div className="hero-setting-copy">
                    <strong>Custom Glitch Cursor</strong>
                    <span>Replace system pointer with the Synchronize retro glitch reticle.</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={siteSettings.customCursor}
                    className={`hero-switch ${siteSettings.customCursor ? 'is-on' : ''}`}
                    onClick={() =>
                      updateSiteSettings({ customCursor: !siteSettings.customCursor })
                    }
                  >
                    <span className="hero-switch-thumb" />
                    <span className="hero-switch-label">
                      {siteSettings.customCursor ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>

                {/* Lite Mode Overrides */}
                <div className="hero-setting-group">
                  <div className="hero-setting-row is-master">
                    <div className="hero-setting-copy">
                      <strong>Use Lite Version</strong>
                      <span>
                        Turn off animations, 3D scenes, and heavy visual effects.
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={siteSettings.liteMode}
                      className={`hero-switch ${siteSettings.liteMode ? 'is-on' : ''}`}
                      onClick={() => {
                        const nextLite = !siteSettings.liteMode
                        updateSiteSettings({
                          liteMode: nextLite,
                          liteAnimations: !nextLite,
                          lite3d: !nextLite,
                          liteEffects: !nextLite,
                        })
                      }}
                    >
                      <span className="hero-switch-thumb" />
                      <span className="hero-switch-label">
                        {siteSettings.liteMode ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  </div>

                  <div className="hero-setting-sublist">
                    <div className="hero-setting-subrow">
                      <div className="hero-setting-copy">
                        <strong>Animations</strong>
                        <span>UI motion curves, floating bricks &amp; scroll transitions</span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={siteSettings.liteAnimations}
                        className={`hero-switch is-compact ${siteSettings.liteAnimations ? 'is-on' : ''}`}
                        onClick={() =>
                          updateSiteSettings({ liteAnimations: !siteSettings.liteAnimations })
                        }
                      >
                        <span className="hero-switch-thumb" />
                        <span className="hero-switch-label">
                          {siteSettings.liteAnimations ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>

                    <div className="hero-setting-subrow">
                      <div className="hero-setting-copy">
                        <strong>3D Elements</strong>
                        <span>Interactive WebGL scenes, portals &amp; 3D timelines</span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={siteSettings.lite3d}
                        className={`hero-switch is-compact ${siteSettings.lite3d ? 'is-on' : ''}`}
                        onClick={() => updateSiteSettings({ lite3d: !siteSettings.lite3d })}
                      >
                        <span className="hero-switch-thumb" />
                        <span className="hero-switch-label">
                          {siteSettings.lite3d ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>

                    <div className="hero-setting-subrow">
                      <div className="hero-setting-copy">
                        <strong>Visual Effects &amp; Other</strong>
                        <span>CRT scanlines, glitch shaders, ash particles &amp; glow</span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={siteSettings.liteEffects}
                        className={`hero-switch is-compact ${siteSettings.liteEffects ? 'is-on' : ''}`}
                        onClick={() =>
                          updateSiteSettings({ liteEffects: !siteSettings.liteEffects })
                        }
                      >
                        <span className="hero-switch-thumb" />
                        <span className="hero-switch-label">
                          {siteSettings.liteEffects ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
