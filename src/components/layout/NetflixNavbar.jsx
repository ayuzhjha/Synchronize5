import { BrandMarkX } from '../../sections/hero/HeroIcons'
import './NetflixNavbar.css'

function SearchNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="1.9" />
      <path d="M15.5 15.5L20.5 20.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  )
}

function HomeNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3.5 10.5L12 3.5L20.5 10.5V19.5C20.5 20.05 20.05 20.5 19.5 20.5H14.5V14.5H9.5V20.5H4.5C3.95 20.5 3.5 20.05 3.5 19.5V10.5Z"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function EventsNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="7" width="17" height="13" rx="1.5" stroke="currentColor" strokeWidth="1.85" />
      <path
        d="M3.5 10.5H20.5M6.5 7L9.5 3.5M12.5 7L15.5 3.5"
        stroke="currentColor"
        strokeWidth="1.85"
        strokeLinecap="round"
      />
    </svg>
  )
}

function SignalTvNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="4.5" width="18" height="12.5" rx="1.8" stroke="currentColor" strokeWidth="1.85" />
      <path d="M8.5 20H15.5M12 17V20" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
    </svg>
  )
}

function TimelineNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3.5 16.5L9.5 10.5L13.5 14.5L20.5 7.5"
        stroke="currentColor"
        strokeWidth="1.95"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 7.5H20.5V12.5"
        stroke="currentColor"
        strokeWidth="1.95"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function PlusRegisterIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4.5V19.5M4.5 12H19.5" stroke="currentColor" strokeWidth="1.95" strokeLinecap="round" />
    </svg>
  )
}

function SponsorsNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5L14.7 8.9L20.6 9.8L16.3 14L17.3 19.9L12 17.1L6.7 19.9L7.7 14L3.4 9.8L9.3 8.9L12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function TeamsNavIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8.5" r="2.8" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M3.8 18.5C4.3 15.6 6.3 14 9 14C11.7 14 13.7 15.6 14.2 18.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="16.5" cy="9.5" r="2.2" stroke="currentColor" strokeWidth="1.75" />
      <path
        d="M15 14.2C17.4 14.5 19.3 15.9 20.1 18.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  )
}

const RAIL_ITEMS = [
  { id: 'search', label: 'Tracks', Icon: SearchNavIcon },
  { id: 'home', label: 'Home', Icon: HomeNavIcon },
  { id: 'about', label: 'About', Icon: SignalTvNavIcon },
  { id: 'events', label: 'Events', Icon: EventsNavIcon },
  { id: 'schedule', label: 'Schedule', Icon: TimelineNavIcon },
  { id: 'teams', label: 'Teams', Icon: TeamsNavIcon },
  { id: 'sponsors', label: 'Sponsors', Icon: SponsorsNavIcon },
  { id: 'register', label: 'Register', Icon: PlusRegisterIcon },
]

export default function NetflixNavbar({
  activeId,
  onSelect,
}) {
  return (
    <>
      <aside
        className="netflix-rail"
        aria-label="Primary navigation"
      >
        <button
          type="button"
          className="netflix-rail-brand"
          onClick={() => onSelect('home')}
          aria-label="Synchronize Season 5 Home"
        >
          <BrandMarkX className="netflix-rail-logo" />
          <span className="netflix-rail-brand-text">
            <span className="rail-uni">XIM UNIVERSITY</span>
            <span className="rail-dept">SYNCHRONIZE S5</span>
          </span>
        </button>

        <nav className="netflix-rail-nav" aria-label="Section navigation">
          {RAIL_ITEMS.map(({ id, label, Icon }) => {
            const isActive = activeId === id
            return (
              <button
                key={id}
                type="button"
                className={`netflix-rail-item ${isActive ? 'is-active' : ''}`}
                onClick={() => onSelect(id)}
                title={label}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="netflix-rail-icon-wrap">
                  <Icon />
                  {isActive && <span className="netflix-active-bar" aria-hidden="true" />}
                </span>
                <span className="netflix-rail-label">{label}</span>
              </button>
            )
          })}
        </nav>
      </aside>

      {/* Mobile bottom Netflix-style dock */}
      <nav className="netflix-mobile-dock" aria-label="Mobile navigation">
        {RAIL_ITEMS.filter((item) => item.id !== 'search').map(({ id, label, Icon }) => {
          const isActive = activeId === id
          return (
            <button
              key={id}
              type="button"
              className={`netflix-dock-item ${isActive ? 'is-active' : ''}`}
              onClick={() => onSelect(id)}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="netflix-rail-icon-wrap">
                <Icon />
                {isActive && <span className="netflix-active-bar" aria-hidden="true" />}
              </span>
            </button>
          )
        })}
      </nav>
    </>
  )
}
