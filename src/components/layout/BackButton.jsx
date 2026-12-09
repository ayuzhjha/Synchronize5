import './BackButton.css'

export default function BackButton({
  onClick,
  label = 'Back',
  withRailOffset = false,
  className = '',
  ariaLabel,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel || label}
      className={`sync-top-back-btn ${withRailOffset ? 'has-rail-offset' : ''} ${className}`.trim()}
    >
      <svg
        className="sync-top-back-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        aria-hidden="true"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 12H5m6-6l-6 6 6 6" />
      </svg>
      <span>{label}</span>
    </button>
  )
}
