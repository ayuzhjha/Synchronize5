import { useEffect, useRef } from 'react'
import { isLowEndDevice } from '../../utils/devicePerf'

function buildArcPoints(cx, cy, radius, startAngle, endAngle, segments, jitter) {
  const points = []
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments
    const angle = startAngle + (endAngle - startAngle) * t
    const envelope = Math.sin(t * Math.PI)
    const radialOffset = (Math.random() - 0.5) * jitter * envelope
    const r = radius + radialOffset
    points.push({
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    })
  }
  return points
}

function buildBranchPoints(x0, y0, cx, cy, lengthRatio, segments, jitter) {
  const dx = cx - x0
  const dy = cy - y0
  const len = Math.hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  const points = [{ x: x0, y: y0 }]
  for (let i = 1; i <= segments; i += 1) {
    const t = i / segments
    const dist = t * lengthRatio
    const offset = (Math.random() - 0.5) * jitter * (1 - t * 0.4)
    points.push({
      x: x0 + dx * dist + nx * offset,
      y: y0 + dy * dist + ny * offset,
    })
  }
  return points
}

function strokeBolt(ctx, points, outerWidth, innerWidth, alpha, lowEnd = false) {
  if (points.length < 2) return

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i].x, points[i].y)
  }

  // Layered additive halo avoids expensive CPU/GPU shadowBlur passes during zoom transitions
  if (!lowEnd) {
    ctx.strokeStyle = `rgba(255, 42, 18, ${(0.24 * alpha).toFixed(3)})`
    ctx.lineWidth = outerWidth * 2.3
    ctx.stroke()
  }

  ctx.strokeStyle = `rgba(255, 48, 22, ${(0.72 * alpha).toFixed(3)})`
  ctx.lineWidth = outerWidth
  ctx.stroke()

  ctx.strokeStyle = `rgba(255, 224, 214, ${(0.95 * alpha).toFixed(3)})`
  ctx.lineWidth = innerWidth
  ctx.stroke()
  ctx.restore()
}

export default function PortalLightning({ disturbRef = null }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    const size = 440
    canvas.width = size
    canvas.height = size
    const cx = size / 2
    const cy = size / 2
    const ringRadius = size * 0.445

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const lowEnd = isLowEndDevice()

    const arcs = [
      { angle: 0.2, span: 0.95, speed: 0.95, radiusOffset: -2, phase: 0.0 },
      { angle: 1.5, span: 0.78, speed: -1.15, radiusOffset: 3, phase: 1.3 },
      { angle: 2.8, span: 1.05, speed: 0.78, radiusOffset: -4, phase: 2.4 },
      { angle: 4.1, span: 0.85, speed: -0.92, radiusOffset: 2, phase: 3.7 },
      { angle: 5.3, span: 0.72, speed: 1.25, radiusOffset: -1, phase: 5.0 },
    ]

    let lastStep = 0
    let rafId = 0
    let isVisible = true
    let cachedBolts = []

    const regenerateBolts = (t, disturb) => {
      const next = []
      const jitterBoost = 1 + disturb * 1.15
      const speedBoost = 1 + disturb * 0.65
      for (const arc of arcs) {
        const start = arc.angle + t * arc.speed * speedBoost
        const end = start + arc.span
        const pts = buildArcPoints(
          cx,
          cy,
          ringRadius + arc.radiusOffset,
          start,
          end,
          14,
          18 * jitterBoost
        )
        const pulse = Math.min(
          1,
          (0.58 + 0.42 * Math.sin(t * 7.5 + arc.phase)) * (1 + disturb * 0.55)
        )
        next.push({
          pts,
          outer: 4.2 + disturb * 2.2,
          inner: 1.35 + disturb * 0.65,
          alpha: pulse,
        })

        if (Math.random() < Math.min(0.98, 0.72 + disturb * 0.26)) {
          const anchor = pts[Math.floor(pts.length * (0.25 + Math.random() * 0.5))]
          const tendril = buildBranchPoints(
            anchor.x,
            anchor.y,
            cx,
            cy,
            0.14 + Math.random() * (0.14 + disturb * 0.24),
            6,
            13 * jitterBoost
          )
          next.push({
            pts: tendril,
            outer: 2.8 + disturb * 1.4,
            inner: 0.95 + disturb * 0.45,
            alpha: Math.min(1, pulse * 0.95),
          })
        }
      }
      cachedBolts = next
    }

    const renderFrame = (now) => {
      if (document.hidden || !isVisible) {
        rafId = 0
        return
      }

      if (disturbRef?.current?.jumping) {
        if (!reduceMotion) {
          rafId = window.requestAnimationFrame(renderFrame)
        }
        return
      }

      const disturb = Math.min(1, Math.max(0, disturbRef?.current?.intensity ?? 0))
      const t = now * 0.001
      const stepInterval = lowEnd
        ? disturb > 0.05 ? 55 : 100
        : disturb > 0.05 ? 34 : 65

      if (cachedBolts.length && now - lastStep < stepInterval) {
        if (!reduceMotion) {
          rafId = window.requestAnimationFrame(renderFrame)
        }
        return
      }

      regenerateBolts(t, disturb)
      lastStep = now

      ctx.clearRect(0, 0, size, size)

      // Subtle glowing inner ring rim
      ctx.save()
      ctx.beginPath()
      ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2)
      const rimBaseAlpha = Math.min(0.92, 0.24 + 0.1 * Math.sin(t * 4.2) + disturb * 0.42)
      if (!lowEnd) {
        ctx.strokeStyle = `rgba(255, 42, 20, ${(rimBaseAlpha * 0.35).toFixed(3)})`
        ctx.lineWidth = (6 + disturb * 4) * 2.2
        ctx.stroke()
      }
      ctx.strokeStyle = `rgba(255, 58, 32, ${rimBaseAlpha.toFixed(3)})`
      ctx.lineWidth = 6 + disturb * 4
      ctx.stroke()
      ctx.restore()

      for (const bolt of cachedBolts) {
        strokeBolt(ctx, bolt.pts, bolt.outer, bolt.inner, bolt.alpha, lowEnd)
      }

      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(renderFrame)
      }
    }

    const startLoop = () => {
      if (!reduceMotion && !rafId && isVisible && !document.hidden) {
        rafId = window.requestAnimationFrame(renderFrame)
      }
    }

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => {
            isVisible = entries.some((entry) => entry.isIntersecting)
            if (isVisible) startLoop()
          })
        : null
    observer?.observe(canvas)

    const onVisibility = () => {
      if (!document.hidden && isVisible) startLoop()
    }
    document.addEventListener('visibilitychange', onVisibility)

    regenerateBolts(0, 0)
    renderFrame(performance.now())

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      observer?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [disturbRef])

  return <canvas ref={canvasRef} className="portal-electric-canvas" aria-hidden="true" />
}
