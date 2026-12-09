import { memo, useEffect, useRef } from 'react'
import { isLowEndDevice } from '../../utils/devicePerf'

function createSpores(width, height, count) {
  return Array.from({ length: count }, (_, idx) => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: (Math.random() - 0.5) * 0.25,
    vy: -0.15 - Math.random() * 0.35,
    size: 1 + Math.random() * 2.1,
    alpha: 0.14 + Math.random() * 0.38,
    phase: idx * 0.7,
    heat: 0,
  }))
}

const LoaderCanvas = memo(function LoaderCanvas({
  pointerRef,
  pulseQueueRef,
  isRingHoveredRef,
  isReadyRef,
}) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined

    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const reduceMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const lowEnd = isLowEndDevice()
    const maxDpr = lowEnd ? 1.2 : 2

    let width = window.innerWidth || 1280
    let height = window.innerHeight || 720
    let dpr = Math.min(window.devicePixelRatio || 1, maxDpr)

    const resize = () => {
      width = window.innerWidth || 1280
      height = window.innerHeight || 720
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()
    window.addEventListener('resize', resize)

    const sporeCount = reduceMotion ? 20 : lowEnd ? 28 : width < 640 ? 48 : 82
    const spores = createSpores(width, height, sporeCount)
    const waves = []
    const embers = []

    let lastPx = -9999
    let lastPy = -9999
    let rafId = 0

    const spawnBurst = (bx, by, count = 16) => {
      waves.push({
        x: bx,
        y: by,
        radius: 6,
        maxRadius: Math.max(width, height) * 0.34,
        alpha: 0.72,
      })

      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4
        const speed = 1.6 + Math.random() * 3.8
        embers.push({
          x: bx,
          y: by,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.018 + Math.random() * 0.02,
          size: 1.4 + Math.random() * 2.2,
        })
      }

      for (const sp of spores) {
        const dx = sp.x - bx
        const dy = sp.y - by
        const dist = Math.hypot(dx, dy)
        if (dist > 1 && dist < 240) {
          const push = (1 - dist / 240) * 3.4
          sp.vx += (dx / dist) * push
          sp.vy += (dy / dist) * push
          sp.heat = Math.min(1, sp.heat + (1 - dist / 240) * 0.9)
        }
      }
    }

    const tick = (nowMs) => {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(tick)
        return
      }
      ctx.clearRect(0, 0, width, height)

      // Drain click/tap shockwave queue
      while (pulseQueueRef.current.length > 0) {
        const pulse = pulseQueueRef.current.shift()
        if (pulse) {
          spawnBurst(pulse.x, pulse.y, reduceMotion ? 6 : 18)
        }
      }

      const pointer = pointerRef.current
      const hasPointer = pointer.active && pointer.x > -1000 && pointer.y > -1000
      const centerX = width * 0.5
      const centerY = height * 0.44
      const ringHovered = isRingHoveredRef.current
      const isReady = isReadyRef.current

      // Spawn subtle trail embers when pointer moves quickly
      if (hasPointer && !reduceMotion) {
        const moveDist = Math.hypot(pointer.x - lastPx, pointer.y - lastPy)
        if (lastPx > -1000 && moveDist > 16 && embers.length < 90) {
          embers.push({
            x: pointer.x + (Math.random() - 0.5) * 8,
            y: pointer.y + (Math.random() - 0.5) * 8,
            vx: (Math.random() - 0.5) * 0.7,
            vy: -0.3 - Math.random() * 0.8,
            life: 0.75,
            decay: 0.024,
            size: 1.2 + Math.random() * 1.5,
          })
        }
        lastPx = pointer.x
        lastPy = pointer.y
      }

      // Soft crimson cursor spotlight in the void
      if (hasPointer) {
        const spot = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          ringHovered ? 210 : 170
        )
        spot.addColorStop(0, ringHovered ? 'rgba(229, 9, 20, 0.14)' : 'rgba(229, 9, 20, 0.09)')
        spot.addColorStop(0.55, 'rgba(180, 10, 20, 0.03)')
        spot.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = spot
        ctx.fillRect(0, 0, width, height)
      }

      // Update & draw spores + proximity crimson tethers
      const t = nowMs * 0.001
      for (const sp of spores) {
        if (!reduceMotion) {
          sp.vx += Math.sin(t * 0.9 + sp.phase) * 0.004
          sp.vy += Math.cos(t * 0.7 + sp.phase) * 0.002 - 0.002
        }

        if (hasPointer) {
          const dx = pointer.x - sp.x
          const dy = pointer.y - sp.y
          const dist = Math.hypot(dx, dy)
          if (dist < 175 && dist > 10) {
            const pull = (1 - dist / 175) * 0.065
            // Gentle orbital swirl + attraction around cursor
            sp.vx += (dx / dist) * pull - (dy / dist) * pull * 0.55
            sp.vy += (dy / dist) * pull + (dx / dist) * pull * 0.55
            sp.heat = Math.min(1, sp.heat + (1 - dist / 175) * 0.14)
          }
        }

        if (ringHovered || isReady) {
          const cx = centerX - sp.x
          const cy = centerY - sp.y
          const cDist = Math.hypot(cx, cy)
          if (cDist > 52 && cDist < 240) {
            const orbit = (1 - cDist / 240) * (ringHovered ? 0.075 : 0.03)
            sp.vx += (cx / cDist) * orbit * 0.5 - (cy / cDist) * orbit
            sp.vy += (cy / cDist) * orbit * 0.5 + (cx / cDist) * orbit
            sp.heat = Math.min(1, sp.heat + 0.04)
          }
        }

        sp.vx *= 0.965
        sp.vy *= 0.965
        sp.heat *= 0.95

        sp.x += sp.vx
        sp.y += sp.vy

        if (sp.y < -12) {
          sp.y = height + 12
          sp.x = Math.random() * width
        } else if (sp.y > height + 12) {
          sp.y = -12
        }
        if (sp.x < -12) sp.x = width + 12
        else if (sp.x > width + 12) sp.x = -12

        const hot = sp.heat
        const r = Math.round(145 + hot * 110)
        const g = Math.round(148 - hot * 112)
        const b = Math.round(162 - hot * 124)
        const alpha = Math.min(0.9, sp.alpha + hot * 0.52)

        if (hasPointer && hot > 0.35) {
          const dist = Math.hypot(pointer.x - sp.x, pointer.y - sp.y)
          if (dist < 105) {
            ctx.beginPath()
            ctx.moveTo(sp.x, sp.y)
            ctx.lineTo(pointer.x, pointer.y)
            ctx.strokeStyle = `rgba(255, 36, 48, ${(1 - dist / 105) * 0.18 * hot})`
            ctx.lineWidth = 0.8
            ctx.stroke()
          }
        }

        ctx.beginPath()
        ctx.arc(sp.x, sp.y, sp.size + hot * 1.1, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`
        ctx.fill()
      }

      // Draw expanding crimson click shockwaves
      for (let i = waves.length - 1; i >= 0; i -= 1) {
        const w = waves[i]
        w.radius += 6.2
        w.alpha *= 0.945

        if (w.alpha < 0.02 || w.radius > w.maxRadius) {
          waves.splice(i, 1)
          continue
        }

        ctx.beginPath()
        ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(255, 28, 38, ${w.alpha})`
        ctx.lineWidth = 1.6
        ctx.stroke()
      }

      // Draw transient spark embers
      for (let i = embers.length - 1; i >= 0; i -= 1) {
        const em = embers[i]
        em.x += em.vx
        em.y += em.vy
        em.vx *= 0.96
        em.vy *= 0.96
        em.life -= em.decay

        if (em.life <= 0) {
          embers.splice(i, 1)
          continue
        }

        ctx.beginPath()
        ctx.arc(em.x, em.y, em.size * em.life, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(255, 58, 52, ${em.life * 0.85})`
        ctx.fill()
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
    }
  }, [isReadyRef, isRingHoveredRef, pointerRef, pulseQueueRef])

  return <canvas ref={canvasRef} className="loader-particles-canvas" aria-hidden="true" />
})

export default LoaderCanvas
