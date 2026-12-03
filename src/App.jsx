import { useState } from 'react'
import LoadingScreen from './components/LoadingScreen'
import MainPage from './components/MainPage'
import AdminPage from './components/AdminPage'
import './App.css'

function App() {
  const isAdminPage = window.location.pathname.replace(/\/+$/, '') === '/admin'
  const [loading, setLoading] = useState(() => {
    return (
      typeof window !== 'undefined' &&
      !isAdminPage &&
      !window.location.search.includes('skip')
    )
  })

  return (
    <div className="app-container">
      {loading && (
        <LoadingScreen
          text="XIM"
          duration={4200}
          onComplete={() => setLoading(false)}
        />
      )}

      {isAdminPage ? <AdminPage /> : <MainPage heroReady={!loading} />}
    </div>
  )
}

export default App
