/**
 * Experimental Hero Snowfall Physics Engine (Wonderfall-inspired).
 * - Pixel-accurate, multi-segment alpha-mask profiling for irregular/rotated sprites
 *   (volcanic bricks, CRT TV, central portal armor blocks — NO sky-bridging!)
 * - Exact object-fit: contain handling + 3D matrix projection (countdown box)
 * - Dynamic snow accumulation: visibly grows thicker as flakes & snowballs land,
 *   with smooth per-surface height limits and natural edge spillover/avalanches
 * - Non-blocking interactive modes: Brush, Gather, Clear (Shovel), Snowball
 */

const CELL_PX = 4
const MAX_PARTICLES = 280
const MAX_BURST = 360
const MAX_SPARKLES = 58
const MAX_SNOWBALLS = 16

// Chamfered box surfaces: exact inset matches clip-path polygon in HeroSection.css
const BOX_SPECS = [
  { selector: '.hero-register-btn', chamferPx: 8, maxHeight: 15, stickiness: 1.0 },
  { selector: '.hero-status-hud', chamferPx: 7, maxHeight: 16, stickiness: 1.0 },
  { selector: '.hero-cta-primary', chamferPx: 11, maxHeight: 15, stickiness: 1.0 },
  { selector: '.hero-cta-secondary', chamferPx: 11, maxHeight: 15, stickiness: 1.0 },
  { selector: '.hero-countdown-box', chamferPx: 11, maxHeight: 17, stickiness: 1.0, use3dMatrix: true },
]

// Sprite surfaces: scanned pixel-by-pixel from the actual rendered <img> alpha mask
const SPRITE_SPECS = [
  {
    selector: '.hero-portal-wrap .hero-portal-img',
    ownerSelector: '.hero-portal-wrap',
    maxHeight: 18,
    stickiness: 0.96,
    minSolidRunRatio: 0.085, // solid stone armor only (ignores glow/shards)
    maxStepJumpRatio: 0.028, // split cleanly at stone block notches (zero wire bridges!)
    maxGapCols: 1, // never bridge across empty sky!
    minSegmentRatio: 0.065, // drop detached floating pebbles/debris
    maxSegments: 5,
    minAlpha: 210, // ignore semi-transparent red halo above stone
    baseSinkPx: 2.6,
    trimPct: 0.05,
    objectFitContain: true,
    keepUpperArch: true,
    maxArchDropRatio: 0.19,
    maxArchSlope: 0.72,
    tintCrimson: true,
    isPortal: true,
    isBrick: false,
    isTv: false,
  },
  {
    selector: '.hero-tv-wrap .hero-tv-img',
    ownerSelector: '.hero-tv-wrap',
    maxHeight: 19,
    stickiness: 0.96,
    minSolidRunRatio: 0.095, // ignores thin antenna rod sticking out of TV top
    maxStepJumpRatio: 0.04,
    maxGapCols: 2,
    minSegmentRatio: 0.24,
    maxSegments: 1,
    minAlpha: 195,
    baseSinkPx: 2.2,
    trimPct: 0.045,
    objectFitContain: false,
    isPortal: false,
    isBrick: false,
    isTv: true,
  },
  {
    selector: '.floating-brick .brick-rock-img',
    ownerSelector: '.floating-brick',
    maxHeight: 15,
    stickiness: 0.92,
    minSolidRunRatio: 0.09,
    maxStepJumpRatio: 0.055,
    maxGapCols: 2,
    minSegmentRatio: 0.26,
    maxSegments: 1,
    minAlpha: 190,
    baseSinkPx: 2.0,
    trimPct: 0.05,
    objectFitContain: false,
    isPortal: false,
    isBrick: true,
    isTv: false,
  },
]

const UI_INTERACT_SELECTOR =
  'button, a, input, select, textarea, label, [role="button"], [role="slider"], .floating-brick, .hero-tv-wrap, .hero-snow-hud, .portal-inner-trigger, .hero-countdown-box'

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v
}

function rand(min, max) {
  return min + Math.random() * (max - min)
}

function readHeroScrollProgress(stageEl) {
  const raw = getComputedStyle(stageEl).getPropertyValue('--sp')
  const parsed = Number.parseFloat(raw)
  return Number.isFinite(parsed) ? clamp(parsed, 0, 1) : 0
}

function createFlake(w, h, randomY = false) {
  const depthRoll = Math.random()
  const layer = depthRoll < 0.48 ? 0 : depthRoll < 0.84 ? 1 : 2
  const radius =
    layer === 0 ? rand(0.9, 1.75) : layer === 1 ? rand(1.6, 2.85) : rand(2.5, 4.2)
  const baseSpeed =
    layer === 0 ? rand(18, 34) : layer === 1 ? rand(34, 58) : rand(56, 86)

  return {
    x: rand(-24, w + 24),
    y: randomY ? rand(-12, h) : rand(-40, -6),
    vx: 0,
    vy: baseSpeed,
    baseSpeed,
    radius,
    layer,
    alpha: layer === 0 ? rand(0.26, 0.5) : layer === 1 ? rand(0.5, 0.78) : rand(0.76, 0.96),
    swayAmp: rand(8, layer === 2 ? 26 : 16),
    swayFreq: rand(0.55, 1.35),
    phase: rand(0, Math.PI * 2),
    rot: rand(0, Math.PI * 2),
    rotSpeed: rand(-1.2, 1.2),
    isCrystal: layer === 2 && Math.random() < 0.42,
    mass: 0.85 + radius * 0.28,
  }
}

/**
 * Scan the actual transformed <img> alpha channel on an offscreen canvas and return
 * an array of CLEAN, connected top-surface segments — never bridging across empty
 * sky or vertical stone-block cliffs!
 */
