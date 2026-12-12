import * as THREE from 'three'
import { createCardFaceMaterial } from './teamsShaders'

const CARD_W = 2.4
const CARD_H = 3.0

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function wrapLines(ctx, text, maxWidth) {
  const words = text.split(' ')
  if (words.length <= 1) return [text]

  const lines = []
  let current = words[0]
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      lines.push(current)
      current = words[i]
    }
  }
  lines.push(current)
  return lines
}

function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return 'S5'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function mixHexWithWhite(hex, whiteRatio = 0.35) {
  const c = new THREE.Color(hex)
  c.lerp(new THREE.Color(0xffffff), whiteRatio)
  return `#${c.getHexString()}`
}

function hexToRgba(hex, alpha) {
  const c = new THREE.Color(hex)
  const r = Math.round(c.r * 255)
  const g = Math.round(c.g * 255)
  const b = Math.round(c.b * 255)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5)
  ctx.beginPath()
  ctx.moveTo(x + rad, y)
  ctx.lineTo(x + w - rad, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad)
  ctx.lineTo(x + w, y + h - rad)
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h)
  ctx.lineTo(x + rad, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad)
  ctx.lineTo(x, y + rad)
  ctx.quadraticCurveTo(x, y, x + rad, y)
  ctx.closePath()
}

/**
 * Renders a 768x960 supersampled editorial portrait texture for a member card.
 */
