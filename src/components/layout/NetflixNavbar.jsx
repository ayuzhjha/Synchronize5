import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  EVENT_CATEGORIES,
  EVENT_CATEGORY_LABELS,
  EVENTS_PAGE_LIST,
} from '../../data/eventsPageData'
import { BrandMarkX } from '../../sections/hero/HeroIcons'
import './NetflixNavbar.css'

function SearchNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="1.9" />
      <path d="M15.5 15.5L20.5 20.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  )
}

function HomeNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3.5 10.5L12 3.5L20.5 10.5V19.5C20.5 20.05 20.05 20.5 19.5 20.5H14.5V14.5H9.5V20.5H4.5C3.95 20.5 3.5 20.05 3.5 19.5V10.5Z"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function EventsNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="7" width="17" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.85" />
      <path
        d="M3.5 10.5H20.5M6.5 7L9.5 3.5M12.5 7L15.5 3.5"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
    </svg>
  )
}

function SignalTvNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="12.5" rx="1.8" stroke="currentColor" strokeWidth="1.85" />
      <path d="M8.5 20H15.5M12 17V20" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
    </svg>
  )
}

function TimelineNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3.5 16.5L9.5 10.5L13.5 14.5L20.5 7.5"
        stroke="currentColor"
        strokeWidth="1.95"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 7.5H20.5V12.5"
        stroke="currentColor"
        strokeWidth="1.95"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function PlusRegisterIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4.5V19.5M4.5 12H19.5" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" />
    </svg>
  )
}

function SponsorsNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5L14.7 8.9L20.6 9.8L16.3 14L17.3 19.9L12 17.1L6.7 19.9L7.7 14L3.4 9.8L9.3 8.9L12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function TeamsNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8.5" r="2.8" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M3.8 18.5C4.3 15.6 6.3 14 9 14C11.7 14 13.7 15.6 14.2 18.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="16.5" cy="9.5" r="2.2" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M15 14.2C17.4 14.5 19.3 15.9 20.1 18.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  )
}

const MOBILE_DOCK_IDS = new Set(['search', 'home', 'events', 'schedule', 'teams'])

const RAIL_ITEMS = [
  { id: 'search', label: 'Search', Icon: SearchNavIcon },
  { id: 'home', label: 'Home', Icon: HomeNavIcon },
  { id: 'about', label: 'About', Icon: SignalTvNavIcon },
  { id: 'events', label: 'Events', Icon: EventsNavIcon },
  { id: 'schedule', label: 'Schedule', Icon: TimelineNavIcon },
  { id: 'teams', label: 'Teams', Icon: TeamsNavIcon },
  { id: 'sponsors', label: 'Sponsors', Icon: SponsorsNavIcon },
  { id: 'register', label: 'Register', Icon: PlusRegisterIcon },
]

