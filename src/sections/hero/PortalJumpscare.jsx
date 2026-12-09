import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  advanceJumpscarePlaybackWindow,
  decodeJumpscareFrame,
  getDecodedJumpscareFrame,
  getJumpscareFrameCount,
  resetJumpscarePlaybackWindow,
} from '../../utils/jumpscarePreloader'
import './PortalJumpscare.css'

const TARGET_FPS = 30
const DEFAULT_BLACKOUT_MS = 2000
const PLAYBACK_DURATION_MS = 4000
const MONSTER_FADE_MS = 520
const BG_FADE_DELAY_MS = 100
const BG_FADE_MS = 540

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val))
}

export default function PortalJumpscare({
  active,
  blackoutMs = DEFAULT_BLACKOUT_MS,
  onBlackoutActive,
  onMonsterStart,
  onRevealHomepage,
  onComplete,
}) {
  const blackoutRef = useRef(null)
  const redBlurBgRef = useRef(null)
  const vignetteRef = useRef(null)
  const shakeLayerRef = useRef(null)
  const canvasRef = useRef(null)
  const redFlashRef = useRef(null)
  const onBlackoutActiveRef = useRef(onBlackoutActive)
  const onMonsterStartRef = useRef(onMonsterStart)
  const onRevealHomepageRef = useRef(onRevealHomepage)
  const onCompleteRef = useRef(onComplete)

  useEffect(() => {
    onBlackoutActiveRef.current = onBlackoutActive
  }, [onBlackoutActive])

  useEffect(() => {
    onMonsterStartRef.current = onMonsterStart
  }, [onMonsterStart])

  useEffect(() => {
    onRevealHomepageRef.current = onRevealHomepage
  }, [onRevealHomepage])

  useEffect(() => {
    onCompleteRef.current = onComplete
  }, [onComplete])

  useEffect(() => {
    if (!active || typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined
    }

    document.body.classList.add('is-jumpscare-active')

    const totalFrames = getJumpscareFrameCount()
    if (totalFrames <= 0) {
      document.body.classList.remove('is-jumpscare-active')
      onCompleteRef.current?.()
      return undefined
    }

    const reduceMotion =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const compactQuery = window.matchMedia?.('(max-width: 860px), (pointer: coarse)')

    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d', { alpha: true })
    let vw = window.innerWidth || 1280
    let vh = window.innerHeight || 720
    let dpr = 1
    let isCompact = compactQuery?.matches ?? false

    const syncCanvasSize = () => {
      vw = window.innerWidth || 1280
      vh = window.innerHeight || 720
      isCompact = compactQuery?.matches ?? false
      dpr = Math.min(window.devicePixelRatio || 1, isCompact ? 1.5 : 2)
      if (canvas) {
        canvas.width = Math.max(1, Math.round(vw * dpr))
        canvas.height = Math.max(1, Math.round(vh * dpr))
      }
    }

    syncCanvasSize()
    window.addEventListener('resize', syncCanvasSize)

    const monsterStartAt = Math.max(0, blackoutMs)
    const monsterEndAt = monsterStartAt + PLAYBACK_DURATION_MS
    const bgFadeStartAt = monsterEndAt + BG_FADE_DELAY_MS
    const totalDurationAt = bgFadeStartAt + BG_FADE_MS

    const startMs = performance.now()
    let rafId = 0
    let lastRequestedFrame = -1
    let lastValidEntry = getDecodedJumpscareFrame(0)
    let blackoutNotified = false
    let monsterStarted = false
    let revealTriggered = false
    let finished = false

    const drawMonsterFrame = (entry, zoom, monsterAlpha) => {
      if (!ctx || !canvas) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, vw, vh)

      if (!entry || monsterAlpha <= 0.004) return
      const source = entry.bitmap || entry.img
      if (!source) return

      const srcW = entry.width || 960
      const srcH = entry.height || 540
      const aspect = srcW / Math.max(1, srcH)
      const portraitOrCompact = isCompact || vw / Math.max(1, vh) < 1.05

      let drawW
      let drawH
      let baseX
      let baseY

      if (portraitOrCompact) {
        drawH = Math.min(vh * 0.88, Math.max(vh * 0.64, vw * 1.48))
        drawW = drawH * aspect
        baseX = (vw - drawW) * 0.5
        baseY = vh - drawH
      } else {
        drawH = Math.max(vh, vw / aspect)
        if (vw / Math.max(1, vh) > aspect * 1.28) {
          drawH = vh
        }
        drawW = drawH * aspect
        baseX = (vw - drawW) * 0.5
        baseY = (vh - drawH) * 0.5
      }

      const pivotX = vw * 0.5
      const pivotY = baseY + drawH * 0.38

      ctx.save()
      ctx.globalAlpha = clamp(monsterAlpha, 0, 1)
      ctx.translate(pivotX, pivotY)
      ctx.scale(zoom, zoom)
      ctx.translate(-pivotX, -pivotY)
      ctx.drawImage(source, baseX, baseY, drawW, drawH)
      ctx.restore()
    }

    const step = (now) => {
      if (finished) return
      const elapsed = Math.max(0, now - startMs)
      const compact = isCompact

      // 1. 2-second blackout curtain (0..monsterStartAt), lifts immediately as monster emerges
      const blackoutEl = blackoutRef.current
      if (blackoutEl) {
        let blackOp = 0
        if (elapsed < monsterStartAt) {
          blackOp = elapsed < 65 ? 0.35 + (elapsed / 65) * 0.65 : 1
        } else if (elapsed < monsterStartAt + 90) {
          blackOp = 1 - (elapsed - monsterStartAt) / 90
        }
        blackoutEl.style.opacity = clamp(blackOp, 0, 1).toFixed(3)
      }

      // Hold clear canvas during blackout; enter fullscreen once screen is black
      if (elapsed < monsterStartAt) {
        if (!blackoutNotified && elapsed >= 80) {
          blackoutNotified = true
          onBlackoutActiveRef.current?.()
        }
        if (redBlurBgRef.current) redBlurBgRef.current.style.opacity = '0'
        if (vignetteRef.current) vignetteRef.current.style.opacity = '0'
        if (redFlashRef.current) redFlashRef.current.style.opacity = '0'
        if (shakeLayerRef.current) shakeLayerRef.current.style.transform = 'translate3d(0, 0, 0)'
        drawMonsterFrame(null, 1, 0)
        rafId = window.requestAnimationFrame(step)
        return
      }

      if (!monsterStarted) {
        monsterStarted = true
        onMonsterStartRef.current?.()
      }

      const monsterElapsed = elapsed - monsterStartAt

      // 2. Blurred + red-filtered background (replaces black background during monster scene)
      let bgOp = 1
      if (elapsed >= bgFadeStartAt) {
        const bFade = clamp((elapsed - bgFadeStartAt) / BG_FADE_MS, 0, 1)
        bgOp = 1 - bFade * bFade
      }
      if (redBlurBgRef.current) {
        redBlurBgRef.current.style.opacity = bgOp.toFixed(3)
      }
      if (vignetteRef.current) {
        vignetteRef.current.style.opacity = bgOp.toFixed(3)
      }

      // 3. 30 FPS sequential frame index across 4s monster scene
      const frameIndex =
        monsterElapsed < PLAYBACK_DURATION_MS
          ? Math.min(totalFrames - 1, Math.floor((monsterElapsed * TARGET_FPS) / 1000))
          : totalFrames - 1

      if (frameIndex !== lastRequestedFrame) {
        lastRequestedFrame = frameIndex
        advanceJumpscarePlaybackWindow(frameIndex)
      }

      const candidate = getDecodedJumpscareFrame(frameIndex)
      if (candidate) {
        lastValidEntry = candidate
      } else {
        decodeJumpscareFrame(frameIndex)
      }

      // 4. Sudden zoom towards camera during final movement (3150ms..4000ms)
      const maxZoomBoost = reduceMotion ? 0.14 : compact ? 0.36 : 0.54
      let zoom = 1.0
      if (monsterElapsed < 3150) {
        zoom = 1.0 + (reduceMotion ? 0.01 : 0.03) * (monsterElapsed / 3150)
      } else if (monsterElapsed < PLAYBACK_DURATION_MS) {
        const zp = clamp((monsterElapsed - 3150) / (PLAYBACK_DURATION_MS - 3150), 0, 1)
        zoom = 1.0 + (reduceMotion ? 0.01 : 0.03) + maxZoomBoost * Math.pow(zp, 1.55)
      } else {
        const fp = clamp((monsterElapsed - PLAYBACK_DURATION_MS) / MONSTER_FADE_MS, 0, 1)
        zoom = 1.0 + (reduceMotion ? 0.01 : 0.03) + maxZoomBoost + (reduceMotion ? 0.02 : 0.08) * fp
      }

      // 5. Monster fade-out after 4 seconds
      let monsterAlpha = 1
      if (monsterElapsed >= PLAYBACK_DURATION_MS) {
        const fp = clamp((monsterElapsed - PLAYBACK_DURATION_MS) / MONSTER_FADE_MS, 0, 1)
        monsterAlpha = 1 - Math.pow(fp, 0.85)
      }

      drawMonsterFrame(lastValidEntry, zoom, monsterAlpha)

      // 6. Screen shake
      const shakeEl = shakeLayerRef.current
      if (shakeEl) {
        if (reduceMotion) {
          shakeEl.style.transform = 'translate3d(0, 0, 0)'
        } else {
          let amp = 0
          if (monsterElapsed < 380) {
            amp = (compact ? 4 : 9) * (1 - monsterElapsed / 380)
          } else if (monsterElapsed >= 1350 && monsterElapsed < 2250) {
            const mp = (monsterElapsed - 1350) / 900
            amp = (compact ? 1.8 : 3.6) * Math.sin(mp * Math.PI)
          } else if (monsterElapsed >= 3200 && monsterElapsed < 4050) {
            const sp = clamp((monsterElapsed - 3200) / 850, 0, 1)
            const env = Math.sin(Math.min(1, sp * 1.12) * Math.PI) * (1 - sp * 0.28)
            amp = (compact ? 7.5 : 18) * env
          }

          if (amp > 0.08) {
            const sx =
              (Math.sin(monsterElapsed * 0.087) * 0.62 +
                Math.cos(monsterElapsed * 0.143) * 0.38) *
              amp
            const sy =
              (Math.cos(monsterElapsed * 0.095) * 0.65 +
                Math.sin(monsterElapsed * 0.171) * 0.35) *
              amp
            const rot = Math.sin(monsterElapsed * 0.112) * (amp * (compact ? 0.055 : 0.075))
            shakeEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`
          } else {
            shakeEl.style.transform = 'translate3d(0, 0, 0)'
          }
        }
      }

      // 7. Brief red flashes (initial emergence strike + final lunge)
      const flashEl = redFlashRef.current
      if (flashEl) {
        let flashOp = 0
        if (monsterElapsed < 220) {
          flashOp = (reduceMotion ? 0.14 : 0.36) * (1 - monsterElapsed / 220)
        } else if (monsterElapsed >= 3210 && monsterElapsed < 3720) {
          const rp = (monsterElapsed - 3210) / 510
          const pulse = Math.sin(rp * Math.PI)
          const flicker = reduceMotion
            ? 1
            : 0.72 + 0.28 * Math.abs(Math.sin(monsterElapsed * 0.055))
          flashOp = (reduceMotion ? 0.18 : compact ? 0.46 : 0.6) * pulse * flicker
        }
        flashEl.style.opacity = flashOp.toFixed(3)
      }

      if (!revealTriggered && elapsed >= bgFadeStartAt) {
        revealTriggered = true
        onRevealHomepageRef.current?.()
      }

      if (elapsed >= totalDurationAt) {
        finished = true
        document.body.classList.remove('is-jumpscare-active')
        resetJumpscarePlaybackWindow()
        onCompleteRef.current?.()
        return
      }

      rafId = window.requestAnimationFrame(step)
    }

    rafId = window.requestAnimationFrame(step)

    return () => {
      finished = true
      if (rafId) {
        window.cancelAnimationFrame(rafId)
      }
      window.removeEventListener('resize', syncCanvasSize)
      document.body.classList.remove('is-jumpscare-active')
      resetJumpscarePlaybackWindow()
    }
  }, [active, blackoutMs])

  if (!active || typeof document === 'undefined') {
    return null
  }

  return createPortal(
    <div
      className="jumpscare-overlay"
      role="presentation"
      aria-hidden="true"
      onClick={(e) => e.stopPropagation()}
    >
      <div ref={blackoutRef} className="jumpscare-blackout" />
      <div ref={redBlurBgRef} className="jumpscare-red-blur-bg" />
      <div ref={shakeLayerRef} className="jumpscare-shake-layer">
        <canvas ref={canvasRef} className="jumpscare-canvas" />
      </div>
      <div ref={vignetteRef} className="jumpscare-vignette" />
      <div ref={redFlashRef} className="jumpscare-red-flash" />
    </div>,
    document.body
  )
}
