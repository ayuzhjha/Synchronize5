import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { EVENTS_LIST } from '../data/eventsData'
import { ArrowUpRightIcon } from './HeroIcons'
import ScheduleTimeline from './ScheduleTimeline'
import SponsorsShowcase from './SponsorsShowcase'
import {
  playGlassTukAudio,
  playSmallGlitchAudio,
  preloadGlassTukAudio,
  preloadSmallGlitchAudio,
} from '../utils/heroAudio'
import './EventsSection.css'

const CATEGORY_FILTERS = [
  'ALL',
  'TECHNICAL',
  'ROBOTICS',
  'ESPORTS',
  'CULTURAL',
  'SPORTS',
  'NON TECHNICAL',
]

const STAND_ASSETS = {
  events: {
    src: '/leftstand.png',
    alt: 'Featured Events telemetry stand',
    keyOuterBg: false,
  },
  schedule: {
    src: '/Event%20Schedule%20Neon%20Industrial%20Sign.png',
    alt: 'Event Schedule telemetry stand',
    keyOuterBg: false,
  },
  sponsors: {
    src: '/leftstand3.png',
    alt: 'Our Sponsors telemetry stand',
    keyOuterBg: true,
  },
}

function DoubleChevronLeftIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12.5 6.5L7 12L12.5 17.5M18 6.5L12.5 12L18 17.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function DoubleChevronRightIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 6.5L11.5 12L6 17.5M11.5 6.5L17 12L11.5 17.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function GridEventsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function ShuffleSignalIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M15.5 4.5H17.5V6.5M17.5 13.5V15.5H15.5M3 5.5H6.2L13.8 14.5H17.5M3 14.5H6.2L8.8 11.4M11.2 8.6L13.8 5.5H17.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CloseXIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5 5L15 15M15 5L5 15"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  )
}

function isNeutralLightChecker(r, g, b, minThreshold = 192, maxDiff = 22) {
  const maxC = Math.max(r, g, b)
  const minC = Math.min(r, g, b)
  return minC > minThreshold && maxC - minC < maxDiff
}

function keyOutOuterCheckerboard(data, w, h) {
  const total = w * h
  const visited = new Uint8Array(total)
  const queue = new Int32Array(total)
  let head = 0
  let tail = 0

  const trySeed = (x, y) => {
    const p = y * w + x
    if (visited[p]) return
    const idx = p * 4
    const a = data[idx + 3]
    if (a === 0 || isNeutralLightChecker(data[idx], data[idx + 1], data[idx + 2])) {
      visited[p] = 1
      queue[tail] = p
      tail += 1
    }
  }

  for (let x = 0; x < w; x += 1) {
    trySeed(x, 0)
    trySeed(x, h - 1)
  }
  for (let y = 1; y < h - 1; y += 1) {
    trySeed(0, y)
    trySeed(w - 1, y)
  }

  while (head < tail) {
    const p = queue[head]
    head += 1
    data[p * 4 + 3] = 0

    const x = p % w
    const y = (p - x) / w

    if (x > 0) trySeed(x - 1, y)
    if (x + 1 < w) trySeed(x + 1, y)
    if (y > 0) trySeed(x, y - 1)
    if (y + 1 < h) trySeed(x, y + 1)
  }

  // Soften 1px anti-aliased bright fringe bordering the cleared background
  for (let y = 1; y < h - 1; y += 1) {
    for (let x = 1; x < w - 1; x += 1) {
      const p = y * w + x
      if (visited[p]) continue
      const idx = p * 4
      if (data[idx + 3] === 0) continue
      const touchesCleared =
        visited[p - 1] || visited[p + 1] || visited[p - w] || visited[p + w]
      if (!touchesCleared) continue
      if (isNeutralLightChecker(data[idx], data[idx + 1], data[idx + 2], 160, 30)) {
        data[idx + 3] = Math.round(data[idx + 3] * 0.25)
      }
    }
  }
}

/**
 * Renders a stand graphic onto a canvas while keying out any baked-in light
 * checkerboard pockets inside the lower pipe gaps beside the CRT TV (and
 * optionally the outer checkerboard background when keyOuterBg is true).
 */