export default function NetflixNavbar({
  activeId,
  onSelect,
  onNavigate,
}) {
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [highlightedIdx, setHighlightedIdx] = useState(0)
  const inputRef = useRef(null)

  const navigateTo = useCallback(
    (to) => {
      if (onNavigate) {
        onNavigate(to)
        return
      }
      if (typeof window !== 'undefined') {
        const url = new URL(to, window.location.origin)
        const nextFull = `${url.pathname}${url.search}${url.hash}`
        const curFull = `${window.location.pathname}${window.location.search}${window.location.hash}`
        if (curFull !== nextFull) {
          window.history.pushState({}, '', nextFull)
          window.dispatchEvent(new PopStateEvent('popstate'))
        } else {
          window.dispatchEvent(new PopStateEvent('popstate'))
        }
        if (!url.hash) {
          window.scrollTo(0, 0)
        }
      }
    },
    [onNavigate],
  )

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    return EVENTS_PAGE_LIST.filter((event) => {
      if (categoryFilter !== 'all' && event.category !== categoryFilter) return false
      if (!q) return true
      const catLabel = EVENT_CATEGORY_LABELS[event.category] || ''
      const haystack = `${event.name} ${event.tagline} ${catLabel} ${event.venue} ${event.dayLabel} ${event.teamSize}`.toLowerCase()
      return haystack.includes(q)
    })
  }, [query, categoryFilter])

  const openSearch = useCallback(() => {
    setSearchOpen(true)
    setHighlightedIdx(0)
  }, [])

  const closeSearch = useCallback(() => {
    setSearchOpen(false)
  }, [])

  const openEventResult = useCallback(
    (event) => {
      setSearchOpen(false)
      navigateTo(`/events/${event.category}?event=${encodeURIComponent(event.id)}`)
    },
    [navigateTo],
  )

  const openAllResults = useCallback(() => {
    const trimmed = query.trim()
    setSearchOpen(false)
    const base = categoryFilter === 'all' ? '/events' : `/events/${categoryFilter}`
    navigateTo(trimmed ? `${base}?q=${encodeURIComponent(trimmed)}` : base)
  }, [categoryFilter, navigateTo, query])

  useEffect(() => {
    if (!searchOpen) return undefined
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20)
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [searchOpen])

  useEffect(() => {
    const onShortcut = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [])

  const handleItemClick = (id) => {
    if (id === 'search') {
      if (searchOpen) {
        closeSearch()
      } else {
        openSearch()
      }
      return
    }
    setSearchOpen(false)
    onSelect?.(id)
  }

  return (
    <>
      <aside
        className="netflix-rail"
        aria-label="Primary navigation"
      >
        <button
          type="button"
          className="netflix-rail-brand"
          onClick={() => handleItemClick('home')}
          aria-label="Synchronize Season 5 Home"
        >
          <BrandMarkX className="netflix-rail-logo" />
          <span className="netflix-rail-brand-text">
            <span className="rail-uni">XIM UNIVERSITY</span>
            <span className="rail-dept">SYNCHRONIZE S5</span>
          </span>
        </button>

        <nav className="netflix-rail-nav" aria-label="Section navigation">
          {RAIL_ITEMS.map(({ id, label, Icon }) => {
            const isActive = id === 'search' ? searchOpen : activeId === id
            return (
              <button
                key={id}
                type="button"
                className={`netflix-rail-item ${isActive ? 'is-active' : ''}`}
                onClick={() => handleItemClick(id)}
                title={id === 'search' ? 'Search Events (Ctrl+K)' : label}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="netflix-rail-icon-wrap">
                  <Icon />
                  {isActive && <span className="netflix-active-bar" aria-hidden="true" />}
                </span>
                <span className="netflix-rail-label">{label}</span>
              </button>
            )
          })}
        </nav>
      </aside>

      {/* Mobile bottom Netflix-style dock */}
      <nav className="netflix-mobile-dock" aria-label="Mobile navigation">
        {RAIL_ITEMS.filter((item) => MOBILE_DOCK_IDS.has(item.id)).map(({ id, label, Icon }) => {
          const isActive = id === 'search' ? searchOpen : activeId === id
          return (
            <button
              key={id}
              type="button"
              className={`netflix-dock-item ${isActive ? 'is-active' : ''}`}
              onClick={() => handleItemClick(id)}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="netflix-rail-icon-wrap">
                <Icon />
                {isActive && <span className="netflix-active-bar" aria-hidden="true" />}
              </span>
            </button>
          )
        })}
      </nav>

      {searchOpen && (
        <div
          className="nav-search-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Search Synchronize 5.0 events"
          onClick={closeSearch}
        >
          <div className="nav-search-modal" onClick={(e) => e.stopPropagation()}>
            <div className="nav-search-input-row">
              <span className="nav-search-icon" aria-hidden="true">
                <SearchNavIcon />
              </span>
              <input
                ref={inputRef}
                type="search"
                className="nav-search-input"
                placeholder="Search events, categories, venues, day..."
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setHighlightedIdx(0)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    setHighlightedIdx((prev) =>
                      results.length ? (prev + 1) % results.length : 0,
                    )
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    setHighlightedIdx((prev) =>
                      results.length ? (prev - 1 + results.length) % results.length : 0,
                    )
                  } else if (e.key === 'Enter') {
                    e.preventDefault()
                    const target = results[highlightedIdx] || results[0]
                    if (target) {
                      openEventResult(target)
                    } else {
                      openAllResults()
                    }
                  }
                }}
              />
              {query && (
                <button
                  type="button"
                  className="nav-search-clear"
                  onClick={() => {
                    setQuery('')
                    setHighlightedIdx(0)
                    inputRef.current?.focus()
                  }}
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                className="nav-search-close"
                onClick={closeSearch}
                aria-label="Close search"
              >
                ESC
              </button>
            </div>

            <div className="nav-search-chips" role="tablist" aria-label="Filter by track">
              <button
                type="button"
                role="tab"
                aria-selected={categoryFilter === 'all'}
                className={`nav-search-chip ${categoryFilter === 'all' ? 'is-active' : ''}`}
                onClick={() => {
                  setCategoryFilter('all')
                  setHighlightedIdx(0)
                }}
              >
                All ({EVENTS_PAGE_LIST.length})
              </button>
              {EVENT_CATEGORIES.map((cat) => (
                <button
                  key={cat.slug}
                  type="button"
                  role="tab"
                  aria-selected={categoryFilter === cat.slug}
                  className={`nav-search-chip ${categoryFilter === cat.slug ? 'is-active' : ''}`}
                  onClick={() => {
                    setCategoryFilter(cat.slug)
                    setHighlightedIdx(0)
                  }}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="nav-search-results">
              {results.length === 0 ? (
                <div className="nav-search-empty">
                  <p>No events match &ldquo;{query}&rdquo;.</p>
                  <button
                    type="button"
                    className="nav-search-reset-btn"
                    onClick={() => {
                      setQuery('')
                      setCategoryFilter('all')
                      inputRef.current?.focus()
                    }}
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                results.map((event, idx) => (
                  <button
                    key={event.id}
                    type="button"
                    className={`nav-search-item ${idx === highlightedIdx ? 'is-highlighted' : ''}`}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    onClick={() => openEventResult(event)}
                  >
                    <img
                      src={event.img}
                      alt=""
                      className="nav-search-thumb"
                      loading="lazy"
                    />
                    <span className="nav-search-item-body">
                      <span className="nav-search-item-top">
                        <strong>{event.name}</strong>
                        <span className="nav-search-cat-pill">
                          {EVENT_CATEGORY_LABELS[event.category]}
                        </span>
                      </span>
                      <span className="nav-search-item-meta">
                        {event.dayLabel} &bull; {event.venue} &bull; {event.teamSize}
                      </span>
                    </span>
                    <span className="nav-search-arrow" aria-hidden="true">
                      →
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="nav-search-footer">
              <span>
                {results.length} {results.length === 1 ? 'event' : 'events'} found
              </span>
              <button
                type="button"
                className="nav-search-all-btn"
                onClick={openAllResults}
              >
                Open in Events Page →
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
