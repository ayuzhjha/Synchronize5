import { useEffect, useRef, useState } from 'react'
import './MainPage.css'

const XIM_LETTERS = [
  { char: 'X', scale: 1.0 },
  { char: 'I', scale: 0.943 },
  { char: 'M', scale: 0.896 },
]

const UNIVERSITY_LETTERS = [
  { char: 'U', scale: 0.83 },
  { char: 'N', scale: 0.811 },
  { char: 'I', scale: 0.801 },
  { char: 'V', scale: 0.801 },
  { char: 'E', scale: 0.811 },
  { char: 'R', scale: 0.83 },
  { char: 'S', scale: 0.858 },
  { char: 'I', scale: 0.896 },
  { char: 'T', scale: 0.943 },
  { char: 'Y', scale: 1.0 },
]

export default function MainPage() {
  const containerRef = useRef(null)
  const [isHovered, setIsHovered] = useState(false)
  const [showApplication, setShowApplication] = useState(false)
  const [applicationStatus, setApplicationStatus] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const visibleRef = useRef(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let rafId = null
    let targetX = -9999
    let targetY = -9999
    let currentX = -9999
    let currentY = -9999

    const tick = () => {
      if (visibleRef.current) {
        currentX += (targetX - currentX) * 0.35
        currentY += (targetY - currentY) * 0.35

        container.style.setProperty('--mouse-x', `${currentX.toFixed(1)}px`)
        container.style.setProperty('--mouse-y', `${currentY.toFixed(1)}px`)
      }
      rafId = requestAnimationFrame(tick)
    }

    const handlePointerMove = (e) => {
      targetX = e.clientX
      targetY = e.clientY

      if (!visibleRef.current) {
        visibleRef.current = true
        currentX = targetX
        currentY = targetY
        container.style.setProperty('--mouse-x', `${currentX}px`)
        container.style.setProperty('--mouse-y', `${currentY}px`)
        setIsHovered(true)
      }
    }

    const handlePointerLeave = () => {
      visibleRef.current = false
      setIsHovered(false)
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    document.addEventListener('mouseleave', handlePointerLeave)
    window.addEventListener('blur', handlePointerLeave)

    rafId = requestAnimationFrame(tick)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('mouseleave', handlePointerLeave)
      window.removeEventListener('blur', handlePointerLeave)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [showApplication])

  return (
    <main ref={containerRef} className="main-page">
      <div className="bg-layer bg-base" />
      <div className={`bg-layer bg-reveal ${isHovered ? 'is-visible' : ''}`} />

      {showApplication ? (
        <section className="application-page" aria-labelledby="application-title">
          <button
            type="button"
            className="back-button"
            onClick={() => setShowApplication(false)}
          >
            <span aria-hidden="true">&larr;</span> Back to the transmission
          </button>

          <header className="application-heading">
            <div className="netflix-title-wrap" aria-label="XIM UNIVERSITY">
              <span className="netflix-char">XIM</span>
              <span className="netflix-space" />
              <span className="netflix-char">UNIVERSITY</span>
            </div>
            <p className="fest-subtitle">A SCSE ORIGINAL FEST</p>
            <div className="application-kicker">Join the Hawkins crew</div>
            <h1 id="application-title" className="application-title">Campus Ambassador</h1>
            <p className="application-intro">
              Send us your details and help bring Synchronize to your campus.
            </p>
          </header>

          <form
            className="application-form"
            onSubmit={async (event) => {
              event.preventDefault()
              const form = event.currentTarget
              setIsSubmitting(true)
              setApplicationStatus('Sending your application...')

              const application = Object.fromEntries(new FormData(form))

              try {
                const response = await fetch('/api/registrations', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(application),
                })
                const result = await response.json().catch(() => ({}))

                if (!response.ok) {
                  throw new Error(result.error || 'Unable to submit your application.')
                }

                form.reset()
                setApplicationStatus('Your application has been received. Welcome to the crew.')
              } catch (error) {
                setApplicationStatus(
                  error instanceof Error
                    ? error.message
                    : 'Unable to submit your application. Please try again.'
                )
              } finally {
                setIsSubmitting(false)
              }
            }}
          >
            <div className="form-grid">
              <label className="form-field">
                Full name <span aria-hidden="true">*</span>
                <input name="name" autoComplete="name" required />
              </label>
              <label className="form-field">
                Email address <span aria-hidden="true">*</span>
                <input name="email" type="email" autoComplete="email" required />
              </label>
              <label className="form-field">
                Phone number <span aria-hidden="true">*</span>
                <input name="phone" type="tel" autoComplete="tel" required />
              </label>
              <label className="form-field">
                College / university <span aria-hidden="true">*</span>
                <input name="college" autoComplete="organization" required />
              </label>
              <label className="form-field">
                Course / degree <span aria-hidden="true">*</span>
                <input name="course" required />
              </label>
              <label className="form-field">
                Current year of study <span aria-hidden="true">*</span>
                <select name="studyYear" defaultValue="" required>
                  <option value="" disabled>Select your year</option>
                  <option>1st year</option>
                  <option>2nd year</option>
                  <option>3rd year</option>
                  <option>4th year</option>
                  <option>Postgraduate</option>
                  <option>Other</option>
                </select>
              </label>
              <label className="form-field">
                City / state <span aria-hidden="true">*</span>
                <input name="location" autoComplete="address-level2" required />
              </label>
              <label className="form-field">
                Instagram or other social profile
                <input name="socialProfile" type="url" placeholder="https://" />
              </label>
              <label className="form-field form-field-wide">
                Have you organized or promoted events before?
                <textarea name="experience" rows="3" placeholder="Tell us a little about it (optional)" />
              </label>
              <label className="form-field form-field-wide">
                Why do you want to be a Synchronize Campus Ambassador? <span aria-hidden="true">*</span>
                <textarea name="motivation" rows="4" required />
              </label>
            </div>

            <p className="form-note">
              Fields marked <span aria-hidden="true">*</span> are required. Your application is
              stored for review by the Synchronize organizers.
            </p>
            <button type="submit" className="apply-button form-submit">
              {isSubmitting ? 'Transmitting...' : 'Submit application'}
            </button>
            <p className="form-status" aria-live="polite">{applicationStatus}</p>
          </form>
        </section>
      ) : (
        <>
          <section className="hero-section" aria-label="Synchronize Season 5">
            <div className="poster-container">
              <div className="netflix-title-wrap" aria-label="XIM UNIVERSITY">
                <div className="netflix-word">
                  {XIM_LETTERS.map(({ char, scale }, idx) => (
                    <span
                      key={idx}
                      className="netflix-char"
                      style={{ transform: `scaleY(${scale})` }}
                    >
                      {char}
                    </span>
                  ))}
                </div>
                <span className="netflix-space" />
                <div className="netflix-word">
                  {UNIVERSITY_LETTERS.map(({ char, scale }, idx) => (
                    <span
                      key={idx}
                      className="netflix-char"
                      style={{ transform: `scaleY(${scale})` }}
                    >
                      {char}
                    </span>
                  ))}
                </div>
              </div>

              <div className="fest-subtitle">A SCSE ORIGINAL FEST</div>

              <div className="title-wrapper">
                <div className="st-bar st-bar-top" />
                <h1 className="st-title">
                  <span className="tall-letter">S</span>
                  <span className="mid-letters">YNCHRONIZ</span>
                  <span className="tall-letter">E</span>
                </h1>
                <div className="st-bar st-bar-bottom" />
              </div>

              <div className="season-text">Season 5</div>
              <a
                className="scroll-cue"
                href="#campus-ambassador"
                aria-label="Discover the campus ambassador program"
              >
                <span aria-hidden="true">↓</span> Enter the upside down
              </a>
            </div>
          </section>

          <section id="campus-ambassador" className="ambassador-section">
            <p className="section-eyebrow">The signal is spreading</p>
            <h2 className="section-title">Be the face of Synchronize</h2>
            <p className="section-intro">
              Bring the energy of our techfest to your campus. Rally your crew, share the word,
              and help make this season unforgettable.
            </p>

            <div className="benefit-grid">
              <article className="benefit-card">
                <span className="benefit-number">01</span>
                <h3>Front-row access</h3>
                <p>Get closer to the action with priority updates and a first look at fest happenings.</p>
              </article>
              <article className="benefit-card">
                <span className="benefit-number">02</span>
                <h3>Build your network</h3>
                <p>Connect with student creators, organizers, and tech enthusiasts across campuses.</p>
              </article>
              <article className="benefit-card">
                <span className="benefit-number">03</span>
                <h3>Level up your skills</h3>
                <p>Grow your communication, outreach, and event-promotion experience.</p>
              </article>
              <article className="benefit-card">
                <span className="benefit-number">04</span>
                <h3>Get recognized</h3>
                <p>Earn a certificate and exclusive ambassador rewards for your contribution.</p>
              </article>
            </div>

            <button
              type="button"
              className="apply-button"
              onClick={() => setShowApplication(true)}
            >
              Apply for Campus Ambassador <span aria-hidden="true">→</span>
            </button>
            <p className="section-footnote">Your campus. Your crew. One unforgettable season.</p>
          </section>
        </>
      )}
    </main>
  )
}
