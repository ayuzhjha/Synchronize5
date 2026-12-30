import { useEffect, useRef, useState } from 'react'
import { createSnowEngine } from './snowEngine'
import './HeroSnowfall.css'

function SnowflakeIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2V22M2 12H22M4.9 4.9L19.1 19.1M19.1 4.9L4.9 19.1"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M12 5.2L9.8 3M12 5.2L14.2 3M12 18.8L9.8 21M12 18.8L14.2 21M5.2 12L3 9.8M5.2 12L3 14.2M18.8 12L21 9.8M18.8 12L21 14.2"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  )
}

function BrushIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 20L9.5 14.5M14.5 4.5L19.5 9.5L11.5 17.5L6.5 12.5L14.5 4.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ShovelIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M19.5 4.5L11 13M16.5 3.5L20.5 7.5M9.5 11.5L12.5 14.5L8.2 19.5C6.8 21 4.5 20.8 3.5 19.8C2.5 18.8 2.3 16.5 3.8 15.1L9.5 11.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function GatherIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 17H20M7 17C7 12.5 9.2 9.5 12 9.5C14.8 9.5 17 12.5 17 17M4 8L8 10.5M20 8L16 10.5M12 4V7.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function SnowballIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="7.2" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M8.8 9.6C9.4 8.4 10.6 7.8 12 7.8"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

const TOOL_OPTIONS = [
  {
    id: 'brush',
    label: 'Brush',
    hint: 'Hover to sweep flakes & drag empty space to roll a snowball.',
    Icon: BrushIcon,
  },
  {
    id: 'gather',
    label: 'Gather',
    hint: 'Hold & drag across piles to rake snow into bigger mounds.',
    Icon: GatherIcon,
  },
  {
    id: 'clear',
    label: 'Clear',
    hint: 'Hold & drag to shovel & fling snow off ledges or the ground.',
    Icon: ShovelIcon,
  },
  {
    id: 'snowball',
    label: 'Ball',
    hint: 'Hold & drag to roll a big snowball — release to throw it!',
    Icon: SnowballIcon,
  },
]

const MOBILE_MEDIA_QUERY = '(max-width: 860px), (hover: none), (pointer: coarse)'

function getIsMobile() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia(MOBILE_MEDIA_QUERY).matches
}

export default function HeroSnowfall({ stageRef, active = true }) {
  const canvasRef = useRef(null)
  const hudRef = useRef(null)
  const engineRef = useRef(null)

  const [isMobile, setIsMobile] = useState(getIsMobile)
  const [panelOpen, setPanelOpen] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [accumulation, setAccumulation] = useState(true)
  const [intensity, setIntensity] = useState(1.0)
  const [wind, setWind] = useState(0.15)
  const [tool, setTool] = useState('brush')

  // Hide completely on mobile / touch devices
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined
    }
    const mq = window.matchMedia(MOBILE_MEDIA_QUERY)
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  // Initialize isolated canvas engine bound to the hero stage (desktop only)
  useEffect(() => {
    if (isMobile) return undefined
    const canvas = canvasRef.current
    const stageEl = stageRef?.current
    if (!canvas || !stageEl) return undefined

    const engine = createSnowEngine(canvas, stageEl, {
      enabled: false,
      accumulation: true,
      intensity: 1.0,
      wind: 0.15,
      tool: 'brush',
    })
    engineRef.current = engine

    return () => {
      engine.dispose()
      engineRef.current = null
    }
  }, [isMobile, stageRef])

  // Sync interactive settings live into the physics loop
  useEffect(() => {
    engineRef.current?.updateSettings({
      enabled: enabled && active,
      accumulation,
      intensity,
      wind,
      tool,
    })
  }, [enabled, active, accumulation, intensity, wind, tool])

  // Close drawer when clicking outside
  useEffect(() => {
    if (!panelOpen) return undefined
    const handleOutside = (e) => {
      if (hudRef.current && !hudRef.current.contains(e.target)) {
        setPanelOpen(false)
      }
    }
    window.addEventListener('pointerdown', handleOutside, { passive: true })
    return () => window.removeEventListener('pointerdown', handleOutside)
  }, [panelOpen])

  const activeToolMeta = TOOL_OPTIONS.find((item) => item.id === tool) || TOOL_OPTIONS[0]
  const windLabel =
    Math.abs(wind) < 0.08 ? 'CALM' : `${wind > 0 ? '→' : '←'} ${Math.abs(wind).toFixed(1)}`

  if (isMobile) {
    return null
  }

  return (
    <>
      <canvas ref={canvasRef} className="hero-snow-canvas" aria-hidden="true" />

      <div ref={hudRef} className="hero-snow-hud" role="region" aria-label="Experimental snowfall controls">
        <button
          type="button"
          className={`hero-snow-pill ${enabled ? 'is-active' : ''} ${panelOpen ? 'is-open' : ''}`}
          aria-expanded={panelOpen}
          onClick={() => setPanelOpen((open) => !open)}
          title="Experimental Hero Snowfall controls"
        >
          <SnowflakeIcon className="hero-snow-pill-icon" />
          <span>SNOW</span>
          <span className="hero-snow-pill-dot" aria-hidden="true" />
        </button>

        {panelOpen && (
          <div className="hero-snow-panel">
            <div className="hero-snow-head">
              <div className="hero-snow-title-wrap">
                <span className="hero-snow-badge">Experimental · Hero</span>
                <strong className="hero-snow-title">Wonderfall Snow</strong>
              </div>
              <button
                type="button"
                className={`hero-snow-toggle ${enabled ? 'is-on' : ''}`}
                aria-pressed={enabled}
                onClick={() => setEnabled((v) => !v)}
              >
                {enabled ? 'ON' : 'OFF'}
              </button>
            </div>

            <div>
              <span className="hero-snow-section-label">Interact Mode</span>
              <div className="hero-snow-tools">
                {TOOL_OPTIONS.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={`hero-snow-tool-btn ${tool === id ? 'is-active' : ''}`}
                    aria-pressed={tool === id}
                    onClick={() => setTool(id)}
                  >
                    <Icon />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="hero-snow-slider-row">
              <span className="hero-snow-slider-head">
                <span>Intensity</span>
                <span className="hero-snow-slider-val">{Math.round(intensity * 100)}%</span>
              </span>
              <input
                type="range"
                min="0.25"
                max="2"
                step="0.05"
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="hero-snow-slider"
              />
            </label>

            <label className="hero-snow-slider-row">
              <span className="hero-snow-slider-head">
                <span>Wind</span>
                <span className="hero-snow-slider-val">{windLabel}</span>
              </span>
              <input
                type="range"
                min="-1.5"
                max="1.5"
                step="0.05"
                value={wind}
                onChange={(e) => setWind(Number(e.target.value))}
                className="hero-snow-slider"
              />
            </label>

            <label className="hero-snow-check-row">
              <span>Pile on elements</span>
              <input
                type="checkbox"
                checked={accumulation}
                onChange={(e) => setAccumulation(e.target.checked)}
              />
            </label>

            <div className="hero-snow-actions">
              <button
                type="button"
                className="hero-snow-action-btn"
                onClick={() => engineRef.current?.triggerGust()}
              >
                Shake Gust
              </button>
              <button
                type="button"
                className="hero-snow-action-btn"
                onClick={() => engineRef.current?.clearSnow()}
              >
                Clear Snow
              </button>
            </div>

            <p className="hero-snow-hint">{activeToolMeta.hint}</p>
          </div>
        )}
      </div>
    </>
  )
}
