import { lazy, Suspense, useEffect, useState } from 'react'
import BackButton from '../components/layout/BackButton'
import './AdminPage.css'

const SiteFooter = lazy(() => import('../components/layout/SiteFooter'))

async function requestApi(url, options = {}) {
  const response = await fetch(url, {
    credentials: 'same-origin',
    ...options,
  })
  const result = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new Error(
      result.error ||
      (response.status >= 500
        ? 'The backend is unavailable. Start it and check the MongoDB connection.'
        : 'The request could not be completed.')
    )
  }

  return result
}

export default function AdminPage({ onNavigate }) {
  const [checkingSession, setCheckingSession] = useState(true)
  const [authenticated, setAuthenticated] = useState(false)
  const [registrations, setRegistrations] = useState([])
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    async function checkSession() {
      try {
        const sessionResult = await requestApi('/api/admin/session')
        if (sessionResult.authenticated) {
          setAuthenticated(true)
          const result = await requestApi('/api/admin/registrations')
          setRegistrations(result.registrations)
        }
      } catch (error) {
        setErrorMessage(error instanceof Error ? error.message : 'Unable to reach the backend.')
      } finally {
        setCheckingSession(false)
      }
    }

    checkSession()
  }, [])

  async function handleLogin(event) {
    event.preventDefault()
    setErrorMessage('')
    setIsLoading(true)
    const credentials = Object.fromEntries(new FormData(event.currentTarget))

    try {
      await requestApi('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      })
      const result = await requestApi('/api/admin/registrations')
      setRegistrations(result.registrations)
      setAuthenticated(true)
      setPassword('')
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to sign in.')
    } finally {
      setIsLoading(false)
    }
  }

  async function handleLogout() {
    setErrorMessage('')
    try {
      await requestApi('/api/admin/logout', { method: 'POST' })
      setAuthenticated(false)
      setRegistrations([])
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Unable to sign out.')
    }
  }

  let pageContent

  if (checkingSession) {
    pageContent = (
      <main className="admin-page">
        <p className="admin-loading">Reaching the control room...</p>
      </main>
    )
  } else if (!authenticated) {
    pageContent = (
      <main className="admin-page">
        <section className="admin-login" aria-labelledby="admin-title">
          <p className="admin-eyebrow">Restricted transmission</p>
          <h1 id="admin-title">Control Room</h1>
          <p className="admin-description">Authorized crew only.</p>
          <form onSubmit={handleLogin}>
            <label>
              Username
              <input
                name="username"
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            {errorMessage && <p className="admin-error" role="alert">{errorMessage}</p>}
            <button type="submit" className="admin-action" disabled={isLoading}>
              {isLoading ? 'Verifying...' : 'Enter the control room'}
            </button>
          </form>
        </section>
      </main>
    )
  } else {
    pageContent = (
      <main className="admin-page admin-dashboard">
        <header className="admin-header">
          <div>
            <p className="admin-eyebrow">Synchronize // Season 5</p>
            <h1>Campus Ambassador Control Room</h1>
          </div>
          <button type="button" className="admin-action admin-logout" onClick={handleLogout}>
            Sign out
          </button>
        </header>

        <section className="admin-summary" aria-label="Registration summary">
          <span className="summary-label">Signals received</span>
          <strong>{registrations.length}</strong>
          <span className="summary-detail">campus applications</span>
        </section>

        {errorMessage && <p className="admin-error" role="alert">{errorMessage}</p>}

        <section className="registration-panel" aria-labelledby="registrations-title">
          <div className="panel-heading">
            <div>
              <p className="admin-eyebrow">Incoming transmissions</p>
              <h2 id="registrations-title">Applications</h2>
            </div>
          </div>
          {registrations.length === 0 ? (
            <p className="empty-registrations">No applications have come through yet.</p>
          ) : (
            <div className="registration-table-wrap">
              <table className="registration-table">
                <thead>
                  <tr>
                    <th scope="col">Received</th>
                    <th scope="col">Name & contact</th>
                    <th scope="col">Campus</th>
                    <th scope="col">Social</th>
                    <th scope="col">Experience</th>
                    <th scope="col">Why Synchronize?</th>
                  </tr>
                </thead>
                <tbody>
                  {registrations.map((registration) => (
                    <tr key={registration._id}>
                      <td>{new Date(registration.createdAt).toLocaleDateString()}</td>
                      <td>
                        <strong>{registration.name}</strong>
                        <a href={`mailto:${registration.email}`}>{registration.email}</a>
                        <a href={`tel:${registration.phone}`}>{registration.phone}</a>
                      </td>
                      <td>
                        <strong>{registration.college}</strong>
                        <span>{registration.course}, {registration.studyYear}</span>
                        <span>{registration.location}</span>
                      </td>
                      <td>
                        {registration.socialProfile ? (
                          <a href={registration.socialProfile} target="_blank" rel="noreferrer">
                            Open profile
                          </a>
                        ) : '—'}
                      </td>
                      <td>{registration.experience || '—'}</td>
                      <td>{registration.motivation}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    )
  }

  return (
    <div className="admin-page-shell">
      <BackButton label="Back to Home" onClick={() => onNavigate?.('/')} />
      {pageContent}
      <Suspense fallback={null}>
        <SiteFooter hasLeftRail={false} onNavigate={onNavigate} />
      </Suspense>
    </div>
  )
}
