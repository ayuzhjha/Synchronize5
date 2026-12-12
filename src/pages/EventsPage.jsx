import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import NetflixNavbar from '../components/layout/NetflixNavbar'
import BackButton from '../components/layout/BackButton'
import {
  EVENT_CATEGORIES,
  EVENT_CATEGORY_LABELS,
  EVENTS_PAGE_LIST,
  EVENT_VENUES,
} from '../data/eventsPageData'
import { playSmallGlitchAudio, preloadSmallGlitchAudio } from '../utils/heroAudio'
import { useSiteSettings } from '../utils/siteSettings'
import './EventsPage.css'

const SiteFooter = lazy(() => import('../components/layout/SiteFooter'))

const SORT_OPTIONS = [
  { value: 'upcoming', label: 'Sort: Featured' },
  { value: 'az', label: 'Sort: A – Z' },
  { value: 'category', label: 'Sort: Category' },
]

function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function CodeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M8.5 6.5L3.5 12L8.5 17.5M15.5 6.5L20.5 12L15.5 17.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function RobotIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="6" y="8" width="12" height="10" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 8V4.5M8.5 4.5H15.5M9 13h.01M15 13h.01M9 16.5h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M6 12H3.5M20.5 12H18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function GamepadIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 8h10a5 5 0 0 1 4.8 6.3l-.7 2.5a2.5 2.5 0 0 1-4.4 1L15.5 16h-7l-1.2 1.8a2.5 2.5 0 0 1-4.4-1l-.7-2.5A5 5 0 0 1 7 8Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M7.5 11v3M6 12.5h3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M15.5 11.5h.01M17.8 13.5h.01" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

function BulbIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 12h15M13.5 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="1.9" />
      <path d="M15.5 15.5L20.5 20.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  )
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="1.6" stroke="currentColor" strokeWidth="1.8" />
      <path d="M3.5 9.5H20.5M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 21s-6.5-5.4-6.5-10.5a6.5 6.5 0 1 1 13 0C18.5 15.6 12 21 12 21Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="12" cy="10.5" r="2.4" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function MusicIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 18V5l11-2v13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="6.5" cy="18" r="2.5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.5" cy="16" r="2.5" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  )
}

function KeyPuzzleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="8" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 12h9M18 12v3.5M21 12v2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function TrophySportsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7.5l3.2 2.4-1.2 3.8h-4L8.8 9.9 12 7.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

const CATEGORY_ICONS = {
  all: GridIcon,
  technical: CodeIcon,
  robotics: RobotIcon,
  cultural: MusicIcon,
  esports: GamepadIcon,
  'non-technical': KeyPuzzleIcon,
  sports: TrophySportsIcon,
  entrepreneurship: BulbIcon,
}

const CATEGORY_TABS = [
  { slug: 'all', label: 'All Events' },
  ...EVENT_CATEGORIES,
]

function sortEvents(events, sort) {
  const list = [...events]
  if (sort === 'az') {
    return list.sort((a, b) => a.name.localeCompare(b.name))
  }
  if (sort === 'category') {
    return list.sort(
      (a, b) => a.category.localeCompare(b.category) || b.prizeValue - a.prizeValue,
    )
  }
  return list.sort((a, b) => b.prizeValue - a.prizeValue)
}

