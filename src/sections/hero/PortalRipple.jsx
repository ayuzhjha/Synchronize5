import { useCallback, useEffect, useRef } from 'react'
import { playRippleAudio, preloadRippleAudio } from '../../utils/heroAudio'

const CANVAS_SIZE = 360
const CX = CANVAS_SIZE * 0.5
const CY = CANVAS_SIZE * 0.5
const INNER_RADIUS = CANVAS_SIZE * 0.488
const MAX_ACTIVE_BURSTS = 5
const BURST_DURATION_MS = 1050

const WAVE_SPECS = [
  { delay: 0, dur: 940, maxR: 350, outerWidth: 5.5, innerWidth: 1.9, alpha: 0.96, wobble: 5.2 },
  { delay: 110, dur: 980, maxR: 325, outerWidth: 4.2, innerWidth: 1.35, alpha: 0.78, wobble: 4.1 },
  { delay: 230, dur: 1020, maxR: 290, outerWidth: 3.2, innerWidth: 1.0, alpha: 0.58, wobble: 3.4 },
]

function buildSparks() {
  const count = 7
  const base = Math.random() * Math.PI * 2
  const sparks = []
  for (let i = 0; i < count; i += 1) {
    sparks.push({
      angle: base + (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.42,
      len: 26 + Math.random() * 34,
      jitter: (Math.random() - 0.5) * 9,
    })
  }
  return sparks
}

function drawWavyRing(ctx, ox, oy, radius, timeSec, seed, wobbleAmp, segments = 64) {
  ctx.beginPath()
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2
    const wave =
      Math.sin(a * 7 + timeSec * 19 + seed) * wobbleAmp +
      Math.cos(a * 11 - timeSec * 14 + seed * 1.7) * (wobbleAmp * 0.45)
    const r = Math.max(1, radius + wave)
    const px = ox + Math.cos(a) * r
    const py = oy + Math.sin(a) * r
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

export default function PortalRipple({
  disabled = false,
  onPortalClick,
  disturbRef,
  portalWrapRef,
  logoRef,
  auraRef,
  turbRef,
  dispRef,
}) {
  const canvasRef = useRef(null)
  const burstsRef = useRef([])
  const rafRef = useRef(0)

  const clearVisualDisturbance = useCallback(() => {
    if (disturbRef?.current) {
      disturbRef.current.intensity = 0
    }
    const wrap = portalWrapRef?.current
    if (wrap) {
      wrap.classList.remove('is-portal-bothered')
      wrap.style.removeProperty('--portal-bother-x')
      wrap.style.removeProperty('--portal-bother-y')
      wrap.style.removeProperty('--portal-bother-scale')
      wrap.style.removeProperty('--portal-bother-glow')
    }
    if (logoRef?.current) {
      logoRef.current.style.filter = ''
    }
    if (auraRef?.current) {
      auraRef.current.style.filter = ''
    }
    if (dispRef?.current) {
      dispRef.current.setAttribute('scale', '0')
    }
  }, [auraRef, dispRef, disturbRef, logoRef, portalWrapRef])

  useEffect(() => {
    preloadRippleAudio()
    const canvas = canvasRef.current
    if (canvas) {
      canvas.width = CANVAS_SIZE
      canvas.height = CANVAS_SIZE
    }

    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current)
        rafRef.current = 0
      }
      burstsRef.current = []
      clearVisualDisturbance()
    }
  }, [clearVisualDisturbance])

  const startLoop = useCallback(() => {
    if (rafRef.current) return

    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    const render = (now) => {
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d')
      const active = burstsRef.current.filter((b) => now - b.startMs < b.durationMs)
      burstsRef.current = active

      if (!active.length || !ctx) {
        if (ctx) ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)
        clearVisualDisturbance()
        rafRef.current = 0
        return
      }

      const timeSec = now * 0.001
      let peakDisturb = 0
      let signedWobble = 0
      let dirX = 0
      let dirY = 0

      ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)
      ctx.save()
      ctx.beginPath()
      ctx.arc(CX, CY, INNER_RADIUS, 0, Math.PI * 2)
      ctx.clip()

      for (const burst of active) {
        const elapsedMs = now - burst.startMs
        const p = Math.min(1, Math.max(0, elapsedMs / burst.durationMs))
        const env = Math.pow(1 - p, 1.45)
        peakDisturb = Math.max(peakDisturb, env)

        const elapsedSec = elapsedMs * 0.001
        const osc = Math.exp(-elapsedSec * 3.8) * Math.sin(elapsedSec * 27)
        signedWobble += osc
        dirX += (CX - burst.ox) / INNER_RADIUS * env
        dirY += (CY - burst.oy) / INNER_RADIUS * env

        if (reduceMotion) {
          // Gentle fade flash when reduced motion is preferred
          const flashGrad = ctx.createRadialGradient(
            burst.ox,
            burst.oy,
            4,
            burst.ox,
            burst.oy,
            INNER_RADIUS * 0.9
          )
          flashGrad.addColorStop(0, `rgba(255, 110, 72, ${(0.42 * env).toFixed(3)})`)
          flashGrad.addColorStop(1, 'rgba(255, 36, 18, 0)')
          ctx.fillStyle = flashGrad
          ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE)
          continue
        }

        // Initial disturbed membrane flash at click point
        if (elapsedMs < 360) {
          const fp = elapsedMs / 360
          const fAlpha = Math.pow(1 - fp, 2)
          const fRadius = 18 + fp * 92
          const flashGrad = ctx.createRadialGradient(
            burst.ox,
            burst.oy,
            0,
            burst.ox,
            burst.oy,
            fRadius
          )
          flashGrad.addColorStop(0, `rgba(255, 240, 228, ${(0.82 * fAlpha).toFixed(3)})`)
          flashGrad.addColorStop(0.28, `rgba(255, 58, 28, ${(0.62 * fAlpha).toFixed(3)})`)
          flashGrad.addColorStop(1, 'rgba(255, 24, 14, 0)')
          ctx.fillStyle = flashGrad
          ctx.beginPath()
          ctx.arc(burst.ox, burst.oy, fRadius, 0, Math.PI * 2)
          ctx.fill()

          // Short radial crackle sparks shooting from poke point
          ctx.save()
          ctx.lineCap = 'round'
          for (const sp of burst.sparks) {
            const r0 = 6 + fp * sp.len * 0.45
            const r1 = r0 + (1 - fp) * sp.len * 0.65
            const mx = burst.ox + Math.cos(sp.angle) * ((r0 + r1) * 0.5) - Math.sin(sp.angle) * sp.jitter * fp
            const my = burst.oy + Math.sin(sp.angle) * ((r0 + r1) * 0.5) + Math.cos(sp.angle) * sp.jitter * fp
            ctx.beginPath()
            ctx.moveTo(burst.ox + Math.cos(sp.angle) * r0, burst.oy + Math.sin(sp.angle) * r0)
            ctx.lineTo(mx, my)
            ctx.lineTo(burst.ox + Math.cos(sp.angle) * r1, burst.oy + Math.sin(sp.angle) * r1)
            ctx.strokeStyle = `rgba(255, 212, 196, ${(0.85 * fAlpha).toFixed(3)})`
            ctx.lineWidth = 1.6
            ctx.shadowColor = '#ff2c14'
            ctx.shadowBlur = 10
            ctx.stroke()
          }
          ctx.restore()
        }

        // Expanding concentric membrane shockwave ripples
        for (let idx = 0; idx < WAVE_SPECS.length; idx += 1) {
          const spec = WAVE_SPECS[idx]
          const localElapsed = elapsedMs - spec.delay
          if (localElapsed < 0 || localElapsed > spec.dur) continue

          const wp = localElapsed / spec.dur
          const eased = 1 - Math.pow(1 - wp, 2.35)
          const radius = 8 + eased * spec.maxR
          const alpha = spec.alpha * Math.pow(1 - wp, 1.35)
          const wobbleAmp = spec.wobble * (1 - wp * 0.55)

          drawWavyRing(ctx, burst.ox, burst.oy, radius, timeSec, burst.seed + idx * 2.1, wobbleAmp)

          ctx.save()
          ctx.strokeStyle = `rgba(255, 42, 18, ${(alpha * 0.72).toFixed(3)})`
          ctx.lineWidth = spec.outerWidth * (1 - wp * 0.4)
          ctx.shadowColor = '#ff2410'
          ctx.shadowBlur = 16
          ctx.stroke()

          ctx.strokeStyle = `rgba(255, 224, 210, ${(alpha * 0.92).toFixed(3)})`
          ctx.lineWidth = spec.innerWidth * (1 - wp * 0.45)
          ctx.shadowColor = '#ff6a4a'
          ctx.shadowBlur = 6
          ctx.stroke()
          ctx.restore()
        }

        // Rim reverberation pulse as the lead shockwave strikes the stone boundary
        if (elapsedMs > 200 && elapsedMs < 760) {
          const rp = (elapsedMs - 200) / 560
          const rimAlpha = Math.sin(rp * Math.PI) * 0.62
          const reboundR = INNER_RADIUS - rp * 26
          ctx.save()
          ctx.beginPath()
          ctx.arc(CX, CY, Math.max(20, reboundR), 0, Math.PI * 2)
          ctx.strokeStyle = `rgba(255, 76, 44, ${rimAlpha.toFixed(3)})`
          ctx.lineWidth = 2.6 * (1 - rp * 0.5)
          ctx.shadowColor = '#ff2812'
          ctx.shadowBlur = 14
          ctx.stroke()
          ctx.restore()
        }
      }

      ctx.restore()

      if (disturbRef?.current) {
        disturbRef.current.intensity = peakDisturb
      }

      if (!reduceMotion) {
        const wrap = portalWrapRef?.current
        if (wrap) {
          wrap.classList.add('is-portal-bothered')
          const clampedWobble = Math.max(-1, Math.min(1, signedWobble))
          const jitterX = clampedWobble * 3.5 + dirX * 2.5
          const jitterY = Math.cos(timeSec * 31) * peakDisturb * 2.2 + dirY * 2.5
          const scale = 1 - peakDisturb * 0.022 + clampedWobble * 0.016
          wrap.style.setProperty('--portal-bother-x', `${jitterX.toFixed(2)}px`)
          wrap.style.setProperty('--portal-bother-y', `${jitterY.toFixed(2)}px`)
          wrap.style.setProperty('--portal-bother-scale', scale.toFixed(4))
          wrap.style.setProperty('--portal-bother-glow', peakDisturb.toFixed(3))
        }

        if (turbRef?.current && dispRef?.current) {
          const freqX = 0.024 + peakDisturb * 0.022 + Math.sin(timeSec * 15) * 0.004
          const freqY = 0.028 + peakDisturb * 0.026 + Math.cos(timeSec * 12) * 0.004
          const dispScale = Math.min(42, Math.abs(signedWobble) * 34 + peakDisturb * 14)
          turbRef.current.setAttribute('baseFrequency', `${freqX.toFixed(4)} ${freqY.toFixed(4)}`)
          dispRef.current.setAttribute('scale', dispScale.toFixed(1))

          if (logoRef?.current) {
            logoRef.current.style.filter = `url(#portal-ripple-distort) brightness(${(
              1.05 + peakDisturb * 0.35
            ).toFixed(2)}) drop-shadow(0 0 ${(16 + peakDisturb * 22).toFixed(
              1
            )}px rgba(255, 52, 24, 0.9))`
          }
          if (auraRef?.current) {
            auraRef.current.style.filter = `url(#portal-ripple-distort) brightness(${(
              1 + peakDisturb * 0.85
            ).toFixed(2)})`
          }
        }
      }

      rafRef.current = window.requestAnimationFrame(render)
    }

    rafRef.current = window.requestAnimationFrame(render)
  }, [auraRef, clearVisualDisturbance, dispRef, disturbRef, logoRef, portalWrapRef, turbRef])

  const handleClick = useCallback(
    (e) => {
      if (disabled) return

      const triggeredJumpscare = onPortalClick?.(e)
      if (triggeredJumpscare) {
        burstsRef.current = []
        return
      }

      const rect = e.currentTarget.getBoundingClientRect()
      let nx = 0.5
      let ny = 0.5
      if (rect.width > 0 && rect.height > 0 && (e.clientX !== 0 || e.clientY !== 0)) {
        nx = (e.clientX - rect.left) / rect.width
        ny = (e.clientY - rect.top) / rect.height
        // Clamp point slightly inside the circular opening
        const dx = nx - 0.5
        const dy = ny - 0.5
        const dist = Math.hypot(dx, dy)
        if (dist > 0.42) {
          const factor = 0.42 / dist
          nx = 0.5 + dx * factor
          ny = 0.5 + dy * factor
        }
      }

      playRippleAudio({ volume: 0.9 })

      const nextBurst = {
        ox: nx * CANVAS_SIZE,
        oy: ny * CANVAS_SIZE,
        startMs: performance.now(),
        durationMs: BURST_DURATION_MS,
        seed: Math.random() * 12,
        sparks: buildSparks(),
      }

      const nextList = [...burstsRef.current, nextBurst]
      if (nextList.length > MAX_ACTIVE_BURSTS) {
        nextList.shift()
      }
      burstsRef.current = nextList
      startLoop()
    },
    [disabled, onPortalClick, startLoop]
  )

  return (
    <>
      <canvas ref={canvasRef} className="portal-ripple-canvas" aria-hidden="true" />
      <button
        type="button"
        className="portal-inner-trigger"
        disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        onClick={handleClick}
        aria-label="Touch the portal core"
      />
    </>
  )
}
