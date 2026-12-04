import { useCallback, useEffect, useState } from 'react'
import LoadingScreen from './components/LoadingScreen'
import MainPage from './components/MainPage'
import AdminPage from './components/AdminPage'
import EventsPage from './components/EventsPage'
import GlitchCursor from './components/GlitchCursor'
import { EVENT_CATEGORY_LABELS, LEGACY_CATEGORY_ALIASES } from './data/eventsPageData'
import { initIntroSessionTracker } from './utils/heroAudio'
import './App.css'

initIntroSessionTracker()

function App() {
  const [currentPath, setCurrentPath] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  )

  useEffect(() => {
    initIntroSessionTracker()
    const handlePopState = () => {
      setCurrentPath(window.location.pathname)
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  const navigate = useCallback((to) => {
    if (typeof window !== 'undefined' && window.location.pathname !== to) {
      window.history.pushState({}, '', to)
    }
    setCurrentPath(to)
    window.scrollTo(0, 0)
  }, [])

  const normalizedPath = currentPath.replace(/\/+$/, '') || '/'
  const isAdminPage = normalizedPath === '/admin'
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
      !window.location.search.includes('skip')
    )
  })
  const [mainMounted, setMainMounted] = useState(() => !loading)

  return (
    <div className="app-container">
      <GlitchCursor />
      {loading && (
        <LoadingScreen
          text="XIM"
          duration={4200}
          onFadeStart={() => setMainMounted(true)}
          onComplete={() => setLoading(false)}
        />
      )}

      {isAdminPage ? (
        <AdminPage />
      ) : isEventsPage ? (
        <EventsPage category={eventsCategory} onNavigate={navigate} />
      ) : (
        (mainMounted || trackSlug) && (
          <MainPage
            heroReady={!loading}
            eventCategorySlug={trackSlug}
            onNavigate={navigate}
          />
        )
      )}
    </div>
  )
}

export default App