function StandGraphicLayer({ src, alt, isActive, keyOuterBg = false }) {
  const canvasRef = useRef(null)
  const [canvasReady, setCanvasReady] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    let cancelled = false

    const img = new Image()
    img.src = src
    img.onload = () => {
      if (cancelled) return
      const w = img.naturalWidth || 1024
      const h = img.naturalHeight || 1536
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (!ctx) return

      ctx.drawImage(img, 0, 0, w, h)
      try {
        const frame = ctx.getImageData(0, 0, w, h)
        const data = frame.data
        const yMin = Math.floor(h * 0.65)
        const yMax = Math.floor(h * 0.94)
        const xLeftMax = Math.floor(w * 0.34)
        const xRightMin = Math.floor(w * 0.68)

        if (keyOuterBg) {
          keyOutOuterCheckerboard(data, w, h)
        }

        for (let y = yMin; y < yMax; y += 1) {
          for (let x = 0; x < w; x += 1) {
            if (x > xLeftMax && x < xRightMin) continue
            const idx = (y * w + x) * 4
            const a = data[idx + 3]
            if (a === 0) continue
            if (isNeutralLightChecker(data[idx], data[idx + 1], data[idx + 2], 195, 18)) {
              data[idx + 3] = 0
            }
          }
        }
        ctx.putImageData(frame, 0, 0)
        setCanvasReady(true)
      } catch {
        setCanvasReady(false)
      }
    }

    return () => {
      cancelled = true
    }
  }, [src, keyOuterBg])

  return (
    <div
      className={`events-stand-layer ${isActive ? 'is-active' : ''}`}
      aria-hidden={!isActive}
    >
      {!canvasReady && !keyOuterBg && (
        <img
          src={src}
          alt={alt}
          className="events-stand-img"
          draggable="false"
        />
      )}
      <canvas
        ref={canvasRef}
        className={`events-stand-img events-stand-canvas ${canvasReady ? 'is-ready' : ''}`}
        aria-label={alt}
      />
    </div>
  )
}

