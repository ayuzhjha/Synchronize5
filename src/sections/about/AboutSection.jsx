import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useSiteSettings } from '../../utils/siteSettings'
import './AboutSection.css'

const loadAboutVideoHud = () => import('./AboutVideoHud')
const AboutVideoHud = lazy(loadAboutVideoHud)
const AboutPhotoOrbit = lazy(() => import('./AboutPhotoOrbit'))

function HackathonTileIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M8.5 7.5L3.5 12L8.5 16.5M15.5 7.5L20.5 12L15.5 16.5M13.5 5.5L10.5 18.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CompetitionsTileIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7.5 4.5H16.5V9.5C16.5 12.2 14.5 14.3 12 14.3C9.5 14.3 7.5 12.2 7.5 9.5V4.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 6.5H4.5C4.5 9.6 5.6 11.2 7.5 11.5M16.5 6.5H19.5C19.5 9.6 18.4 11.2 16.5 11.5M12 14.5V18.5M8.5 19.5H15.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function WorkshopsTileIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8.5" r="3" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M3.8 18.5C4.2 15.6 6.3 14 9 14C11.7 14 13.8 15.6 14.2 18.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="16.2" cy="9.5" r="2.3" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M14.8 14.2C17.2 14.4 19.4 15.8 20.2 18.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  )
}

function TalksTileIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="11.5" r="2.2" fill="currentColor" />
      <path
        d="M8.5 15C7.6 14.1 7 12.8 7 11.5C7 10.2 7.6 8.9 8.5 8M15.5 8C16.4 8.9 17 10.2 17 11.5C17 12.8 16.4 14.1 15.5 15"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M5.7 17.5C4.1 15.9 3.2 13.8 3.2 11.5C3.2 9.2 4.1 7.1 5.7 5.5M18.3 5.5C19.9 7.1 20.8 9.2 20.8 11.5C20.8 13.8 19.9 15.9 18.3 17.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path d="M12 13.8V19.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function CalendarStatIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="15" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M3.5 10H20.5M8 3.5V7M16 3.5V7M8 14H10M12 14H16M8 17.2H12"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

function BoltStatIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M13.5 2.5L5.5 13.5H12L10.5 21.5L18.5 10.5H12L13.5 2.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function UsersStatIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9.2" cy="8.5" r="3" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M3.8 18.5C4.2 15.6 6.4 14 9.2 14C12 14 14.2 15.6 14.6 18.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="16.5" cy="9.2" r="2.3" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M15.4 14.2C17.8 14.5 19.6 15.9 20.2 18.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  )
}

function GiftStatIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="9" width="17" height="3.8" rx="0.8" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 12.8H19V19.5C19 20.05 18.55 20.5 18 20.5H6C5.45 20.5 5 20.05 5 19.5V12.8Z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path d="M12 9V20.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 9C12 6.5 9.8 4.5 7.8 5.2C6.4 5.7 6.5 7.9 8.2 8.6L12 9ZM12 9C12 6.5 14.2 4.5 16.2 5.2C17.6 5.7 17.5 7.9 15.8 8.6L12 9Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  )
}

const FEATURE_PILLARS = [
  { id: 'hackathons', label: 'HACKATHONS', Icon: HackathonTileIcon },
  { id: 'competitions', label: 'COMPETITIONS', Icon: CompetitionsTileIcon },
  { id: 'workshops', label: 'WORKSHOPS', Icon: WorkshopsTileIcon },
  { id: 'talks', label: 'TALKS', Icon: TalksTileIcon },
]

const ABOUT_STATS = [
  { id: 'days', value: '3 DAYS', detail: 'OF TECH & INNOVATION', Icon: CalendarStatIcon },
  { id: 'events', value: '10+', detail: 'EVENTS & TRACKS', Icon: BoltStatIcon },
  { id: 'participants', value: '500+', detail: 'PARTICIPANTS', Icon: UsersStatIcon },
  { id: 'prizes', value: 'EXCITING', detail: 'PRIZES & GOODIES', Icon: GiftStatIcon },
]

