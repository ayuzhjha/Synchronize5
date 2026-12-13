import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import HeroSection from '../sections/hero/HeroSection'
import AboutSection from '../sections/about/AboutSection'
import EventsSection from '../sections/events/EventsSection'
import SectionsBackdrop from '../components/layout/SectionsBackdrop'
import NetflixNavbar from '../components/layout/NetflixNavbar'
import SectionStepper from '../components/layout/SectionStepper'
import { readSiteSettings } from '../utils/siteSettings'
import './MainPage.css'

const SiteFooter = lazy(() => import('../components/layout/SiteFooter'))
const TrackPage = lazy(() => import('./TrackPage'))

const PAGE_SECTIONS = [
  { id: 'hero', navId: 'home', num: '01', label: 'Hero' },
  { id: 'about', navId: 'about', num: '02', label: 'About' },
  { id: 'events', navId: 'events', num: '03', label: 'Events' },
  { id: 'schedule', navId: 'schedule', num: '04', label: 'Schedule' },
  { id: 'sponsors', navId: 'sponsors', num: '05', label: 'Sponsors' },
]

function scrollToSection(id) {
  const behavior = readSiteSettings().liteAnimations ? 'smooth' : 'auto'
  if (id === 'hero') {
    window.scrollTo({ top: 0, behavior })
    return
  }
  const el = document.getElementById(id)
  if (el) {
    el.scrollIntoView({ behavior, block: 'start' })
  }
}

export default function MainPage({
  heroReady = true,
  eventCategorySlug = null,
  initialHash = '',
  onNavigate,
}) {
  const containerRef = useRef(null)
  const pageSectionsRef = useRef(null)
  const [activeSectionId, setActiveSectionId] = useState('hero')
  const [hudNotice, setHudNotice] = useState(null)
  const [isHeroTimerHovered, setIsHeroTimerHovered] = useState(false)
  const [isPortalJumping, setIsPortalJumping] = useState(false)
  const [jumpscareMode, setJumpscareMode] = useState('idle') // 'idle' | 'catchup' | 'buildup' | 'blackout' | 'monster'

  useEffect(() => {
    if (!initialHash) {
      window.scrollTo(0, 0)
    }
  }, [initialHash])

  useEffect(() => {
    if (!initialHash) return undefined
    const targetId = initialHash.replace(/^#/, '')
    if (!targetId) return undefined
    const rafId = window.requestAnimationFrame(() => scrollToSection(targetId))
    return () => window.cancelAnimationFrame(rafId)
  }, [initialHash])

  useEffect(() => {
    if (!hudNotice) return undefined
    const timer = window.setTimeout(() => setHudNotice(null), 4200)
    return () => window.clearTimeout(timer)
  }, [hudNotice])

  // Sync active section across Hero, About, Events, Schedule, and Sponsors
  useEffect(() => {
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
  }, [])

  const activeNavId =
    PAGE_SECTIONS.find((s) => s.id === activeSectionId)?.navId || 'home'

  const handleNavSelect = (navId) => {
    if (navId === 'teams') {
      setIsHeroTimerHovered(false)
      setIsPortalJumping(false)
      onNavigate?.('/teams')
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
            playIntroOnLoad={heroReady}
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
                id: brick.id,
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
              {hudNotice.id && (
                <button
                  type="button"
                  className="toast-cta"
                  onClick={() => {
                    const targetId = hudNotice.id
                    setHudNotice(null)
                    onNavigate?.(`/events/${targetId}`)
                  }}
                >
                  Open Track
                </button>
              )}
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
    </main>
  )
}