function buildSpriteProfiles(imgEl, spec) {
  if (!imgEl || !imgEl.complete || !imgEl.naturalWidth || !imgEl.naturalHeight) {
    return null
  }

  const lw = imgEl.offsetWidth || imgEl.naturalWidth
  const lh = imgEl.offsetHeight || imgEl.naturalHeight
  if (lw < 8 || lh < 8) return null

  let drawW = lw
  let drawH = lh
  if (spec.objectFitContain) {
    const natRatio = imgEl.naturalWidth / imgEl.naturalHeight
    const boxRatio = lw / lh
    if (natRatio > boxRatio) {
      drawW = lw
      drawH = lw / natRatio
    } else {
      drawH = lh
      drawW = lh * natRatio
    }
  }

  const cs = getComputedStyle(imgEl)
  const rawTransform = cs.transform && cs.transform !== 'none' ? cs.transform : ''
  let mat
  try {
    mat = rawTransform ? new DOMMatrix(rawTransform) : new DOMMatrix()
  } catch {
    mat = new DOMMatrix()
  }

  const hw = lw * 0.5
  const hh = lh * 0.5
  const corners = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([cx, cy]) => {
    const p = mat.transformPoint(new DOMPoint(cx, cy))
    return { x: p.x, y: p.y }
  })

  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const c of corners) {
    if (c.x < minX) minX = c.x
    if (c.x > maxX) maxX = c.x
    if (c.y < minY) minY = c.y
    if (c.y > maxY) maxY = c.y
  }

  const boxW = Math.max(1, maxX - minX)
  const boxH = Math.max(1, maxY - minY)
  const scanW = clamp(Math.round(boxW), 80, 240)
  const scale = scanW / boxW
  const scanH = Math.max(28, Math.round(boxH * scale))

  const off = document.createElement('canvas')
  off.width = scanW
  off.height = scanH
  const octx = off.getContext('2d', { willReadFrequently: true })
  if (!octx) return null

  try {
    octx.clearRect(0, 0, scanW, scanH)
    octx.save()
    octx.translate(scanW * 0.5, scanH * 0.5)
    octx.scale(scale, scale)
    octx.transform(mat.a, mat.b, mat.c, mat.d, 0, 0)
    octx.drawImage(imgEl, -drawW * 0.5, -drawH * 0.5, drawW, drawH)
    octx.restore()

    const { data } = octx.getImageData(0, 0, scanW, scanH)
    const minSolidRun = Math.max(4, Math.round(scanH * spec.minSolidRunRatio))
    const rawY = new Float32Array(scanW).fill(-1)

    for (let x = 0; x < scanW; x += 1) {
      let run = 0
      let runStart = -1
      for (let y = 0; y < scanH; y += 1) {
        const a = data[(y * scanW + x) * 4 + 3]
        if (a >= spec.minAlpha) {
          if (run === 0) runStart = y
          run += 1
          if (run >= minSolidRun) {
            rawY[x] = runStart
            break
          }
        } else {
          run = 0
          runStart = -1
        }
      }
    }

    // Light 3-tap median to strip single-pixel noise without erasing real stone notches
    const cleanY = new Float32Array(scanW).fill(-1)
    for (let x = 0; x < scanW; x += 1) {
      if (rawY[x] < 0) continue
      const vals = []
      for (let k = Math.max(0, x - 1); k <= Math.min(scanW - 1, x + 1); k += 1) {
        if (rawY[k] >= 0) vals.push(rawY[k])
      }
      vals.sort((a, b) => a - b)
      cleanY[x] = vals[vals.length >> 1]
    }

    // For portal: find the crown apex Y near the horizontal center (ignores outer floating shards!)
    let apexY = Infinity
    if (spec.keepUpperArch) {
      const centerStart = Math.round(scanW * 0.34)
      const centerEnd = Math.round(scanW * 0.66)
      for (let x = centerStart; x <= centerEnd; x += 1) {
        if (cleanY[x] >= 0 && cleanY[x] < apexY) {
          apexY = cleanY[x]
        }
      }
      if (!Number.isFinite(apexY)) return null
    }

    // Split into clean contiguous segments whenever there is a sky gap OR steep vertical step!
    const maxStepJump = Math.max(2.5, scanH * spec.maxStepJumpRatio)
    const maxGapCols = spec.maxGapCols ?? 1
    const maxArchDrop = spec.keepUpperArch ? scanH * (spec.maxArchDropRatio || 0.19) : Infinity

    const rawSegments = []
    let cur = null
    let gap = 0
    let lastY = -1

    const pushCur = () => {
      if (cur && cur.endX - cur.startX + 1 >= 6) {
        rawSegments.push(cur)
      }
      cur = null
      gap = 0
      lastY = -1
    }

    for (let x = 0; x < scanW; x += 1) {
      const y = cleanY[x]
      const validHeight = y >= 0 && (!spec.keepUpperArch || y - apexY <= maxArchDrop)
      if (!validHeight) {
        if (cur) {
          gap += 1
          if (gap > maxGapCols) pushCur()
        }
        continue
      }

      // Check vertical cliff / stone block drop — split cleanly!
      if (cur && Math.abs(y - lastY) > maxStepJump) {
        pushCur()
      }

      if (!cur) {
        cur = { startX: x, endX: x, ys: [y] }
      } else {
        // Fill tiny 1px gap if any
        while (cur.endX + 1 < x) {
          cur.endX += 1
          cur.ys.push(lastY)
        }
        cur.endX = x
        cur.ys.push(y)
      }
      lastY = y
      gap = 0
    }
    pushCur()

    // Filter out tiny detached floating pebbles / shards
    const minSegCols = Math.max(8, Math.round(scanW * spec.minSegmentRatio))
    let filtered = rawSegments.filter((seg) => seg.endX - seg.startX + 1 >= minSegCols)

    // For portal, ensure segments are actually near the central crown (drops outer floating rock!)
    if (spec.keepUpperArch && filtered.length > 0) {
      filtered = filtered.filter((seg) => {
        const midX = (seg.startX + seg.endX) * 0.5
        const avgY = seg.ys.reduce((s, v) => s + v, 0) / seg.ys.length
        // Check that this segment isn't an isolated floating rock far to the side of empty sky
        const isWithinCrown = midX >= scanW * 0.22 && midX <= scanW * 0.78
        if (!isWithinCrown) return false
        // Also ensure solid stone actually exists below this segment (not a floating chunk!)
        const sampleX = Math.round(midX)
        const sampleBottomY = Math.min(scanH - 1, Math.round(avgY + scanH * 0.22))
        let solidBelow = 0
        for (let y = Math.round(avgY); y <= sampleBottomY; y += 2) {
          if (data[(y * scanW + sampleX) * 4 + 3] >= spec.minAlpha) solidBelow += 1
        }
        const totalSamples = Math.max(1, Math.floor((sampleBottomY - avgY) / 2))
        return solidBelow / totalSamples > 0.55
      })
    }

    // Keep widest/topmost segments up to maxSegments
    filtered.sort((a, b) => (b.endX - b.startX) - (a.endX - a.startX))
    filtered = filtered.slice(0, spec.maxSegments || 1)
    filtered.sort((a, b) => a.startX - b.startX)

    if (filtered.length === 0) return null

    const profiles = []
    for (const seg of filtered) {
      const segLen = seg.endX - seg.startX + 1
      const trim = Math.max(1, Math.round(segLen * (spec.trimPct || 0.04)))
      const sStart = seg.startX + trim
      const sEnd = seg.endX - trim
      if (sEnd - sStart < 5) continue

      const count = sEnd - sStart + 1
      const vProfile = new Float32Array(count)
      const slopeWeight = new Float32Array(count)
      for (let i = 0; i < count; i += 1) {
        vProfile[i] = seg.ys[trim + i]
      }

      // Smooth twice inside each independent block so snow curves softly onto the stone top
      for (let pass = 0; pass < 2; pass += 1) {
        const copy = new Float32Array(vProfile)
        for (let i = 0; i < count; i += 1) {
          let sum = 0
          let wt = 0
          for (let k = -2; k <= 2; k += 1) {
            const idx = clamp(i + k, 0, count - 1)
            const w = k === 0 ? 3 : Math.abs(k) === 1 ? 2 : 1
            sum += copy[idx] * w
            wt += w
          }
          vProfile[i] = sum / wt
        }
      }

      // Compute slope weight in real pixel coordinates
      for (let i = 0; i < count; i += 1) {
        const i0 = Math.max(0, i - 2)
        const i1 = Math.min(count - 1, i + 2)
        const dx = Math.max(1, i1 - i0)
        const dy = Math.abs(vProfile[i1] - vProfile[i0])
        const realSlope = dy / dx
        slopeWeight[i] = spec.keepUpperArch
          ? clamp(1 - (realSlope / (spec.maxArchSlope || 0.72)) * 0.48, 0.42, 1)
          : clamp(1 - realSlope * 0.4, 0.58, 1)
        vProfile[i] = vProfile[i] / (scanH - 1)
      }

      profiles.push({
        uMin: sStart / (scanW - 1),
        uMax: sEnd / (scanW - 1),
        vProfile,
        slopeWeight,
      })
    }

    if (profiles.length === 0) return null

    return {
      profiles,
      transformKey: rawTransform,
      src: imgEl.currentSrc || imgEl.src,
    }
  } catch {
    return null
  }
}

/**
 * Project a 2D point on `el` through `el`'s CSS transform + perspective up to `stageEl`
 * so skewed/tilted elements like the 3D countdown box align to the sub-pixel.
 */
function projectElementEdgePoints(el, stageEl, chamferPx) {
  const stageRect = stageEl.getBoundingClientRect()
  const w = el.offsetWidth
  const h = el.offsetHeight
  if (w < 12 || h < 8) return null

  const chain = []
  let node = el
  while (node && node !== stageEl && node instanceof HTMLElement) {
    chain.push(node)
    node = node.offsetParent
  }
  if (node !== stageEl) return null

  const projectPoint = (localX, localY) => {
    let x = localX
    let y = localY
    let z = 0

    for (const cur of chain) {
      const cs = getComputedStyle(cur)
      const oxRaw = cs.transformOrigin.split(' ')
      const ox = Number.parseFloat(oxRaw[0]) || cur.offsetWidth * 0.5
      const oy = Number.parseFloat(oxRaw[1]) || cur.offsetHeight * 0.5

      if (cs.transform && cs.transform !== 'none') {
        try {
          const mat = new DOMMatrix(cs.transform)
          const p = mat.transformPoint(new DOMPoint(x - ox, y - oy, z, 1))
          const invW = p.w && Math.abs(p.w) > 1e-5 ? 1 / p.w : 1
          x = p.x * invW + ox
          y = p.y * invW + oy
          z = p.z * invW
        } catch {
          // Fallback to untransformed coordinates if matrix parsing fails
        }
      }

      if (cur !== stageEl) {
        x += cur.offsetLeft
        y += cur.offsetTop
      }
    }

    return { x, y }
  }

  const leftPt = projectPoint(chamferPx, 0)
  const rightPt = projectPoint(Math.max(chamferPx + 4, w - chamferPx), 0)

  if (
    !Number.isFinite(leftPt.x) ||
    !Number.isFinite(leftPt.y) ||
    !Number.isFinite(rightPt.x) ||
    !Number.isFinite(rightPt.y) ||
    rightPt.x - leftPt.x < 8
  ) {
    return null
  }

  const elRect = el.getBoundingClientRect()
  const rectMidX = elRect.left - stageRect.left + elRect.width * 0.5
  const projMidX = (leftPt.x + rightPt.x) * 0.5
  if (Math.abs(projMidX - rectMidX) > 30) return null

  return { x1: leftPt.x, y1: leftPt.y, x2: rightPt.x, y2: rightPt.y }
}

