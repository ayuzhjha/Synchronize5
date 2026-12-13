import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import GlitchCursor from './components/effects/GlitchCursor'
import { EVENT_CATEGORY_LABELS, LEGACY_CATEGORY_ALIASES } from './data/eventsPageData'
import { initIntroSessionTracker } from './utils/heroAudio'
import { readSiteSettings } from './utils/siteSettings'
import './styles/App.css'

const loadMainPage = () => import('./pages/MainPage')
const LoadingScreen = lazy(() => import('./components/effects/LoadingScreen'))
const MainPage = lazy(loadMainPage)
const TeamsPage = lazy(() => import('./pages/TeamsPage'))
const EventsPage = lazy(() => import('./pages/EventsPage'))
const AdminPage = lazy(() => import('./pages/AdminPage'))
const Schedule3DPage = lazy(() => import('./pages/Schedule3DPage'))

initIntroSessionTracker()

function readWindowLocation() {
  if (typeof window === 'undefined') {
    return { pathname: '/', search: '', hash: '' }
  }
  return {
    pathname: window.location.pathname,
    search: window.location.search,
    hash: window.location.hash,
  }
}

function App() {
  const [navLocation, setNavLocation] = useState(readWindowLocation)

  useEffect(() => {
    initIntroSessionTracker()
    const handlePopState = () => {
      setNavLocation(readWindowLocation())
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const navigate = useCallback((to) => {
    if (typeof window !== 'undefined') {
      const url = new URL(to, window.location.origin)
      const nextFull = `${url.pathname}${url.search}${url.hash}`
      const curFull = `${window.location.pathname}${window.location.search}${window.location.hash}`
      if (curFull !== nextFull) {
        window.history.pushState({}, '', nextFull)
      }
      setNavLocation({
        pathname: url.pathname,
        search: url.search,
        hash: url.hash,
      })
      if (!url.hash) {
        window.scrollTo(0, 0)
      }
      return
    }
    setNavLocation({ pathname: to, search: '', hash: '' })
  }, [])

  const normalizedPath = navLocation.pathname.replace(/\/+$/, '') || '/'
  const isAdminPage = normalizedPath === '/admin'
  const isTeamsPage = normalizedPath === '/teams' || normalizedPath === '/team'
  const isSchedule3DPage =
    normalizedPath === '/schedule-3d' || normalizedPath === '/schedule/3d'
  const eventsMatch = normalizedPath.match(/^\/events\/([^/]+)$/)
  const eventsSlug = eventsMatch
    ? decodeURIComponent(eventsMatch[1]).toLowerCase()
    : null
  // Known category slugs (plus legacy hero-brick aliases) open the real
  // Events listing; anything else keeps the previous TrackPage dummy.
  const eventsCategory =
    eventsSlug && EVENT_CATEGORY_LABELS[eventsSlug]
      ? eventsSlug
      : eventsSlug && LEGACY_CATEGORY_ALIASES[eventsSlug]
        ? LEGACY_CATEGORY_ALIASES[eventsSlug]
        : null
  const isEventsPage = normalizedPath === '/events' || Boolean(eventsCategory)
  const trackSlug = eventsSlug && !eventsCategory ? eventsSlug : null

  const [loading, setLoading] = useState(() => {
    return (
      typeof window !== 'undefined' &&
      normalizedPath === '/' &&
      !window.location.search.includes('skip') &&
      readSiteSettings().liteAnimations
    )
  })
  const [mainMounted, setMainMounted] = useState(() => !loading)

  useEffect(() => {
    if (loading) {
      loadMainPage()
    }
  }, [loading])

  return (
    <div className="app-container">
      <GlitchCursor />
      <Analytics />
      {loading && (
        <Suspense fallback={null}>
          <LoadingScreen
            text="XIM"
            duration={4200}
            onFadeStart={() => setMainMounted(true)}
            onComplete={() => setLoading(false)}
          />
        </Suspense>
      )}

      {isAdminPage ? (
        <Suspense fallback={null}>
          <AdminPage onNavigate={navigate} />
        </Suspense>
      ) : isSchedule3DPage ? (
        <Suspense
          fallback={
            <div
              style={{
                minHeight: '100vh',
                background: '#05070f',
                color: '#e9edf5',
                display: 'grid',
                placeItems: 'center',
                fontFamily: "'ITC Benguiat Condensed Bold', 'Bebas Neue', Montserrat, system-ui, sans-serif",
                letterSpacing: '0.26em',
                fontSize: '0.95rem',
                textShadow: '0 0 22px #ff2a2a',
              }}
            >
              INITIALIZING 3D TIMELINE
            </div>
          }
        >
          <Schedule3DPage onNavigate={navigate} />
        </Suspense>
      ) : isEventsPage ? (
        <Suspense fallback={null}>
          <EventsPage category={eventsCategory} onNavigate={navigate} />
        </Suspense>
      ) : isTeamsPage ? (
        <Suspense
          fallback={
            <div
              style={{
                minHeight: '100vh',
                background: '#06000a',
                color: '#fbe9e9',
                display: 'grid',
                placeItems: 'center',
                fontFamily: "'ITC Benguiat Condensed Bold', 'Bebas Neue', Montserrat, system-ui, sans-serif",
                letterSpacing: '0.26em',
                fontSize: '1.1rem',
                textShadow: '0 0 22px #ff2222',
              }}
            >
              ENTERING THE UPSIDE DOWN
            </div>
          }
        >
          <TeamsPage onNavigate={navigate} />
        </Suspense>
      ) : (
        (mainMounted || trackSlug) && (
          <Suspense fallback={null}>
            <MainPage
              heroReady={!loading}
              eventCategorySlug={trackSlug}
              initialHash={navLocation.hash}
              initialSearch={navLocation.search}
              onNavigate={navigate}
            />
          </Suspense>
        )
      )}
    </div>
  )
}

export default App
