import './SectionStepper.css'

export default function SectionStepper({ items, activeId, onSelect }) {
  return (
    <nav className="section-stepper" aria-label="Section progress counter">
      {items.map((item) => {
        const isActive = activeId === item.id
        return (
          <button
            key={item.id}
            type="button"
            className={`section-step-btn ${isActive ? 'is-active' : ''}`}
            onClick={() => onSelect(item)}
            title={item.label}
            aria-label={`Jump to ${item.label}`}
            aria-current={isActive ? 'location' : undefined}
          >
            {item.num}
          </button>
        )
      })}
    </nav>
  )
}