export function createSnowEngine(canvas, stageEl, initialSettings = {}) {
  const ctx = canvas.getContext('2d', { alpha: true })
  if (!ctx) return { updateSettings() {}, triggerGust() {}, clearSnow() {}, dispose() {} }

  const settings = {
    enabled: false,
    accumulation: true,
    intensity: 1.0,
    wind: 0.15,
    tool: 'brush',
    ...initialSettings,
  }

  let width = 1
  let height = 1
  let dpr = 1
  let rafId = 0
  let lastTime = 0
  let elapsed = 0
  let disposed = false
  let lastLedgeSync = 0
  let gustPower = 0
  let gustDir = 1
  let heroSp = 0
  let masterFade = settings.enabled ? 1 : 0
  let isTabVisible = typeof document !== 'undefined' ? !document.hidden : true

  const flakes = []
  const bursts = []
  const sparkles = []
  const snowballs = []
  const ledges = new Map() // string key -> ledge object
  const elKeyMap = new WeakMap()
  let nextElId = 1
  const spriteProfileCache = new WeakMap()
  let groundLedge = null
  let activeBall = null

  function getElKey(el, segIdx = 0) {
    let id = elKeyMap.get(el)
    if (!id) {
      id = nextElId
      nextElId += 1
      elKeyMap.set(el, id)
    }
    return `${id}:${segIdx}`
  }

  const pointer = {
    x: -9999,
    y: -9999,
    px: -9999,
    py: -9999,
    vx: 0,
    vy: 0,
    inside: false,
    down: false,
    blockedByUi: false,
    lastMoveAt: 0,
    dragDistance: 0,
  }

  function resize() {
    const rect = stageEl.getBoundingClientRect()
    width = Math.max(1, Math.round(rect.width))
    height = Math.max(1, Math.round(rect.height))
    dpr = Math.min(window.devicePixelRatio || 1, 2)

    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    ensureGroundLedge()
    syncLedges()
    syncFlakeCount(true)
  }

  function ensureGroundLedge() {
    const cols = Math.max(8, Math.ceil(width / CELL_PX) + 1)
    if (!groundLedge || groundLedge.heights.length !== cols) {
      const next = new Float32Array(cols)
      if (groundLedge && groundLedge.heights.length > 0) {
        for (let i = 0; i < cols; i += 1) {
          const oldIdx = Math.min(
            groundLedge.heights.length - 1,
            Math.floor((i / cols) * groundLedge.heights.length)
          )
          next[i] = groundLedge.heights[oldIdx]
        }
      }
      groundLedge = {
        id: '__ground__',
        el: null,
        isGround: true,
        isBrick: false,
        isPortal: false,
        isTv: false,
        tintCrimson: false,
        baseSinkPx: 2,
        x: 0,
        y: height,
        w: width,
        baseX: new Float32Array(cols),
        baseY: new Float32Array(cols),
        slopeWeight: new Float32Array(cols).fill(1),
        maxHeight: 54,
        opacity: 1,
        heights: next,
        stickiness: 1.0,
        active: true,
      }
      updateFlatBasePoints(groundLedge, 0, height, width, height)
    } else {
      groundLedge.y = height
      groundLedge.w = width
      updateFlatBasePoints(groundLedge, 0, height, width, height)
    }
  }

  function updateFlatBasePoints(ledge, x1, y1, x2, y2) {
    const len = ledge.heights.length
    if (!ledge.baseX || ledge.baseX.length !== len) {
      ledge.baseX = new Float32Array(len)
      ledge.baseY = new Float32Array(len)
      ledge.slopeWeight = new Float32Array(len).fill(1)
    }
    for (let i = 0; i < len; i += 1) {
      const t = len > 1 ? i / (len - 1) : 0
      ledge.baseX[i] = x1 + (x2 - x1) * t
      ledge.baseY[i] = y1 + (y2 - y1) * t
      ledge.slopeWeight[i] = 1
    }
    ledge.x = x1
    ledge.w = Math.max(4, x2 - x1)
    ledge.y = (y1 + y2) * 0.5
  }

  function syncFlakeCount(randomY = false) {
    const areaFactor = clamp((width * height) / (1440 * 860), 0.55, 1.35)
    const target = Math.round(clamp(150 * areaFactor * settings.intensity, 36, MAX_PARTICLES))
    while (flakes.length < target) {
      flakes.push(createFlake(width, height, randomY))
    }
    if (flakes.length > target) {
      flakes.length = target
    }
  }

  function spawnBurst(x, y, vx, vy, count = 1, radiusMin = 1.2, radiusMax = 3.2, settle = true) {
    for (let i = 0; i < count; i += 1) {
      if (bursts.length >= MAX_BURST) bursts.shift()
      bursts.push({
        x: x + rand(-4, 4),
        y: y + rand(-3, 2),
        vx: vx + rand(-58, 58),
        vy: vy + rand(-72, -10),
        radius: rand(radiusMin, radiusMax),
        life: 0,
        maxLife: rand(0.45, 1.25),
        alpha: rand(0.65, 0.96),
        gravity: rand(140, 265),
        settle: settle && Math.random() < 0.45,
      })
    }
  }

  function spawnSparkle(x, y) {
    if (sparkles.length >= MAX_SPARKLES) return
    sparkles.push({ x, y, life: 0, maxLife: rand(0.35, 0.85), size: rand(1.6, 3.8) })
  }

  function shedLedgeSnow(ledge, pushX = 0, pushY = -30, ratio = 0.65) {
    if (!ledge) return
    const hArr = ledge.heights
    const step = Math.max(1, Math.floor(hArr.length / 10))
    for (let i = 0; i < hArr.length; i += 1) {
      const hVal = hArr[i]
      if (hVal > 0.9 && i % step === 0) {
        spawnBurst(
          ledge.baseX[i],
          ledge.baseY[i] - hVal * 0.55,
          pushX + rand(-36, 36),
          pushY - rand(10, 48),
          Math.min(4, Math.ceil(hVal / 3.8)),
          1.2,
          3.1
        )
      }
      hArr[i] = hVal * (1 - ratio)
      if (hArr[i] < 0.12) hArr[i] = 0
    }
  }

  function sloshLedgeSnow(ledge, dx, dy) {
    const hArr = ledge.heights
    const len = hArr.length
    if (len < 4) return
    const bias = clamp(-dx * 0.045, -0.35, 0.35)
    if (Math.abs(bias) > 0.03) {
      const dir = bias > 0 ? 1 : -1
      const strength = Math.abs(bias)
      for (let i = dir > 0 ? len - 2 : 1; dir > 0 ? i >= 0 : i < len; i -= dir) {
        const next = i + dir
        const shift = hArr[i] * strength * 0.42
        hArr[i] -= shift
        hArr[next] = Math.min(getLocalCap(ledge, next), hArr[next] + shift * 0.92)
      }
    }
    if (dy < -4) {
      const jolt = clamp(-dy * 0.03, 0.02, 0.18)
      for (let i = 0; i < len; i += 3) {
        if (hArr[i] > 3) {
          const drop = hArr[i] * jolt
          hArr[i] -= drop
          spawnBurst(ledge.baseX[i], ledge.baseY[i] - hArr[i], -dx * 1.4, -22 - rand(0, 28), 1, 1.1, 2.3)
        }
      }
    }
  }

  function resizeArray(oldArr, newLen, fillVal = 0) {
    const out = new Float32Array(newLen)
    if (!oldArr || oldArr.length === 0) {
      if (fillVal !== 0) out.fill(fillVal)
      return out
    }
    for (let i = 0; i < newLen; i += 1) {
      const oldIdx = Math.min(oldArr.length - 1, Math.floor((i / newLen) * oldArr.length))
      out[i] = oldArr[oldIdx]
    }
    return out
  }

  function getLocalCap(ledge, idx) {
    const len = ledge.heights.length
    if (ledge.isGround) return ledge.maxHeight
    const t = len > 1 ? idx / (len - 1) : 0.5
    // Pillowy dome taper on each independent stone block so edges vanish smoothly!
    const edgeCap = Math.pow(Math.sin(t * Math.PI), ledge.isPortal ? 0.62 : 0.5)
    const slope = ledge.slopeWeight ? ledge.slopeWeight[idx] : 1
    return ledge.maxHeight * Math.max(0.08, edgeCap * slope)
  }

  function syncLedges() {
    const stageRect = stageEl.getBoundingClientRect()
    heroSp = readHeroScrollProgress(stageEl)

    if (groundLedge) {
      groundLedge.opacity = clamp(1 - heroSp * 1.45, 0, 1)
      updateFlatBasePoints(groundLedge, 0, stageRect.height, stageRect.width, stageRect.height)
    }

    const seenKeys = new Set()

    // 1. Chamfered HUD & button boxes (with 3D matrix projection for skewed countdown)
    for (const spec of BOX_SPECS) {
      const els = stageEl.querySelectorAll(spec.selector)
      for (const el of els) {
        const key = getElKey(el, 0)
        seenKeys.add(key)

        const rect = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        const op = Number.parseFloat(cs.opacity)
        const isVisible =
          rect.width > 24 &&
          rect.height > 12 &&
          cs.visibility !== 'hidden' &&
          cs.display !== 'none' &&
          (Number.isFinite(op) ? op > 0.08 : true)

        let x1 = rect.left - stageRect.left + Math.min(spec.chamferPx, rect.width * 0.16)
        let x2 = rect.right - stageRect.left - Math.min(spec.chamferPx, rect.width * 0.16)
        let y1 = rect.top - stageRect.top
        let y2 = y1

        if (spec.use3dMatrix) {
          const projected = projectElementEdgePoints(el, stageEl, spec.chamferPx)
          if (projected) {
            x1 = projected.x1
            y1 = projected.y1
            x2 = projected.x2
            y2 = projected.y2
          }
        }

        const w = Math.max(8, x2 - x1)
        const cols = Math.max(6, Math.ceil(w / CELL_PX) + 1)

        let ledge = ledges.get(key)
        if (!ledge) {
          ledge = {
            el,
            isGround: false,
            isBrick: false,
            isPortal: false,
            isTv: false,
            isSprite: false,
            tintCrimson: false,
            baseSinkPx: 1.5,
            x: x1,
            y: (y1 + y2) * 0.5,
            prevX: x1,
            prevY: (y1 + y2) * 0.5,
            w,
            maxHeight: spec.maxHeight,
            stickiness: spec.stickiness,
            opacity: Number.isFinite(op) ? clamp(op, 0, 1) : 1,
            heights: new Float32Array(cols),
            baseX: new Float32Array(cols),
            baseY: new Float32Array(cols),
            slopeWeight: new Float32Array(cols).fill(1),
            active: isVisible,
            isDragging: false,
          }
          updateFlatBasePoints(ledge, x1, y1, x2, y2)
          ledges.set(key, ledge)
        } else {
          if (Math.abs(ledge.heights.length - cols) > 2) {
            ledge.heights = resizeArray(ledge.heights, cols)
          }
          ledge.prevX = ledge.x
          ledge.prevY = ledge.y
          updateFlatBasePoints(ledge, x1, y1, x2, y2)
          ledge.opacity = Number.isFinite(op) ? clamp(op, 0, 1) : 1
          ledge.active = isVisible && Math.min(y1, y2) > -30 && Math.max(y1, y2) < stageRect.height + 20
        }
      }
    }

    // 2. Multi-segment alpha-scanned sprites (Portal blocks, CRT TV & volcanic bricks)
    for (const spec of SPRITE_SPECS) {
      const imgs = stageEl.querySelectorAll(spec.selector)
      for (const imgEl of imgs) {
        const ownerEl = imgEl.closest(spec.ownerSelector) || imgEl
        const ownerCs = getComputedStyle(ownerEl)
        const imgRect = imgEl.getBoundingClientRect()
        const op = Number.parseFloat(ownerCs.opacity)
        const isVisible =
          imgRect.width > 24 &&
          imgRect.height > 16 &&
          ownerCs.visibility !== 'hidden' &&
          ownerCs.display !== 'none' &&
          (Number.isFinite(op) ? op > 0.08 : true)

        const isDragging = ownerEl.classList.contains('is-dragging')
        const isJumping = ownerEl.classList.contains('is-jumping-in')
        const isBothered = spec.isPortal && ownerEl.classList.contains('is-portal-bothered')
        const isTvBuzzing =
          spec.isTv &&
          (ownerEl.classList.contains('is-glitching') || ownerEl.classList.contains('is-loading'))

        const rawTransform = getComputedStyle(imgEl).transform || ''
        let cached = spriteProfileCache.get(imgEl)
        if (
          !cached ||
          cached.src !== (imgEl.currentSrc || imgEl.src) ||
          cached.transformKey !== rawTransform
        ) {
          cached = buildSpriteProfiles(imgEl, spec)
          if (cached) {
            spriteProfileCache.set(imgEl, cached)
          }
        }
        if (!cached) continue

        for (let segIdx = 0; segIdx < cached.profiles.length; segIdx += 1) {
          const profile = cached.profiles[segIdx]
          const key = getElKey(imgEl, segIdx)
          seenKeys.add(key)

          const cols = clamp(profile.vProfile.length, 8, 42)
          let ledge = ledges.get(key)

          const updateSpriteCoords = (target) => {
            const left = imgRect.left - stageRect.left
            const top = imgRect.top - stageRect.top
            const profLen = profile.vProfile.length
            let minY = Infinity
            for (let i = 0; i < cols; i += 1) {
              const pIdx = Math.min(profLen - 1, Math.round((i / (cols - 1)) * (profLen - 1)))
              const u = profile.uMin + (profile.uMax - profile.uMin) * (i / (cols - 1))
              const v = profile.vProfile[pIdx]
              const px = left + u * imgRect.width
              const py = top + v * imgRect.height
              target.baseX[i] = px
              target.baseY[i] = py
              target.slopeWeight[i] = profile.slopeWeight[pIdx]
              if (py < minY) minY = py
            }
            target.x = target.baseX[0]
            target.w = Math.max(8, target.baseX[cols - 1] - target.baseX[0])
            target.y = minY
          }

          if (!ledge) {
            ledge = {
              el: imgEl,
              ownerEl,
              isGround: false,
              isBrick: Boolean(spec.isBrick),
              isPortal: Boolean(spec.isPortal),
              isTv: Boolean(spec.isTv),
              isSprite: true,
              tintCrimson: Boolean(spec.tintCrimson),
              baseSinkPx: spec.baseSinkPx ?? 2,
              x: 0,
              y: 0,
              prevX: 0,
              prevY: 0,
              w: 10,
              maxHeight: spec.maxHeight,
              stickiness: spec.stickiness,
              opacity: Number.isFinite(op) ? clamp(op, 0, 1) : 1,
              heights: new Float32Array(cols),
              baseX: new Float32Array(cols),
              baseY: new Float32Array(cols),
              slopeWeight: new Float32Array(cols),
              active: isVisible && !isJumping,
              isDragging,
            }
            updateSpriteCoords(ledge)
            ledge.prevX = ledge.x
            ledge.prevY = ledge.y
            ledges.set(key, ledge)
          } else {
            if (ledge.heights.length !== cols) {
              ledge.heights = resizeArray(ledge.heights, cols)
              ledge.baseX = new Float32Array(cols)
              ledge.baseY = new Float32Array(cols)
              ledge.slopeWeight = new Float32Array(cols)
            }
            const prevX = ledge.x
            const prevY = ledge.y
            updateSpriteCoords(ledge)
            const dx = ledge.x - prevX
            const dy = ledge.y - prevY
            const movedDist = Math.hypot(dx, dy)

            if (isDragging || isJumping) {
              if (movedDist > 1.8 || isJumping) {
                shedLedgeSnow(ledge, -dx * 2.4, -dy * 1.4 - 20, 0.45)
              }
            } else if (isBothered || isTvBuzzing) {
              if (Math.random() < 0.32) {
                shedLedgeSnow(ledge, rand(-45, 45), -35, 0.14)
              }
            } else if (movedDist > 0.6 && heroSp < 0.06) {
              sloshLedgeSnow(ledge, dx, dy)
              if (movedDist > 12) {
                shedLedgeSnow(ledge, -dx * 1.3, -18, 0.28)
              }
            }

            ledge.prevX = prevX
            ledge.prevY = prevY
            ledge.opacity = Number.isFinite(op) ? clamp(op, 0, 1) : 1
            ledge.active = isVisible && !isJumping && ledge.y > -50 && ledge.y < stageRect.height + 20
            ledge.isDragging = isDragging
          }
        }
      }
    }

    for (const [k] of ledges) {
      if (!seenKeys.has(k)) {
        ledges.delete(k)
      }
    }
  }

  function findColumnOnLedge(ledge, px) {
    const len = ledge.heights.length
    if (len < 2) return -1
    const xStart = ledge.baseX[0]
    const xEnd = ledge.baseX[len - 1]
    if (px < xStart || px > xEnd) return -1
    const t = (px - xStart) / Math.max(1, xEnd - xStart)
    return clamp(Math.round(t * (len - 1)), 0, len - 1)
  }

  function depositSnow(ledge, px, amount, spreadRadius = 2) {
    if (!ledge || !ledge.active || !settings.accumulation || amount <= 0) return
    const idx = findColumnOnLedge(ledge, px)
    if (idx < 0) return
    const hArr = ledge.heights
    const len = hArr.length

    let totalOverflow = 0
    let weightSum = 0
    for (let k = -spreadRadius; k <= spreadRadius; k += 1) {
      weightSum += Math.exp(-(k * k) / Math.max(1, spreadRadius * spreadRadius * 0.75))
    }

    for (let k = -spreadRadius; k <= spreadRadius; k += 1) {
      const col = idx + k
      if (col < 0 || col >= len) continue
      const w = Math.exp(-(k * k) / Math.max(1, spreadRadius * spreadRadius * 0.75)) / weightSum
      const add = amount * w * ledge.stickiness * (ledge.slopeWeight ? ledge.slopeWeight[col] : 1)
      const cap = getLocalCap(ledge, col)
      const next = hArr[col] + add
      if (next > cap) {
        hArr[col] = cap
        totalOverflow += next - cap
      } else {
        hArr[col] = next
      }
    }

    if (totalOverflow > 0.15) {
      for (const dir of [-1, 1]) {
        let rem = totalOverflow * 0.45
        for (let step = spreadRadius + 1; step <= spreadRadius + 4 && rem > 0.05; step += 1) {
          const col = idx + dir * step
          if (col < 0 || col >= len) break
          const cap = getLocalCap(ledge, col)
          const space = cap - hArr[col]
          if (space > 0) {
            const used = Math.min(space, rem)
            hArr[col] += used
            rem -= used
          }
        }
        if (rem > 0.35 && !ledge.isGround && Math.random() < 0.42) {
          const edgeIdx = dir < 0 ? 0 : len - 1
          spawnBurst(
            ledge.baseX[edgeIdx],
            ledge.baseY[edgeIdx] - hArr[edgeIdx] * 0.5,
            dir * rand(18, 48),
            rand(10, 35),
            1,
            1.2,
            2.5,
            true
          )
        }
      }
    }
  }

  function relaxLedge(ledge) {
    const hArr = ledge.heights
    const len = hArr.length
    if (len < 3) return
    const maxSlope = ledge.isGround ? 1.55 : 1.05

    for (let i = 0; i < len - 1; i += 1) {
      const diff = hArr[i] - hArr[i + 1]
      if (diff > maxSlope) {
        const shift = (diff - maxSlope) * 0.32
        hArr[i] -= shift
        hArr[i + 1] = Math.min(getLocalCap(ledge, i + 1), hArr[i + 1] + shift)
      } else if (-diff > maxSlope) {
        const shift = (-diff - maxSlope) * 0.32
        hArr[i + 1] -= shift
        hArr[i] = Math.min(getLocalCap(ledge, i), hArr[i] + shift)
      }
    }

    if (!ledge.isGround) {
      hArr[0] *= 0.85
      hArr[len - 1] *= 0.85
    }
  }

  function sampleAndRemoveSnowAt(x, y, radius, amountScale = 1) {
    let stolen = 0
    const tryLedge = (ledge) => {
      if (!ledge || !ledge.active) return
      const len = ledge.heights.length
      if (len < 2) return
      const xStart = ledge.baseX[0]
      const xEnd = ledge.baseX[len - 1]
      if (x < xStart - radius || x > xEnd + radius) return
      for (let i = 0; i < len; i += 1) {
        const bx = ledge.baseX[i]
        const by = ledge.baseY[i]
        const dist = Math.hypot(bx - x, by - ledge.heights[i] * 0.4 - y)
        if (dist <= radius && ledge.heights[i] > 0.15) {
          const take = Math.min(ledge.heights[i], (1 - dist / radius) * 3.8 * amountScale)
          ledge.heights[i] = Math.max(0, ledge.heights[i] - take)
          stolen += take
        }
      }
    }

    for (const l of ledges.values()) tryLedge(l)
    tryLedge(groundLedge)
    return stolen
  }

  function interactWithLedge(ledge, dt) {
    if (!ledge || !ledge.active || !pointer.inside || ledge.isDragging) return
    const now = performance.now()
    const movingRecently = now - pointer.lastMoveAt < 180
    if (!movingRecently && !pointer.down) return

    const tool = settings.tool
    if (tool === 'snowball') return

    const speed = Math.hypot(pointer.vx, pointer.vy)
    const isClear = tool === 'clear'
    const isGather = tool === 'gather'
    const hitRadius = isGather ? 105 : isClear ? 68 : 40
    const verticalSlack = isGather ? 72 : isClear ? 48 : 32

    const len = ledge.heights.length
    if (len < 2) return
    const xStart = ledge.baseX[0]
    const xEnd = ledge.baseX[len - 1]
    if (pointer.x < xStart - hitRadius || pointer.x > xEnd + hitRadius) return

    const dirX = pointer.vx === 0 ? gustDir : Math.sign(pointer.vx)

    if (isGather && (pointer.down || speed > 55)) {
      const targetIdx = findColumnOnLedge(ledge, clamp(pointer.x, xStart, xEnd))
      if (targetIdx < 0) return
      const targetY = ledge.baseY[targetIdx]
      if (Math.abs(pointer.y - targetY) > verticalSlack + ledge.maxHeight) return

      const pullStrength = pointer.down ? clamp(dt * 12, 0.08, 0.45) : clamp(dt * 5, 0.04, 0.22)
      let gathered = 0

      for (let i = 0; i < len; i += 1) {
        if (Math.abs(i - targetIdx) <= 2) continue
        const dx = Math.abs(ledge.baseX[i] - pointer.x)
        if (dx > hitRadius) continue
        const falloff = 1 - dx / hitRadius
        const take = ledge.heights[i] * falloff * pullStrength
        if (take > 0.05) {
          ledge.heights[i] -= take
          gathered += take
        }
      }

      const bonus = pointer.down ? 0.85 * dt * 8 : 0.22 * dt * 6
      depositSnow(ledge, ledge.baseX[targetIdx], gathered + bonus, 3)

      if (Math.random() < 0.34 && gathered + bonus > 0.2) {
        spawnBurst(
          ledge.baseX[targetIdx],
          ledge.baseY[targetIdx] - ledge.heights[targetIdx] * 0.65,
          pointer.vx * 0.12,
          rand(-45, -12),
          1,
          1.1,
          2.4
        )
      }
      return
    }

    for (let i = 0; i < len; i += 1) {
      const bx = ledge.baseX[i]
      const by = ledge.baseY[i]
      const distX = Math.abs(bx - pointer.x)
      if (distX > hitRadius) continue
      if (Math.abs(pointer.y - by) > verticalSlack + ledge.maxHeight) continue

      const falloff = 1 - distX / hitRadius
      const currentH = ledge.heights[i]
      if (currentH <= 0.12) continue

      let displace = 0
      if (isClear && (pointer.down || speed > 55)) {
        displace = currentH * falloff * (pointer.down ? 0.72 : 0.38)
      } else if (!isClear && speed > 45) {
        displace = currentH * falloff * clamp((speed / 620) * 0.34, 0.02, 0.24)
      }

      if (displace > 0.06) {
        ledge.heights[i] = Math.max(0, currentH - displace)
        if (isClear && pointer.down && Math.random() < 0.55) {
          spawnBurst(
            bx,
            by - currentH * 0.6,
            pointer.vx * 0.42 + dirX * rand(40, 125),
            rand(-175, -75),
            2,
            1.7,
            3.7
          )
        } else if (!isClear && Math.random() < 0.28) {
          spawnBurst(
            bx,
            by - currentH * 0.6,
            pointer.vx * 0.25 + dirX * rand(18, 65),
            rand(-60, -18),
            1,
            1.1,
            2.4
          )
        }
      }
    }
  }

  function drawFlake(f, alphaMul) {
    const a = f.alpha * alphaMul
    if (a <= 0.01) return
    ctx.save()
    ctx.globalAlpha = a

    if (f.isCrystal) {
      ctx.translate(f.x, f.y)
      ctx.rotate(f.rot)
      ctx.strokeStyle = '#f2f8ff'
      ctx.lineWidth = Math.max(0.9, f.radius * 0.32)
      ctx.lineCap = 'round'
      const arm = f.radius * 1.25
      ctx.beginPath()
      for (let i = 0; i < 3; i += 1) {
        const ang = (i * Math.PI) / 3
        const dx = Math.cos(ang) * arm
        const dy = Math.sin(ang) * arm
        ctx.moveTo(-dx, -dy)
        ctx.lineTo(dx, dy)
      }
      ctx.stroke()
    } else if (f.layer === 2) {
      const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius * 1.35)
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)')
      grad.addColorStop(0.5, 'rgba(228, 240, 255, 0.65)')
      grad.addColorStop(1, 'rgba(210, 228, 255, 0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(f.x, f.y, f.radius * 1.35, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.fillStyle = f.layer === 1 ? '#edf4ff' : '#dce8fa'
      ctx.beginPath()
      ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  /**
   * Draw soft, wire-free pillowy snow drift strictly seated onto its stone/box segment.
   */
  function drawLedgeSnow(ledge, alphaMul) {
    if (!ledge || !ledge.active || ledge.opacity <= 0.02) return
    const hArr = ledge.heights
    const bx = ledge.baseX
    const by = ledge.baseY
    const len = hArr.length
    if (len < 2 || !bx || !by) return

    let maxH = 0
    let minBaseY = Infinity
    let maxBaseY = -Infinity
    for (let i = 0; i < len; i += 1) {
      if (hArr[i] > maxH) maxH = hArr[i]
      if (by[i] < minBaseY) minBaseY = by[i]
      if (by[i] > maxBaseY) maxBaseY = by[i]
    }
    if (maxH < 0.35) return

    const effectiveAlpha = ledge.opacity * alphaMul
    const depthRatio = clamp(maxH / Math.max(1, ledge.maxHeight), 0, 1)
    const sink = ledge.isGround ? 2 : (ledge.baseSinkPx ?? 2) + depthRatio * 0.9

    ctx.save()
    ctx.globalAlpha = effectiveAlpha

    if (!ledge.isGround && depthRatio > 0.22) {
      ctx.shadowColor = ledge.tintCrimson
        ? 'rgba(255, 42, 24, 0.26)'
        : 'rgba(6, 12, 24, 0.5)'
      ctx.shadowBlur = 3.5 + depthRatio * 4.5
      ctx.shadowOffsetY = 1.8
    }

    // Build soft rounded cushion seated snugly inside the top edge
    ctx.beginPath()
    ctx.moveTo(bx[0], by[0] + sink * 0.6)
    ctx.lineTo(bx[0], by[0] - hArr[0])

    for (let i = 0; i < len - 1; i += 1) {
      const x1 = bx[i]
      const y1 = by[i] - hArr[i]
      const x2 = bx[i + 1]
      const y2 = by[i + 1] - hArr[i + 1]
      ctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5)
    }
    ctx.lineTo(bx[len - 1], by[len - 1] - hArr[len - 1])
    ctx.lineTo(bx[len - 1], by[len - 1] + sink * 0.6)

    for (let i = len - 1; i >= 0; i -= 1) {
      ctx.lineTo(bx[i], by[i] + sink)
    }
    ctx.closePath()

    const grad = ctx.createLinearGradient(0, minBaseY - maxH - 2, 0, maxBaseY + sink + 1)
    grad.addColorStop(0, `rgba(255, 255, 255, ${0.93 + depthRatio * 0.06})`)
    grad.addColorStop(0.56, ledge.tintCrimson ? 'rgba(240, 232, 244, 0.88)' : 'rgba(224, 238, 254, 0.88)')
    grad.addColorStop(
      1,
      ledge.tintCrimson
        ? 'rgba(216, 174, 188, 0.72)'
        : ledge.isGround
          ? 'rgba(176, 194, 224, 0.76)'
          : 'rgba(156, 180, 214, 0.66)'
    )
    ctx.fillStyle = grad
    ctx.fill()

    // Soft top crest sheen only when snow is plush enough (never a harsh wire line!)
    if (maxH > 2.6) {
      ctx.shadowColor = 'transparent'
      ctx.shadowBlur = 0
      ctx.shadowOffsetY = 0
      ctx.beginPath()
      ctx.moveTo(bx[0], by[0] - hArr[0] + 0.5)
      for (let i = 0; i < len - 1; i += 1) {
        const x1 = bx[i]
        const y1 = by[i] - hArr[i] + 0.5
        const x2 = bx[i + 1]
        const y2 = by[i + 1] - hArr[i + 1] + 0.5
        ctx.quadraticCurveTo(x1, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5)
      }
      ctx.lineTo(bx[len - 1], by[len - 1] - hArr[len - 1] + 0.5)
      ctx.strokeStyle = `rgba(255, 255, 255, ${clamp(depthRatio * 0.72, 0.16, 0.62)})`
      ctx.lineWidth = ledge.isGround ? 1.4 : 0.9
      ctx.stroke()
    }

    ctx.restore()

    if (maxH > 3.5 && Math.random() < 0.035 + depthRatio * 0.025) {
      const pick = Math.floor(Math.random() * len)
      if (hArr[pick] > 2.8) {
        spawnSparkle(bx[pick], by[pick] - hArr[pick] + rand(0.5, 2.5))
      }
    }
  }

  function drawSnowball(ball, alphaMul) {
    ctx.save()
    ctx.globalAlpha = alphaMul
    const { x, y, r, rot } = ball

    ctx.fillStyle = 'rgba(8, 16, 30, 0.34)'
    ctx.beginPath()
    ctx.ellipse(x + 2, y + r * 0.78, r * 0.85, r * 0.28, 0, 0, Math.PI * 2)
    ctx.fill()

    const grad = ctx.createRadialGradient(
      x - r * 0.32,
      y - r * 0.34,
      r * 0.1,
      x,
      y,
      r
    )
    grad.addColorStop(0, '#ffffff')
    grad.addColorStop(0.6, '#eaf3ff')
    grad.addColorStop(0.92, '#bdd2ec')
    grad.addColorStop(1, '#9ab4d6')
    ctx.fillStyle = grad
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()

    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)'
    ctx.beginPath()
    ctx.arc(r * 0.32, -r * 0.18, Math.max(1.2, r * 0.14), 0, Math.PI * 2)
    ctx.arc(-r * 0.26, r * 0.28, Math.max(1, r * 0.12), 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(148, 174, 212, 0.38)'
    ctx.beginPath()
    ctx.arc(r * 0.1, r * 0.36, Math.max(1, r * 0.11), 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  function shatterSnowball(ball, extraY = -45) {
    const count = clamp(Math.round(ball.r * 1.45), 10, 36)
    spawnBurst(
      ball.x,
      ball.y,
      ball.vx * 0.22,
      extraY,
      count,
      1.6,
      Math.max(3.6, ball.r * 0.25),
      true
    )
    spawnSparkle(ball.x + rand(-8, 8), ball.y + rand(-8, 8))
    spawnSparkle(ball.x + rand(-10, 10), ball.y + rand(-10, 10))
  }

  function updateSnowballs(dt, breeze, alphaMul) {
    for (let i = snowballs.length - 1; i >= 0; i -= 1) {
      const b = snowballs[i]
      b.vx += breeze * dt * 0.45
      b.vy += 680 * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.rot += (b.vx / Math.max(6, b.r)) * dt

      let hit = false
      for (const l of ledges.values()) {
        if (!l.active || l.isDragging) continue
        const idx = findColumnOnLedge(l, b.x)
        if (idx < 0) continue
        const surfaceTop = l.baseY[idx] - l.heights[idx]
        if (b.vy > 35 && b.y + b.r >= surfaceTop && b.y - b.r <= l.baseY[idx] + 24) {
          const speed = Math.hypot(b.vx, b.vy)
          if (speed > 560 && !l.isGround) {
            shedLedgeSnow(l, b.vx * 0.28, -42, 0.22)
          }
          depositSnow(l, b.x, b.r * 2.15, clamp(Math.round(b.r * 0.26), 2, 5))
          shatterSnowball(b, -85)
          snowballs.splice(i, 1)
          hit = true
          break
        }
      }
      if (hit) continue

      if (b.y + b.r >= height) {
        if (b.bounces < 1 && Math.abs(b.vy) > 155) {
          b.y = height - b.r
          b.vy = -b.vy * 0.36
          b.vx *= 0.72
          b.bounces += 1
          depositSnow(groundLedge, b.x, b.r * 1.4, 3)
          spawnBurst(b.x, height - 4, b.vx * 0.25, -80, 10, 1.5, 3.2, true)
        } else {
          depositSnow(groundLedge, b.x, b.r * 3.1, clamp(Math.round(b.r * 0.32), 3, 7))
          shatterSnowball(b, -72)
          snowballs.splice(i, 1)
          continue
        }
      }

      if (b.x < -80 || b.x > width + 80 || b.y > height + 80) {
        snowballs.splice(i, 1)
        continue
      }

      drawSnowball(b, alphaMul)
    }

    if (activeBall) {
      drawSnowball(activeBall, alphaMul)
    }
  }

  function drawToolHalo() {
    if (!pointer.inside || !settings.enabled || activeBall) return
    const now = performance.now()
    if (settings.tool === 'brush' && !pointer.down) return
    if (now - pointer.lastMoveAt > 900 && !pointer.down) return

    const r =
      settings.tool === 'gather'
        ? 58
        : settings.tool === 'clear'
          ? 42
          : settings.tool === 'snowball'
            ? 20
            : 22
    ctx.save()
    ctx.strokeStyle =
      settings.tool === 'gather'
        ? 'rgba(164, 232, 255, 0.42)'
        : settings.tool === 'clear'
          ? 'rgba(255, 255, 255, 0.45)'
          : 'rgba(255, 255, 255, 0.3)'
    ctx.lineWidth = 1.2
    ctx.setLineDash(settings.tool === 'gather' ? [5, 4] : [3, 4])
    ctx.beginPath()
    ctx.arc(pointer.x, pointer.y, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  function step(now) {
    if (disposed) return
    rafId = window.requestAnimationFrame(step)

    if (!isTabVisible) {
      lastTime = now
      return
    }

    const dt = lastTime ? Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)) : 0.016
    lastTime = now
    elapsed += dt

    const targetFade = settings.enabled ? 1 : 0
    masterFade += (targetFade - masterFade) * Math.min(1, dt * 6)
    if (!settings.enabled && masterFade < 0.01 && bursts.length === 0 && snowballs.length === 0) {
      ctx.clearRect(0, 0, width, height)
      return
    }

    const syncInterval = heroSp > 0.002 ? 16 : 24
    if (now - lastLedgeSync >= syncInterval) {
      lastLedgeSync = now
      syncLedges(false)
    }

    pointer.vx *= Math.pow(0.06, dt)
    pointer.vy *= Math.pow(0.06, dt)
    gustPower = Math.max(0, gustPower - dt * 0.55)

    const breeze =
      settings.wind * 42 +
      Math.sin(elapsed * 0.42) * 14 +
      Math.sin(elapsed * 1.17 + 2.1) * 7 +
      gustPower * gustDir * 240

    const alphaMul = masterFade * clamp(1 - heroSp * 1.05, 0, 1)
    ctx.clearRect(0, 0, width, height)

    const activeLedges = []
    for (const l of ledges.values()) {
      if (l.active) {
        interactWithLedge(l, dt)
        relaxLedge(l)
        activeLedges.push(l)
      }
    }
    if (groundLedge) {
      interactWithLedge(groundLedge, dt)
      relaxLedge(groundLedge)
    }

    if (settings.accumulation && alphaMul > 0.02) {
      for (let i = 0; i < activeLedges.length; i += 1) {
        drawLedgeSnow(activeLedges[i], alphaMul)
      }
      if (groundLedge) {
        drawLedgeSnow(groundLedge, alphaMul)
      }
    }

    const cursorActive = pointer.inside && now - pointer.lastMoveAt < 350
    const interactRadius = settings.tool === 'gather' ? 110 : settings.tool === 'clear' ? 92 : 76

    for (let i = 0; i < flakes.length; i += 1) {
      const f = flakes[i]
      const prevY = f.y

      const sway = Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp
      const targetVx = (breeze + sway) * (0.55 + f.layer * 0.3)
      f.vx += (targetVx - f.vx) * Math.min(1, dt * 2.2)
      f.vy += (f.baseSpeed - f.vy) * Math.min(1, dt * 2.8)

      if (cursorActive) {
        const dx = f.x - pointer.x
        const dy = f.y - pointer.y
        const distSq = dx * dx + dy * dy
        if (distSq < interactRadius * interactRadius && distSq > 1) {
          const dist = Math.sqrt(distSq)
          const falloff = 1 - dist / interactRadius
          if (settings.tool === 'gather') {
            f.vx += (-dx / dist) * 145 * falloff * dt * 4
            f.vy += (-dy / dist) * 90 * falloff * dt * 3
          } else {
            const strength = settings.tool === 'clear' ? 320 : 165
            f.vx += ((dx / dist) * strength + pointer.vx * 0.45) * falloff * dt * 5
            f.vy += ((dy / dist) * strength * 0.6 + pointer.vy * 0.25) * falloff * dt * 4.2
          }
        }
      }

      f.x += f.vx * dt
      f.y += f.vy * dt
      f.rot += f.rotSpeed * dt

      if (f.x < -36) f.x = width + 24
      else if (f.x > width + 36) f.x = -24

      let landed = false
      if (settings.accumulation && heroSp < 0.35 && f.vy > 0 && f.layer >= 1) {
        for (let j = 0; j < activeLedges.length; j += 1) {
          const l = activeLedges[j]
          const idx = findColumnOnLedge(l, f.x)
          if (idx >= 0) {
            const surfaceTop = l.baseY[idx] - l.heights[idx]
            if (prevY <= surfaceTop + 5 && f.y >= surfaceTop - 2) {
              if (Math.random() < (l.isBrick ? 0.65 : l.isPortal ? 0.68 : 0.72)) {
                depositSnow(l, f.x, f.mass * 1.15, 2)
                landed = true
                break
              }
            }
          }
        }
      }

      if (!landed && f.y >= height - 2) {
        if (settings.accumulation && heroSp < 0.45) {
          const gIdx = findColumnOnLedge(groundLedge, f.x)
          if (gIdx >= 0) {
            depositSnow(groundLedge, f.x, f.mass * 1.3, 2)
          }
        }
        landed = true
      }

      if (landed || f.y > height + 30) {
        flakes[i] = createFlake(width, height, false)
      } else {
        drawFlake(f, alphaMul)
      }
    }

    updateSnowballs(dt, breeze, alphaMul)

    for (let i = bursts.length - 1; i >= 0; i -= 1) {
      const b = bursts[i]
      b.life += dt
      if (b.life >= b.maxLife) {
        bursts.splice(i, 1)
        continue
      }
      b.vx += breeze * dt * 1.15
      b.vy += b.gravity * dt
      b.x += b.vx * dt
      b.y += b.vy * dt

      if (b.settle && settings.accumulation && b.y >= height - 2) {
        depositSnow(groundLedge, b.x, b.radius * 0.55, 2)
        bursts.splice(i, 1)
        continue
      }

      const t = 1 - b.life / b.maxLife
      ctx.save()
      ctx.globalAlpha = b.alpha * t * alphaMul
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(b.x, b.y, b.radius * (0.6 + t * 0.4), 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    for (let i = sparkles.length - 1; i >= 0; i -= 1) {
      const s = sparkles[i]
      s.life += dt
      if (s.life >= s.maxLife) {
        sparkles.splice(i, 1)
        continue
      }
      const peak = Math.sin((s.life / s.maxLife) * Math.PI)
      ctx.save()
      ctx.globalAlpha = peak * 0.9 * alphaMul
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 1.1
      ctx.beginPath()
      ctx.moveTo(s.x - s.size, s.y)
      ctx.lineTo(s.x + s.size, s.y)
      ctx.moveTo(s.x, s.y - s.size)
      ctx.lineTo(s.x, s.y + s.size)
      ctx.stroke()
      ctx.restore()
    }

    drawToolHalo()
  }

  function handlePointerMove(e) {
    if (e.pointerType === 'touch') return
    const rect = stageEl.getBoundingClientRect()
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom

    pointer.inside = inside
    if (!inside) return

    const nx = e.clientX - rect.left
    const ny = e.clientY - rect.top
    let stepDist = 0
    if (pointer.px !== -9999) {
      const dx = nx - pointer.px
      const dy = ny - pointer.py
      stepDist = Math.hypot(dx, dy)
      pointer.vx = clamp(dx * 20, -1100, 1100)
      pointer.vy = clamp(dy * 20, -1100, 1100)
    }
    pointer.px = nx
    pointer.py = ny
    pointer.x = nx
    pointer.y = ny
    pointer.lastMoveAt = performance.now()

    if (
      settings.enabled &&
      pointer.down &&
      !pointer.blockedByUi &&
      (settings.tool === 'snowball' || settings.tool === 'brush')
    ) {
      pointer.dragDistance += stepDist
      if (!activeBall && pointer.dragDistance >= (settings.tool === 'snowball' ? 6 : 20)) {
        activeBall = {
          x: nx,
          y: ny,
          vx: 0,
          vy: 0,
          r: settings.tool === 'snowball' ? 8 : 6,
          rot: 0,
          bounces: 0,
        }
      }
      if (activeBall) {
        const stolen = sampleAndRemoveSnowAt(
          nx,
          ny,
          activeBall.r + 20,
          settings.tool === 'snowball' ? 1.25 : 0.85
        )
        const baseGrow = settings.tool === 'snowball' ? 0.09 : 0.06
        const maxR = settings.tool === 'snowball' ? 34 : 25
        activeBall.r = Math.min(maxR, activeBall.r + stepDist * baseGrow + stolen * 0.45)
        activeBall.x = nx
        activeBall.y = ny
        activeBall.rot += stepDist / Math.max(8, activeBall.r)
        if (stepDist > 3 && Math.random() < 0.55) {
          spawnBurst(nx, ny + activeBall.r * 0.4, -pointer.vx * 0.14, rand(-28, 12), 1, 1.1, 2.4, false)
        }
      }
    }
  }

  function handlePointerDown(e) {
    if (e.pointerType === 'touch') return
    const rect = stageEl.getBoundingClientRect()
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom
    if (!inside) return

    pointer.down = true
    pointer.inside = true
    pointer.dragDistance = 0
    pointer.x = e.clientX - rect.left
    pointer.y = e.clientY - rect.top
    pointer.px = pointer.x
    pointer.py = pointer.y
    pointer.lastMoveAt = performance.now()
    pointer.blockedByUi = Boolean(e.target?.closest?.(UI_INTERACT_SELECTOR))

    if (settings.enabled && !pointer.blockedByUi && settings.tool === 'snowball') {
      activeBall = {
        x: pointer.x,
        y: pointer.y,
        vx: 0,
        vy: 0,
        r: 8,
        rot: 0,
        bounces: 0,
      }
    }
  }

  function handlePointerUp() {
    if (activeBall) {
      const speed = Math.hypot(pointer.vx, pointer.vy)
      activeBall.vx = speed > 30 ? clamp(pointer.vx * 0.92, -880, 880) : rand(-40, 40)
      activeBall.vy = speed > 30 ? clamp(pointer.vy * 0.85 - 90, -760, 420) : -140
      if (snowballs.length >= MAX_SNOWBALLS) snowballs.shift()
      snowballs.push(activeBall)
      activeBall = null
    } else if (
      settings.enabled &&
      pointer.down &&
      !pointer.blockedByUi &&
      pointer.dragDistance < 10
    ) {
      spawnBurst(pointer.x, pointer.y, rand(-35, 35), rand(-65, -20), 7, 1.3, 2.9, true)
    }

    pointer.down = false
    pointer.blockedByUi = false
    pointer.dragDistance = 0
  }

  function handlePointerLeave() {
    if (activeBall) {
      snowballs.push({ ...activeBall, vx: 0, vy: -80 })
      activeBall = null
    }
    pointer.inside = false
    pointer.down = false
    pointer.blockedByUi = false
    pointer.px = -9999
    pointer.py = -9999
  }

  function handleVisibilityChange() {
    isTabVisible = !document.hidden
    if (isTabVisible) lastTime = performance.now()
  }

  function handleResize() {
    resize()
  }

  resize()

  window.addEventListener('pointermove', handlePointerMove, { passive: true })
  window.addEventListener('pointerdown', handlePointerDown, { passive: true })
  window.addEventListener('pointerup', handlePointerUp, { passive: true })
  window.addEventListener('pointercancel', handlePointerUp, { passive: true })
  document.addEventListener('mouseleave', handlePointerLeave)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  window.addEventListener('resize', handleResize, { passive: true })

  let ro = null
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => resize())
    ro.observe(stageEl)
  }

  rafId = window.requestAnimationFrame(step)

  return {
    updateSettings(patch) {
      const prevAccum = settings.accumulation
      Object.assign(settings, patch)
      syncFlakeCount(false)
      if (!settings.accumulation && prevAccum) {
        for (const l of ledges.values()) shedLedgeSnow(l, 0, -25, 1)
        if (groundLedge) shedLedgeSnow(groundLedge, 0, -25, 1)
      }
    },
    triggerGust() {
      gustDir = Math.random() < 0.5 ? -1 : 1
      gustPower = 1.65
      for (const l of ledges.values()) shedLedgeSnow(l, gustDir * 135, -55, 0.78)
      if (groundLedge) shedLedgeSnow(groundLedge, gustDir * 110, -70, 0.45)
      for (let i = 0; i < 32; i += 1) {
        spawnBurst(rand(0, width), rand(0, height * 0.85), gustDir * rand(120, 260), rand(-40, 20), 1, 1.4, 3.4)
      }
    },
    clearSnow() {
      for (const l of ledges.values()) {
        shedLedgeSnow(l, rand(-30, 30), -40, 1)
        l.heights.fill(0)
      }
      if (groundLedge) {
        shedLedgeSnow(groundLedge, 0, -35, 1)
        groundLedge.heights.fill(0)
      }
      snowballs.length = 0
      activeBall = null
    },
    dispose() {
      disposed = true
      if (rafId) window.cancelAnimationFrame(rafId)
      if (ro) ro.disconnect()
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerUp)
      document.removeEventListener('mouseleave', handlePointerLeave)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('resize', handleResize)
    },
  }
}
