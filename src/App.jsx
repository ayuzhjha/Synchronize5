import { useState } from 'react'
import LoadingScreen from './components/LoadingScreen'
import MainPage from './components/MainPage'
import './App.css'

function App() {
  const [loading, setLoading] = useState(() => {
    return typeof window !== 'undefined' && !window.location.search.includes('skip')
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

      <MainPage />
    </div>
  )
}

export default App
