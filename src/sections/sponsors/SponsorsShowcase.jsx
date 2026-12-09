import { useState } from 'react'
import { SPONSOR_TIERS } from '../../data/sponsorsData'
import { ArrowUpRightIcon } from '../hero/HeroIcons'
import './SponsorsShowcase.css'

export default function SponsorsShowcase() {
  const [showInquiry, setShowInquiry] = useState(false)
  const [inquiryStatus, setInquiryStatus] = useState('')

  return (
    <div className="sponsors-showcase-panel">
      <header className="sponsors-header">
        <span className="sponsors-overline">POWERING</span>
        <div className="sponsors-title-lockup">
          <span className="sponsors-title-line" aria-hidden="true" />
          <h2 id="sponsors-heading" className="sponsors-main-title">
            SYNCHRONIZE
          </h2>
          <span className="sponsors-title-line" aria-hidden="true" />
        </div>
        <span className="sponsors-subtitle">SEASON 5 PARTNERS</span>
      </header>

      <div className="sponsors-tiers-stack">
        {SPONSOR_TIERS.map((tier) => (
          <div key={tier.id} className={`sponsors-tier-group tier-${tier.id}`}>
            <div className="sponsors-tier-head">
              <span className="sponsors-tier-label">{tier.label}</span>
            </div>

            <div className={`sponsors-grid sponsors-grid-${tier.id}`}>
              {tier.items.map((sponsor) => (
                <article
                  key={sponsor.id}
                  className={`sponsor-glass-card sponsor-card-${tier.id}`}
                >
                  <div className="sponsor-img-wrap">
                    <img
                      src={sponsor.img}
                      alt={`${sponsor.name} — Synchronize Season 5 partner at XIM University`}
                      className="sponsor-logo-img"
                      draggable="false"
                    />
                  </div>
                  <h3 className="sponsor-name">{sponsor.name}</h3>
                </article>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="sponsors-cta-strip">
        <div className="sponsors-cta-copy">
          <span className="sponsors-cta-kicker">ALLIANCE CHANNEL // OPEN</span>
          <p className="sponsors-cta-text">
            Want your brand inside Hawkins Sector 05? Partner with Synchronize Season 5 at XIM University.
          </p>
        </div>

        <button
          type="button"
          className="events-btn-primary sponsors-partner-btn"
          onClick={() => {
            setShowInquiry((prev) => !prev)
            setInquiryStatus('')
          }}
        >
          <span className="chamfer-inner">
            <span>{showInquiry ? 'CLOSE FORM' : 'BECOME A SPONSOR'}</span>
            <ArrowUpRightIcon className="btn-arrow-icon" />
          </span>
        </button>
      </div>

      {showInquiry && (
        <form
          className="sponsors-inquiry-panel"
          onSubmit={(e) => {
            e.preventDefault()
            const form = e.currentTarget
            const formData = Object.fromEntries(new FormData(form))
            form.reset()
            setInquiryStatus(
              `Transmission queued for ${formData.company || 'your brand'}. Our SCSE sponsorship desk will reach out shortly.`
            )
          }}
        >
          <div className="sponsors-inquiry-grid">
            <label className="events-field">
              Organization / Brand
              <input name="company" required placeholder="Starcourt Ventures" />
            </label>
            <label className="events-field">
              Contact Email
              <input name="email" type="email" required placeholder="partnerships@brand.com" />
            </label>
            <label className="events-field">
              Preferred Tier
              <select name="tier" defaultValue="Platinum Partner">
                <option>Title Partner</option>
                <option>Platinum Partner</option>
                <option>Gold / Track Partner</option>
                <option>Community / In-Kind</option>
              </select>
            </label>
          </div>

          <div className="sponsors-inquiry-actions">
            <button type="submit" className="events-btn-primary">
              <span className="chamfer-inner">
                <span>SEND PROPOSAL SIGNAL</span>
                <ArrowUpRightIcon className="btn-arrow-icon" />
              </span>
            </button>
            {inquiryStatus && (
              <p className="events-register-status" role="status">
                {inquiryStatus}
              </p>
            )}
          </div>
        </form>
      )}
    </div>
  )
}
