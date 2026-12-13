import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useSiteSettings } from '../../utils/siteSettings'
import './AboutPhotoOrbit.css'

const ORBIT_PHOTOS = [
  {
    id: 'sync4-crew',
    num: '01',
    title: 'SYNCHRONIZE #4',
    subtitle: 'The Archive Crew Frame',
    src: '/images/about/sync4-frame.webp',
    isFramedArchive: true,
  },
  {
    id: 'sync4-stage',
    num: '02',
    title: 'SCSE COLLECTIVE',
    subtitle: 'Auditorium Finale',
    src: '/images/about/orbit-collective.jpg',
  },
  {
    id: 'portal-night',
    num: '03',
    title: 'THE RIFT GATE',
    subtitle: 'Season 5 Awakening',
    src: '/images/backgrounds/hero-bg.webp',
  },
  {
    id: 'upside-campus',
    num: '04',
    title: 'ASHEN QUAD',
    subtitle: 'Beyond the Campus',
    src: '/images/backgrounds/bg-3.webp',
  },
  {
    id: 'hawkins-crew',
    num: '05',
    title: 'SIGNAL BREACH',
    subtitle: 'The Midnight Watch',
    src: '/images/backgrounds/bg-x.webp',
  },
  {
    id: 'rift-monolith',
    num: '06',
    title: 'EMBER HORIZON',
    subtitle: 'Echoes of Season 4',
    src: '/images/events/rock-banner.webp',
  },
]

const EMBERS = Array.from({ length: 14 }, (_, idx) => ({
  id: idx,
  left: `${8 + ((idx * 23) % 84)}%`,
  delay: `${(idx * 0.42).toFixed(2)}s`,
  duration: `${4.2 + (idx % 4) * 1.15}s`,
  size: `${2 + (idx % 3)}px`,
}))