export default function AboutSection() {
  const tvWrapRef = useRef(null)
  const frameWrapRef = useRef(null)
  const lastClosedAtRef = useRef(0)
  const lastOrbitClosedAtRef = useRef(0)
  const requireLeaveRef = useRef(false)
  const frameRequireLeaveRef = useRef(false)
  const lastPointerRef = useRef({ x: -9999, y: -9999 })
  const loaderAudioRef = useRef(null)
  const sequenceTimersRef = useRef({ fallback: 0, glitch: 0 })
  const frameHoverTimerRef = useRef(0)

  const [siteSettings] = useSiteSettings()
  const liteSettingsRef = useRef(siteSettings)
  useEffect(() => {
    liteSettingsRef.current = siteSettings
  }, [siteSettings])

  const [isTvHovered, setIsTvHovered] = useState(false)
  const [isFrameHovered, setIsFrameHovered] = useState(false)
  const [tvPhase, setTvPhase] = useState('idle') // 'idle' | 'loading' | 'glitching'
  const [isVideoHudOpen, setIsVideoHudOpen] = useState(false)
  const [hasOpenedVideoHud, setHasOpenedVideoHud] = useState(false)
  const [isPhotoOrbitOpen, setIsPhotoOrbitOpen] = useState(false)
  const [hasOpenedPhotoOrbit, setHasOpenedPhotoOrbit] = useState(false)

  const clearTvBootSequence = useCallback(() => {
    window.clearTimeout(sequenceTimersRef.current.fallback)
    window.clearTimeout(sequenceTimersRef.current.glitch)
    sequenceTimersRef.current.fallback = 0
    sequenceTimersRef.current.glitch = 0

    const audio = loaderAudioRef.current
    if (audio) {
      audio.onended = null
      audio.onerror = null
      audio.pause()
      audio.currentTime = 0
    }
    setTvPhase('idle')
  }, [])

  useEffect(() => {
    const loaderAudio = new Audio('/audio/sfx/loader.wav')
    loaderAudio.preload = 'auto'
    loaderAudio.volume = 0.78
    loaderAudioRef.current = loaderAudio

    const trackPointer = (e) => {
      lastPointerRef.current = { x: e.clientX, y: e.clientY }
    }
    window.addEventListener('pointermove', trackPointer, { passive: true })
    return () => {
      window.removeEventListener('pointermove', trackPointer)
      window.clearTimeout(frameHoverTimerRef.current)
      clearTvBootSequence()
      loaderAudioRef.current = null
    }
  }, [clearTvBootSequence])

  const openVideoHud = useCallback(() => {
    clearTvBootSequence()
    loadAboutVideoHud()
    setHasOpenedVideoHud(true)
    setIsVideoHudOpen(true)
  }, [clearTvBootSequence])

  const triggerTvBootSequence = useCallback(() => {
    if (isVideoHudOpen || tvPhase !== 'idle') return
    loadAboutVideoHud()

    if (!liteSettingsRef.current.liteAnimations || !liteSettingsRef.current.liteEffects) {
      setHasOpenedVideoHud(true)
      setIsVideoHudOpen(true)
      return
    }

    const enterGlitchThenPlayer = () => {
      window.clearTimeout(sequenceTimersRef.current.fallback)
      sequenceTimersRef.current.fallback = 0
      setTvPhase('glitching')

      sequenceTimersRef.current.glitch = window.setTimeout(() => {
        sequenceTimersRef.current.glitch = 0
        setTvPhase('idle')
        setHasOpenedVideoHud(true)
        setIsVideoHudOpen(true)
      }, 480)
    }

    setTvPhase('loading')

    const audio = loaderAudioRef.current
    if (audio) {
      audio.onended = () => {
        audio.onended = null
        enterGlitchThenPlayer()
      }
      audio.onerror = () => {
        audio.onerror = null
        enterGlitchThenPlayer()
      }
      audio.currentTime = 0
      audio.play().catch(() => {
        // Fallback timing synced to loader.wav length if unmuted hover play is blocked
        sequenceTimersRef.current.fallback = window.setTimeout(enterGlitchThenPlayer, 960)
      })
    } else {
      sequenceTimersRef.current.fallback = window.setTimeout(enterGlitchThenPlayer, 960)
    }
  }, [isVideoHudOpen, tvPhase])

  const handleCloseVideoHud = useCallback(() => {
    clearTvBootSequence()
    lastClosedAtRef.current = performance.now()
    setIsVideoHudOpen(false)
    setIsTvHovered(false)

    const rect = tvWrapRef.current?.getBoundingClientRect()
    const { x, y } = lastPointerRef.current
    const insideTv =
      Boolean(rect) &&
      x >= rect.left &&
      x <= rect.right &&
      y >= rect.top &&
      y <= rect.bottom

    requireLeaveRef.current = insideTv
  }, [clearTvBootSequence])

  const handleTvMouseEnter = () => {
    const s = liteSettingsRef.current
    if (!s.liteAnimations || !s.lite3d || !s.liteEffects) return
    setIsTvHovered(true)
    if (requireLeaveRef.current) return
    if (performance.now() - lastClosedAtRef.current < 450) return
    triggerTvBootSequence()
  }

  const handleTvMouseLeave = () => {
    setIsTvHovered(false)
    requireLeaveRef.current = false
    clearTvBootSequence()
  }

  const openPhotoOrbit = useCallback(() => {
    window.clearTimeout(frameHoverTimerRef.current)
    frameHoverTimerRef.current = 0
    setIsFrameHovered(false)
    if (isVideoHudOpen || isPhotoOrbitOpen) return
    setHasOpenedPhotoOrbit(true)
    setIsPhotoOrbitOpen(true)
  }, [isPhotoOrbitOpen, isVideoHudOpen])

  const handleClosePhotoOrbit = useCallback(() => {
    window.clearTimeout(frameHoverTimerRef.current)
    frameHoverTimerRef.current = 0
    setIsFrameHovered(false)
    lastOrbitClosedAtRef.current = performance.now()
    setIsPhotoOrbitOpen(false)

    const rect = frameWrapRef.current?.getBoundingClientRect()
    const { x, y } = lastPointerRef.current
    const insideFrame =
      Boolean(rect) &&
      x >= rect.left &&
      x <= rect.right &&
      y >= rect.top &&
      y <= rect.bottom

    frameRequireLeaveRef.current = insideFrame
  }, [])

  const handleFrameMouseEnter = () => {
    const s = liteSettingsRef.current
    if (!s.liteAnimations || !s.lite3d || !s.liteEffects) return
    if (frameRequireLeaveRef.current) return
    if (performance.now() - lastOrbitClosedAtRef.current < 320) return
    window.clearTimeout(frameHoverTimerRef.current)
    setIsFrameHovered(true)
    frameHoverTimerRef.current = window.setTimeout(() => {
      frameHoverTimerRef.current = 0
      openPhotoOrbit()
    }, 1150)
  }

  const handleFrameMouseLeave = () => {
    frameRequireLeaveRef.current = false
    window.clearTimeout(frameHoverTimerRef.current)
    frameHoverTimerRef.current = 0
    setIsFrameHovered(false)
  }

  return (
    <section
      id="about"
      className={`about-section ${isPhotoOrbitOpen ? 'is-orbit-open' : ''}`}
      aria-labelledby="about-heading"
    >

      <div className="about-shell">
        <header className="about-kicker-row">
          <span className="about-kicker-rule" aria-hidden="true" />
          <span className="about-kicker-text">ABOUT THE FEST</span>
          <span className="about-kicker-rule" aria-hidden="true" />
        </header>

        <div className="about-main-grid">
          {/* Left Copy & 4 Feature Pillars */}
          <div className="about-copy-col">
            <h2 id="about-heading" className="about-title">
              <span className="about-title-line-sm">WHAT IS</span>
              <span className="about-title-line-lg">SYNCHRONIZE ?</span>
            </h2>

            <p className="about-description">
              Synchronize is the annual flagship technical fest of the School of Computer Science and
              Engineering (SCSE), XIM University &mdash; a convergence of technology, innovation and
              creativity in Odisha, where curious minds, builders and visionaries come together to
              ideate, build and compete.
            </p>

            <div className="about-pillars-grid" role="list" aria-label="Fest highlights">
              {FEATURE_PILLARS.map(({ id, label, Icon }) => (
                <div key={id} className="about-pillar-tile" role="listitem">
                  <div className="about-pillar-inner">
                    <span className="about-pillar-icon" aria-hidden="true">
                      <Icon />
                    </span>
                    <span className="about-pillar-label">{label}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Center Taped Synchronize #4 Polaroid Frame */}
          <div className="about-frame-col">
            <figure
              ref={frameWrapRef}
              className={`about-frame-wrap ${isFrameHovered ? 'is-hover-charging' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="Hover or activate photo frame to explore Synchronize floating photo gallery"
              onMouseEnter={handleFrameMouseEnter}
              onMouseLeave={handleFrameMouseLeave}
              onClick={openPhotoOrbit}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  openPhotoOrbit()
                }
              }}
            >
              <img
                src="/images/about/sync4-frame.webp"
                alt="SCSE Synchronize technical fest crew photo at XIM University"
                className="about-sync4-img"
                draggable="false"
              />
            </figure>
          </div>

          {/* Right Retro Vine-Wrapped Campus Scan TV */}
          <div className="about-tv-col">
            <div
              ref={tvWrapRef}
              className={`about-tv-wrap ${isTvHovered || isVideoHudOpen ? 'is-glowing' : ''} ${
                tvPhase === 'loading' ? 'is-loading' : ''
              } ${tvPhase === 'glitching' ? 'is-glitching' : ''}`}
              role="button"
              tabIndex={0}
              aria-label="Hover or activate campus TV to play Synchronize archive transmission"
              onMouseEnter={handleTvMouseEnter}
              onMouseLeave={handleTvMouseLeave}
              onClick={openVideoHud}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  openVideoHud()
                }
              }}
            >
              <svg
                className="about-tv-hud-lines"
                viewBox="0 0 360 280"
                fill="none"
                aria-hidden="true"
              >
                <path
                  className="tv-hud-vec"
                  d="M14 48 V16 H56 M304 16 H346 V48 M14 232 V264 H56 M304 264 H346 V232"
                  pathLength="100"
                />
                <path
                  className="tv-hud-leader"
                  d="M28 16 L46 4 H136"
                  pathLength="100"
                />
              </svg>
              <span className="about-tv-hud-tag" aria-hidden="true">
                {tvPhase === 'loading'
                  ? 'SIGNAL // LOADING FEED...'
                  : tvPhase === 'glitching'
                    ? 'SIGNAL // BREACH DETECTED'
                    : 'SIGNAL // PLAYBACK READY'}
              </span>
              <img
                src="/images/about/about-tv.webp"
                alt="Retro CRT TV displaying XIM University SCSE campus scan"
                className="about-tv-img"
                draggable="false"
              />
              {tvPhase === 'glitching' && <span className="about-tv-glitch-scan" aria-hidden="true" />}
            </div>
          </div>
        </div>

        {/* Bottom Chamfered Stats Bar */}
        <div className="about-stats-bar" role="list" aria-label="Synchronize key metrics">
          <div className="about-stats-inner">
            {ABOUT_STATS.map(({ id, value, detail, Icon }) => (
              <div key={id} className="about-stat-cell" role="listitem">
                <span className="about-stat-icon" aria-hidden="true">
                  <Icon />
                </span>
                <div className="about-stat-copy">
                  <strong className="about-stat-value">{value}</strong>
                  <span className="about-stat-detail">{detail}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {(hasOpenedVideoHud || isVideoHudOpen) && (
        <Suspense fallback={null}>
          <AboutVideoHud open={isVideoHudOpen} onClose={handleCloseVideoHud} />
        </Suspense>
      )}
      {(hasOpenedPhotoOrbit || isPhotoOrbitOpen) && (
        <Suspense fallback={null}>
          <AboutPhotoOrbit open={isPhotoOrbitOpen} onClose={handleClosePhotoOrbit} />
        </Suspense>
      )}
    </section>
  )
}
