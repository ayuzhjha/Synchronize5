export function BrandMarkX({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5 6H14.5L20 14.8L25.5 6H35L24.5 20L35.5 34H26L20 24.8L14 34H4.5L15.5 20L5 6Z"
        fill="url(#brandXGrad)"
        stroke="#ff5c44"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 7.5L19.5 21.5M31.5 7.5L20.5 21.5"
        stroke="#ffd5ce"
        strokeWidth="0.9"
        strokeOpacity="0.65"
      />
      <defs>
        <linearGradient id="brandXGrad" x1="4" y1="6" x2="36" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff4526" />
          <stop offset="55%" stopColor="#d81b09" />
          <stop offset="100%" stopColor="#7a0a04" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function CodeBrickIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect
        x="10"
        y="12"
        width="44"
        height="40"
        rx="6"
        fill="currentColor"
        fillOpacity="0.1"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeOpacity="0.55"
      />
      <path
        d="M23 24L15 32L23 40"
        stroke="currentColor"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M41 24L49 32L41 40"
        stroke="currentColor"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M35.5 21L28.5 43"
        stroke="#fff0ec"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="17" cy="18" r="1.6" fill="#fff0ec" />
      <circle cx="22.5" cy="18" r="1.6" fill="currentColor" />
    </svg>
  )
}

export function RobotArmBrickIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path
        d="M14 50H46M19 50V44H37V50"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M28 44L19 29L34 16L45 21"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="19" cy="29" r="4.6" fill="#1a0406" stroke="#fff0ec" strokeWidth="2.6" />
      <circle cx="34" cy="16" r="4.6" fill="#1a0406" stroke="#fff0ec" strokeWidth="2.6" />
      <path
        d="M45 21L52 16M45 21L52 27"
        stroke="#fff0ec"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="28" cy="44" r="2.2" fill="#fff0ec" />
    </svg>
  )
}

export function GamepadBrickIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path
        d="M18.5 21H45.5C51 21 55 26.8 55.6 34.8L56.2 41.8C56.5 46 52.2 48.6 48.6 46.2L41.8 41.2H22.2L15.4 46.2C11.8 48.6 7.5 46 7.8 41.8L8.4 34.8C9 26.8 13 21 18.5 21Z"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M20 27.5V35.5M16 31.5H24"
        stroke="#fff0ec"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="43.5" cy="28" r="2.1" fill="#fff0ec" />
      <circle cx="48" cy="32.2" r="2.1" fill="currentColor" />
      <circle cx="39" cy="32.2" r="2.1" fill="currentColor" />
      <circle cx="43.5" cy="36.4" r="2.1" fill="#fff0ec" />
      <path d="M29 21L32 14L35 21" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CulturalBrickIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle
        cx="21.5"
        cy="44.5"
        r="6.5"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="3.2"
      />
      <circle
        cx="42.5"
        cy="40.5"
        r="6.5"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="3.2"
      />
      <path
        d="M28 44.5V18L49 13.5V40.5"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M28 24.5L49 20"
        stroke="#fff0ec"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M14 14L15.6 18.4L20 20L15.6 21.6L14 26L12.4 21.6L8 20L12.4 18.4L14 14Z"
        fill="#fff0ec"
      />
    </svg>
  )
}

export function SportsBrickIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path
        d="M20 14H44V26C44 33.2 38.6 38.8 32 38.8C25.4 38.8 20 33.2 20 26V14Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M20 18H12.5C12.5 25.5 15.2 29.5 20 30M44 18H51.5C51.5 25.5 48.8 29.5 44 30"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 39V48M22 49.5H42"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
      <path
        d="M32 19.5L33.8 23.2L37.8 23.8L34.9 26.6L35.6 30.6L32 28.7L28.4 30.6L29.1 26.6L26.2 23.8L30.2 23.2L32 19.5Z"
        fill="#fff0ec"
      />
    </svg>
  )
}

