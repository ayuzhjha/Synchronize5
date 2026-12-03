import { useMemo } from 'react'
import './HeroClockOverlay.css'

const ROMAN_NUMERALS = [
  'XII',
  'I',
  'II',
  'III',
  'IIII',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
]

const CORNER_TRANSFORMS = [
  '',
  'translate(600 0) scale(-1 1)',
  'translate(0 600) scale(1 -1)',
  'translate(600 600) scale(-1 -1)',
]

export default function HeroClockOverlay({
  active,
  showDaysText = false,
  daysRemaining = 12,
}) {
  const minuteTicks = useMemo(() => {
    return Array.from({ length: 60 }, (_, idx) => {
      const deg = idx * 6
      const rad = ((deg - 90) * Math.PI) / 180
      const isHour = idx % 5 === 0
      const rOuter = 247
      const rInner = isHour ? 228 : 237
      return {
        idx,
        isHour,
        x1: (300 + Math.cos(rad) * rInner).toFixed(2),
        y1: (300 + Math.sin(rad) * rInner).toFixed(2),
        x2: (300 + Math.cos(rad) * rOuter).toFixed(2),
        y2: (300 + Math.sin(rad) * rOuter).toFixed(2),
      }
    })
  }, [])

  const numerals = useMemo(() => {
    return ROMAN_NUMERALS.map((label, idx) => {
      const deg = idx * 30
      const rad = ((deg - 90) * Math.PI) / 180
      const radius = 204
      return {
        label,
        idx,
        deg,
        x: (300 + Math.cos(rad) * radius).toFixed(2),
        y: (300 + Math.sin(rad) * radius).toFixed(2),
      }
    })
  }, [])

  const subDialTicks = useMemo(() => {
    return Array.from({ length: 24 }, (_, idx) => {
      const deg = idx * 15
      const rad = ((deg - 90) * Math.PI) / 180
      const isMajor = idx % 2 === 0
      const rOuter = 45
      const rInner = isMajor ? 36 : 40
      return {
        idx,
        isMajor,
        x1: (300 + Math.cos(rad) * rInner).toFixed(2),
        y1: (212 + Math.sin(rad) * rInner).toFixed(2),
        x2: (300 + Math.cos(rad) * rOuter).toFixed(2),
        y2: (212 + Math.sin(rad) * rOuter).toFixed(2),
      }
    })
  }, [])

  const dayLabel = daysRemaining === 1 ? 'DAY' : 'DAYS'

  return (
    <div
      className={`hero-clock-overlay ${active ? 'is-active' : ''} ${showDaysText ? 'has-days-text' : ''}`}
      aria-hidden="true"
    >
      <div className="hero-clock-aura" />

      <svg
        className="hero-clock-svg"
        viewBox="0 0 600 600"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Outer square plate & spandrel filigree scrollwork */}
        <g className="clock-layer clock-layer-frame">
          <rect
            className="clock-draw clock-line-dim"
            x="30"
            y="30"
            width="540"
            height="540"
            rx="4"
            pathLength="100"
          />
          <rect
            className="clock-draw clock-line-soft"
            x="40"
            y="40"
            width="520"
            height="520"
            rx="2"
            pathLength="100"
          />

          {CORNER_TRANSFORMS.map((transform, idx) => (
            <g key={idx} transform={transform || undefined}>
              <path
                className="clock-draw clock-line-soft"
                d="M44 134 C56 96, 94 56, 134 44"
                pathLength="100"
              />
              <path
                className="clock-draw clock-line-dim"
                d="M44 166 C66 138, 86 118, 108 108 C118 86, 138 66, 166 44"
                pathLength="100"
              />
              <path
                className="clock-draw clock-line-soft"
                d="M52 54 C76 58, 92 78, 76 96 C64 108, 48 94, 58 80 C66 69, 80 76, 74 88"
                pathLength="100"
              />
              <path
                className="clock-draw clock-line-soft"
                d="M54 52 C58 76, 78 92, 96 76 C108 64, 94 48, 80 58 C69 66, 76 80, 88 74"
                pathLength="100"
              />
              <path
                className="clock-draw clock-line-dim"
                d="M46 112 C62 110, 74 124, 62 138 M112 46 C110 62, 124 74, 138 62"
                pathLength="100"
              />
            </g>
          ))}
        </g>

        {/* Main concentric dial rings */}
        <g className="clock-layer clock-layer-rings">
          <circle
            className="clock-draw clock-line-bright"
            cx="300"
            cy="300"
            r="260"
            pathLength="100"
          />
          <circle
            className="clock-draw clock-line-bright"
            cx="300"
            cy="300"
            r="248"
            pathLength="100"
          />
          <circle
            className="clock-draw clock-line-soft"
            cx="300"
            cy="300"
            r="226"
            pathLength="100"
          />
          <circle
            className="clock-draw clock-line-bright"
            cx="300"
            cy="300"
            r="176"
            pathLength="100"
          />
          <circle
            className="clock-draw clock-line-dim"
            cx="300"
            cy="300"
            r="167"
            pathLength="100"
          />
          <circle
            className="clock-draw clock-line-dashed clock-orbit-cw"
            cx="300"
            cy="300"
            r="122"
            pathLength="100"
          />
        </g>

        {/* 60 radial minute/hour tick lines */}
        <g className="clock-layer clock-layer-ticks">
          {minuteTicks.map((tick) => (
            <line
              key={tick.idx}
              className={`clock-draw ${tick.isHour ? 'clock-line-bright' : 'clock-line-dim'}`}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
              pathLength="100"
              style={{ transitionDelay: `${140 + tick.idx * 5}ms` }}
            />
          ))}
        </g>

        {/* Roman numeral chapter ring */}
        <g className="clock-layer clock-layer-numerals">
          {numerals.map((item) => (
            <text
              key={item.label}
              x={item.x}
              y={item.y}
              textAnchor="middle"
              dominantBaseline="central"
              transform={`rotate(${item.deg} ${item.x} ${item.y})`}
              className="clock-roman-numeral"
              style={{ transitionDelay: `${210 + item.idx * 26}ms` }}
            >
              {item.label}
            </text>
          ))}
        </g>

        {/* Inner dial architecture: upper sub-dial, winding keyholes, date window */}
        <g className="clock-layer clock-layer-inner">
          {/* Upper seconds sub-dial */}
          <circle
            className="clock-draw clock-line-bright"
            cx="300"
            cy="212"
            r="52"
            pathLength="100"
          />
          <circle
            className="clock-draw clock-line-dim"
            cx="300"
            cy="212"
            r="46"
            pathLength="100"
          />
          {subDialTicks.map((tick) => (
            <line
              key={tick.idx}
              className={`clock-draw ${tick.isMajor ? 'clock-line-soft' : 'clock-line-dim'}`}
              x1={tick.x1}
              y1={tick.y1}
              x2={tick.x2}
              y2={tick.y2}
              pathLength="100"
            />
          ))}
          <g className="clock-subdial-hand-wrap">
            <line
              className="clock-draw clock-line-bright"
              x1="300"
              y1="222"
              x2="300"
              y2="173"
              pathLength="100"
            />
            <circle
              className="clock-draw clock-line-bright"
              cx="300"
              cy="212"
              r="4"
              pathLength="100"
            />
          </g>

          {/* Left & right winding arbor keyholes */}
          <g>
            <circle
              className="clock-draw clock-line-soft"
              cx="232"
              cy="318"
              r="9"
              pathLength="100"
            />
            <circle
              className="clock-draw clock-line-dim"
              cx="232"
              cy="318"
              r="4"
              pathLength="100"
            />
            <circle
              className="clock-draw clock-line-soft"
              cx="368"
              cy="318"
              r="9"
              pathLength="100"
            />
            <circle
              className="clock-draw clock-line-dim"
              cx="368"
              cy="318"
              r="4"
              pathLength="100"
            />
          </g>

          {/* Date aperture above VI */}
          <rect
            className="clock-draw clock-line-bright"
            x="282"
            y="398"
            width="36"
            height="28"
            rx="2"
            pathLength="100"
          />
          <rect
            className="clock-draw clock-line-dim"
            x="286"
            y="402"
            width="28"
            height="20"
            rx="1"
            pathLength="100"
          />

          {/* Subtle crosshair guide lines */}
          <line
            className="clock-draw clock-line-hairline"
            x1="138"
            y1="300"
            x2="462"
            y2="300"
            pathLength="100"
          />
          <line
            className="clock-draw clock-line-hairline"
            x1="300"
            y1="138"
            x2="300"
            y2="462"
            pathLength="100"
          />
        </g>

        {/* Ornate pierced hands + center pivot */}
        <g className="clock-layer clock-layer-hands">
          {/* Hour hand */}
          <g className="clock-hand-hour">
            <path
              className="clock-draw clock-line-hand"
              d="M300 318 L294 300 L297 262 C289 252, 289 236, 300 226 C311 236, 311 252, 303 262 L306 300 Z"
              pathLength="100"
            />
            <path
              className="clock-draw clock-line-soft"
              d="M300 296 L300 232 M296 246 L304 246"
              pathLength="100"
            />
          </g>

          {/* Minute hand */}
          <g className="clock-hand-minute">
            <path
              className="clock-draw clock-line-hand"
              d="M300 328 L296 300 L297.5 186 L293 176 L300 138 L307 176 L302.5 186 L304 300 Z"
              pathLength="100"
            />
            <line
              className="clock-draw clock-line-soft"
              x1="300"
              y1="296"
              x2="300"
              y2="152"
              pathLength="100"
            />
          </g>

          {/* Ticking second needle */}
          <g className="clock-hand-second">
            <line
              className="clock-draw clock-line-accent"
              x1="300"
              y1="342"
              x2="300"
              y2="112"
              pathLength="100"
            />
            <circle
              className="clock-draw clock-line-accent"
              cx="300"
              cy="330"
              r="5"
              pathLength="100"
            />
          </g>

          {/* Center arbor rings */}
          <circle
            className="clock-draw clock-line-hand"
            cx="300"
            cy="300"
            r="12"
            pathLength="100"
          />
          <circle
            className="clock-draw clock-line-accent"
            cx="300"
            cy="300"
            r="5"
            pathLength="100"
          />
        </g>
      </svg>

      <div className="hero-clock-remaining" aria-hidden="true">
        <span className="clock-remaining-rule" />
        <p className="clock-remaining-text">
          {/* {daysRemaining}  */} Bhot Zyada {dayLabel} REMAINING
        </p>
        <span className="clock-remaining-rule" />
      </div>
    </div>
  )
}