export default function EventsPage({ category = null, onNavigate }) {
  const [siteSettings] = useSiteSettings()
  const { liteAnimations, lite3d, liteEffects } = siteSettings
  const activeSlug = category && EVENT_CATEGORY_LABELS[category] ? category : 'all'
  const [displaySlug, setDisplaySlug] = useState(activeSlug)
  const [isGlitching, setIsGlitching] = useState(false)
  const effectiveDisplaySlug = liteAnimations ? displaySlug : activeSlug
  const effectiveIsGlitching = liteAnimations && isGlitching
  const initialParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
  const [search, setSearch] = useState(() => initialParams?.get('q') || '')
  const [dayFilter, setDayFilter] = useState('all')
  const [venueFilter, setVenueFilter] = useState('all')
  const [sort, setSort] = useState('upcoming')
  const [expandedId, setExpandedId] = useState(() => initialParams?.get('event') || null)
  const [notice, setNotice] = useState('')
  const glitchTimersRef = useRef({ swap: 0, end: 0 })

  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search)
      const qParam = params.get('q')
      const eventParam = params.get('event')
      if (qParam !== null) setSearch(qParam)
      if (eventParam !== null) {
        setExpandedId(eventParam)
        window.setTimeout(() => {
          const target = document.querySelector(`[data-event-id="${CSS.escape(eventParam)}"]`)
          target?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }, 120)
      }
    }
    syncFromUrl()
    window.addEventListener('popstate', syncFromUrl)
    return () => window.removeEventListener('popstate', syncFromUrl)
  }, [category])

  useEffect(() => {
    preloadSmallGlitchAudio()
    const timers = glitchTimersRef.current
    return () => {
      window.clearTimeout(timers.swap)
      window.clearTimeout(timers.end)
    }
  }, [])

  // Glitch-morph the card grid whenever the category in the URL changes.
  useEffect(() => {
    if (!liteAnimations || activeSlug === displaySlug) return undefined
    const timers = glitchTimersRef.current
    window.clearTimeout(timers.swap)
    window.clearTimeout(timers.end)
    setIsGlitching(true)
    timers.swap = window.setTimeout(() => {
      setDisplaySlug(activeSlug)
      const urlEvent = new URLSearchParams(window.location.search).get('event')
      setExpandedId(urlEvent || null)
    }, 280)
    timers.end = window.setTimeout(() => {
      setIsGlitching(false)
    }, 620)
    return () => {
      window.clearTimeout(timers.swap)
      window.clearTimeout(timers.end)
    }
  }, [activeSlug, displaySlug, liteAnimations])

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase()
    const list = EVENTS_PAGE_LIST.filter((event) => {
      if (effectiveDisplaySlug !== 'all' && event.category !== effectiveDisplaySlug) return false
      if (dayFilter !== 'all' && !event.days.includes(Number(dayFilter))) return false
      if (venueFilter !== 'all' && event.venue !== venueFilter) return false
      if (
        query &&
        !`${event.name} ${event.tagline} ${event.venue}`.toLowerCase().includes(query)
      ) {
        return false
      }
      return true
    })
    return sortEvents(list, sort)
  }, [effectiveDisplaySlug, search, dayFilter, venueFilter, sort])

  const handleTabSelect = (slug) => {
    if (slug === activeSlug) return
    try {
      playSmallGlitchAudio({ volume: 0.6, offset: 0.68, duration: 0.6 })
    } catch {
      // Audio is decorative; a failed blip must never block navigation.
    }
    onNavigate?.(slug === 'all' ? '/events' : `/events/${slug}`)
  }

  const handleNavSelect = (navId) => {
    if (navId === 'events') {
      onNavigate?.('/events')
      return
    }
    if (navId === 'teams') {
      onNavigate?.('/teams')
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

  const handleCardTilt = (e) => {
    if (!lite3d || !liteAnimations) return
    const card = e.currentTarget
    const rect = card.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width - 0.5
    const py = (e.clientY - rect.top) / rect.height - 0.5
    card.style.setProperty('--ry', `${(px * 9).toFixed(2)}deg`)
    card.style.setProperty('--rx', `${(-py * 8).toFixed(2)}deg`)
  }

  const resetCardTilt = (e) => {
    const card = e.currentTarget
    card.style.setProperty('--ry', '0deg')
    card.style.setProperty('--rx', '0deg')
  }

  const headingLabel =
    effectiveDisplaySlug === 'all'
      ? 'ALL EVENTS'
      : `${EVENT_CATEGORY_LABELS[effectiveDisplaySlug].toUpperCase()} EVENTS`

  return (
    <div className="events-page">
      {liteEffects && (
        <div className="events-page-bg" aria-hidden="true">
          <span className="events-page-portal-ring" />
          <span className="events-page-nebula events-page-nebula-a" />
          <span className="events-page-nebula events-page-nebula-b" />
          <span className="events-page-grid-floor" />
        </div>
      )}

      <NetflixNavbar activeId="events" onSelect={handleNavSelect} />
      <BackButton withRailOffset label="Back" onClick={() => onNavigate?.('/')} />

      <main className="events-page-main">
        <header className="events-page-hero">
          <div className="events-page-hero-copy">
            <span className="events-page-kicker">SYNCHRONIZE &rsquo;27</span>
            <h1 className="events-page-title">
              EVENTS
              <span className="events-page-ecg" aria-hidden="true">
                <svg viewBox="0 0 120 24" fill="none">
                  <path
                    d="M2 12h22l6-8 8 16 7-11 4 3h22l6-8 8 16 7-11 4 3H118"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </h1>
            <p className="events-page-tagline">
              EXPLORE&nbsp;&nbsp;/&nbsp;&nbsp;COMPETE&nbsp;&nbsp;/&nbsp;&nbsp;BUILD&nbsp;&nbsp;/&nbsp;&nbsp;INNOVATE
            </p>
          </div>

          <div className="events-page-date-badge">
            <span className="events-page-date-line">
              <CalendarIcon />
              <strong>FEB 14 – 16, 2027</strong>
            </span>
            <span className="events-page-date-line">
              <PinIcon />
              <strong>XIM UNIVERSITY</strong>
            </span>
          </div>
        </header>

        <nav
          className="events-page-tabs"
          role="tablist"
          aria-label="Filter events by category"
        >
          {CATEGORY_TABS.map(({ slug, label }) => {
            const Icon = CATEGORY_ICONS[slug] || GridIcon
            const isActive = activeSlug === slug
            return (
              <button
                key={slug}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`events-page-tab ${isActive ? 'is-active' : ''}`}
                onClick={() => handleTabSelect(slug)}
              >
                <span className="events-page-tab-icon">
                  <Icon />
                </span>
                <span>{label}</span>
              </button>
            )
          })}
        </nav>

        <div className="events-page-controls">
          <label className="events-page-search">
            <span className="events-page-search-icon">
              <SearchIcon />
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search events..."
              aria-label="Search events"
            />
          </label>

          <label className="events-page-select">
            <span className="events-page-select-icon">
              <CalendarIcon />
            </span>
            <select
              value={dayFilter}
              onChange={(e) => setDayFilter(e.target.value)}
              aria-label="Filter by day"
            >
              <option value="all">All Days</option>
              <option value="1">Day 1</option>
              <option value="2">Day 2</option>
              <option value="3">Day 3</option>
            </select>
          </label>

          <label className="events-page-select">
            <span className="events-page-select-icon">
              <PinIcon />
            </span>
            <select
              value={venueFilter}
              onChange={(e) => setVenueFilter(e.target.value)}
              aria-label="Filter by venue"
            >
              <option value="all">All Venues</option>
              {EVENT_VENUES.map((venue) => (
                <option key={venue} value={venue}>
                  {venue}
                </option>
              ))}
            </select>
          </label>

          <label className="events-page-select">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort events"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="events-page-list-head">
          <h2>
            <span aria-hidden="true">//</span> {headingLabel}
          </h2>
          <span className="events-page-count">{filteredEvents.length} Events</span>
        </div>

        {notice && (
          <p className="events-page-notice" role="status">
            {notice}
          </p>
        )}

        {filteredEvents.length === 0 ? (
          <div className="events-page-empty">
            <p className="events-page-empty-title">NO SIGNAL FOUND</p>
            <p>
              No events match this filter in the Upside Down. Try another
              category, day, or search.
            </p>
            <button
              type="button"
              className="events-page-reset-btn"
              onClick={() => {
                setSearch('')
                setDayFilter('all')
                setVenueFilter('all')
                handleTabSelect('all')
              }}
            >
              RESET FILTERS
            </button>
          </div>
        ) : (
          <div
            className={`events-page-grid ${effectiveIsGlitching ? 'is-glitching' : ''}`}
            key={effectiveDisplaySlug}
          >
            {effectiveIsGlitching && (
              <span className="events-page-glitch-scan" aria-hidden="true" />
            )}
            {filteredEvents.map((event) => {
              const isExpanded = expandedId === event.id
              return (
                <article
                  key={event.id}
                  data-event-id={event.id}
                  className={`events-page-card ${isExpanded ? 'is-expanded' : ''}`}
                  onMouseMove={handleCardTilt}
                  onMouseLeave={resetCardTilt}
                >
                  <div className="events-page-card-3d">
                    <div className="events-page-card-glass">
                      <div className="events-page-card-media">
                        <img
                          src={event.img}
                          alt={event.name}
                          draggable="false"
                          loading="lazy"
                        />
                        <span className="events-page-card-cat">
                          {EVENT_CATEGORY_LABELS[event.category].toUpperCase()}
                        </span>
                        <span className="events-page-card-shine" aria-hidden="true" />
                      </div>

                      <div className="events-page-card-body">
                        <h3>{event.name}</h3>
                        <p className="events-page-card-tagline">{event.tagline}</p>

                        <div className="events-page-card-meta">
                          <span>
                            <CalendarIcon />
                            {event.dayLabel}
                          </span>
                          <span>
                            <PinIcon />
                            {event.venue}
                          </span>
                        </div>

                        {isExpanded && (
                          <dl className="events-page-card-specs">
                            <div>
                              <dt>TEAM SIZE</dt>
                              <dd>{event.teamSize}</dd>
                            </div>
                            <div>
                              <dt>PRIZE POOL</dt>
                              <dd>{event.prizePool}</dd>
                            </div>
                          </dl>
                        )}

                        <div className="events-page-card-foot">
                          <span className="events-page-card-prize">
                            PRIZE · {event.prizePool}
                          </span>
                          <button
                            type="button"
                            className="events-page-card-arrow"
                            aria-expanded={isExpanded}
                            aria-label={
                              isExpanded
                                ? `Hide details for ${event.name}`
                                : `View details for ${event.name}`
                            }
                            onClick={() => {
                              setExpandedId(isExpanded ? null : event.id)
                              setNotice('')
                            }}
                          >
                            <ArrowIcon />
                          </button>
                        </div>

                        {isExpanded && (
                          <button
                            type="button"
                            className="events-page-register-btn"
                            onClick={() =>
                              setNotice(
                                `Registrations for ${event.name} open soon — check back after the fest launch.`,
                              )
                            }
                          >
                            <span>REGISTER FOR EVENT</span>
                            <ArrowIcon />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="events-page-card-pedestal" aria-hidden="true">
                      <span />
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}

      </main>
      <Suspense fallback={null}>
        <SiteFooter hasLeftRail onNavigate={onNavigate} />
      </Suspense>
    </div>
  )
}
