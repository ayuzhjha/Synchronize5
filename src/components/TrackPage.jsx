import './TrackPage.css'

export default function TrackPage({ category, onBack }) {
  const label = (category || 'events').replace(/-/g, ' ').toUpperCase()

  return (
    <section className="track-portal-page" aria-labelledby="track-page-title">
      <div className="track-portal-inner">
        <button type="button" className="track-back-btn" onClick={onBack}>
          <span aria-hidden="true">&larr;</span> Back to Hero
        </button>

        <div className="track-dummy-box">
          <span className="track-kicker">/events/{category}</span>
          <h1 id="track-page-title" className="track-title">
            {label}
          </h1>
          <p className="track-detail">Dummy category page — content coming soon.</p>
        </div>
      </div>
    </section>
  )
}
