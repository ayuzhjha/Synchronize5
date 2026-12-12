import { useEffect, useRef, useState } from 'react'
import { isLowEndDevice } from '../../utils/devicePerf'
import { useSiteSettings } from '../../utils/siteSettings'
import './SectionsBackdrop.css'

export default function SectionsBackdrop({ boundsRef }) {
  const [siteSettings] = useSiteSettings()
  const { liteAnimations, liteEffects } = siteSettings
  const revealEnabled = liteAnimations && liteEffects
  const backdropRef = useRef(null)
  const visibleRef = useRef(false)
  const [isCursorActive, setIsCursorActive] = useState(false)

  useEffect(() => {
    const backdrop = backdropRef.current
    if (!backdrop || !revealEnabled || isLowEndDevice()) {
      visibleRef.current = false
      return undefined
    }

    let rafId = 0
    let clientX = -9999
    let clientY = -9999
    let currentX = -9999
    let currentY = -9999

    const isInsideSections = () => {
      if (clientX < -1000 || clientY < -1000) return false
      const bounds = boundsRef?.current?.getBoundingClientRect()
      if (!bounds) return true
      return (
        clientX >= bounds.left &&
        clientX <= bounds.right &&
        clientY >= bounds.top &&
        clientY <= bounds.bottom
      )
    }

    const syncVisibility = () => {
      const inside = isInsideSections()
      if (!inside) {
        if (visibleRef.current) {
          visibleRef.current = false
          setIsCursorActive(false)
        }
        return false
      }

      if (!visibleRef.current) {
        visibleRef.current = true
        currentX = clientX
        currentY = clientY
        backdrop.style.setProperty('--mouse-x', `${currentX.toFixed(1)}px`)
        backdrop.style.setProperty('--mouse-y', `${currentY.toFixed(1)}px`)
        setIsCursorActive(true)
      }
      return true
    }

    const tick = () => {
      if (visibleRef.current) {
        currentX += (clientX - currentX) * 0.28
        currentY += (clientY - currentY) * 0.28
        backdrop.style.setProperty('--mouse-x', `${currentX.toFixed(1)}px`)
        backdrop.style.setProperty('--mouse-y', `${currentY.toFixed(1)}px`)
      }

      if (
        visibleRef.current &&
        (Math.abs(clientX - currentX) > 0.35 || Math.abs(clientY - currentY) > 0.35)
      ) {
        rafId = window.requestAnimationFrame(tick)
      } else {
        rafId = 0
      }
    }

    const handlePointerMove = (e) => {
      if (e.pointerType === 'touch') return
      clientX = e.clientX
      clientY = e.clientY
      if (syncVisibility() && !rafId) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const handleScroll = () => {
      if (syncVisibility() && !rafId) {
        rafId = window.requestAnimationFrame(tick)
      }
    }

    const handleLeave = () => {
      clientX = -9999
      clientY = -9999
      visibleRef.current = false
      setIsCursorActive(false)
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('scroll', handleScroll, { passive: true })
    document.addEventListener('mouseleave', handleLeave)
    window.addEventListener('blur', handleLeave)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('scroll', handleScroll)
      document.removeEventListener('mouseleave', handleLeave)
      window.removeEventListener('blur', handleLeave)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [boundsRef, revealEnabled])

  return (
    <div ref={backdropRef} className="sections-fixed-backdrop" aria-hidden="true">
      <div className="sections-bg-layer sections-bg-base" />
      {liteEffects && <div className="sections-bg-vignette" />}
      {revealEnabled && (
        <div
          className={`sections-bg-layer sections-bg-reveal ${isCursorActive ? 'is-visible' : ''}`}
        />
      )}
    </div>
  )
}