export function drawPortraitCanvas(canvas, member, zone, photoImg) {
  const W = canvas.width
  const H = canvas.height
  const ctx = canvas.getContext('2d')
  const accent = zone.hex
  const roleColor = mixHexWithWhite(accent, 0.42)
  const cx = W * 0.5
  const pad = 16
  const innerW = W - pad * 2
  const innerH = H - pad * 2
  const nameBaselineY = H - 104

  ctx.clearRect(0, 0, W, H)

  // Deep obsidian plate base
  ctx.fillStyle = '#07050a'
  ctx.fillRect(0, 0, W, H)

  // Subtle top-down ambient studio gradient
  const plateGrad = ctx.createRadialGradient(cx, H * 0.32, 24, cx, H * 0.48, H * 0.72)
  plateGrad.addColorStop(0, hexToRgba(accent, 0.24))
  plateGrad.addColorStop(0.55, 'rgba(18, 11, 24, 0.9)')
  plateGrad.addColorStop(1, '#060409')
  ctx.fillStyle = plateGrad
  ctx.fillRect(0, 0, W, H)

  // Clip inner museum aperture
  ctx.save()
  roundRectPath(ctx, pad, pad, innerW, innerH, 24)
  ctx.clip()

  if (photoImg && photoImg.complete && photoImg.naturalWidth > 0) {
    // Aspect-preserving cover crop biased toward upper-third so faces sit cleanly in frame
    const iw = photoImg.naturalWidth
    const ih = photoImg.naturalHeight
    const scale = Math.max(innerW / iw, innerH / ih)
    const srcW = innerW / scale
    const srcH = innerH / scale
    const sx = (iw - srcW) * 0.5
    const sy = Math.max(0, (ih - srcH) * 0.16)

    ctx.drawImage(photoImg, sx, sy, srcW, srcH, pad, pad, innerW, innerH)
  } else {
    // Minimalist editorial monogram placeholder while image loads
    const halo = ctx.createRadialGradient(cx, H * 0.38, 12, cx, H * 0.38, W * 0.44)
    halo.addColorStop(0, `${accent}36`)
    halo.addColorStop(0.6, `${accent}0e`)
    halo.addColorStop(1, 'rgba(7, 5, 11, 0)')
    ctx.fillStyle = halo
    ctx.fillRect(pad, pad, innerW, innerH)

    // Subtle concentric optical circle
    ctx.strokeStyle = `${accent}44`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(cx, H * 0.38, 96, 0, Math.PI * 2)
    ctx.stroke()

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(cx, H * 0.38, 118, 0, Math.PI * 2)
    ctx.stroke()

    ctx.fillStyle = 'rgba(251, 244, 248, 0.86)'
    ctx.font = '700 84px "ITC Benguiat Condensed Bold", "Bebas Neue", serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(getInitials(member.name), cx, H * 0.38 + 4)
  }

  // Smooth multi-stop bottom scrim only under the nameplate area
  const scrim = ctx.createLinearGradient(0, H * 0.64, 0, H - pad)
  scrim.addColorStop(0, 'rgba(6, 4, 10, 0)')
  scrim.addColorStop(0.36, 'rgba(6, 4, 10, 0.48)')
  scrim.addColorStop(0.68, 'rgba(6, 4, 10, 0.88)')
  scrim.addColorStop(1, 'rgba(6, 4, 10, 0.96)')
  ctx.fillStyle = scrim
  ctx.fillRect(pad, H * 0.64, innerW, H - pad - H * 0.64)

  ctx.restore()

  // Delicate inner hairline frame
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.lineWidth = 2
  roundRectPath(ctx, pad, pad, innerW, innerH, 24)
  ctx.stroke()

  // Top-left micro index
  const idxText = String((member.memberIndex ?? 0) + 1).padStart(2, '0')
  ctx.font = '600 22px "JetBrains Mono", Montserrat, monospace'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = 'rgba(251, 238, 242, 0.56)'
  ctx.fillText(idxText, pad + 26, pad + 38)

  // Top-right frosted glass pill for Roll Number (when assigned)
  if (member.rollNo) {
    ctx.font = '600 22px "JetBrains Mono", Montserrat, monospace'
    const rollLabel = member.rollNo
    const rollW = Math.ceil(ctx.measureText(rollLabel).width) + 28
    const rollH = 38
    const rollX = W - pad - rollW - 20
    const rollY = pad + 19

    ctx.fillStyle = 'rgba(8, 6, 13, 0.72)'
    roundRectPath(ctx, rollX, rollY, rollW, rollH, 10)
    ctx.fill()
    ctx.strokeStyle = `${accent}78`
    ctx.lineWidth = 1.5
    roundRectPath(ctx, rollX, rollY, rollW, rollH, 10)
    ctx.stroke()

    ctx.fillStyle = 'rgba(251, 240, 244, 0.92)'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(rollLabel, rollX + rollW * 0.5, rollY + rollH * 0.5 + 1)
  }

  // Gradient accent hairline rule separating portrait from typographic lockup
  const ruleY = H - 178
  const ruleGrad = ctx.createLinearGradient(pad + 64, 0, W - pad - 64, 0)
  ruleGrad.addColorStop(0, 'rgba(255,255,255,0)')
  ruleGrad.addColorStop(0.5, accent)
  ruleGrad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = ruleGrad
  ctx.fillRect(pad + 64, ruleY, innerW - 128, 2)

  // Member name (crisp auto-fitted typography)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#faf5f7'
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)'
  ctx.shadowBlur = 12
  const maxTextW = W - 88
  let fontSize = 58
  ctx.font = `700 ${fontSize}px "ITC Benguiat Condensed Bold", "Bebas Neue", serif`

  if (ctx.measureText(member.name).width <= maxTextW) {
    ctx.fillText(member.name, cx, nameBaselineY, maxTextW)
  } else {
    fontSize = 46
    ctx.font = `700 ${fontSize}px "ITC Benguiat Condensed Bold", "Bebas Neue", serif`
    let lines = wrapLines(ctx, member.name, maxTextW)
    while (lines.length > 2 && fontSize > 32) {
      fontSize -= 3
      ctx.font = `700 ${fontSize}px "ITC Benguiat Condensed Bold", "Bebas Neue", serif`
      lines = wrapLines(ctx, member.name, maxTextW)
    }
    if (lines.length === 1) {
      ctx.fillText(lines[0], cx, nameBaselineY, maxTextW)
    } else {
      const line1 = lines[0]
      const line2 = lines.slice(1).join(' ')
      ctx.fillText(line1, cx, nameBaselineY - 26, maxTextW)
      ctx.fillText(line2, cx, nameBaselineY + 24, maxTextW)
    }
  }
  ctx.shadowBlur = 0

  // Member role subtitle
  ctx.fillStyle = roleColor
  ctx.font = '600 25px Montserrat, sans-serif'
  ctx.fillText(member.role.toUpperCase(), cx, H - 46, maxTextW)
}

function createPortraitEntry(member, zone, maxAnisotropy, isDisposedFn) {
  const c = makeCanvas(768, 960)
  let loadedImg = null
  let loadStarted = false
  let loadPromise = null

  drawPortraitCanvas(c, member, zone, null)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = Math.min(16, maxAnisotropy || 8)

  const redraw = () => {
    if (isDisposedFn()) return
    drawPortraitCanvas(c, member, zone, loadedImg)
    tex.needsUpdate = true
  }

  const ensureLoaded = (highPriority = false) => {
    if (loadPromise) return loadPromise
    if (!member.photo) {
      loadPromise = Promise.resolve()
      return loadPromise
    }
    loadStarted = true
    loadPromise = new Promise((resolve) => {
      const img = new Image()
      img.decoding = 'async'
      if ('fetchPriority' in img) {
        img.fetchPriority = highPriority ? 'high' : 'low'
      }
      img.onload = () => {
        loadedImg = img
        redraw()
        resolve()
      }
      img.onerror = () => resolve()
      img.src = member.photo
    })
    return loadPromise
  }

  return {
    tex,
    redraw,
    ensureLoaded,
    isLoadedOrStarted: () => loadStarted,
  }
}

