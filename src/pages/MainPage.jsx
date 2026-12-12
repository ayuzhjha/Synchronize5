import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import HeroSection from '../sections/hero/HeroSection'
import AboutSection from '../sections/about/AboutSection'
import EventsSection from '../sections/events/EventsSection'
import SectionsBackdrop from '../components/layout/SectionsBackdrop'
import NetflixNavbar from '../components/layout/NetflixNavbar'
import SectionStepper from '../components/layout/SectionStepper'
import './MainPage.css'

const SiteFooter = lazy(() => import('../components/layout/SiteFooter'))
const TrackPage = lazy(() => import('./TrackPage'))
const CampusAmbassadorPage = lazy(() => import('./CampusAmbassadorPage'))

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
  const [activeSectionId, setActiveSectionId] = useState('hero')
  const [hudNotice, setHudNotice] = useState(null)
  const [isHeroTimerHovered, setIsHeroTimerHovered] = useState(false)
  const [jumpscareMode, setJumpscareMode] = useState('idle') // 'idle' | 'catchup' | 'buildup' | 'blackout' | 'monster'

  const setPortalJumpAttr = useCallback((active) => {
    const el = containerRef.current
    if (!el) return
    if (active) {
      el.setAttribute('data-portal-jump', '1')
    } else {
      el.removeAttribute('data-portal-jump')
    }
  }, [])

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
    setPortalJumpAttr(false)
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
      setPortalJumpAttr(false)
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
      setPortalJumpAttr(false)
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
        jumpscareMode === 'blackout' || jumpscareMode === 'catchup'
          ? 'is-jumpscare-blackout'
          : jumpscareMode === 'monster'
            ? 'is-jumpscare-red-blur'
            : ''
      }`}
    >
      {showApplication ? (
        <Suspense fallback={null}>
          <CampusAmbassadorPage
            onBack={handleApplicationBack}
            onFooterNavigate={handleApplicationFooterNavigate}
          />
        </Suspense>
      ) : (
        <>
          <SectionsBackdrop boundsRef={pageSectionsRef} />
          <NetflixNavbar
            activeId={eventCategorySlug ? 'events' : activeNavId}
            onSelect={handleNavSelect}
          />

          {eventCategorySlug ? (
            <>
              <Suspense fallback={null}>
                <TrackPage
                  category={eventCategorySlug}
                  onBack={() => onNavigate?.('/')}
                />
              </Suspense>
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
                  setHudNotice((prev) => (prev ? null : prev))
                  setPortalJumpAttr(true)
                }}
                onOpenBrickLink={(brick) => {
                  setPortalJumpAttr(false)
                  setHudNotice((prev) => (prev ? null : prev))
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