export function NonTechnicalBrickIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <polygon
        points="32,9 51,20 51,44 32,55 13,44 13,20"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="3.1"
        strokeLinejoin="round"
      />
      <path
        d="M32 9V32M32 32L51 20M32 32L13 20M32 32V55"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeOpacity="0.8"
      />
      <path
        d="M32 21L34.7 28.3L42 31L34.7 33.7L32 41L29.3 33.7L22 31L29.3 28.3L32 21Z"
        fill="#fff0ec"
      />
    </svg>
  )
}

export function CyberBrickIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path
        d="M32 10L14 17.5V31.5C14 43.2 21.8 51.6 32 54.8C42.2 51.6 50 43.2 50 31.5V17.5L32 10Z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M24.5 32.5L29.8 37.8L40 26.8"
        stroke="#fff0ec"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="18" r="1.8" fill="#fff0ec" />
    </svg>
  )
}

export function MediaDesignBrickIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect
        x="11"
        y="24"
        width="42"
        height="27"
        rx="4"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="3.2"
      />
      <path
        d="M11 24L14.5 13.5C15.1 11.8 16.9 10.9 18.6 11.4L49.5 18.6C51.2 19 52.3 20.6 52.3 22.3V24"
        stroke="currentColor"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M22.5 12.6L27 24M35 15.4L39.5 24"
        stroke="#fff0ec"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M28 32.5L39 38L28 43.5V32.5Z"
        fill="#fff0ec"
      />
    </svg>
  )
}

export function InnovationBrickIcon() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path
        d="M25.5 46H38.5M27.5 52.5H36.5M32 11.5C23.5 11.5 17 18.1 17 26.2C17 31.3 19.6 35.6 23.4 38.4C24.7 39.4 25.5 40.9 25.5 42.5V43.5H38.5V42.5C38.5 40.9 39.3 39.4 40.6 38.4C44.4 35.6 47 31.3 47 26.2C47 18.1 40.5 11.5 32 11.5Z"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 20L34.3 25.7L40 28L34.3 30.3L32 36L29.7 30.3L24 28L29.7 25.7L32 20Z"
        fill="#fff0ec"
      />
    </svg>
  )
}

export function ArrowUpRightIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M4.5 11.5L11.5 4.5M11.5 4.5H5.5M11.5 4.5V10.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function DoubleChevronIcon({ className = '' }) {
  return (
    <svg className={className} viewBox="0 0 28 24" fill="none" aria-hidden="true">
      <path
        d="M5 4L14 12.5L23 4"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 12.5L14 21L23 12.5"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function PlayTrackIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M6 4.2L15.8 10L6 15.8V4.2Z" fill="currentColor" />
    </svg>
  )
}

export function PauseTrackIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="5.2" y="4.2" width="3.4" height="11.6" rx="0.8" fill="currentColor" />
      <rect x="11.4" y="4.2" width="3.4" height="11.6" rx="0.8" fill="currentColor" />
    </svg>
  )
}

export function PrevTrackIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <rect x="3.5" y="4.8" width="2" height="10.4" rx="0.7" fill="currentColor" />
      <path d="M15.8 4.8L7.2 10L15.8 15.2V4.8Z" fill="currentColor" />
    </svg>
  )
}

export function NextTrackIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M4.2 4.8L12.8 10L4.2 15.2V4.8Z" fill="currentColor" />
      <rect x="14.5" y="4.8" width="2" height="10.4" rx="0.7" fill="currentColor" />
    </svg>
  )
}

export function VolumeOnIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M3.5 8.2H6.8L11.2 4.6V15.4L6.8 11.8H3.5V8.2Z"
        fill="currentColor"
      />
      <path
        d="M13.6 7.3C14.7 8.4 14.7 11.6 13.6 12.7M15.8 5.2C17.8 7.5 17.8 12.5 15.8 14.8"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function VolumeMuteIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M3.5 8.2H6.8L11.2 4.6V15.4L6.8 11.8H3.5V8.2Z"
        fill="currentColor"
      />
      <path
        d="M13.6 7.6L17.4 12.4M17.4 7.6L13.6 12.4"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}
