import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSiteSettings } from '../../utils/siteSettings'
import './GlitchCursor.css'

const CURSORS = {
  default: { src: '/cursors/cursor.cur', width: 24, height: 26, hx: 1, hy: 1 },
  pointer: { src: '/cursors/pointer.cur', width: 20, height: 27, hx: 7, hy: 1 },
  hand: { src: '/cursors/hand.cur', width: 22, height: 26, hx: 11, hy: 13 },
  grab: { src: '/cursors/grab.cur', width: 21, height: 23, hx: 10, hy: 11 },
}

const GRAB_SELECTOR = '.floating-brick, [data-cursor="grab"]'
const GRABBING_SELECTOR = '.floating-brick.is-dragging, [data-cursor="grabbing"]'

const POINTER_SELECTOR = [
  'a[href]',
  'button',
  'summary',
  'select',
  'input[type="button"]',
  'input[type="submit"]',
  'input[type="reset"]',
  'input[type="checkbox"]',
  'input[type="radio"]',
  'label[for]',
  '[role="button"]',
  '[role="link"]',
  '[role="tab"]',
  '[role="menuitem"]',
  '[tabindex]:not([tabindex="-1"])',
  '.about-tv-wrap',
  '.event-tile-media',
  '.event-tile-view-all',
  '[data-clickable="true"]',
  '[style*="cursor: pointer"]',
  '[style*="cursor:pointer"]',
].join(', ')

function resolveCursorMode(target, isPressed) {
  if (document.querySelector('.floating-brick.is-dragging')) {
    return 'grab'
  }
  if (!(target instanceof Element)) return 'default'

  if (target.closest(GRABBING_SELECTOR)) {
    return 'grab'
  }
  const grabTarget = target.closest(GRAB_SELECTOR)
  if (grabTarget && !grabTarget.hasAttribute('disabled')) {
    return isPressed ? 'grab' : 'hand'
  }

  const pointerTarget = target.closest(POINTER_SELECTOR)
  if (
    pointerTarget &&
    !pointerTarget.hasAttribute('disabled') &&
    pointerTarget.getAttribute('aria-disabled') !== 'true'
  ) {
    return 'pointer'
  }

  return 'default'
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
  const [siteSettings] = useSiteSettings()
  const isCustomCursorEnabled = siteSettings.customCursor
  const [isEligible, setIsEligible] = useState(getCursorEligibility)
  const [imageFailed, setImageFailed] = useState(false)

  const cursorRef = useRef(null)
  const pulseRef = useRef(null)
  const coreImgRef = useRef(null)
  const sliceAImgRef = useRef(null)
  const sliceBImgRef = useRef(null)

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
    html.classList.toggle('no-custom-cursor', !isCustomCursorEnabled)
    if (!isCustomCursorEnabled || !isEligible || imageFailed) {
      html.classList.remove('has-custom-cursor')
      return undefined
    }

    html.classList.add('has-custom-cursor')

    // Preload all cursor variants so switching between arrow/pointer/hand/grab is instant.
    const preloaded = Object.values(CURSORS).map((spec) => {
      const img = new Image()
      img.src = spec.src
      return img
    })

    let glitchTimer = 0
    let streakTimer = 0
    let ambientTimer = 0
    let isDisposed = false
    let currentMode = 'default'
    let isPressed = false
    let lastTarget = null
    let lastX = 0
    let lastY = 0
    let hasMoved = false

    const setCursorAttr = (name, value) => {
      const el = cursorRef.current
      if (el) {
        el.dataset[name] = value
      }
    }

    const applyCursorMode = (nextMode, shouldGlitchOnChange = true) => {
      const el = cursorRef.current
      if (!el || nextMode === currentMode) return

      const spec = CURSORS[nextMode] || CURSORS.default
      currentMode = nextMode
      el.dataset.mode = nextMode
      el.dataset.hover = nextMode === 'pointer' ? 'true' : 'false'
      el.style.setProperty('--gc-w', `${spec.width}px`)
      el.style.setProperty('--gc-h', `${spec.height}px`)
      el.style.setProperty('--gc-hx', `${spec.hx}px`)
      el.style.setProperty('--gc-hy', `${spec.hy}px`)

      if (coreImgRef.current) coreImgRef.current.src = spec.src
      if (sliceAImgRef.current) sliceAImgRef.current.src = spec.src
      if (sliceBImgRef.current) sliceBImgRef.current.src = spec.src

      if (shouldGlitchOnChange) {
        triggerGlitch(165)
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

      el.style.transform = `translate3d(${x}px, ${y}px, 0)`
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
      lastTarget = target

      const nextMode = resolveCursorMode(target, isPressed)
      applyCursorMode(nextMode, true)
    }

    const hideCursor = () => {
      hasMoved = false
      isPressed = false
      lastTarget = null
      applyCursorMode('default', false)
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
      isPressed = true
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
      isPressed = false
      setCursorAttr('pressed', 'false')
      const underPointer =
        typeof document.elementFromPoint === 'function'
          ? document.elementFromPoint(e.clientX, e.clientY)
          : lastTarget
      applyCursorMode(resolveCursorMode(underPointer || e.target, false), false)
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
      preloaded.length = 0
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
  }, [isCustomCursorEnabled, isEligible, imageFailed])

  if (!isCustomCursorEnabled || !isEligible || imageFailed || typeof document === 'undefined') {
    return null
  }

  return createPortal(
    <div className="glitch-cursor-layer" aria-hidden="true">
      <div
        ref={cursorRef}
        className="glitch-cursor"
        data-mode="default"
        data-visible="false"
        data-hover="false"
        data-pressed="false"
        data-glitch="false"
        data-streak="false"
      >
        <span ref={pulseRef} className="glitch-cursor-pulse" />
        <div className="glitch-cursor-body">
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
            ref={sliceAImgRef}
            src="/cursors/cursor.cur"
            alt=""
            className="glitch-cursor-img glitch-cursor-slice is-slice-a"
            draggable={false}
          />
          <img
            ref={sliceBImgRef}
            src="/cursors/cursor.cur"
            alt=""
            className="glitch-cursor-img glitch-cursor-slice is-slice-b"
            draggable={false}
          />
          <img
            ref={coreImgRef}
            src="/cursors/cursor.cur"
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
