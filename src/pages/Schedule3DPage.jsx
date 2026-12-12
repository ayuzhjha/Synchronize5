import { useCallback, useEffect, useRef, useState } from 'react'
import NetflixNavbar from '../components/layout/NetflixNavbar'
import BackButton from '../components/layout/BackButton'
import { SCHEDULE_DAYS } from '../data/scheduleData'
import { mountSchedule3dScene } from './schedule3d/schedule3dScene'
import { useSiteSettings } from '../utils/siteSettings'
import './Schedule3DPage.css'

export default function Schedule3DPage({ onNavigate }) {
  const [siteSettings] = useSiteSettings()
  const is3dEnabled = siteSettings.lite3d
  const canvasRef = useRef(null)
  const runwayRef = useRef(null)
  const hdRef = useRef(null)
  const heroRef = useRef(null)
  const hintRef = useRef(null)
  const nextRef = useRef(null)
  const cardRefs = useRef([])
  const sceneCtrlRef = useRef(null)

  const [dayIdx, setDayIdx] = useState(0)
  const [hasSwitchedDay, setHasSwitchedDay] = useState(false)
  const [selectedIdx, setSelectedIdx] = useState(null)
  const [focusedIdx, setFocusedIdx] = useState(0)
  const [webglUnavailable, setWebglUnavailable] = useState(false)

  const currentDay = SCHEDULE_DAYS[dayIdx] || SCHEDULE_DAYS[0]
  const events = currentDay.milestones || []

  useEffect(() => {
    if (!is3dEnabled) return undefined
    const canvas = canvasRef.current
    const runwayEl = runwayRef.current
    if (!canvas || !runwayEl) return undefined

    window.scrollTo(0, 0)

    const ctrl = mountSchedule3dScene({
      canvas,
      runwayEl,
      hdEl: hdRef.current,
      heroEl: heroRef.current,
      hintEl: hintRef.current,
      nextEl: nextRef.current,
      days: SCHEDULE_DAYS,
      initialDay: 0,
      onDayChange: (next) => {
        setHasSwitchedDay(true)
        setSelectedIdx(null)
        setDayIdx(next)
      },
      onFocusChange: (nextFocus) => setFocusedIdx(nextFocus),
      onContextError: () => setWebglUnavailable(true),
    })

    sceneCtrlRef.current = ctrl
    ctrl.setCardElements(cardRefs.current)

    return () => {
      ctrl.dispose()
      sceneCtrlRef.current = null
    }
  }, [is3dEnabled])

  useEffect(() => {
    cardRefs.current = cardRefs.current.slice(0, events.length)
    sceneCtrlRef.current?.setCardElements(cardRefs.current)
  }, [dayIdx, events.length])

  const stepModal = useCallback(
    (delta) => {
      setSelectedIdx((prev) => {
        if (prev === null || events.length === 0) return null
        return (prev + delta + events.length) % events.length
      })
    },
    [events.length],
  )

  useEffect(() => {
    if (selectedIdx === null) return undefined
    const handleKey = (e) => {
      if (e.key === 'Escape') setSelectedIdx(null)
      else if (e.key === 'ArrowRight') stepModal(1)
      else if (e.key === 'ArrowLeft') stepModal(-1)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [selectedIdx, stepModal])

  const handleGoDay = (next) => {
    if (next < 0 || next >= SCHEDULE_DAYS.length || next === dayIdx) return
    setSelectedIdx(null)
    sceneCtrlRef.current?.switchDay(next)
  }

  const handleNavSelect = (navId) => {
    if (navId === 'schedule') {
      onNavigate?.('/#schedule')
      return
    }
    if (navId === 'teams') {
      onNavigate?.('/teams')
      return
    }
    if (navId === 'events') {
      onNavigate?.('/events')
      return
    }
    if (navId === 'register') {
      onNavigate?.('/?register=1')
      return
    }
    if (navId === 'about' || navId === 'sponsors') {
      onNavigate?.(`/#${navId}`)
      return
    }
    onNavigate?.('/')
  }

  const activeModalEvent = selectedIdx !== null ? events[selectedIdx] : null

  return (
    <div className="schedule-3d-page">
      <NetflixNavbar activeId="schedule" onSelect={handleNavSelect} />
      <BackButton
        withRailOffset
        label="Back"
        onClick={() => onNavigate?.('/#schedule')}
      />

      {webglUnavailable || !is3dEnabled ? (
        <main className="s3d-fallback" aria-label="Synchronize Season 5 Event Schedule">
          <header className="s3d-fallback-head">
            <span className="s3d-fallback-kicker">SYNCHRONIZE SEASON 5 // 3 DAYS</span>
            <h1>EVENT SCHEDULE</h1>
            <p>FEB 14 – 16, 2027 &bull; XIM UNIVERSITY</p>
          </header>

          <div className="s3d-fallback-days">
            {SCHEDULE_DAYS.map((day) => (
              <section key={day.id} className="s3d-fallback-day">
                <div className="s3d-fallback-day-head">
                  <span className="s3d-fallback-ep">{day.episode}</span>
                  <h2>
                    {day.dayLabel}: {day.title}
                  </h2>
                  <small>
                    {day.date} &bull; {day.timeRange} &bull; {day.venue}
                  </small>
                </div>
                <div className="s3d-fallback-grid">
                  {day.milestones.map((ev) => (
                    <article key={ev.time + ev.label} className="s3d-fallback-card">
                      <div className="s3d-hd">
                        <span className="s3d-ic" aria-hidden="true">
                          {ev.icon}
                        </span>
                        <span className="s3d-tm">{ev.time}</span>
                      </div>
                      <h3>{ev.label}</h3>
                      <p>{ev.info}</p>
                      <span className="s3d-fallback-where">◉ {ev.where}</span>
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </main>
      ) : (
        <>
          <canvas
            ref={canvasRef}
            className="s3d-canvas"
            aria-label="Interactive 3D Event Schedule"
          />
          <div ref={runwayRef} className="s3d-scroll-runway" aria-hidden="true" />

          <div className="s3d-hud-root">
            <div className="s3d-brand">
              <b>SYNCHRONIZE</b> SEASON 5
              <small>// 3D EVENT TIMELINE</small>
            </div>

            <div className="s3d-days" role="group" aria-label="Select schedule day">
              {SCHEDULE_DAYS.map((day, idx) => (
                <button
                  key={day.id}
                  type="button"
                  className={`s3d-dy ${idx === dayIdx ? 'is-on' : ''}`}
                  aria-pressed={idx === dayIdx}
                  onClick={() => handleGoDay(idx)}
                >
                  DAY {day.dayNumber}
                  <small>{day.shortDate}</small>
                </button>
              ))}
            </div>

            <div ref={heroRef} className="s3d-hero">
              <small>
                {hasSwitchedDay || dayIdx > 0
                  ? `${currentDay.episode} // ${currentDay.title}`
                  : 'SYNCHRONIZE SEASON 5 // 3 DAYS'}
              </small>
              <h1>
                {hasSwitchedDay || dayIdx > 0 ? 'DAY' : 'EVENT'}
                <br />
                {hasSwitchedDay || dayIdx > 0 ? currentDay.dayNumber : 'SCHEDULE'}
              </h1>
              <small>
                {hasSwitchedDay || dayIdx > 0 ? currentDay.date : 'FEB 14 – 16, 2027'}
              </small>
            </div>

            <div ref={hdRef} className="s3d-hd-float">
              <h1>{currentDay.title}</h1>
              <small>
                DAY {currentDay.dayNumber} // {currentDay.date} &bull; {currentDay.venue}
              </small>
            </div>

            {events.map((ev, idx) => (
              <div
                key={`${currentDay.id}-${ev.time}-${ev.label}`}
                ref={(el) => {
                  cardRefs.current[idx] = el
                }}
                className="s3d-pw"
              >
                <div
                  className={`s3d-card ${idx % 2 ? 'R' : 'L'}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedIdx(idx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setSelectedIdx(idx)
                    }
                  }}
                >
                  <div className="s3d-hd">
                    <span className="s3d-ic" aria-hidden="true">
                      {ev.icon}
                    </span>
                    <span className="s3d-tm">{ev.time}</span>
                  </div>
                  <h3>{ev.label}</h3>
                  <p>{ev.short}</p>
                  <div className="s3d-more">
                    <span>◉ {ev.where}</span>
                    <span>DETAILS ▸</span>
                  </div>
                </div>
              </div>
            ))}

            <div ref={hintRef} className="s3d-hint" aria-hidden="true">
              <span className="s3d-mouse" />
              SCROLL TO EXPLORE
            </div>

            {dayIdx < SCHEDULE_DAYS.length - 1 && (
              <div ref={nextRef} className="s3d-next" aria-hidden="true">
                KEEP SCROLLING ▾ DAY {SCHEDULE_DAYS[dayIdx + 1].dayNumber}
              </div>
            )}

            <nav className="s3d-nav" aria-label="Day and event navigation">
              <button
                type="button"
                className="s3d-nb"
                disabled={dayIdx === 0}
                onClick={() => handleGoDay(dayIdx - 1)}
                aria-label="Previous day"
              >
                ◂
              </button>
              {SCHEDULE_DAYS.map((day, idx) => (
                <button
                  key={day.id}
                  type="button"
                  className={`s3d-nb ${idx === dayIdx ? 'is-on' : ''}`}
                  onClick={() => handleGoDay(idx)}
                >
                  {day.dayNumber}
                </button>
              ))}
              <button
                type="button"
                className="s3d-nb"
                disabled={dayIdx === SCHEDULE_DAYS.length - 1}
                onClick={() => handleGoDay(dayIdx + 1)}
                aria-label="Next day"
              >
                ▸
              </button>
              <span className="s3d-sep" aria-hidden="true" />
              {events.map((ev, k) => (
                <button
                  key={ev.time + ev.label}
                  type="button"
                  className={`s3d-dot ${k === focusedIdx ? 'is-on' : ''}`}
                  aria-label={`Jump to ${ev.label}`}
                  onClick={() => sceneCtrlRef.current?.jumpToEvent(k)}
                />
              ))}
            </nav>

            {activeModalEvent && (
              <div
                className="s3d-md"
                onClick={() => setSelectedIdx(null)}
              >
                <div
                  className="s3d-mp"
                  role="dialog"
                  aria-modal="true"
                  aria-label={activeModalEvent.label}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div key={selectedIdx} className="s3d-mc">
                    <span className="s3d-ic" aria-hidden="true">
                      {activeModalEvent.icon}
                    </span>
                    <span className="s3d-tm">
                      {activeModalEvent.time} &middot; {currentDay.dayLabel} &middot;{' '}
                      {currentDay.date}
                    </span>
                    <h2>{activeModalEvent.label}</h2>
                    <p>{activeModalEvent.info}</p>
                    <p className="s3d-meta">
                      LOCATION // {activeModalEvent.where.toUpperCase()}
                    </p>
                  </div>
                  <div className="s3d-mf">
                    <button type="button" onClick={() => stepModal(-1)}>
                      ◂ PREV
                    </button>
                    <span>
                      {selectedIdx + 1} / {events.length}
                    </span>
                    <button type="button" onClick={() => stepModal(1)}>
                      NEXT ▸
                    </button>
                  </div>
                  <button
                    type="button"
                    className="s3d-x"
                    onClick={() => setSelectedIdx(null)}
                    aria-label="Close"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
