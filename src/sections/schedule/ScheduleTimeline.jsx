import { useEffect, useState } from 'react'
import { SCHEDULE_DAYS } from '../../data/scheduleData'
import { ArrowUpRightIcon } from '../hero/HeroIcons'
import './ScheduleTimeline.css'

function OverviewResetIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M4.5 8.5C5.4 5.6 8.1 3.7 11.2 4C14.3 4.3 16.7 7 16.5 10.1C16.3 13.2 13.7 15.6 10.6 15.5C8.5 15.4 6.6 14.3 5.5 12.6"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M3.5 5.4V8.8H6.9"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <rect x="2.5" y="3.5" width="13" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.5 2V4.8M12.5 2V4.8M2.5 7.2H15.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <circle cx="9" cy="9" r="6.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9 5.3V9.2L11.8 10.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function MapPinIcon() {
  return (
    <svg viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path
        d="M9 15.5C9 15.5 13.8 11.4 13.8 7.6C13.8 4.9 11.65 2.75 9 2.75C6.35 2.75 4.2 4.9 4.2 7.6C4.2 11.4 9 15.5 9 15.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="9" cy="7.6" r="1.8" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

function CheckStatusIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M8.3 12.2L10.8 14.7L15.9 9.5"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function LockStatusIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="5.5" y="10.5" width="13" height="9.5" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8.2 10.5V7.9C8.2 5.8 9.9 4.1 12 4.1C14.1 4.1 15.8 5.8 15.8 7.9V10.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="12" cy="15.2" r="1.1" fill="currentColor" />
    </svg>
  )
}

function ChevronUpIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5.5 12.5L10 7.5L14.5 12.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ChevronDownIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M5.5 7.5L10 12.5L14.5 7.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function Cube3dIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M12 12L20 7.5M12 12V21M12 12L4 7.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default function ScheduleTimeline({ onOpen3dView }) {
  const [selectedDayId, setSelectedDayId] = useState(null)
  const [hoveredIdx, setHoveredIdx] = useState(0)

  const selectedIndex = SCHEDULE_DAYS.findIndex((day) => day.id === selectedDayId)
  const isOverview = selectedIndex === -1
  const railActiveIndex = isOverview ? hoveredIdx : selectedIndex

  // Collapse back to overview when pressing Escape while a day is expanded
  useEffect(() => {
    if (!selectedDayId) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedDayId(null)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedDayId])

  const handleCardSelect = (dayId, idx) => {
    setHoveredIdx(idx)
    setSelectedDayId((prev) => (prev === dayId ? null : dayId))
  }

  const stepDay = (delta) => {
    const baseIdx = isOverview ? 0 : selectedIndex
    const nextIdx = Math.max(0, Math.min(SCHEDULE_DAYS.length - 1, baseIdx + delta))
    const nextDay = SCHEDULE_DAYS[nextIdx]
    if (!nextDay) return
    setHoveredIdx(nextIdx)
    setSelectedDayId(nextDay.id)
  }

  return (
    <div
      className={`schedule-timeline-panel ${isOverview ? 'is-overview' : 'is-expanded-mode'}`}
      style={{ '--rail-active-idx': railActiveIndex }}
    >
      {/* Header matching THE SYNCHRONIZE TIMELINE lockup */}
      <header className="timeline-header">
        <span className="timeline-overline">THE</span>
        <div className="timeline-title-lockup">
          <span className="timeline-title-line" aria-hidden="true" />
          <h3 className="timeline-main-title">SYNCHRONIZE</h3>
          <span className="timeline-title-line" aria-hidden="true" />
        </div>
        <span className="timeline-subtitle">TIMELINE</span>
      </header>

      {/* Main Layout: Episode Rows (Left Spine + Card) & Right Step Rail */}
      <div className="timeline-body-grid">
        <div className="timeline-rows-wrap">
          <button
            type="button"
            className={`timeline-overview-btn ${!isOverview ? 'is-visible' : ''}`}
            onClick={() => {
              setSelectedDayId(null)
              setHoveredIdx(0)
            }}
            title="Show all 3 days overview"
            aria-label="Reset to all days overview"
          >
            <OverviewResetIcon />
          </button>

          <span className="timeline-vertical-spine" aria-hidden="true" />

          {SCHEDULE_DAYS.map((day, idx) => {
            const isSelected = selectedDayId === day.id
            const isCollapsed = !isOverview && !isSelected
            const isOverviewHighlighted = isOverview && hoveredIdx === idx
            const isCompleted = isCollapsed && idx < selectedIndex
            const isLocked = isCollapsed && idx > selectedIndex

            return (
              <div
                key={day.id}
                className={`timeline-episode-row ${isSelected ? 'is-selected' : ''} ${
                  isCollapsed ? 'is-collapsed' : ''
                } ${isOverviewHighlighted ? 'is-lit' : ''}`}
                onMouseEnter={() => {
                  if (isOverview) setHoveredIdx(idx)
                }}
              >
                {/* Left Node & Horizontal Connector locked vertically to this card */}
                <div className="timeline-node-cell">
                  <button
                    type="button"
                    className={`timeline-spine-node ${
                      isSelected || isOverviewHighlighted ? 'is-active' : ''
                    }`}
                    onClick={() => handleCardSelect(day.id, idx)}
                    aria-label={`Inspect ${day.dayLabel}: ${day.title}`}
                    aria-pressed={isSelected}
                  >
                    <span className="timeline-node-dot" />
                  </button>
                  <span className="timeline-node-branch" aria-hidden="true" />
                </div>

                {/* Weathered 3D Episode Plaque */}
                <article
                  className={`episode-plaque ${isSelected ? 'is-selected' : ''} ${
                    isCollapsed ? 'is-collapsed' : ''
                  } ${isOverviewHighlighted ? 'is-lit' : ''}`}
                >
                  {/* Right Scene Artwork & Edge Aura span whole card height (including expanded timeline) */}
                  <div className="episode-art-backdrop" aria-hidden="true">
                    <img src={day.artwork} alt="" draggable="false" />
                  </div>
                  <span className="episode-edge-aura" aria-hidden="true" />

                  <button
                    type="button"
                    className="episode-card-trigger"
                    onClick={() => handleCardSelect(day.id, idx)}
                    aria-expanded={isSelected}
                    aria-label={`${day.dayLabel} ${day.title} schedule`}
                  >
                    {/* Top / Header Row */}
                    <div className="episode-main-row">
                      <div className="episode-patch" aria-hidden="true">
                        <span className="episode-patch-grain" />
                        <span className="episode-patch-code">{day.episode}</span>
                      </div>

                      <div className="episode-copy">
                        <span className="episode-day-eyebrow">{day.dayLabel}</span>
                        <h4 className="episode-title">{day.title}</h4>

                        {!isCollapsed && (
                          <div className="episode-meta-row">
                            <span className="episode-meta-item">
                              <CalendarIcon />
                              <span>{day.date}</span>
                            </span>
                            {isSelected && (
                              <span className="episode-meta-sep" aria-hidden="true">
                                |
                              </span>
                            )}
                            <span className="episode-meta-item">
                              <ClockIcon />
                              <span>{day.timeRange}</span>
                            </span>
                            {isSelected && (
                              <>
                                <span className="episode-meta-sep" aria-hidden="true">
                                  |
                                </span>
                                <span className="episode-meta-item">
                                  <MapPinIcon />
                                  <span>{day.venue}</span>
                                </span>
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      {isCollapsed && (
                        <span
                          className={`episode-status-badge ${
                            isCompleted ? 'is-done' : 'is-locked'
                          }`}
                          aria-label={isCompleted ? 'Earlier episode' : 'Upcoming episode'}
                        >
                          {isCompleted ? <CheckStatusIcon /> : isLocked ? <LockStatusIcon /> : null}
                        </span>
                      )}
                    </div>
                  </button>

                  {/* Smooth Accordion Horizontal Sub-Timeline when Selected */}
                  <div className="episode-expand-shell">
                    <div className="episode-expand-inner">
                      {isSelected && (
                        <div className="subtimeline-wrap">
                          <span className="subtimeline-track-line" aria-hidden="true" />
                          <ol className="subtimeline-stops">
                            {day.milestones.map((stop, stopIdx) => (
                              <li
                                key={stop.time + stop.label}
                                className="subtimeline-stop"
                                style={{ '--stop-index': stopIdx }}
                              >
                                <span className="subtimeline-node" aria-hidden="true">
                                  <span className="subtimeline-node-core" />
                                </span>
                                <strong className="subtimeline-time">{stop.time}</strong>
                                <span className="subtimeline-label">{stop.label}</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              </div>
            )
          })}
        </div>

        {/* Right Vertical Rail Controller (^ indicator thumb v) */}
        <nav className="timeline-right-rail" aria-label="Day selector rail">
          <button
            type="button"
            className="rail-step-btn"
            onClick={() => stepDay(-1)}
            aria-label="Select previous day"
            disabled={!isOverview && selectedIndex <= 0}
          >
            <ChevronUpIcon />
          </button>

          <div className="rail-track-bar" aria-hidden="true">
            <span className="rail-track-thumb" />
          </div>

          <button
            type="button"
            className="rail-step-btn"
            onClick={() => stepDay(1)}
            aria-label="Select next day"
            disabled={!isOverview && selectedIndex >= SCHEDULE_DAYS.length - 1}
          >
            <ChevronDownIcon />
          </button>
        </nav>
      </div>

      {/* 3D View CTA below the timeline */}
      <div className="timeline-3d-cta-row">
        <a
          href="/schedule-3d"
          className="timeline-3d-view-btn"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
              return
            }
            e.preventDefault()
            onOpen3dView?.()
          }}
        >
          <span className="chamfer-inner">
            <Cube3dIcon />
            <span>DETAILED VIEW</span>
            <ArrowUpRightIcon className="btn-arrow-icon" />
          </span>
        </a>
      </div>
    </div>
  )
}