function createRoundedSlabGeometry(width, height, radius, depth) {
  const hw = width * 0.5
  const hh = height * 0.5
  const r = Math.min(radius, hw, hh)
  const s = new THREE.Shape()
  s.moveTo(-hw + r, -hh)
  s.lineTo(hw - r, -hh)
  s.quadraticCurveTo(hw, -hh, hw, -hh + r)
  s.lineTo(hw, hh - r)
  s.quadraticCurveTo(hw, hh, hw - r, hh)
  s.lineTo(-hw + r, hh)
  s.quadraticCurveTo(-hw, hh, -hw, hh - r)
  s.lineTo(-hw, -hh + r)
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh)

  const geom = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.024,
    bevelSegments: 3,
    curveSegments: 10,
  })
  geom.center()
  return geom
}

function createCardShadowTexture() {
  const c = makeCanvas(128, 128)
  const x = c.getContext('2d')
  const g = x.createRadialGradient(64, 64, 10, 64, 64, 64)
  g.addColorStop(0, 'rgba(0, 0, 0, 0.72)')
  g.addColorStop(0.65, 'rgba(0, 0, 0, 0.34)')
  g.addColorStop(1, 'rgba(0, 0, 0, 0)')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Creates shared geometries and factory function for all museum-grade portrait plaques.
 */
export function createPortraitFactory({
  scene,
  maxAnisotropy,
  trackGeom,
  trackMat,
  trackTex,
  isDisposedFn,
}) {
  const facePlaneGeom = trackGeom(new THREE.PlaneGeometry(CARD_W, CARD_H))
  const slabGeom = trackGeom(createRoundedSlabGeometry(CARD_W + 0.05, CARD_H + 0.05, 0.09, 0.055))
  const shadowPlaneGeom = trackGeom(new THREE.PlaneGeometry(CARD_W * 1.45, CARD_H * 1.38))
  const shadowTex = trackTex(createCardShadowTexture())

  const sharedSlabMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f0c14,
      metalness: 0.82,
      roughness: 0.3,
    }),
  )
  const sharedShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
  )

  return function createPortraitMesh({
    member,
    zone,
    zoneIdx,
    motionFn,
    scale,
    zoneGroup,
    portraits,
    zonePortraitEntries,
  }) {
    if (!member) return

    const group = new THREE.Group()
    const tiltGroup = new THREE.Group()
    group.add(tiltGroup)

    const shadowMesh = new THREE.Mesh(shadowPlaneGeom, sharedShadowMat)
    shadowMesh.position.z = -0.14

    const slabMesh = new THREE.Mesh(slabGeom, sharedSlabMat)
    slabMesh.position.z = -0.055

    const entry = createPortraitEntry(member, zone, maxAnisotropy, isDisposedFn)
    trackTex(entry.tex)
    zonePortraitEntries[zoneIdx].push(entry)

    const faceMat = trackMat(createCardFaceMaterial(entry.tex, zone.hex))
    const plane = new THREE.Mesh(facePlaneGeom, faceMat)
    plane.position.z = 0.004

    tiltGroup.add(shadowMesh, slabMesh, plane)
    group.scale.setScalar(scale)
    scene.add(group)

    const record = {
      group,
      tiltGroup,
      plane,
      faceMat,
      entry,
      member,
      zone,
      scale,
      hoverAmt: 0,
      hoverVel: 0,
      focusAmt: 0,
      focusVel: 0,
      tiltX: 0,
      tiltY: 0,
      targetTiltX: 0,
      targetTiltY: 0,
      pointerUv: new THREE.Vector2(0.5, 0.5),
      pos: new THREE.Vector3(),
      look: new THREE.Vector3(),
      phase: (member.seed % 1000) / 1000,
      motionFn: (t, pos, look) => {
        motionFn(t, pos, look)
        pos.applyMatrix4(zoneGroup.matrixWorld)
        look.applyMatrix4(zoneGroup.matrixWorld)
      },
    }

    plane.userData.portrait = record
    portraits.push(record)
  }
}
