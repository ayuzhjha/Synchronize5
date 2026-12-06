import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import HeroSection from './HeroSection'
import AboutSection from './AboutSection'
import EventsSection from './EventsSection'
import SectionsBackdrop from './SectionsBackdrop'
import NetflixNavbar from './NetflixNavbar'
import SectionStepper from './SectionStepper'
import TrackPage from './TrackPage'
import BackButton from './BackButton'
import './MainPage.css'

const SiteFooter = lazy(() => import('./SiteFooter'))

const PAGE_SECTIONS = [
  { id: 'hero', navId: 'home', num: '01', label: 'Hero' },
  { id: 'about', navId: 'about', num: '02', label: 'About' },
  { id: 'events', navId: 'events', num: '03', label: 'Events' },
  { id: 'schedule', navId: 'schedule', num: '04', label: 'Schedule' },
  { id: 'sponsors', navId: 'sponsors', num: '05', label: 'Sponsors' },
]

function scrollToSection(id) {
  if (id === 'hero') {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    return
  }
  const el = document.getElementById(id)
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
}

export default function MainPage({
  heroReady = true,
  eventCategorySlug = null,
  initialHash = '',
  initialSearch = '',
  onNavigate,
}) {
  const containerRef = useRef(null)
  const pageSectionsRef = useRef(null)
  const [hasOpenedApplication, setHasOpenedApplication] = useState(false)
  const [showApplicationState, setShowApplicationState] = useState(false)
  const isRegisterQuery = Boolean(initialSearch && initialSearch.includes('register=1'))
  const showApplication = showApplicationState || isRegisterQuery
  const [applicationStatus, setApplicationStatus] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [activeSectionId, setActiveSectionId] = useState('hero')
  const [hudNotice, setHudNotice] = useState(null)
  const [isHeroTimerHovered, setIsHeroTimerHovered] = useState(false)
  const [isPortalJumping, setIsPortalJumping] = useState(false)
  const [jumpscareMode, setJumpscareMode] = useState('idle') // 'idle' | 'catchup' | 'buildup' | 'blackout' | 'monster'

  useEffect(() => {
    if (!initialHash) {
      window.scrollTo(0, 0)
    }
  }, [showApplication, initialHash])

  useEffect(() => {
    if (!initialHash || showApplication) return undefined
    const targetId = initialHash.replace(/^#/, '')
    if (!targetId) return undefined
    const rafId = window.requestAnimationFrame(() => scrollToSection(targetId))
    return () => window.cancelAnimationFrame(rafId)
  }, [initialHash, showApplication])

  useEffect(() => {
    if (!hudNotice) return undefined
    const timer = window.setTimeout(() => setHudNotice(null), 4200)
    return () => window.clearTimeout(timer)
  }, [hudNotice])

  // Sync active section across Hero, About, Events, Schedule, and Sponsors
  useEffect(() => {
    if (showApplication) return undefined

    const updateActiveFromScroll = () => {
      const vh = window.innerHeight || 900
      if (window.scrollY < vh * 0.45) {
        setActiveSectionId('hero')
        return
      }
      const probeY = vh * 0.42
      let current = 'hero'
      for (const sec of PAGE_SECTIONS) {
        if (sec.id === 'hero') continue
        const el = document.getElementById(sec.id)
        if (!el) continue
        const rect = el.getBoundingClientRect()
        if (rect.top <= probeY) {
          current = sec.id
        }
      }
      setActiveSectionId(current)
    }

    updateActiveFromScroll()
    window.addEventListener('scroll', updateActiveFromScroll, { passive: true })
    window.addEventListener('resize', updateActiveFromScroll)
    return () => {
      window.removeEventListener('scroll', updateActiveFromScroll)
      window.removeEventListener('resize', updateActiveFromScroll)
    }
  }, [showApplication])

  const activeNavId =
    PAGE_SECTIONS.find((s) => s.id === activeSectionId)?.navId || 'home'

  const openApplication = () => {
    setIsHeroTimerHovered(false)
    setIsPortalJumping(false)
    if (eventCategorySlug) {
      onNavigate?.('/')
    }
    setHasOpenedApplication(true)
    setShowApplicationState(true)
  }

  const handleApplicationBack = useCallback(() => {
    setShowApplicationState(false)
    if (isRegisterQuery) {
      onNavigate?.('/')
    }
  }, [isRegisterQuery, onNavigate])

  const handleApplicationFooterNavigate = useCallback(
    (to) => {
      setShowApplicationState(false)
      onNavigate?.(to)
    },
    [onNavigate],
  )

  const handleNavSelect = (navId) => {
    if (navId === 'teams') {
      setIsHeroTimerHovered(false)
      setIsPortalJumping(false)
      onNavigate?.('/teams')
      return
    }
    if (navId === 'register') {
      openApplication()
      return
    }
    if (navId === 'search') {
      setHudNotice({
        kicker: 'SECTIONS // SYNCHRONIZE S5',
        title: 'JUMP TO A SECTION',
        detail: 'Use the left rail or right counter (01–05) to move between Home, About, Events, Schedule, and Sponsors.',
      })
      return
    }
    const target = PAGE_SECTIONS.find((s) => s.navId === navId)
    if (target) {
      const wasCategoryOpen = Boolean(eventCategorySlug)
      setIsPortalJumping(false)
      if (wasCategoryOpen) {
        onNavigate?.('/')
      }
      setActiveSectionId(target.id)
      if (wasCategoryOpen) {
        window.requestAnimationFrame(() => scrollToSection(target.id))
      } else {
        scrollToSection(target.id)
      }
    }
  }

  return (
    <main
      ref={containerRef}
      className={`main-page ${isHeroTimerHovered ? 'is-timer-hovered' : ''} ${
        isPortalJumping ? 'is-portal-jumping' : ''
      } ${
        jumpscareMode === 'blackout' || jumpscareMode === 'catchup'
          ? 'is-jumpscare-blackout'
          : jumpscareMode === 'monster'
            ? 'is-jumpscare-red-blur'
            : ''
      }`}
    >
      {showApplication ? (
        <>
          <BackButton
            label="Back to transmission"
            onClick={handleApplicationBack}
          />
          <section className="application-page" aria-labelledby="application-title">
            <header className="application-heading">
            <div className="netflix-title-wrap" aria-label="XIM UNIVERSITY">
              <span className="netflix-char">XIM</span>
              <span className="netflix-space" />
              <span className="netflix-char">UNIVERSITY</span>
            </div>
            <p className="fest-subtitle">A SCSE ORIGINAL TECH FEST</p>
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
          <Suspense fallback={null}>
            <SiteFooter
              hasLeftRail={false}
              onNavigate={handleApplicationFooterNavigate}
            />
          </Suspense>
        </>
      ) : (
        <>
          <SectionsBackdrop boundsRef={pageSectionsRef} />
          <NetflixNavbar
            activeId={eventCategorySlug ? 'events' : activeNavId}
            onSelect={handleNavSelect}
          />

          {eventCategorySlug ? (
            <>
              <TrackPage
                category={eventCategorySlug}
                onBack={() => onNavigate?.('/')}
              />
              <Suspense fallback={null}>
                <SiteFooter hasLeftRail onNavigate={onNavigate} />
              </Suspense>
            </>
          ) : (
            <>
              <SectionStepper
                items={PAGE_SECTIONS}
                activeId={activeSectionId}
                onSelect={(item) => {
                  setActiveSectionId(item.id)
                  scrollToSection(item.id)
                }}
              />

              <HeroSection
                heroReady={heroReady}
                playIntroOnLoad={heroReady && !hasOpenedApplication}
                onOpenRegister={openApplication}
                onTimerHoverChange={setIsHeroTimerHovered}
                onJumpscareModeChange={(mode) => {
                  if (mode !== 'idle') setHudNotice(null)
                  setJumpscareMode(mode)
                }}
                onPortalJumpStart={() => {
                  setHudNotice(null)
                  setIsPortalJumping(true)
                }}
                onOpenBrickLink={(brick) => {
                  setIsPortalJumping(false)
                  setHudNotice(null)
                  onNavigate?.(`/events/${brick.id}`)
                }}
                onInspectBrick={(brick) =>
                  setHudNotice({
                    kicker: 'TRACK MODULE DETECTED',
                    title: brick.title.toUpperCase(),
                    detail: brick.detail,
                  })
                }
              />

              <div ref={pageSectionsRef} className="page-sections">
                <AboutSection />

                <EventsSection onNavigate={onNavigate} />

                <Suspense fallback={null}>
                  <SiteFooter hasLeftRail onNavigate={onNavigate} />
                </Suspense>
              </div>
            </>
          )}

          {hudNotice && (
            <div className="hero-hud-toast" role="status" aria-live="polite">
              <div className="hero-hud-toast-inner">
                <div className="toast-copy">
                  <span className="toast-kicker">{hudNotice.kicker}</span>
                  <strong className="toast-title">{hudNotice.title}</strong>
                  <p className="toast-detail">{hudNotice.detail}</p>
                </div>
                <div className="toast-actions">
                  <button
                    type="button"
                    className="toast-cta"
                    onClick={() => {
                      setHudNotice(null)
                      openApplication()
                    }}
                  >
                    Apply Now
                  </button>
                  <button
                    type="button"
                    className="toast-close"
                    aria-label="Dismiss notification"
                    onClick={() => setHudNotice(null)}
                  >
                    &times;
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  )
}