export default function EventsSection() {
  const trackRef = useRef(null)
  const scheduleRef = useRef(null)
  const sponsorsRef = useRef(null)
  const standModeRef = useRef('events')
  const standInitializedRef = useRef(false)
  const glitchTimersRef = useRef({ raf: 0, swap: 0, end: 0 })
  const stopGlassTukRef = useRef(null)

  const [featuredIndex, setFeaturedIndex] = useState(() =>
    Math.floor(Math.random() * EVENTS_LIST.length)
  )
  const [isBannerHovered, setIsBannerHovered] = useState(false)
  const [detailsEvent, setDetailsEvent] = useState(null)
  const [registerEvent, setRegisterEvent] = useState(null)
  const [showAllModal, setShowAllModal] = useState(false)
  const [activeCategory, setActiveCategory] = useState('ALL')
  const [registerNotice, setRegisterNotice] = useState('')
  const [displayStandMode, setDisplayStandMode] = useState('events')
  const [isStandGlitching, setIsStandGlitching] = useState(false)
  const [glitchBurstId, setGlitchBurstId] = useState(0)
  const [scrollMeta, setScrollMeta] = useState({ page: 0, totalPages: 4, canLeft: false, canRight: true })

  const featuredEvent = EVENTS_LIST[featuredIndex] || EVENTS_LIST[0]

  const pickRandomEvent = useCallback(() => {
    setFeaturedIndex((prev) => {
      if (EVENTS_LIST.length <= 1) return 0
      let next = Math.floor(Math.random() * EVENTS_LIST.length)
      if (next === prev) {
        next = (prev + 1 + Math.floor(Math.random() * (EVENTS_LIST.length - 1))) % EVENTS_LIST.length
      }
      return next
    })
  }, [])

  // Rotate random featured event automatically while banner is idle
  useEffect(() => {
    if (isBannerHovered || detailsEvent || registerEvent || showAllModal) {
      return undefined
    }
    const timer = window.setInterval(pickRandomEvent, 7000)
    return () => window.clearInterval(timer)
  }, [isBannerHovered, detailsEvent, registerEvent, showAllModal, pickRandomEvent])

  // Close open modals on Escape
  useEffect(() => {
    if (!detailsEvent && !registerEvent && !showAllModal) return undefined
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setDetailsEvent(null)
        setRegisterEvent(null)
        setShowAllModal(false)
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [detailsEvent, registerEvent, showAllModal])

  const filteredEvents = useMemo(() => {
    if (activeCategory === 'ALL') return EVENTS_LIST
    return EVENTS_LIST.filter((ev) => ev.category === activeCategory)
  }, [activeCategory])

  const syncScrollBlocks = useCallback(() => {
    const track = trackRef.current
    if (!track) return
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth)
    const pages = maxScroll > 20 ? Math.max(3, Math.min(5, Math.ceil(track.scrollWidth / Math.max(320, track.clientWidth * 0.78)))) : 1
    const ratio = maxScroll > 0 ? track.scrollLeft / maxScroll : 0
    const activePage = Math.min(pages - 1, Math.max(0, Math.round(ratio * (pages - 1))))

    setScrollMeta((prev) => {
      const canLeft = track.scrollLeft > 14
      const canRight = maxScroll - track.scrollLeft > 14
      if (
        prev.page === activePage &&
        prev.totalPages === pages &&
        prev.canLeft === canLeft &&
        prev.canRight === canRight
      ) {
        return prev
      }
      return { page: activePage, totalPages: pages, canLeft, canRight }
    })
  }, [])

  useEffect(() => {
    const raf = window.requestAnimationFrame(syncScrollBlocks)
    window.addEventListener('resize', syncScrollBlocks)
    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('resize', syncScrollBlocks)
    }
  }, [syncScrollBlocks])

  // Glitch-morph sticky stand between /leftstand.png (Events), Schedule, and /leftstand3.png (Sponsors)
  useEffect(() => {
    preloadSmallGlitchAudio()
    preloadGlassTukAudio()
    let stopActiveSfx = null

    const clearGlitchTimers = () => {
      window.cancelAnimationFrame(glitchTimersRef.current.raf)
      window.clearTimeout(glitchTimersRef.current.swap)
      window.clearTimeout(glitchTimersRef.current.end)
    }

    const syncStandMode = () => {
      const scheduleEl = scheduleRef.current
      const sponsorsEl = sponsorsRef.current
      if (!scheduleEl) return
      const vh = window.innerHeight || 900
      const scheduleRect = scheduleEl.getBoundingClientRect()
      const sponsorsRect = sponsorsEl?.getBoundingClientRect()

      let nextMode = 'events'
      if (sponsorsRect && sponsorsRect.top <= vh * 0.52) {
        nextMode = 'sponsors'
      } else if (scheduleRect.top <= vh * 0.52) {
        nextMode = 'schedule'
      }

      if (!standInitializedRef.current) {
        standInitializedRef.current = true
        standModeRef.current = nextMode
        setDisplayStandMode(nextMode)
        return
      }

      if (nextMode === standModeRef.current) return
      standModeRef.current = nextMode
      clearGlitchTimers()
      stopActiveSfx?.()
      setIsStandGlitching(false)
      setGlitchBurstId((id) => id + 1)

      glitchTimersRef.current.raf = window.requestAnimationFrame(() => {
        stopActiveSfx = playSmallGlitchAudio({ volume: 0.82, offset: 0.68, duration: 0.78 })
        setIsStandGlitching(true)
        glitchTimersRef.current.swap = window.setTimeout(() => {
          setDisplayStandMode(nextMode)
        }, 340)
        glitchTimersRef.current.end = window.setTimeout(() => {
          setIsStandGlitching(false)
        }, 760)
      })
    }

    const raf = window.requestAnimationFrame(syncStandMode)
    window.addEventListener('scroll', syncStandMode, { passive: true })
    window.addEventListener('resize', syncStandMode)
    return () => {
      window.cancelAnimationFrame(raf)
      window.removeEventListener('scroll', syncStandMode)
      window.removeEventListener('resize', syncStandMode)
      clearGlitchTimers()
      stopActiveSfx?.()
      stopGlassTukRef.current?.()
    }
  }, [])

  const handleTileHover = useCallback(() => {
    stopGlassTukRef.current?.()
    stopGlassTukRef.current = playGlassTukAudio({ volume: 0.72 })
  }, [])

  const scrollTrackBy = (direction) => {
    const track = trackRef.current
    if (!track) return
    const step = Math.max(280, Math.round(track.clientWidth * 0.76))
    track.scrollBy({ left: direction * step, behavior: 'smooth' })
  }

  const scrollToPage = (pageIdx) => {
    const track = trackRef.current
    if (!track) return
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth)
    const targetLeft =
      scrollMeta.totalPages > 1 ? (pageIdx / (scrollMeta.totalPages - 1)) * maxScroll : 0
    track.scrollTo({ left: targetLeft, behavior: 'smooth' })
  }

  const openRegisterModal = (event) => {
    setDetailsEvent(null)
    setShowAllModal(false)
    setRegisterNotice('')
    setRegisterEvent(event)
  }

  const openDetailsModal = (event) => {
    setShowAllModal(false)
    setRegisterEvent(null)
    setDetailsEvent(event)
  }

  const modalPortal =
    (detailsEvent || registerEvent || showAllModal) && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="events-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setDetailsEvent(null)
                setRegisterEvent(null)
                setShowAllModal(false)
              }
            }}
          >
            {detailsEvent && (
              <div className="events-hud-modal events-details-modal">
                <header className="events-modal-head">
                  <div>
                    <span className="events-modal-kicker">
                      EVENT BRIEFING // {detailsEvent.category}
                    </span>
                    <h3 className="events-modal-title">{detailsEvent.name}</h3>
                  </div>
                  <button
                    type="button"
                    className="events-modal-close"
                    onClick={() => setDetailsEvent(null)}
                    aria-label="Close event details"
                  >
                    <CloseXIcon />
                  </button>
                </header>

                <div className="events-details-body">
                  <div className="events-details-media">
                    <img src={detailsEvent.img} alt={detailsEvent.name} draggable="false" />
                  </div>
                  <div className="events-details-copy">
                    <p className="events-details-desc">{detailsEvent.tagline}</p>
                    <div className="events-details-tags">
                      {detailsEvent.tags.map((tag) => (
                        <span key={tag} className="event-tag-pill">
                          {tag}
                        </span>
                      ))}
                    </div>
                    <dl className="events-details-specs">
                      <div>
                        <dt>TEAM SIZE</dt>
                        <dd>{detailsEvent.teamSize}</dd>
                      </div>
                      <div>
                        <dt>PRIZE POOL</dt>
                        <dd>{detailsEvent.prizePool}</dd>
                      </div>
                      <div>
                        <dt>VENUE</dt>
                        <dd>{detailsEvent.venue}</dd>
                      </div>
                      <div>
                        <dt>SLOT</dt>
                        <dd>{detailsEvent.schedule}</dd>
                      </div>
                    </dl>
                    <div className="events-details-actions">
                      <button
                        type="button"
                        className="events-btn-primary"
                        onClick={() => openRegisterModal(detailsEvent)}
                      >
                        <span className="chamfer-inner">
                          <span>REGISTER FOR EVENT</span>
                          <ArrowUpRightIcon className="btn-arrow-icon" />
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {registerEvent && (
              <div className="events-hud-modal events-register-modal">
                <header className="events-modal-head">
                  <div>
                    <span className="events-modal-kicker">
                      EVENT ENTRY // {registerEvent.category}
                    </span>
                    <h3 className="events-modal-title">REGISTER: {registerEvent.name}</h3>
                  </div>
                  <button
                    type="button"
                    className="events-modal-close"
                    onClick={() => setRegisterEvent(null)}
                    aria-label="Close event registration"
                  >
                    <CloseXIcon />
                  </button>
                </header>

                <form
                  className="events-register-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    const form = e.currentTarget
                    const data = Object.fromEntries(new FormData(form))
                    form.reset()
                    setRegisterNotice(
                      `Entry logged for ${registerEvent.name} (${data.participantName || 'Participant'}). Check your email for event briefing.`
                    )
                  }}
                >
                  <div className="events-register-grid">
                    <label className="events-field">
                      Full Name
                      <input name="participantName" required placeholder="Jane Hopper" />
                    </label>
                    <label className="events-field">
                      Email Address
                      <input
                        name="email"
                        type="email"
                        required
                        placeholder="you@university.edu"
                      />
                    </label>
                    <label className="events-field">
                      Phone Number
                      <input name="phone" type="tel" required placeholder="+91 98XXXXXXXX" />
                    </label>
                    <label className="events-field">
                      Team / Squad Name
                      <input name="teamName" placeholder="Hellfire Club" />
                    </label>
                  </div>
                  <p className="events-register-meta">
                    Slot: {registerEvent.schedule} &bull; Team Size: {registerEvent.teamSize} &bull;{' '}
                    {registerEvent.venue}
                  </p>
                  <button type="submit" className="events-btn-primary events-submit-btn">
                    <span className="chamfer-inner">
                      <span>CONFIRM REGISTRATION</span>
                      <ArrowUpRightIcon className="btn-arrow-icon" />
                    </span>
                  </button>
                  {registerNotice && (
                    <p className="events-register-status" role="status">
                      {registerNotice}
                    </p>
                  )}
                </form>
              </div>
            )}

            {showAllModal && (
              <div className="events-hud-modal events-directory-modal">
                <header className="events-modal-head">
                  <div>
                    <span className="events-modal-kicker">SYNCHRONIZE SEASON 5 // DIRECTORY</span>
                    <h3 className="events-modal-title">ALL EVENTS ({EVENTS_LIST.length})</h3>
                  </div>
                  <button
                    type="button"
                    className="events-modal-close"
                    onClick={() => setShowAllModal(false)}
                    aria-label="Close all events directory"
                  >
                    <CloseXIcon />
                  </button>
                </header>

                <div className="events-filter-bar" role="tablist" aria-label="Filter events by track">
                  {CATEGORY_FILTERS.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={activeCategory === cat}
                      className={`events-filter-btn ${activeCategory === cat ? 'is-active' : ''}`}
                      onClick={() => setActiveCategory(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="events-directory-grid">
                  {filteredEvents.map((ev) => (
                    <article key={ev.id} className="directory-event-card">
                      <div className="directory-card-media">
                        <img src={ev.img} alt={ev.name} draggable="false" />
                        <span className="directory-card-cat">{ev.category}</span>
                      </div>
                      <div className="directory-card-body">
                        <h4>{ev.name}</h4>
                        <p>{ev.tagline}</p>
                        <div className="event-tile-tags">
                          {ev.tags.map((tag) => (
                            <span key={tag} className="event-tag-pill">
                              {tag}
                            </span>
                          ))}
                        </div>
                        <div className="directory-card-actions">
                          <button
                            type="button"
                            className="events-btn-primary events-btn-sm"
                            onClick={() => openRegisterModal(ev)}
                          >
                            <span className="chamfer-inner">
                              <span>REGISTER</span>
                            </span>
                          </button>
                          <button
                            type="button"
                            className="events-btn-secondary events-btn-sm"
                            onClick={() => openDetailsModal(ev)}
                          >
                            <span className="chamfer-inner">
                              <span>DETAILS</span>
                            </span>
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>,
          document.body
        )
      : null

  return (
    <div className="events-schedule-band">
      <div className="events-schedule-grid">
        {/* Sticky Left Stand pinned across Events -> Schedule -> Sponsors scroll transition */}
        <aside className="stand-sticky-rail" aria-label="Events, Schedule and Sponsors Stand">
          <div className="stand-sticky-viewport">
            <div className={`events-stand-frame ${isStandGlitching ? 'is-glitching' : ''}`}>
              <div className={`events-stand-stack ${isStandGlitching ? 'is-glitching' : ''}`}>
                <StandGraphicLayer
                  src={STAND_ASSETS.events.src}
                  alt={STAND_ASSETS.events.alt}
                  isActive={displayStandMode === 'events'}
                  keyOuterBg={STAND_ASSETS.events.keyOuterBg}
                />
                <StandGraphicLayer
                  src={STAND_ASSETS.schedule.src}
                  alt={STAND_ASSETS.schedule.alt}
                  isActive={displayStandMode === 'schedule'}
                  keyOuterBg={STAND_ASSETS.schedule.keyOuterBg}
                />
                <StandGraphicLayer
                  src={STAND_ASSETS.sponsors.src}
                  alt={STAND_ASSETS.sponsors.alt}
                  isActive={displayStandMode === 'sponsors'}
                  keyOuterBg={STAND_ASSETS.sponsors.keyOuterBg}
                />

                {displayStandMode === 'events' && (
                  <button
                    type="button"
                    className={`stand-view-all-btn ${isStandGlitching ? 'is-glitching' : ''}`}
                    onClick={() => setShowAllModal(true)}
                  >
                    <span className="chamfer-inner">
                      <GridEventsIcon />
                      <span>VIEW ALL EVENTS</span>
                    </span>
                  </button>
                )}

                {isStandGlitching && (
                  <span key={glitchBurstId} className="stand-glitch-scan" aria-hidden="true" />
                )}
              </div>
            </div>
          </div>
        </aside>

        {/* Row 1 Right Column: Events Showcase */}
        <section id="events" className="events-stage" aria-labelledby="events-heading">
          <h2 id="events-heading" className="sr-only">
            Featured Events
          </h2>

          <div className="events-right-col">
          {/* Rock Banner with Randomly Displayed Event + Register & View Details */}
          <div
            className="events-rock-banner"
            onMouseEnter={() => setIsBannerHovered(true)}
            onMouseLeave={() => setIsBannerHovered(false)}
          >
            <img
              src="/rockbanner.png"
              alt=""
              aria-hidden="true"
              className="rock-banner-img"
              draggable="false"
            />

            <div className="rock-banner-content" key={featuredEvent.id}>
              <div className="rock-banner-top-row">
                <span className="rock-banner-kicker">
                  FEATURED SIGNAL // {featuredEvent.category}
                </span>
                <button
                  type="button"
                  className="rock-shuffle-btn"
                  onClick={pickRandomEvent}
                  title="Show another random event"
                  aria-label="Show another random featured event"
                >
                  <ShuffleSignalIcon />
                  <span>NEXT</span>
                </button>
              </div>

              <h3 className="rock-banner-title">{featuredEvent.name}</h3>
              <p className="rock-banner-desc">{featuredEvent.tagline}</p>

              <div className="rock-banner-meta">
                <span>{featuredEvent.teamSize}</span>
                <span aria-hidden="true">&bull;</span>
                <span>PRIZE: {featuredEvent.prizePool}</span>
                <span aria-hidden="true">&bull;</span>
                <span>{featuredEvent.venue}</span>
              </div>

              <div className="rock-banner-actions">
                <button
                  type="button"
                  className="events-btn-primary"
                  onClick={() => openRegisterModal(featuredEvent)}
                >
                  <span className="chamfer-inner">
                    <span>REGISTER</span>
                    <ArrowUpRightIcon className="btn-arrow-icon" />
                  </span>
                </button>

                <button
                  type="button"
                  className="events-btn-secondary"
                  onClick={() => openDetailsModal(featuredEvent)}
                >
                  <span className="chamfer-inner">
                    <span>VIEW DETAILS</span>
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Horizontally Scrollable 3D Tilted Glass Event Tiles + Pagination Blocks */}
          <div className="events-carousel-shell">
            <div className="events-carousel-stage">
              <button
                type="button"
                className={`carousel-circle-btn is-prev ${scrollMeta.canLeft ? 'is-visible' : ''}`}
                onClick={() => scrollTrackBy(-1)}
                aria-label="Scroll events left"
              >
                <DoubleChevronLeftIcon />
              </button>

              <div
                ref={trackRef}
                className="events-tiles-track"
                role="region"
                aria-label="Events horizontal carousel"
                onScroll={syncScrollBlocks}
              >
                {EVENTS_LIST.map((event) => (
                  <article
                    key={event.id}
                    className="event-tile-card"
                    onMouseEnter={handleTileHover}
                  >
                    <div className="event-tile-3d">
                      <div className="event-tile-glass">
                        <div
                          className="event-tile-media"
                          onClick={() => openDetailsModal(event)}
                          role="button"
                          tabIndex={0}
                          aria-label={`View details for ${event.name}`}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              openDetailsModal(event)
                            }
                          }}
                        >
                          <img
                            src={event.img}
                            alt={event.name}
                            className="event-tile-img"
                            draggable="false"
                          />
                        </div>

                        <div className="event-tile-body">
                          <h3 className="event-tile-title">{event.name}</h3>
                          <p className="event-tile-tag-line">
                            {event.tags.map((tag) => tag.toUpperCase()).join(' \u00B7 ')}
                          </p>
                          <button
                            type="button"
                            className="event-tile-register-btn"
                            onClick={() => openRegisterModal(event)}
                          >
                            <span className="chamfer-inner">
                              <span>REGISTER</span>
                              <ArrowUpRightIcon className="btn-arrow-icon" />
                            </span>
                          </button>
                        </div>
                      </div>

                      <div className="event-tile-pedestal" aria-hidden="true">
                        <span className="pedestal-slit" />
                      </div>
                    </div>
                  </article>
                ))}

                {/* Final Tilted Glass Tile: View All Events */}
                <button
                  type="button"
                  className="event-tile-card event-tile-view-all"
                  onMouseEnter={handleTileHover}
                  onClick={() => setShowAllModal(true)}
                >
                  <div className="event-tile-3d">
                    <div className="event-tile-glass event-tile-view-all-glass">
                      <span className="view-all-icon-ring" aria-hidden="true">
                        <GridEventsIcon />
                      </span>
                      <span className="view-all-kicker">FULL DIRECTORY</span>
                      <strong className="view-all-title">VIEW ALL EVENTS</strong>
                      <span className="view-all-sub">
                        {EVENTS_LIST.length} competitions &amp; tracks
                      </span>
                      <span className="view-all-cta">
                        <span>EXPLORE ALL</span>
                        <ArrowUpRightIcon className="btn-arrow-icon" />
                      </span>
                    </div>

                    <div className="event-tile-pedestal" aria-hidden="true">
                      <span className="pedestal-slit" />
                    </div>
                  </div>
                </button>
              </div>

              <button
                type="button"
                className={`carousel-circle-btn is-next ${scrollMeta.canRight ? 'is-visible' : ''}`}
                onClick={() => scrollTrackBy(1)}
                aria-label="Scroll events right"
              >
                <DoubleChevronRightIcon />
              </button>
            </div>

            {scrollMeta.totalPages > 1 && (
              <div className="events-page-blocks" role="tablist" aria-label="Events carousel pages">
                {Array.from({ length: scrollMeta.totalPages }, (_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    role="tab"
                    aria-selected={scrollMeta.page === idx}
                    aria-label={`Events page ${idx + 1} of ${scrollMeta.totalPages}`}
                    className={`events-page-block ${scrollMeta.page === idx ? 'is-active' : ''}`}
                    onClick={() => scrollToPage(idx)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
        </section>

        {/* Row 2 Right Column: Interactive Event Schedule Timeline */}
        <section
          ref={scheduleRef}
          id="schedule"
          className="schedule-stage"
          aria-labelledby="schedule-heading"
        >
          <h2 id="schedule-heading" className="sr-only">
            Event Schedule Timeline
          </h2>
          <ScheduleTimeline />
        </section>

        {/* Row 3 Right Column: Sponsors Showcase (paired with leftstand3.png) */}
        <section
          ref={sponsorsRef}
          id="sponsors"
          className="sponsors-stage"
          aria-labelledby="sponsors-heading"
        >
          <div className="sponsors-mobile-stand" aria-hidden="true">
            <div className="events-stand-frame">
              <div className="events-stand-stack">
                <StandGraphicLayer
                  src={STAND_ASSETS.sponsors.src}
                  alt={STAND_ASSETS.sponsors.alt}
                  isActive
                  keyOuterBg={STAND_ASSETS.sponsors.keyOuterBg}
                />
              </div>
            </div>
          </div>
          <SponsorsShowcase />
        </section>
      </div>

      {modalPortal}
    </div>
  )
}
