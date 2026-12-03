import { useCallback, useEffect, useState } from 'react'
import LoadingScreen from './components/LoadingScreen'
import MainPage from './components/MainPage'
import AdminPage from './components/AdminPage'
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
  const eventCategorySlug = eventsMatch ? decodeURIComponent(eventsMatch[1]) : null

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
      ) : (
        (mainMounted || eventCategorySlug) && (
          <MainPage
            heroReady={!loading}
            eventCategorySlug={eventCategorySlug}
            onNavigate={navigate}
          />
        )
      )}
    </div>
  )
}

export default App
