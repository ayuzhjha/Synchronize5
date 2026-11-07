import { useEffect, useRef, useState } from 'react'
import './MainPage.css'

const XIM_LETTERS = [
  { char: 'X', scale: 1.0 },
  { char: 'I', scale: 0.943 },
  { char: 'M', scale: 0.896 },
]

const UNIVERSITY_LETTERS = [
  { char: 'U', scale: 0.83 },
  { char: 'N', scale: 0.811 },
  { char: 'I', scale: 0.801 },
  { char: 'V', scale: 0.801 },
  { char: 'E', scale: 0.811 },
  { char: 'R', scale: 0.83 },
  { char: 'S', scale: 0.858 },
  { char: 'I', scale: 0.896 },
  { char: 'T', scale: 0.943 },
  { char: 'Y', scale: 1.0 },
]

export default function MainPage() {
  const containerRef = useRef(null)
  const [isHovered, setIsHovered] = useState(false)
  const visibleRef = useRef(false)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    let rafId = null
    let targetX = -9999
    let targetY = -9999
    let currentX = -9999
    let currentY = -9999

    const tick = () => {
      if (visibleRef.current) {
        currentX += (targetX - currentX) * 0.35
        currentY += (targetY - currentY) * 0.35

        container.style.setProperty('--mouse-x', `${currentX.toFixed(1)}px`)
        container.style.setProperty('--mouse-y', `${currentY.toFixed(1)}px`)
      }
      rafId = requestAnimationFrame(tick)
    }

    const handlePointerMove = (e) => {
      targetX = e.clientX
      targetY = e.clientY

      if (!visibleRef.current) {
        visibleRef.current = true
        currentX = targetX
        currentY = targetY
        container.style.setProperty('--mouse-x', `${currentX}px`)
        container.style.setProperty('--mouse-y', `${currentY}px`)
        setIsHovered(true)
      }
    }

    const handlePointerLeave = () => {
      visibleRef.current = false
      setIsHovered(false)
    }

    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    document.addEventListener('mouseleave', handlePointerLeave)
    window.addEventListener('blur', handlePointerLeave)

    rafId = requestAnimationFrame(tick)

    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('mouseleave', handlePointerLeave)
      window.removeEventListener('blur', handlePointerLeave)
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [])

  return (
    <main ref={containerRef} className="main-page">
      {/* Base background */}
      <div className="bg-layer bg-base" />

      {/* Hover reveal background (bgx.png) */}
      <div className={`bg-layer bg-reveal ${isHovered ? 'is-visible' : ''}`} />

      <div className="poster-container">
        {/* XIM UNIVERSITY - Netflix style: straight top, arched bottom */}
        <div className="netflix-title-wrap" aria-label="XIM UNIVERSITY">
          <div className="netflix-word">
            {XIM_LETTERS.map(({ char, scale }, idx) => (
              <span
                key={idx}
                className="netflix-char"
                style={{ transform: `scaleY(${scale})` }}
              >
                {char}
              </span>
            ))}
          </div>
          <span className="netflix-space" />
          <div className="netflix-word">
            {UNIVERSITY_LETTERS.map(({ char, scale }, idx) => (
              <span
                key={idx}
                className="netflix-char"
                style={{ transform: `scaleY(${scale})` }}
              >
                {char}
              </span>
            ))}
          </div>
        </div>

        {/* Subtitle */}
        <div className="fest-subtitle">
          A SCSE ORIGINAL FEST
        </div>

        {/* SYNCHRONIZE - ITC Benguiat Condensed Bold with Style-STHollow effect */}
        <div className="title-wrapper">
          <div className="st-bar st-bar-top" />
          <h1 className="st-title">
            <span className="tall-letter">S</span>
            <span className="mid-letters">YNCHRONIZ</span>
            <span className="tall-letter">E</span>
          </h1>
          <div className="st-bar st-bar-bottom" />
        </div>

        {/* Season 5 */}
        <div className="season-text">
          Season 5
        </div>
        <div className="coming-text">
          COMING SOON
        </div>
        <div className="construction-text">
          WEBSITE UNDER CONSTRUCTION
        </div>

      </div>
    </main>
  )
}
