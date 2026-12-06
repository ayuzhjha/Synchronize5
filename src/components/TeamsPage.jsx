import { useEffect, useRef, useState } from 'react'
import NetflixNavbar from './NetflixNavbar'
import BackButton from './BackButton'
import { TEAM_ZONES, TOTAL_TEAM_MEMBERS } from '../data/teamsData'
import { mountTeamsScene } from './teams/teamsScene'
import './TeamsPage.css'

export default function TeamsPage({ onNavigate }) {
  const rootRef = useRef(null)
  const canvasRef = useRef(null)
  const zoneHudRef = useRef(null)
  const hintRef = useRef(null)
  const tooltipRef = useRef(null)
  const closeBtnRef = useRef(null)
  const sceneCtrlRef = useRef(null)

  const [activeZoneIdx, setActiveZoneIdx] = useState(0)
  const [focused, setFocused] = useState(null)
  const [copiedEmail, setCopiedEmail] = useState('')
  const [isReady, setIsReady] = useState(false)
  const copyTimerRef = useRef(0)
  const [webglUnavailable, setWebglUnavailable] = useState(false)
  const [isCoarsePointer] = useState(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches,
  )

  useEffect(() => {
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
  }, [])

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

      {webglUnavailable ? (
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
                      <code>{m.rollNo}</code>
                      <a className="teams-fallback-email" href={`mailto:${m.email}`}>
                        {m.email}
                      </a>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </main>
      ) : (
        <>
          <div className="teams-scroll-runway" aria-hidden="true" />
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
            className="teams-overlay teams-zone-hud is-flickering"
            aria-live="polite"
          >
            <h1 key={activeZone.id}>{activeZone.name}</h1>
            <p>{activeZone.tag}</p>
            <small>
              {activeZoneIdx + 1} of {TEAM_ZONES.length} &mdash; {memberCountLabel}
            </small>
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
                  <span className="teams-panel-roll">{focused.member.rollNo}</span>
                </div>
                <p className="teams-panel-bio">{focused.zone.blurb}</p>

                <dl className="teams-panel-details">
                  <div className="teams-panel-detail">
                    <dt>Department</dt>
                    <dd>{focused.member.department}</dd>
                  </div>
                  <div className="teams-panel-detail">
                    <dt>Cohort</dt>
                    <dd>
                      {focused.member.batch} ({focused.member.yearLabel})
                    </dd>
                  </div>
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
