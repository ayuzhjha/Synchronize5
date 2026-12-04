import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './GlitchCursor.css'

const INTERACTIVE_SELECTOR = [
  'a[href]',
  'button',
  'summary',
  'select',
  'input',
  'textarea',
  'label[for]',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[tabindex]:not([tabindex="-1"])',
  '.floating-brick',
  '.about-tv-wrap',
  '.event-tile-media',
  '.event-tile-view-all',
  '[data-clickable="true"]',
  '[style*="cursor: pointer"]',
  '[style*="cursor:pointer"]',
].join(', ')

function isInteractiveElement(target) {
  if (!(target instanceof Element)) return false
  const match = target.closest(INTERACTIVE_SELECTOR)
  if (!match) return false
  if (match.hasAttribute('disabled') || match.getAttribute('aria-disabled') === 'true') {
    return false
  }
  return true
}

function getCursorEligibility() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  const hasFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return hasFinePointer && !prefersReducedMotion
}

export default function GlitchCursor() {
  const [isEligible, setIsEligible] = useState(getCursorEligibility)
  const [imageFailed, setImageFailed] = useState(false)

  const cursorRef = useRef(null)
  const pulseRef = useRef(null)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined
    }

    const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)')
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncEligibility = () => {
      setIsEligible(pointerQuery.matches && !motionQuery.matches)
    }

    syncEligibility()
    pointerQuery.addEventListener('change', syncEligibility)
    motionQuery.addEventListener('change', syncEligibility)

    return () => {
      pointerQuery.removeEventListener('change', syncEligibility)
      motionQuery.removeEventListener('change', syncEligibility)
    }
  }, [])

  useEffect(() => {
    const html = document.documentElement
    if (!isEligible || imageFailed) {
      html.classList.remove('has-custom-cursor')
      return undefined
    }

    html.classList.add('has-custom-cursor')

    let glitchTimer = 0
    let streakTimer = 0
    let ambientTimer = 0
    let isDisposed = false
    let wasHovering = false
    let lastX = 0
    let lastY = 0
    let hasMoved = false

    const setCursorAttr = (name, value) => {
      const el = cursorRef.current
      if (el) {
        el.dataset[name] = value
      }
    }

    const triggerGlitch = (durationMs = 200) => {
      const el = cursorRef.current
      if (!el || el.dataset.visible !== 'true') return
      el.dataset.glitch = 'true'
      window.clearTimeout(glitchTimer)
      glitchTimer = window.setTimeout(() => {
        if (cursorRef.current) {
          cursorRef.current.dataset.glitch = 'false'
        }
      }, durationMs)
    }

    const scheduleAmbientGlitch = () => {
      if (isDisposed) return
      const delay = 1800 + Math.random() * 1700
      ambientTimer = window.setTimeout(() => {
        if (!isDisposed && document.visibilityState === 'visible') {
          triggerGlitch(160 + Math.random() * 110)
        }
        scheduleAmbientGlitch()
      }, delay)
    }

    const showAt = (x, y, target) => {
      const el = cursorRef.current
      if (!el) return

      // Hotspot of /cursor.cur is (1, 1)
      el.style.transform = `translate3d(${x - 1}px, ${y - 1}px, 0)`
      el.dataset.visible = 'true'

      if (hasMoved) {
        const dist = Math.hypot(x - lastX, y - lastY)
        if (dist > 24) {
          el.dataset.streak = 'true'
          window.clearTimeout(streakTimer)
          streakTimer = window.setTimeout(() => {
            if (cursorRef.current) {
              cursorRef.current.dataset.streak = 'false'
            }
          }, 120)
        }
        if (dist > 68) {
          triggerGlitch(165)
        }
      }

      hasMoved = true
      lastX = x
      lastY = y

      const hovering = isInteractiveElement(target)
      el.dataset.hover = hovering ? 'true' : 'false'
      if (hovering && !wasHovering) {
        triggerGlitch(170)
      }
      wasHovering = hovering
    }

    const hideCursor = () => {
      hasMoved = false
      wasHovering = false
      setCursorAttr('visible', 'false')
      setCursorAttr('hover', 'false')
      setCursorAttr('pressed', 'false')
      setCursorAttr('streak', 'false')
      setCursorAttr('glitch', 'false')
    }

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') {
        hideCursor()
        return
      }
      showAt(e.clientX, e.clientY, e.target)
    }

    const handlePointerDown = (e) => {
      if (e.pointerType === 'touch') return
      showAt(e.clientX, e.clientY, e.target)
      setCursorAttr('pressed', 'true')
      triggerGlitch(220)

      const pulseEl = pulseRef.current
      if (pulseEl) {
        pulseEl.classList.remove('is-pulsing')
        void pulseEl.offsetWidth
        pulseEl.classList.add('is-pulsing')
      }
    }

    const handlePointerUp = (e) => {
      if (e.pointerType === 'touch') return
      setCursorAttr('pressed', 'false')
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        hideCursor()
      }
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointerdown', handlePointerDown, { passive: true })
    window.addEventListener('pointerup', handlePointerUp, { passive: true })
    window.addEventListener('pointercancel', handlePointerUp, { passive: true })
    document.addEventListener('mouseleave', hideCursor)
    window.addEventListener('blur', hideCursor)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    scheduleAmbientGlitch()

    return () => {
      isDisposed = true
      html.classList.remove('has-custom-cursor')
      window.clearTimeout(glitchTimer)
      window.clearTimeout(streakTimer)
      window.clearTimeout(ambientTimer)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
      document.removeEventListener('mouseleave', hideCursor)
      window.removeEventListener('blur', hideCursor)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [isEligible, imageFailed])

  if (!isEligible || imageFailed || typeof document === 'undefined') {
    return null
  }

  return createPortal(
    <div className="glitch-cursor-layer" aria-hidden="true">
      <div
        ref={cursorRef}
        className="glitch-cursor"
        data-visible="false"
        data-hover="false"
        data-pressed="false"
        data-glitch="false"
        data-streak="false"
      >
        <div className="glitch-cursor-body">
          <span ref={pulseRef} className="glitch-cursor-pulse" />
          <span className="glitch-cursor-aura" />

          <span className="glitch-cursor-bars">
            <span className="gc-bar gc-bar--l1" />
            <span className="gc-bar gc-bar--l2" />
            <span className="gc-bar gc-bar--l3" />
            <span className="gc-bar gc-bar--r1" />
            <span className="gc-bar gc-bar--r2" />
            <span className="gc-bar gc-bar--r3" />
            <span className="gc-bar gc-bar--r4" />
          </span>

          <svg
            className="glitch-cursor-circuit"
            viewBox="0 0 36 24"
            fill="none"
          >
            <polyline
              points="1,4 10,13 33,13"
              stroke="#ff1e27"
              strokeWidth="1.5"
              strokeLinecap="square"
            />
          </svg>

          <img
            src="/cursor.cur"
            alt=""
            className="glitch-cursor-img glitch-cursor-slice is-slice-a"
            draggable={false}
          />
          <img
            src="/cursor.cur"
            alt=""
            className="glitch-cursor-img glitch-cursor-slice is-slice-b"
            draggable={false}
          />
          <img
            src="/cursor.cur"
            alt=""
            className="glitch-cursor-img glitch-cursor-core"
            draggable={false}
            onError={() => setImageFailed(true)}
          />
        </div>
      </div>
    </div>,
    document.body
  )
}