export default function AboutPhotoOrbit({ open, onClose }) {
  const [siteSettings] = useSiteSettings()
  const { liteAnimations, lite3d, liteEffects } = siteSettings
  const isStaticOrbit = !liteAnimations || !lite3d
  const stageRef = useRef(null)
  const cardRefs = useRef([])
  const hoveredCardRef = useRef(-1)
  const pointerRef = useRef({ x: 0, y: 0 })
  const targetAngleOffsetRef = useRef(0)
  const onCloseRef = useRef(onClose)
  const [hoveredCardIdx, setHoveredCardIdx] = useState(-1)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined

    const reduceMotion =
      isStaticOrbit ||
      (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCloseRef.current?.()
      }
    }

    const initialScrollY = window.scrollY
    const handleScroll = () => {
      if (Math.abs(window.scrollY - initialScrollY) > 110) {
        onCloseRef.current?.()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('scroll', handleScroll, { passive: true })

    let rafId = 0
    let orbitAngle = -0.35 // Start with cards 01 & 02 angled right up front like a 3D showcase
    let currentOrbitAngle = orbitAngle
    let lastNow = performance.now()
    const total = ORBIT_PHOTOS.length

    const renderOrbit = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000))
      lastNow = now
      const t = now * 0.001

      const isCardHovered = hoveredCardRef.current >= 0
      if (!reduceMotion) {
        const baseSpeed = isCardHovered ? 0.06 : 0.26
        const steer = pointerRef.current.x * (isCardHovered ? 0.04 : 0.24)
        orbitAngle += (baseSpeed + steer) * dt
      }
      currentOrbitAngle += (orbitAngle + targetAngleOffsetRef.current - currentOrbitAngle) * 0.1

      const vw = window.innerWidth || 1280
      const vh = window.innerHeight || 720
      const isCompact = vw < 860
      const rx = isCompact ? Math.min(vw * 0.36, 175) : Math.min(vw * 0.31, 390)
      const rz = isCompact ? Math.min(vw * 0.28, 135) : Math.min(vw * 0.23, 285)
      const tiltRise = isCompact ? Math.min(vh * 0.08, 52) : Math.min(vh * 0.115, 84)

      for (let i = 0; i < total; i += 1) {
        const el = cardRefs.current[i]
        if (!el) continue

        const baseTheta = (i / total) * Math.PI * 2
        const theta = baseTheta + currentOrbitAngle
        const sinT = Math.sin(theta)
        const cosT = Math.cos(theta)
        const depthNorm = (cosT + 1) * 0.5 // 0 = far back, 1 = closest front

        const x = sinT * rx
        const z = cosT * rz
        const yTilt = -cosT * tiltRise
        const yFloat = reduceMotion ? 0 : Math.sin(t * 1.4 + i * 1.35) * (isCompact ? 7 : 13)
        const y = yTilt + yFloat

        // Rotate along ring curvature + gentle floating roll
        const rotY = -Math.atan2(x, z + rz * 1.55) * (180 / Math.PI) * 1.18 + pointerRef.current.x * 5
        const rotX = 4 - cosT * 3.5 - pointerRef.current.y * 4
        const rotZ = reduceMotion
          ? sinT * -2.2
          : Math.sin(t * 0.92 + i * 1.7) * 2.4 + sinT * -2.5

        const isHovered = hoveredCardRef.current === i
        const scale = 0.62 + 0.44 * depthNorm + (isHovered ? 0.06 : 0)
        const opacity = 0.46 + 0.54 * Math.pow(depthNorm, 0.72)
        const brightness = isHovered ? 1.1 : 0.52 + 0.5 * depthNorm

        el.style.zIndex = String(isHovered ? 150 : Math.round(depthNorm * 100))
        el.style.opacity = opacity.toFixed(3)
        el.style.filter = `brightness(${brightness.toFixed(2)})`
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z.toFixed(
          1
        )}px) rotateY(${rotY.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) rotateZ(${rotZ.toFixed(
          2
        )}deg) scale(${scale.toFixed(3)})`
      }

      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(renderOrbit)
      }
    }

    rafId = window.requestAnimationFrame(renderOrbit)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('scroll', handleScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
      hoveredCardRef.current = -1
      setHoveredCardIdx(-1)
    }
  }, [isStaticOrbit, open])

  if (typeof document === 'undefined') {
    return null
  }

  return createPortal(
    <div
      className={`about-orbit-backdrop ${open ? 'is-open' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Synchronize archive photo showcase"
      aria-hidden={!open}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose?.()
        }
      }}
    >
      {liteEffects && <div className="about-orbit-ambient-glow" aria-hidden="true" />}

      {liteEffects && liteAnimations && (
        <div className="about-orbit-embers" aria-hidden="true">
          {EMBERS.map((ember) => (
            <span
              key={ember.id}
              className="about-orbit-ember"
              style={{
                left: ember.left,
                width: ember.size,
                height: ember.size,
                animationDelay: ember.delay,
                animationDuration: ember.duration,
              }}
            />
          ))}
        </div>
      )}

      <button
        type="button"
        className="about-orbit-close"
        onClick={() => onClose?.()}
        aria-label="Close floating photo view"
      >
        &times;
      </button>

      <div
        ref={stageRef}
        className="about-orbit-stage"
        onPointerMove={(e) => {
          const rect = stageRef.current?.getBoundingClientRect()
          if (!rect || !rect.width || !rect.height) return
          const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
          const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2
          pointerRef.current = {
            x: Math.max(-1, Math.min(1, nx)),
            y: Math.max(-1, Math.min(1, ny)),
          }
        }}
        onPointerLeave={(e) => {
          pointerRef.current = { x: 0, y: 0 }
          hoveredCardRef.current = -1
          setHoveredCardIdx(-1)
          if (e.pointerType !== 'touch') {
            onClose?.()
          }
        }}
      >
        <div className="about-orbit-ring">
          {ORBIT_PHOTOS.map((photo, idx) => (
            <button
              key={photo.id}
              ref={(el) => {
                cardRefs.current[idx] = el
              }}
              type="button"
              className={`about-orbit-card ${hoveredCardIdx === idx ? 'is-card-hovered' : ''}`}
              onPointerEnter={() => {
                hoveredCardRef.current = idx
                setHoveredCardIdx(idx)
              }}
              onPointerLeave={() => {
                if (hoveredCardRef.current === idx) {
                  hoveredCardRef.current = -1
                  setHoveredCardIdx(-1)
                }
              }}
              onClick={(e) => {
                e.stopPropagation()
                targetAngleOffsetRef.current += 0.55
              }}
              aria-label={`${photo.title} — ${photo.subtitle}`}
            >
              <img
                src={photo.src}
                alt={photo.title}
                className={`about-orbit-card-img ${
                  photo.isFramedArchive ? 'is-framed-archive' : ''
                }`}
                draggable="false"
              />
              <span className="about-orbit-card-scrim" aria-hidden="true" />
              <span className="about-orbit-card-num">{photo.num}</span>
              <span className="about-orbit-card-meta">
                <span className="about-orbit-card-title">{photo.title}</span>
                <span className="about-orbit-card-sub">{photo.subtitle}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="about-orbit-reticle" aria-hidden="true">
        <span className="about-orbit-dot-ring">
          <span className="about-orbit-dot-core" />
        </span>
        <span className="about-orbit-hint">MOVE AWAY TO RETURN</span>
      </div>
    </div>,
    document.body
  )
}
