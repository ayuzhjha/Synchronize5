import { useEffect, useRef, useState } from 'react'
import NetflixNavbar from '../components/layout/NetflixNavbar'
import BackButton from '../components/layout/BackButton'
import { TEAM_ZONES, TOTAL_TEAM_MEMBERS } from '../data/teamsData'
import { mountTeamsScene } from './teams/teamsScene'
import { useSiteSettings } from '../utils/siteSettings'
import './TeamsPage.css'

export default function TeamsPage({ onNavigate }) {
  const [siteSettings] = useSiteSettings()
  const is3dEnabled = siteSettings.lite3d
  const rootRef = useRef(null)
  const canvasRef = useRef(null)
  const zoneHudRef = useRef(null)
  const hintRef = useRef(null)
  const tooltipRef = useRef(null)
  const closeBtnRef = useRef(null)
  const sceneCtrlRef = useRef(null)
  const ambientAudioRef = useRef(null)
  const isMutedRef = useRef(false)

  const [activeZoneIdx, setActiveZoneIdx] = useState(0)
  const [focused, setFocused] = useState(null)
  const [copiedEmail, setCopiedEmail] = useState('')
  const [isReady, setIsReady] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const copyTimerRef = useRef(0)
  const [webglUnavailable, setWebglUnavailable] = useState(false)
  const [isCoarsePointer] = useState(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches,
  )

  useEffect(() => {
    if (!is3dEnabled) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined

    let failsafeTimer = window.setTimeout(() => setIsReady(true), 2200)

    const hashSlug =
      typeof window !== 'undefined' ? window.location.hash.replace(/^#/, '').toLowerCase() : ''
    const hashIdx = hashSlug ? TEAM_ZONES.findIndex((z) => z.id === hashSlug) : -1
    const initialZoneIndex = hashIdx >= 0 ? hashIdx : 0

    const ctrl = mountTeamsScene({
      canvas,
      zoneHudEl: zoneHudRef,
      hintEl: hintRef,
      tooltipEl: tooltipRef,
      rootEl: rootRef,
      initialZoneIndex,
      onZoneChange: (idx) => setActiveZoneIdx(idx),
      onFocusChange: (payload) => setFocused(payload),
      onReady: () => {
        window.clearTimeout(failsafeTimer)
        setIsReady(true)
      },
      onContextError: () => {
        window.clearTimeout(failsafeTimer)
        setWebglUnavailable(true)
        setIsReady(true)
      },
    })

    sceneCtrlRef.current = ctrl

    return () => {
      window.clearTimeout(failsafeTimer)
      ctrl?.dispose?.()
      sceneCtrlRef.current = null
    }
  }, [is3dEnabled])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (focused && closeBtnRef.current) {
      closeBtnRef.current.focus({ preventScroll: true })
    }
  }, [focused])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined

    const audio = new Audio('/audio/ambient/dark-ambient.mp3')
    audio.loop = true
    audio.preload = 'auto'
    audio.volume = 0.42
    ambientAudioRef.current = audio

    let disposed = false
    let unlocked = false

    const tryPlay = () => {
      if (disposed || isMutedRef.current) return
      const playPromise = audio.play()
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            unlocked = true
          })
          .catch(() => {
            // Browser blocked unmuted autoplay; will unlock on first user interaction.
          })
      }
    }

    const handleUnlock = () => {
      if (unlocked || isMutedRef.current || disposed) return
      tryPlay()
    }

    const handleVisibility = () => {
      if (disposed) return
      if (document.hidden) {
        audio.pause()
      } else if (!isMutedRef.current) {
        tryPlay()
      }
    }

    tryPlay()
    window.addEventListener('pointerdown', handleUnlock, { passive: true })
    window.addEventListener('keydown', handleUnlock, { passive: true })
    window.addEventListener('wheel', handleUnlock, { passive: true })
    window.addEventListener('touchstart', handleUnlock, { passive: true })
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      disposed = true
      window.removeEventListener('pointerdown', handleUnlock)
      window.removeEventListener('keydown', handleUnlock)
      window.removeEventListener('wheel', handleUnlock)
      window.removeEventListener('touchstart', handleUnlock)
      document.removeEventListener('visibilitychange', handleVisibility)
      audio.pause()
      audio.src = ''
      ambientAudioRef.current = null
    }
  }, [])

  const toggleMute = () => {
    const nextMuted = !isMutedRef.current
    isMutedRef.current = nextMuted
    setIsMuted(nextMuted)
    const audio = ambientAudioRef.current
    if (!audio) return
    audio.muted = nextMuted
    if (nextMuted) {
      audio.pause()
    } else {
      audio.play().catch(() => {})
    }
  }

  const handleCopyEmail = async (email) => {
    if (!email) return
    try {
      await navigator.clipboard?.writeText(email)
      setCopiedEmail(email)
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopiedEmail(''), 1800)
    } catch {
      // Clipboard API may be restricted in non-secure contexts; mailto link remains clickable.
    }
  }

  const handleNavSelect = (navId) => {
    if (navId === 'teams') {
      sceneCtrlRef.current?.closeFocus()
      sceneCtrlRef.current?.scrollToZone(0)
      return
    }
    if (navId === 'events') {
      onNavigate?.('/events')
      return
    }
    if (navId === 'register') {
      onNavigate?.('/?register=1')
      return
    }
    if (navId === 'about' || navId === 'schedule' || navId === 'sponsors') {
      onNavigate?.(`/#${navId}`)
      return
    }
    onNavigate?.('/')
  }

  const activeZone = TEAM_ZONES[activeZoneIdx] || TEAM_ZONES[0]
  const memberCountLabel =
    activeZone.members.length === 1 ? '1 member' : `${activeZone.members.length} members`

  return (
    <div ref={rootRef} className="teams-world-page">
      <NetflixNavbar activeId="teams" onSelect={handleNavSelect} />
      <BackButton withRailOffset label="Back" onClick={() => onNavigate?.('/')} />

      <button
        type="button"
        className={`teams-audio-toggle ${isMuted ? 'is-muted' : ''}`}
        aria-pressed={isMuted}
        aria-label={isMuted ? 'Unmute ambient audio' : 'Mute ambient audio'}
        onClick={toggleMute}
      >
        <svg
          className="teams-audio-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
          {isMuted ? (
            <>
              <line x1="22" y1="9" x2="16" y2="15" />
              <line x1="16" y1="9" x2="22" y2="15" />
            </>
          ) : (
            <>
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </>
          )}
        </svg>
        <span>{isMuted ? 'Muted' : 'Sound'}</span>
      </button>

      {webglUnavailable || !is3dEnabled ? (
        <main className="teams-fallback" aria-label="Synchronize Season 5 Core Team Directory">
          <header className="teams-fallback-header">
            <h1>SYNCHRONIZE SEASON 5 &mdash; CORE TEAM</h1>
            <p>
              The Upside Directory ({TEAM_ZONES.length} teams, {TOTAL_TEAM_MEMBERS} core members)
            </p>
          </header>
          <div className="teams-fallback-groups">
            {TEAM_ZONES.map((zone) => (
              <section key={zone.id} className="teams-fallback-group">
                <h2 style={{ color: zone.hex }}>{zone.name}</h2>
                <div className="teams-fallback-grid">
                  {zone.members.map((m) => (
                    <article key={m.id} className="teams-fallback-card">
                      {m.photo && (
                        <img
                          src={m.photo}
                          alt={m.name}
                          className="teams-fallback-photo"
                          loading="lazy"
                        />
                      )}
                      <strong>{m.name}</strong>
                      <span>{m.role}</span>
                      {m.rollNo && <code>{m.rollNo}</code>}
                      {m.email && (
                        <a className="teams-fallback-email" href={`mailto:${m.email}`}>
                          {m.email}
                        </a>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </main>
      ) : (
        <>
          <div
            className="teams-scroll-runway"
            style={{ height: `${TEAM_ZONES.length * 100}vh` }}
            aria-hidden="true"
          />
          <canvas
            ref={canvasRef}
            className="teams-canvas"
            aria-label="Interactive 3D Core Team Directory"
          />

          <div className="teams-overlay teams-vignette" aria-hidden="true" />
          <div className="teams-overlay teams-grain" aria-hidden="true" />

          <header className="teams-overlay teams-brand">
            <span className="teams-brand-title">THE UPSIDE DIRECTORY</span>
            <span className="teams-brand-sub">SYNCHRONIZE SEASON 5 // CORE TEAM</span>
          </header>

          <div
            ref={zoneHudRef}
            className="teams-overlay teams-zone-hud"
            aria-live="polite"
          >
            <div className="teams-zone-kicker">
              <span>{String(activeZoneIdx + 1).padStart(2, '0')}</span>
              <i aria-hidden="true" />
              <span>{String(TEAM_ZONES.length).padStart(2, '0')}</span>
              <span className="teams-zone-count">&middot; {memberCountLabel}</span>
            </div>
            <h1 key={activeZone.id}>{activeZone.name}</h1>
            <p>{activeZone.tag}</p>
          </div>

          <nav className="teams-overlay teams-zone-nav" aria-label="Team zones">
            {TEAM_ZONES.map((zone, idx) => {
              const isActive = idx === activeZoneIdx
              return (
                <button
                  key={zone.id}
                  type="button"
                  className={`teams-zone-nav-btn ${isActive ? 'is-active' : ''}`}
                  aria-label={`${zone.name} (${zone.members.length})`}
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => sceneCtrlRef.current?.scrollToZone(idx)}
                >
                  <span>{zone.name}</span>
                  <i aria-hidden="true" />
                </button>
              )
            })}
          </nav>

          <div ref={hintRef} className="teams-overlay teams-scroll-hint" aria-hidden="true">
            {isCoarsePointer ? 'SWIPE TO TRAVEL' : 'SCROLL TO TRAVEL'}
          </div>

          <div ref={tooltipRef} className="teams-tooltip" role="status" aria-hidden="true" />

          <aside
            className={`teams-panel ${focused ? 'is-open' : ''}`}
            aria-live="polite"
            aria-hidden={!focused}
          >
            {focused && (
              <>
                <div className="teams-panel-kicker">{focused.zone.name}</div>
                <h2>{focused.member.name}</h2>
                <div className="teams-panel-meta">
                  <span className="teams-panel-role">{focused.member.role}</span>
                  {focused.member.rollNo && (
                    <span className="teams-panel-roll">{focused.member.rollNo}</span>
                  )}
                </div>
                <p className="teams-panel-bio">{focused.zone.blurb}</p>

                <dl className="teams-panel-details">
                  <div className="teams-panel-detail">
                    <dt>Department</dt>
                    <dd>{focused.member.department}</dd>
                  </div>
                  {focused.member.batch && (
                    <div className="teams-panel-detail">
                      <dt>Cohort</dt>
                      <dd>
                        {focused.member.batch} ({focused.member.yearLabel})
                      </dd>
                    </div>
                  )}
                  <div className="teams-panel-detail">
                    <dt>Focus Area</dt>
                    <dd>{focused.zone.focusArea}</dd>
                  </div>
                  <div className="teams-panel-detail">
                    <dt>Desk</dt>
                    <dd>{focused.zone.deskLabel}</dd>
                  </div>
                </dl>

                <div className="teams-panel-contact">
                  <span className="teams-panel-contact-label">CONTACT // XIM UNIVERSITY</span>
                  {focused.member.email && (
                    <div className="teams-panel-email-row">
                      <a
                        className="teams-panel-email"
                        href={`mailto:${focused.member.email}`}
                      >
                        {focused.member.email}
                      </a>
                      <button
                        type="button"
                        className="teams-panel-copy"
                        onClick={() => handleCopyEmail(focused.member.email)}
                      >
                        {copiedEmail === focused.member.email ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  )}
                  <p className="teams-panel-reach">
                    <strong>Reach out for:</strong> {focused.zone.reachOutFor}
                  </p>
                </div>

                <div className="teams-panel-actions">
                  <button
                    ref={closeBtnRef}
                    type="button"
                    className="teams-panel-close"
                    onClick={() => sceneCtrlRef.current?.closeFocus()}
                  >
                    Return to the world
                  </button>
                  <button
                    type="button"
                    className="teams-panel-step"
                    aria-label="Previous team member"
                    onClick={() => sceneCtrlRef.current?.stepFocusMember(-1)}
                  >
                    &larr;
                  </button>
                  <button
                    type="button"
                    className="teams-panel-step"
                    aria-label="Next team member"
                    onClick={() => sceneCtrlRef.current?.stepFocusMember(1)}
                  >
                    &rarr;
                  </button>
                </div>
              </>
            )}
          </aside>

          <div
            className={`teams-intro ${isReady ? 'is-ready' : ''}`}
            onClick={() => setIsReady(true)}
            aria-hidden={isReady}
          >
            <div className="teams-intro-inner">
              <strong>ENTERING THE UPSIDE DOWN</strong>
              <span>SYNCHRONIZE SEASON 5 &mdash; CORE TEAM DIRECTORY</span>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
