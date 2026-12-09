import { lazy, Suspense, useState } from 'react'
import BackButton from '../components/layout/BackButton'
import './CampusAmbassadorPage.css'

const SiteFooter = lazy(() => import('../components/layout/SiteFooter'))

export default function CampusAmbassadorPage({ onBack, onFooterNavigate }) {
  const [applicationStatus, setApplicationStatus] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  return (
    <>
      <BackButton label="Back to transmission" onClick={onBack} />
      <section className="application-page" aria-labelledby="application-title">
        <header className="application-heading">
          <div className="netflix-title-wrap" aria-label="XIM UNIVERSITY">
            <span className="netflix-char">XIM</span>
            <span className="netflix-space" />
            <span className="netflix-char">UNIVERSITY</span>
          </div>
          <p className="fest-subtitle">A SCSE ORIGINAL TECH FEST</p>
          <div className="application-kicker">Join the Hawkins crew</div>
          <h1 id="application-title" className="application-title">Campus Ambassador</h1>
          <p className="application-intro">
            Send us your details and help bring Synchronize to your campus.
          </p>
        </header>

        <form
          className="application-form"
          onSubmit={async (event) => {
            event.preventDefault()
            const form = event.currentTarget
            setIsSubmitting(true)
            setApplicationStatus('Sending your application...')

            const application = Object.fromEntries(new FormData(form))

            try {
              const response = await fetch('/api/registrations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(application),
              })
              const result = await response.json().catch(() => ({}))

              if (!response.ok) {
                throw new Error(result.error || 'Unable to submit your application.')
              }

              form.reset()
              setApplicationStatus('Your application has been received. Welcome to the crew.')
            } catch (error) {
              setApplicationStatus(
                error instanceof Error
                  ? error.message
                  : 'Unable to submit your application. Please try again.'
              )
            } finally {
              setIsSubmitting(false)
            }
          }}
        >
          <div className="form-grid">
            <label className="form-field">
              Full name <span aria-hidden="true">*</span>
              <input name="name" autoComplete="name" required />
            </label>
            <label className="form-field">
              Email address <span aria-hidden="true">*</span>
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <label className="form-field">
              Phone number <span aria-hidden="true">*</span>
              <input name="phone" type="tel" autoComplete="tel" required />
            </label>
            <label className="form-field">
              College / university <span aria-hidden="true">*</span>
              <input name="college" autoComplete="organization" required />
            </label>
            <label className="form-field">
              Course / degree <span aria-hidden="true">*</span>
              <input name="course" required />
            </label>
            <label className="form-field">
              Current year of study <span aria-hidden="true">*</span>
              <select name="studyYear" defaultValue="" required>
                <option value="" disabled>Select your year</option>
                <option>1st year</option>
                <option>2nd year</option>
                <option>3rd year</option>
                <option>4th year</option>
                <option>Postgraduate</option>
                <option>Other</option>
              </select>
            </label>
            <label className="form-field">
              City / state <span aria-hidden="true">*</span>
              <input name="location" autoComplete="address-level2" required />
            </label>
            <label className="form-field">
              Instagram or other social profile
              <input name="socialProfile" type="url" placeholder="https://" />
            </label>
            <label className="form-field form-field-wide">
              Have you organized or promoted events before?
              <textarea name="experience" rows="3" placeholder="Tell us a little about it (optional)" />
            </label>
            <label className="form-field form-field-wide">
              Why do you want to be a Synchronize Campus Ambassador? <span aria-hidden="true">*</span>
              <textarea name="motivation" rows="4" required />
            </label>
          </div>

          <p className="form-note">
            Fields marked <span aria-hidden="true">*</span> are required. Your application is
            stored for review by the Synchronize organizers.
          </p>
          <button type="submit" className="apply-button form-submit">
            {isSubmitting ? 'Transmitting...' : 'Submit application'}
          </button>
          <p className="form-status" aria-live="polite">{applicationStatus}</p>
        </form>
      </section>
      <Suspense fallback={null}>
        <SiteFooter hasLeftRail={false} onNavigate={onFooterNavigate} />
      </Suspense>
    </>
  )
}
