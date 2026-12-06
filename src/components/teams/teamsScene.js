import * as THREE from 'three'
import { TEAM_ZONES } from '../../data/teamsData'

const V = THREE.Vector3
const PI = Math.PI
const TAU = PI * 2
const ADD = THREE.AdditiveBlending
const LOOP_RADIUS = 225

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val))
}

function smoothstep01(x) {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}

function randRange(min, max) {
  return min + Math.random() * (max - min)
}

function createRng(seed) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function fixedPos(x, y, z, lx, ly, lz, bob = 0.14) {
  return (t, pos, look) => {
    pos.set(x, y + Math.sin(t * 0.9 + x) * bob, z)
    look.set(lx, ly, lz)
  }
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

function resolveEl(refOrEl) {
  return refOrEl && typeof refOrEl === 'object' && 'current' in refOrEl ? refOrEl.current : refOrEl
}

function drawPortraitCanvas(canvas, member, zone, photoImg) {
  const W = canvas.width
  const H = canvas.height
  const ctx = canvas.getContext('2d')
  const col = zone.hex
  const rand = createRng(member.seed)
  const barTop = 366
  const cx = W * 0.5

  ctx.clearRect(0, 0, W, H)

  // Deep radial portal backdrop
  const bgGrad = ctx.createRadialGradient(cx, H * 0.36, 14, cx, H * 0.5, H * 0.78)
  bgGrad.addColorStop(0, col)
  bgGrad.addColorStop(0.4, '#38051a')
  bgGrad.addColorStop(1, '#08010a')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, W, H)

  if (photoImg && photoImg.complete && photoImg.naturalWidth > 0) {
    // Aspect-preserving cover crop biased toward upper-third so heads/faces stay centered
    const pad = 10
    const boxW = W - pad * 2
    const boxH = barTop - pad
    const iw = photoImg.naturalWidth
    const ih = photoImg.naturalHeight
    const scale = Math.max(boxW / iw, boxH / ih)
    const srcW = boxW / scale
    const srcH = boxH / scale
    const sx = (iw - srcW) * 0.5
    const sy = Math.max(0, (ih - srcH) * 0.2)

    ctx.save()
    ctx.beginPath()
    ctx.rect(pad, pad, boxW, boxH)
    ctx.clip()
    ctx.drawImage(photoImg, sx, sy, srcW, srcH, pad, pad, boxW, boxH)

    // Subtle Upside Down atmospheric edge vignette preserving face clarity
    const photoVig = ctx.createRadialGradient(
      cx,
      pad + boxH * 0.42,
      boxW * 0.24,
      cx,
      pad + boxH * 0.5,
      boxW * 0.72,
    )
    photoVig.addColorStop(0, 'rgba(0, 0, 0, 0)')
    photoVig.addColorStop(0.72, 'rgba(10, 0, 14, 0.18)')
    photoVig.addColorStop(1, 'rgba(6, 0, 10, 0.62)')
    ctx.fillStyle = photoVig
    ctx.fillRect(pad, pad, boxW, boxH)

    // Bottom transition gradient into nameplate
    const bottomFade = ctx.createLinearGradient(0, barTop - 58, 0, barTop)
    bottomFade.addColorStop(0, 'rgba(6, 0, 8, 0)')
    bottomFade.addColorStop(1, 'rgba(6, 0, 8, 0.78)')
    ctx.fillStyle = bottomFade
    ctx.fillRect(pad, barTop - 58, boxW, 58)
    ctx.restore()

    // Subtle CRT scanlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)'
    for (let y = pad; y < barTop; y += 4) {
      ctx.fillRect(pad, y, boxW, 1)
    }
  } else {
    // Procedural Stranger Things silhouette fallback while photo loads or if unavailable
    ctx.globalAlpha = 0.13
    ctx.fillStyle = col
    for (let i = 0; i < 9; i += 1) {
      const a = i * 0.7 + rand()
      ctx.beginPath()
      ctx.moveTo(cx, H * 0.42)
      ctx.lineTo(cx + Math.cos(a) * 480, H * 0.42 + Math.sin(a) * 480)
      ctx.lineTo(cx + Math.cos(a + 0.16) * 480, H * 0.42 + Math.sin(a + 0.16) * 480)
      ctx.closePath()
      ctx.fill()
    }
    ctx.globalAlpha = 1

    const skins = ['#f1c9a5', '#d9a47a', '#b8794f', '#8a5233', '#5e3722']
    const hairs = ['#120a08', '#2b1a10', '#5a3a1c', '#c9b27a', '#3b0d0d']
    const shirts = ['#1b1b26', '#2d0a12', '#e8e4dc', '#0f2a3a', '#3a2a4a']
    const skin = skins[(rand() * skins.length) | 0]
    const hair = hairs[(rand() * hairs.length) | 0]
    const shirt = shirts[(rand() * shirts.length) | 0]

    ctx.fillStyle = shirt
    ctx.beginPath()
    ctx.ellipse(cx, H * 0.94, 148, 142, 0, PI, 0)
    ctx.fill()

    ctx.fillStyle = skin
    ctx.fillRect(cx - 22, 260, 44, 72)

    ctx.fillStyle = hair
    if (rand() > 0.45) {
      ctx.beginPath()
      ctx.ellipse(cx, 206, 76, 94, 0, 0, TAU)
      ctx.fill()
    }

    ctx.fillStyle = skin
    ctx.beginPath()
    ctx.ellipse(cx, 198, 60, 74, 0, 0, TAU)
    ctx.fill()

    ctx.fillStyle = hair
    ctx.beginPath()
    ctx.ellipse(cx, 150, 64, 42, 0, PI, 0)
    ctx.fill()

    const rimGrad = ctx.createLinearGradient(cx - 72, 0, cx + 82, 0)
    rimGrad.addColorStop(0, 'rgba(255,255,255,0.22)')
    rimGrad.addColorStop(0.58, 'rgba(0,0,0,0)')
    rimGrad.addColorStop(1, 'rgba(0,0,0,0.52)')
    ctx.fillStyle = rimGrad
    ctx.beginPath()
    ctx.ellipse(cx, 198, 60, 74, 0, 0, TAU)
    ctx.fill()

    ctx.fillStyle = '#140408'
    ctx.fillRect(cx - 26, 196, 14, 5)
    ctx.fillRect(cx + 12, 196, 14, 5)
    ctx.fillRect(cx - 10, 238, 20, 3.5)

    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)'
    for (let y = 0; y < barTop; y += 4) {
      ctx.fillRect(0, y, W, 1)
    }
  }

  // Top-right Roll No. badge
  ctx.font = '600 16px "JetBrains Mono", Montserrat, monospace'
  const rollLabel = member.rollNo
  const rollMetrics = ctx.measureText(rollLabel)
  const badgeW = Math.ceil(rollMetrics.width) + 18
  const badgeH = 26
  const badgeX = W - badgeW - 16
  const badgeY = 16
  ctx.fillStyle = 'rgba(6, 0, 10, 0.82)'
  ctx.fillRect(badgeX, badgeY, badgeW, badgeH)
  ctx.strokeStyle = col
  ctx.lineWidth = 1.5
  ctx.strokeRect(badgeX, badgeY, badgeW, badgeH)
  ctx.fillStyle = '#fbe9e9'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(rollLabel, badgeX + badgeW * 0.5, badgeY + badgeH * 0.5 + 1)

  // Bottom nameplate band
  ctx.fillStyle = 'rgba(6, 0, 8, 0.9)'
  ctx.fillRect(0, barTop, W, H - barTop)
  ctx.fillStyle = col
  ctx.fillRect(0, barTop, W, 3)

  // Auto-fit / wrap long member names cleanly in ITC Benguiat Condensed Bold without horizontal squishing
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#ffffff'
  const maxTextW = W - 40
  ctx.font = '700 32px "ITC Benguiat Condensed Bold", "Bebas Neue", serif'

  if (ctx.measureText(member.name).width <= maxTextW) {
    ctx.fillText(member.name, cx, 412, maxTextW)
  } else {
    let fontSize = 25
    ctx.font = `700 ${fontSize}px "ITC Benguiat Condensed Bold", "Bebas Neue", serif`
    let lines = wrapLines(ctx, member.name, maxTextW)
    while (lines.length > 2 && fontSize > 18) {
      fontSize -= 2
      ctx.font = `700 ${fontSize}px "ITC Benguiat Condensed Bold", "Bebas Neue", serif`
      lines = wrapLines(ctx, member.name, maxTextW)
    }
    if (lines.length === 1) {
      ctx.fillText(lines[0], cx, 412, maxTextW)
    } else {
      const line1 = lines[0]
      const line2 = lines.slice(1).join(' ')
      ctx.fillText(line1, cx, 398, maxTextW)
      ctx.fillText(line2, cx, 426, maxTextW)
    }
  }

  // Position / Role
  ctx.fillStyle = col
  ctx.font = '600 18px Montserrat, sans-serif'
  ctx.fillText(member.role, cx, 456, maxTextW)

  // Glowing frame border
  ctx.strokeStyle = col
  ctx.lineWidth = 3.5
  ctx.strokeRect(7, 7, W - 14, H - 14)
}

function createPortraitEntry(member, zone, maxAnisotropy, isDisposedFn) {
  const c = makeCanvas(384, 480)
  let loadedImg = null
  let loadStarted = false
  let loadPromise = null

  drawPortraitCanvas(c, member, zone, null)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = Math.min(8, maxAnisotropy || 4)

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

/**
 * Mounts the closed-loop 3D Upside Directory scene on the provided canvas and
 * returns a controller with cleanup and zone/member navigation helpers.
 */
export function mountTeamsScene({
  canvas,
  zoneHudEl,
  hintEl,
  tooltipEl,
  rootEl,
  initialZoneIndex = 0,
  onZoneChange,
  onFocusChange,
  onReady,
  onContextError,
}) {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    })
  } catch (err) {
    onContextError?.(err)
    return {
      scrollToZone: () => {},
      closeFocus: () => {},
      stepFocusMember: () => {},
      dispose: () => {},
    }
  }

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy()
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0x05000a)
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const scene = new THREE.Scene()
  const baseFogDensity = 0.0135
  scene.fog = new THREE.FogExp2(0x14020c, baseFogDensity)

  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 2200)

  // Resource tracking for clean disposal on unmount (React StrictMode safe)
  const disposableGeometries = new Set()
  const disposableMaterials = new Set()
  const disposableTextures = new Set()

  const trackGeom = (g) => {
    disposableGeometries.add(g)
    return g
  }
  const trackMat = (m) => {
    disposableMaterials.add(m)
    return m
  }
  const trackTex = (t) => {
    disposableTextures.add(t)
    return t
  }

  // Scene lights (decay calibrated for Three r155+ physical light attenuation)
  const ambientLight = new THREE.AmbientLight(0x50141f, 1.35)
  const hemiLight = new THREE.HemisphereLight(0xff3040, 0x100008, 0.72)
  const camLight = new THREE.PointLight(0xff9080, 2.4, 85, 0.75)
  const zoneLight = new THREE.PointLight(0xff2a2a, 5.2, 72, 0.75)
  const hoverLight = new THREE.PointLight(0xff2a2a, 0, 32, 0.7)
  scene.add(ambientLight, hemiLight, camLight, zoneLight, hoverLight)

  // Procedural Upside Down storm sky dome
  const skyGeom = trackGeom(new THREE.SphereGeometry(1050, 32, 16))
  const skyMat = trackMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        t: { value: 0 },
        f: { value: 0 },
      },
      vertexShader:
        'varying vec3 n;void main(){n=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 n;uniform float t,f;void main(){float c=sin(n.x*7.+t*.05)*sin(n.y*11.-t*.04)*sin(n.z*6.+t*.03);vec3 b=mix(vec3(.01,0.,.02),vec3(.25,.02,.07),pow(1.-abs(n.y),2.5));b+=vec3(.12,.01,.03)*smoothstep(.1,.9,c);b+=vec3(.5,.05,.1)*f*(.4+c);gl_FragColor=vec4(b,1.);}',
    }),
  )
  const skyMesh = new THREE.Mesh(skyGeom, skyMat)
  scene.add(skyMesh)

  // Shared materials and procedural alpha/shine textures
  const darkMaterial = trackMat(
    new THREE.MeshLambertMaterial({ color: 0x14050c, emissive: 0x1a0208 }),
  )

  const glowMat = (color, opacity = 1) =>
    trackMat(
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        blending: ADD,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    )

  const edgedBox = (geom, color) => {
    trackGeom(geom)
    const mesh = new THREE.Mesh(geom, darkMaterial)
    const edges = trackGeom(new THREE.EdgesGeometry(geom))
    const lineMat = trackMat(new THREE.LineBasicMaterial({ color }))
    mesh.add(new THREE.LineSegments(edges, lineMat))
    return mesh
  }

  const beamAlphaTex = (() => {
    const c = makeCanvas(4, 256)
    const x = c.getContext('2d')
    const g = x.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(1, '#000000')
    x.fillStyle = g
    x.fillRect(0, 0, 4, 256)
    return trackTex(new THREE.CanvasTexture(c))
  })()

  const createBeam = (color, height, radius, opacity = 0.2) => {
    const geom = trackGeom(new THREE.CylinderGeometry(radius * 0.15, radius, height, 24, 1, true))
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        blending: ADD,
        depthWrite: false,
        side: THREE.DoubleSide,
        alphaMap: beamAlphaTex,
      }),
    )
    return new THREE.Mesh(geom, mat)
  }

  const createNeonSign = (label, hexColor, worldWidth) => {
    const c = makeCanvas(1024, 256)
    const x = c.getContext('2d')
    x.font = '700 124px "ITC Benguiat Condensed Bold", "Bebas Neue", serif'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillStyle = hexColor
    x.shadowColor = hexColor
    x.shadowBlur = 28
    x.fillText(label, 512, 134, 960)
    const tex = trackTex(new THREE.CanvasTexture(c))
    tex.colorSpace = THREE.SRGBColorSpace
    const geom = trackGeom(new THREE.PlaneGeometry(worldWidth, worldWidth / 4))
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        blending: ADD,
        depthWrite: false,
      }),
    )
    return new THREE.Mesh(geom, mat)
  }

  const shineTemplateTex = (() => {
    const c = makeCanvas(128, 128)
    const x = c.getContext('2d')
    const g = x.createLinearGradient(0, 0, 128, 128)
    ;['#000', '#000', '#fff', '#000', '#000'].forEach((stopColor, idx) => {
      g.addColorStop([0, 0.4, 0.5, 0.6, 1][idx], stopColor)
    })
    x.fillStyle = g
    x.fillRect(0, 0, 128, 128)
    return trackTex(new THREE.CanvasTexture(c))
  })()

  // Matrix rain screens for Tech Team zone
  const techScreens = [0, 1, 2].map(() => {
    const c = makeCanvas(128, 128)
    const x = c.getContext('2d')
    x.fillStyle = '#001018'
    x.fillRect(0, 0, 128, 128)
    const t = trackTex(new THREE.CanvasTexture(c))
    t.colorSpace = THREE.SRGBColorSpace
    return {
      ctx: x,
      tex: t,
      drops: Array.from({ length: 16 }, () => Math.random() * 128),
    }
  })

  function updateTechRain() {
    techScreens.forEach((scr) => {
      scr.ctx.fillStyle = 'rgba(0, 12, 18, 0.18)'
      scr.ctx.fillRect(0, 0, 128, 128)
      scr.ctx.fillStyle = '#2ad4ff'
      scr.ctx.font = '9px monospace'
      scr.drops.forEach((y, col) => {
        scr.ctx.fillText(String.fromCharCode(33 + ((Math.random() * 90) | 0)), col * 8, y)
        scr.drops[col] = y > 128 ? randRange(-40, 0) : y + 9
      })
      scr.tex.needsUpdate = true
    })
  }

  // Closed 360-degree 3D loop of all 13 zones
  const N = TEAM_ZONES.length
  const zoneColors = TEAM_ZONES.map((z) => new THREE.Color(z.color))
  const zoneCenters = []
  const zoneGroups = []
  const zoneLightPositions = []
  const curvePoints = []

  TEAM_ZONES.forEach((zone, i) => {
    const theta = (i / N) * TAU
    const center = new V(
      Math.cos(theta) * LOOP_RADIUS,
      Math.sin(theta * 2) * 14,
      Math.sin(theta) * LOOP_RADIUS,
    )
    const fwd = new V(-Math.sin(theta), 0, Math.cos(theta)).normalize()
    const zg = new THREE.Group()
    zg.position.copy(center)
    // Align local +Z toward incoming camera direction (-fwd) so local -Z faces forward along loop
    zg.lookAt(center.clone().addScaledVector(fwd, -zone.cameraDistance))
    scene.add(zg)
    zg.updateMatrixWorld(true)

    zoneCenters.push(center)
    zoneGroups.push(zg)
    zoneLightPositions.push(zg.localToWorld(new V(0, 6, 8)))
    curvePoints.push(
      zg.localToWorld(
        new V(Math.sin(i * 1.7) * 3, 1 + Math.cos(i * 1.1) * 1.5, zone.cameraDistance),
      ),
    )
  })

  const curve = new THREE.CatmullRomCurve3(curvePoints, true, 'catmullrom', 0.5)

  let isDisposed = false
  const portraits = []
  const zonePortraitEntries = TEAM_ZONES.map(() => [])
  const updaters = []
  const sharedCardPlaneGeom = trackGeom(new THREE.PlaneGeometry(2.4, 3.0))
  const sharedFrameGeom = trackGeom(new THREE.BoxGeometry(2.7, 3.3, 0.2))
  const sharedFrameEdgesGeom = trackGeom(new THREE.EdgesGeometry(sharedFrameGeom))

  function createPortraitMesh(member, zone, zoneIdx, motionFn, scale, zoneGroup) {
    if (!member) return
    const group = new THREE.Group()

    const frameMat = trackMat(
      new THREE.MeshLambertMaterial({
        color: 0x14040a,
        emissive: zone.color,
        emissiveIntensity: 0.45,
      }),
    )
    const frame = new THREE.Mesh(sharedFrameGeom, frameMat)
    frame.position.z = -0.12
    const edgeMat = trackMat(new THREE.LineBasicMaterial({ color: zone.color }))
    frame.add(new THREE.LineSegments(sharedFrameEdgesGeom, edgeMat))

    const entry = createPortraitEntry(member, zone, maxAnisotropy, () => isDisposed)
    trackTex(entry.tex)
    zonePortraitEntries[zoneIdx].push(entry)

    const portraitMat = trackMat(new THREE.MeshBasicMaterial({ map: entry.tex }))
    const plane = new THREE.Mesh(sharedCardPlaneGeom, portraitMat)

    const shineTex = trackTex(shineTemplateTex.clone())
    shineTex.needsUpdate = true
    const shineMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: shineTex,
        transparent: true,
        opacity: 0,
        blending: ADD,
        depthWrite: false,
      }),
    )
    const shinePlane = new THREE.Mesh(sharedCardPlaneGeom, shineMat)
    shinePlane.position.z = 0.02

    group.add(frame, plane, shinePlane)
    group.scale.setScalar(scale)
    scene.add(group)

    const record = {
      group,
      plane,
      portraitMat,
      shineMat,
      shineTex,
      entry,
      member,
      zone,
      scale,
      hoverAmt: 0,
      focusAmt: 0,
      pos: new V(),
      look: new V(),
      motionFn: (t, pos, look) => {
        motionFn(t, pos, look)
        pos.applyMatrix4(zoneGroup.matrixWorld)
        look.applyMatrix4(zoneGroup.matrixWorld)
      },
    }
    plane.userData.portrait = record
    portraits.push(record)
  }

  // Helper to create local-space instanced decorative meshes attached to a zoneGroup
  const instancedAnimators = []
  const dummyObj = new THREE.Object3D()

  function addInstancedCluster(zoneGroup, geom, mat, specs) {
    trackGeom(geom)
    trackMat(mat)
    const inst = new THREE.InstancedMesh(geom, mat, specs.length)
    specs.forEach((s, idx) => {
      dummyObj.position.copy(s.pos)
      dummyObj.rotation.set(s.rx || 0, s.ry || 0, s.rz || 0)
      dummyObj.scale.setScalar(s.scale ?? 1)
      dummyObj.updateMatrix()
      inst.setMatrixAt(idx, dummyObj.matrix)
    })
    inst.instanceMatrix.needsUpdate = true
    zoneGroup.add(inst)
    instancedAnimators.push((t) => {
      specs.forEach((s, idx) => {
        dummyObj.position.set(
          s.pos.x,
          s.pos.y + (s.bobAmp ? Math.sin(t * (s.bobSpeed || 1) + s.phase) * s.bobAmp : 0),
          s.pos.z,
        )
        dummyObj.rotation.set(
          (s.rx || 0) + t * (s.spinX || 0),
          (s.ry || 0) + t * (s.spinY || 0),
          (s.rz || 0) + t * (s.spinZ || 0),
        )
        dummyObj.scale.setScalar(s.scale ?? 1)
        dummyObj.updateMatrix()
        inst.setMatrixAt(idx, dummyObj.matrix)
      })
      inst.instanceMatrix.needsUpdate = true
    })
    return inst
  }

  // Bespoke 3D stage builders mapped 1:1 to all 13 Synchronize Season 5 team zones
  const ZONE_BUILDERS = {
    // 0: Coordinators (5) — Command Chamber
    coordinators: (zg, c, P, A, U) => {
      P(0, fixedPos(-4.6, 3.1, -2.5, 0, 2.2, 26), 1.52)
      P(1, fixedPos(4.6, 3.1, -2.5, 0, 2.2, 26), 1.52)
      P(2, fixedPos(-9.2, -1.2, 2.2, 0, -0.5, 22), 1.42)
      P(3, fixedPos(0, -1.3, 3.8, 0, -0.5, 24), 1.44)
      P(4, fixedPos(9.2, -1.2, 2.2, 0, -0.5, 22), 1.42)

      const core = A(
        new THREE.Mesh(
          trackGeom(new THREE.IcosahedronGeometry(2.4, 1)),
          trackMat(
            new THREE.MeshBasicMaterial({
              color: c,
              wireframe: true,
              transparent: true,
              opacity: 0.72,
            }),
          ),
        ),
        0,
        3.2,
        -6.8,
      )
      U((t) => {
        core.rotation.y = t * 0.5
        core.rotation.x = t * 0.22
      })

      A(edgedBox(new THREE.CylinderGeometry(16, 16, 0.5, 48), c), 0, -5.2, 0)
      ;[-14, -8, -2].forEach((z) => {
        A(
          new THREE.Mesh(
            trackGeom(new THREE.TorusGeometry(15.5, 0.18, 8, 64, PI)),
            glowMat(c, 0.82),
          ),
          0,
          -5.2,
          z,
        )
      })
      ;[4.5, 8, 11.5].forEach((r) => {
        const ring = A(
          new THREE.Mesh(trackGeom(new THREE.RingGeometry(r, r + 0.16, 64)), glowMat(c, 0.7)),
          0,
          -4.9,
          0,
        )
        ring.rotation.x = -PI / 2
      })
    },

    // 1: Treasury (2) — Twin Vault Monoliths lit from below
    treasury: (zg, c, P, A, U) => {
      ;[-5.8, 5.8].forEach((x, j) => {
        P(j, fixedPos(x, 0.7, 0.6, x * 0.3, 0.4, 28), 1.88)
        A(edgedBox(new THREE.BoxGeometry(6.8, 13.5, 1), c), x, 1.5, -1.2)
        A(edgedBox(new THREE.BoxGeometry(8, 0.7, 4), c), x, -6.2, 0)
        const b = createBeam(c, 45, 5, 0.2)
        b.rotation.z = PI
        A(b, x, 16, -0.5)
      })
      const h1 = A(
        new THREE.Mesh(trackGeom(new THREE.TorusGeometry(15.5, 0.12, 6, 5)), glowMat(c)),
        0,
        2.5,
        -9,
      )
      const h2 = A(
        new THREE.Mesh(trackGeom(new THREE.TorusGeometry(11.5, 0.08, 6, 64)), glowMat(c, 0.65)),
        0,
        2.5,
        -9,
      )
      U((t) => {
        h1.rotation.z = t * 0.1
        h2.rotation.z = -t * 0.15
      })
    },

    // 2: Events Team (4) — Stage & Swinging Spotlights
    events: (zg, c, P, A, U) => {
      P(0, fixedPos(-4.8, -0.6, 2.8, -1.2, -0.4, 28), 1.48)
      P(1, fixedPos(4.8, -0.6, 2.8, 1.2, -0.4, 28), 1.48)
      P(2, fixedPos(-9.4, 3.7, -2.6, -2.5, 3.2, 28), 1.42)
      P(3, fixedPos(9.4, 3.7, -2.6, 2.5, 3.2, 28), 1.42)

      A(edgedBox(new THREE.BoxGeometry(30, 0.8, 12), c), 0, -4.6, 0)
      A(
        new THREE.Mesh(
          trackGeom(new THREE.TorusGeometry(16.5, 0.28, 8, 48, PI)),
          glowMat(c, 0.88),
        ),
        0,
        -4.2,
        -5,
      )
      A(
        new THREE.Mesh(trackGeom(new THREE.TorusGeometry(3, 0.15, 8, 48)), glowMat(c)),
        0,
        5.2,
        -5,
      )

      const spots = [-12, -6, 0, 6, 12].map((x, k) => {
        const g = new THREE.Group()
        const b = createBeam(c, 26, 4, 0.22)
        b.position.y = -13
        g.add(b)
        A(g, x, 14, 0)
        return [g, k]
      })
      U((t) => {
        spots.forEach(([g, k]) => {
          g.rotation.z = Math.sin(t * 0.8 + k) * 0.45
          g.rotation.x = Math.cos(t * 0.6 + k * 2) * 0.35
        })
      })
    },

    // 3: Decor (1) — Solo Crystalline Pavilion
    decor: (zg, c, P, A, U) => {
      P(0, fixedPos(0, 0.7, 1.4, 0, 0.5, 26), 1.98)
      A(edgedBox(new THREE.CylinderGeometry(4.6, 5.4, 0.7, 6), c), 0, -3.9, 0.5)
      const beamTop = createBeam(c, 36, 4.5, 0.22)
      beamTop.rotation.z = PI
      A(beamTop, 0, 14, -0.5)

      const ringOuter = A(
        new THREE.Mesh(trackGeom(new THREE.TorusGeometry(9.5, 0.13, 6, 6)), glowMat(c, 0.85)),
        0,
        0.8,
        -3,
      )
      const ringInner = A(
        new THREE.Mesh(trackGeom(new THREE.TorusGeometry(6.8, 0.08, 6, 64)), glowMat(c, 0.65)),
        0,
        0.8,
        -2,
      )
      U((t) => {
        ringOuter.rotation.z = t * 0.18
        ringOuter.rotation.y = Math.sin(t * 0.25) * 0.25
        ringInner.rotation.z = -t * 0.22
        ringInner.rotation.x = Math.cos(t * 0.2) * 0.2
      })

      const shardSpecs = Array.from({ length: 16 }, (_, idx) => {
        const a = (idx / 16) * TAU
        const rad = 10 + (idx % 3) * 2.5
        return {
          pos: new V(Math.cos(a) * rad, randRange(-5, 7), Math.sin(a) * 6 - 3),
          scale: randRange(0.7, 1.3),
          spinX: 0.45,
          spinZ: 0.3,
          bobAmp: 0.6,
          bobSpeed: 0.8 + (idx % 4) * 0.2,
          phase: idx,
        }
      })
      addInstancedCluster(zg, new THREE.CylinderGeometry(0.55, 0.55, 0.22, 6), glowMat(c, 0.55), shardSpecs)
    },

    // 4: Hospitality Team (5) — Lantern Sanctuary
    hospitality: (zg, c, P, A, U, Ln) => {
      const slots = [
        [-8.5, 2.7, -2.2],
        [0, 3.2, -3.5],
        [8.5, 2.7, -2.2],
        [-4.8, -1.6, 2.8],
        [4.8, -1.6, 2.8],
      ]
      slots.forEach(([x, y, z], j) => {
        P(j, fixedPos(x, y, z, x * 0.12, y, 24), 1.38)
        A(edgedBox(new THREE.CylinderGeometry(3, 3.4, 0.5, 40), c), x, y - 3.3, z)
        const r = A(
          new THREE.Mesh(trackGeom(new THREE.TorusGeometry(3.6, 0.07, 6, 64)), glowMat(c)),
          x,
          y - 3.0,
          z,
        )
        r.rotation.x = PI / 2
      })

      const lanternSpecs = []
      const linePoints = []
      for (let k = 0; k < 42; k += 1) {
        const x = randRange(-22, 22)
        const y = randRange(3.5, 15.5)
        const z = randRange(-14, 6)
        linePoints.push(new V(x, y, z), new V(x, y + 30, z))
        lanternSpecs.push({
          pos: new V(x, y, z),
          scale: randRange(0.32, 0.55),
          bobAmp: 0.5,
          bobSpeed: 1,
          phase: k,
        })
      }
      Ln(linePoints)
      addInstancedCluster(zg, new THREE.SphereGeometry(1, 10, 10), glowMat(0xffa860, 0.92), lanternSpecs)
    },

    // 5: Volunteer Leads (2) — Twin Beacon Platforms
    volunteers: (zg, c, P, A, U, Ln) => {
      const pLeft = new V(-6.0, -3.1, 0.5)
      const pRight = new V(6.0, -3.1, 0.5)
      ;[
        [pLeft, 0],
        [pRight, 1],
      ].forEach(([pt, j]) => {
        P(j, fixedPos(pt.x, pt.y + 3.8, pt.z, pt.x * 0.2, pt.y + 3.4, 26), 1.72)
        A(edgedBox(new THREE.CylinderGeometry(3.8, 4.4, 0.65, 6), c), pt.x, pt.y, pt.z)
        const beamH = createBeam(c, 28, 3.2, 0.16)
        beamH.rotation.z = PI
        A(beamH, pt.x, pt.y + 13, pt.z - 0.5)
      })
      Ln([pLeft, new V(0, 1.8, -2.5), new V(0, 1.8, -2.5), pRight])

      const diamond = A(
        new THREE.Mesh(
          trackGeom(new THREE.OctahedronGeometry(2.1, 0)),
          trackMat(
            new THREE.MeshBasicMaterial({
              color: c,
              wireframe: true,
              transparent: true,
              opacity: 0.78,
            }),
          ),
        ),
        0,
        1.8,
        -2.5,
      )
      U((t) => {
        diamond.rotation.y = t * 0.55
        diamond.rotation.z = Math.sin(t * 0.3) * 0.2
      })

      const shardSpecs = Array.from({ length: 14 }, (_, idx) => ({
        pos: new V(randRange(-15, 15), randRange(-7, 9), randRange(-8, 5)),
        scale: 1,
        spinX: 0.4,
        spinZ: 0.3,
        phase: idx,
      }))
      addInstancedCluster(zg, new THREE.CylinderGeometry(0.5, 0.5, 0.2, 6), glowMat(c, 0.5), shardSpecs)
    },

    // 6: Media & PR (1) — Broadcast Station
    'media-pr': (zg, c, P, A, U) => {
      P(0, fixedPos(0, 0.6, 1.4, 0, 0.5, 26), 1.95)
      const bCenter = createBeam(c, 24, 3.6, 0.24)
      bCenter.rotation.z = PI
      A(bCenter, 0, 5.5, -0.5)
      const floorRing = A(
        new THREE.Mesh(trackGeom(new THREE.RingGeometry(2.8, 3.2, 48)), glowMat(c, 0.85)),
        0,
        -3.9,
        1.0,
      )
      floorRing.rotation.x = -PI / 2

      ;[-10.2, 10.2].forEach((x) => {
        A(edgedBox(new THREE.BoxGeometry(3.2, 9.5, 0.6), c), x, 0.5, -3.5)
        const bSide = createBeam(c, 16, 2.2, 0.2)
        bSide.rotation.z = PI
        A(bSide, x, 6, -3.5)
        const rSide = A(
          new THREE.Mesh(trackGeom(new THREE.RingGeometry(2.2, 2.5, 40)), glowMat(c, 0.72)),
          x,
          -4.3,
          -3.5,
        )
        rSide.rotation.x = -PI / 2
      })

      const sign = A(createNeonSign('BROADCAST', '#ff3ad0', 38), 0, 11.2, -13)
      U(() => {
        sign.material.opacity = Math.random() < 0.03 ? 0.32 : 1
      })
    },

    // 7: Design & GD (3) — Hexagonal Floating Atelier
    'design-gd': (zg, c, P, A, U, Ln) => {
      const hexPts = [
        [0, 2.4, -2.5],
        [-7.6, -1.2, 1.2],
        [7.6, -1.2, 1.2],
      ]
      const lineNodes = hexPts.map(([x, y, z]) => new V(x, y - 2.9, z))
      hexPts.forEach(([x, y, z], j) => {
        P(j, fixedPos(x, y, z, x * 0.2, y, 28), j === 0 ? 1.62 : 1.5)
        A(edgedBox(new THREE.CylinderGeometry(3.4, 4.0, 0.6, 6), c), x, y - 3.1, z)
      })
      Ln([lineNodes[1], lineNodes[0], lineNodes[0], lineNodes[2], lineNodes[1], lineNodes[2]])

      const shardSpecs = Array.from({ length: 16 }, (_, idx) => ({
        pos: new V(randRange(-16, 16), randRange(-7, 9), randRange(-8, 6)),
        scale: randRange(0.8, 1.3),
        spinX: 0.4,
        spinZ: 0.3,
        phase: idx,
      }))
      addInstancedCluster(zg, new THREE.CylinderGeometry(0.5, 0.5, 0.2, 6), glowMat(c, 0.52), shardSpecs)
    },

    // 8: Tech Team (3) — Matrix Control Room (clear spacing, non-overlapping hologram)
    tech: (zg, c, P, A, U) => {
      // Three Tech Lead cards spaced cleanly across middle bay with generous margin
      const portraitAngles = [-0.38, 0, 0.38]
      portraitAngles.forEach((ang, idx) => {
        const px = Math.sin(ang) * 13
        const pz = 5 - Math.cos(ang) * 13
        P(idx, fixedPos(px, 0.45, pz, 0, 0.45, 5, 0.08), 1.36)
      })

      // Top & bottom curved Matrix CRT rows + outer left/right flanking screens on middle row
      const lookAnchor = new V()
      for (let r = -1; r < 2; r += 1) {
        const y = r === 1 ? 5.2 : r === -1 ? -4.8 : 0.45
        for (let k = 0; k < 11; k += 1) {
          // Leave slots 2..8 open on middle row so nothing overlaps the 3 Tech portraits
          if (r === 0 && k >= 2 && k <= 8) continue
          const a = (k - 5) * 0.175
          const x = Math.sin(a) * 13
          const z = 5 - Math.cos(a) * 13
          const screenGeom = trackGeom(
            new THREE.PlaneGeometry(r === 0 ? 1.2 : 2.1, r === 0 ? 3.5 : 2.5),
          )
          const screenMat = trackMat(
            new THREE.MeshBasicMaterial({
              map: techScreens[(k + r + 3) % 3].tex,
              color: 0x88ddff,
            }),
          )
          const scr = new THREE.Mesh(screenGeom, screenMat)
          A(scr, x, y, z)
          lookAnchor.set(0, y, 5).applyMatrix4(zg.matrixWorld)
          scr.lookAt(lookAnchor)
          const edgeGeom = trackGeom(new THREE.EdgesGeometry(screenGeom))
          scr.add(
            new THREE.LineSegments(edgeGeom, trackMat(new THREE.LineBasicMaterial({ color: c }))),
          )
        }
      }

      // Console desk + holographic knot positioned cleanly below the portrait bay
      A(edgedBox(new THREE.BoxGeometry(16, 0.75, 3), c), 0, -6.2, 3.5)
      const knot = A(
        new THREE.Mesh(
          trackGeom(new THREE.TorusKnotGeometry(0.82, 0.17, 72, 8)),
          trackMat(new THREE.MeshBasicMaterial({ color: c, wireframe: true })),
        ),
        0,
        -3.5,
        3.5,
      )
      U((t) => {
        knot.rotation.x = t * 0.4
        knot.rotation.y = t * 0.6
      })
    },

    // 9: Sponsorship Team (2) — Dimensional Gyroscopic Rings
    sponsorship: (zg, c, P, A, U) => {
      const rings = [7.5, 10.5, 13.5].map((r) =>
        A(
          new THREE.Mesh(trackGeom(new THREE.TorusGeometry(r, 0.14, 8, 96)), glowMat(c, 0.8)),
          0,
          0,
          -2,
        ),
      )
      U((t) => {
        rings[0].rotation.x = t * 0.3
        rings[1].rotation.y = t * 0.25
        rings[2].rotation.x = -t * 0.2
        rings[2].rotation.y = t * 0.15
      })
      for (let j = 0; j < 2; j += 1) {
        P(
          j,
          (t, pos, look) => {
            const a = j * PI + t * 0.16
            pos.set(Math.cos(a) * 6.8, Math.sin(a) * 3.0, Math.sin(a) * 1.4 + 2.2)
            look.set(pos.x * 0.15, pos.y * 0.15, 28)
          },
          1.66,
        )
      }
      A(new THREE.Mesh(trackGeom(new THREE.SphereGeometry(1.6, 24, 24)), glowMat(c, 0.9)), 0, 0, -4)
    },

    // 10: Logistics Team (2) — Sky Bridges & Cargo
    logistics: (zg, c, P, A, U, Ln) => {
      const platforms = [
        new V(-11, -1.8, 1.5),
        new V(-4.2, 1.8, -3.5),
        new V(4.2, -1.2, -3.5),
        new V(11, 1.4, 1.0),
      ]
      platforms.forEach((pt, idx) => {
        A(edgedBox(new THREE.BoxGeometry(5.6, 0.7, 4.4), c), pt.x, pt.y, pt.z)
        if (idx > 0) Ln([platforms[idx - 1], pt])
      })
      P(0, fixedPos(-6.8, 1.4, 0.6, -2, 1.2, 28), 1.66)
      P(1, fixedPos(6.8, 1.4, 0.6, 2, 1.2, 28), 1.66)

      const packets = platforms.slice(1).map(() =>
        A(new THREE.Mesh(trackGeom(new THREE.SphereGeometry(0.36, 8, 8)), glowMat(0xffffff)), 0, 0, 0),
      )
      U((t) => {
        packets.forEach((m, k) => {
          m.position.lerpVectors(platforms[k], platforms[k + 1], (t * 0.34 + k * 0.31) % 1)
        })
      })

      const crateSpecs = Array.from({ length: 16 }, (_, idx) => ({
        pos: new V(randRange(-18, 18), randRange(-8, 9), randRange(-10, 6)),
        scale: 1,
        spinX: 0.3,
        spinY: 0.22,
        phase: idx,
      }))
      const crateMat = trackMat(
        new THREE.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: 0.65 }),
      )
      addInstancedCluster(zg, new THREE.BoxGeometry(1, 1, 1), crateMat, crateSpecs)
    },

    // 11: Hackathon (2) — Overclock Reactor
    hackathon: (zg, c, P, A, U) => {
      ;[-6.2, 6.2].forEach((x, j) => {
        P(j, fixedPos(x, 0.7, 0.8, x * 0.25, 0.6, 28), 1.68)
        A(edgedBox(new THREE.CylinderGeometry(3.2, 3.8, 0.65, 8), c), x, -3.5, 0.6)
        const b = createBeam(c, 32, 3.6, 0.2)
        b.rotation.z = PI
        A(b, x, 13, -0.5)
      })
      const reactor = A(
        new THREE.Mesh(
          trackGeom(new THREE.OctahedronGeometry(2.2, 1)),
          trackMat(
            new THREE.MeshBasicMaterial({ color: c, wireframe: true, transparent: true, opacity: 0.75 }),
          ),
        ),
        0,
        0.8,
        -4.5,
      )
      const r1 = A(
        new THREE.Mesh(trackGeom(new THREE.TorusGeometry(9.5, 0.14, 8, 8)), glowMat(c, 0.72)),
        0,
        0.8,
        -7,
      )
      U((t) => {
        reactor.rotation.y = t * 0.6
        reactor.rotation.x = t * 0.35
        r1.rotation.z = -t * 0.25
      })
    },

    // 12: DSA (2) — The Finale Loop Gate & Graph Nexus
    dsa: (zg, c, P, A, U, Ln) => {
      ;[-5.8, 5.8].forEach((x, j) => {
        P(j, fixedPos(x, 0.6, 1.6, 0, 0.4, 24), 1.72)
      })
      const centerBeam = createBeam(c, 90, 4.2, 0.25)
      centerBeam.rotation.z = PI
      A(centerBeam, 0, 38, -2)
      A(edgedBox(new THREE.CylinderGeometry(18, 18, 0.5, 64), c), 0, -5.4, 0)

      const floorRings = [4, 7, 10, 13, 16].map((r) => {
        const m = A(
          new THREE.Mesh(trackGeom(new THREE.RingGeometry(r, r + 0.18, 64)), glowMat(c, 0.8)),
          0,
          -5,
          0,
        )
        m.rotation.x = -PI / 2
        return m
      })

      const graphNodes = [
        new V(-9, 7, -8),
        new V(-3, 10, -10),
        new V(3, 10, -10),
        new V(9, 7, -8),
        new V(0, 5, -9),
      ]
      graphNodes.forEach((gn) => {
        A(
          new THREE.Mesh(trackGeom(new THREE.SphereGeometry(0.45, 12, 12)), glowMat(c, 0.9)),
          gn.x,
          gn.y,
          gn.z,
        )
      })
      Ln([
        graphNodes[0],
        graphNodes[1],
        graphNodes[1],
        graphNodes[2],
        graphNodes[2],
        graphNodes[3],
        graphNodes[0],
        graphNodes[4],
        graphNodes[4],
        graphNodes[3],
        graphNodes[1],
        graphNodes[4],
      ])

      A(new THREE.Mesh(trackGeom(new THREE.TorusGeometry(22, 0.35, 8, 96)), glowMat(c)), 0, 6, -14)
      const gateInner = A(
        new THREE.Mesh(trackGeom(new THREE.TorusGeometry(18, 0.1, 8, 96)), glowMat(c, 0.7)),
        0,
        6,
        -14,
      )
      A(createNeonSign('SYNCHRONIZE SEASON 5', TEAM_ZONES[N - 1].hex, 28), 0, 13.6, -11)

      U((t) => {
        gateInner.rotation.z = t * 0.2
        floorRings.forEach((m, i) => {
          m.material.opacity = 0.4 + 0.5 * Math.abs(Math.sin(t * 1.2 - i * 0.6))
        })
      })
    },
  }

  // Build all 13 zones in local space attached to their oriented zoneGroup
  TEAM_ZONES.forEach((zone, i) => {
    const zg = zoneGroups[i]
    const addAt = (obj, x, y, z) => {
      obj.position.set(x, y, z)
      zg.add(obj)
      return obj
    }
    const addPortrait = (memberIdx, fn, scale) =>
      createPortraitMesh(zone.members[memberIdx], zone, i, fn, scale, zg)
    const addUpdater = (fn) => updaters.push(fn)
    const lineMat = trackMat(
      new THREE.LineBasicMaterial({ color: zone.color, transparent: true, opacity: 0.55 }),
    )
    const addLines = (pointPairs) => {
      const geom = trackGeom(new THREE.BufferGeometry().setFromPoints(pointPairs))
      zg.add(new THREE.LineSegments(geom, lineMat))
    }

    const builder = ZONE_BUILDERS[zone.id]
    if (builder) {
      builder(zg, zone.color, addPortrait, addAt, addUpdater, addLines)
    }
  })

  // Dimensional portal gates between all N zones around the closed loop (including 12 -> 0)
  for (let i = 0; i < N; i += 1) {
    const u = (i + 0.5) / N
    const pos = curve.getPoint(u)
    const tangent = curve.getTangent(u)
    const color = TEAM_ZONES[i].color
    const portalGroup = new THREE.Group()
    const outer = new THREE.Mesh(trackGeom(new THREE.TorusGeometry(9, 0.3, 8, 80)), glowMat(color))
    const inner = new THREE.Mesh(
      trackGeom(new THREE.TorusGeometry(7, 0.08, 6, 80)),
      glowMat(color, 0.7),
    )
    const membrane = new THREE.Mesh(
      trackGeom(new THREE.CircleGeometry(8.8, 48)),
      glowMat(color, 0.06),
    )
    portalGroup.add(outer, inner, membrane)
    portalGroup.position.copy(pos)
    portalGroup.lookAt(pos.clone().add(tangent))
    scene.add(portalGroup)
    updaters.push((t) => {
      inner.rotation.z = t * 0.3 * (i % 2 ? 1 : -1)
    })
  }

  // Hanging organic Upside Down vines distributed evenly around the 360-degree loop
  const vineMat = trackMat(
    new THREE.MeshLambertMaterial({ color: 0x1c0509, emissive: 0x2a0308 }),
  )
  const vineCount = 48
  for (let k = 0; k < vineCount; k += 1) {
    const theta = randRange(0, TAU)
    const r = LOOP_RADIUS + (Math.random() < 0.5 ? -1 : 1) * randRange(24, 62)
    const cx = Math.cos(theta) * r
    const cz = Math.sin(theta) * r
    const cy = Math.sin(theta * 2) * 14
    const pts = Array.from(
      { length: 6 },
      (_, j) => new V(cx + randRange(-5, 5), cy + 68 - j * 20, cz + randRange(-5, 5)),
    )
    const vineGeom = trackGeom(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, randRange(0.3, 0.9), 5),
    )
    scene.add(new THREE.Mesh(vineGeom, vineMat))
  }

  // Floating rocks rendered via 1 InstancedMesh distributed around the loop
  const isInitialCompact = window.innerWidth <= 860
  const rockCount = isInitialCompact ? 65 : 100
  const rockGeom = trackGeom(new THREE.IcosahedronGeometry(1, 0))
  const rockMat = trackMat(
    new THREE.MeshLambertMaterial({ color: 0x1a0509, emissive: 0x240308, flatShading: true }),
  )
  const rockInst = new THREE.InstancedMesh(rockGeom, rockMat, rockCount)
  const rockData = Array.from({ length: rockCount }, () => {
    const theta = randRange(0, TAU)
    const r = LOOP_RADIUS + (Math.random() < 0.5 ? -1 : 1) * randRange(32, 74)
    return {
      pos: new V(
        Math.cos(theta) * r,
        Math.sin(theta * 2) * 14 + randRange(-34, 52),
        Math.sin(theta) * r,
      ),
      scale: randRange(2, 9),
      rx: randRange(0, TAU),
      ry: randRange(0, TAU),
      speed: randRange(0.05, 0.2),
    }
  })
  scene.add(rockInst)

  // Floating Upside Down ash spores distributed around the loop
  const sporeTex = (() => {
    const c = makeCanvas(64, 64)
    const x = c.getContext('2d')
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(1, 'rgba(255, 255, 255, 0)')
    x.fillStyle = g
    x.fillRect(0, 0, 64, 64)
    const tex = trackTex(new THREE.CanvasTexture(c))
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  })()

  const sporeCount = isInitialCompact ? 1500 : 2800
  const sporePositions = new Float32Array(sporeCount * 3)
  const sporeBaseY = new Float32Array(sporeCount)
  for (let k = 0; k < sporeCount; k += 1) {
    const theta = randRange(0, TAU)
    const r = LOOP_RADIUS + randRange(-76, 76)
    const baseY = Math.sin(theta * 2) * 14
    sporeBaseY[k] = baseY
    sporePositions[k * 3] = Math.cos(theta) * r
    sporePositions[k * 3 + 1] = baseY + randRange(-32, 58)
    sporePositions[k * 3 + 2] = Math.sin(theta) * r
  }
  const sporeGeom = trackGeom(new THREE.BufferGeometry())
  sporeGeom.setAttribute('position', new THREE.BufferAttribute(sporePositions, 3))
  const sporeMat = trackMat(
    new THREE.PointsMaterial({
      size: 0.45,
      map: sporeTex,
      color: 0xff5040,
      transparent: true,
      opacity: 0.75,
      blending: ADD,
      depthWrite: false,
    }),
  )
  scene.add(new THREE.Points(sporeGeom, sporeMat))

  // Priority & proximity lazy photo loader (does not flood network on initial load)
  let trickleTimer = 0
  let trickleIdx = 0

  const prioritizePhotosAround = (centerIdx, highPriority = false) => {
    const offsets = [0, 1, -1, 2, -2]
    offsets.forEach((off) => {
      const zIdx = (((centerIdx + off) % N) + N) % N
      zonePortraitEntries[zIdx].forEach((entry) => {
        entry.ensureLoaded(highPriority && Math.abs(off) <= 1)
      })
    })
  }

  const scheduleBackgroundPhotoTrickle = () => {
    if (isDisposed) return
    const pending = []
    for (let i = 0; i < N && pending.length < 3; i += 1) {
      const zIdx = (trickleIdx + i) % N
      for (const entry of zonePortraitEntries[zIdx]) {
        if (!entry.isLoadedOrStarted()) {
          pending.push(entry)
          if (pending.length >= 3) break
        }
      }
      trickleIdx = (zIdx + 1) % N
    }
    if (pending.length === 0) return
    Promise.all(pending.map((e) => e.ensureLoaded(false))).then(() => {
      if (!isDisposed) {
        trickleTimer = window.setTimeout(scheduleBackgroundPhotoTrickle, 160)
      }
    })
  }

  // Interaction & infinite-loop scroll state
  const raycaster = new THREE.Raycaster()
  const mouseNdc = new THREE.Vector2(9, 9)
  const hitPlanes = portraits.map((p) => p.plane)

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const getLoopSpanPx = () =>
    Math.max(300, document.documentElement.scrollHeight - window.innerHeight)

  const startIdx = ((initialZoneIndex % N) + N) % N
  const initialU = startIdx / N

  let activeZoneIdx = -1
  let loopOffsetU = initialU
  let prog = initialU
  let targetProg = initialU
  let hasTraveled = false
  let touchStartY = 0
  let hoveredPortrait = null
  let focusedPortrait = null
  let focusBlend = 0
  let elapsed = 0
  let flashIntensity = 0
  let fov = 58
  let mx = 0
  let my = 0
  let frameCount = 0
  let needsRaycast = false
  let viewWidth = window.innerWidth
  let viewHeight = window.innerHeight
  let downX = 0
  let downY = 0
  let rafId = 0

  // Pre-allocated scratch vectors to avoid GC pressure inside tick()
  const tmp1 = new V()
  const tmp2 = new V()
  const tmp3 = new V()
  const tmp4 = new V()

  const scrollToZone = (idx) => {
    const targetIdx = ((idx % N) + N) % N
    const loopSpan = getLoopSpanPx()

    const curU = ((targetProg % 1) + 1) % 1
    const targetU = targetIdx / N
    let diff = targetU - curU
    if (diff > 0.5) diff -= 1
    if (diff < -0.5) diff += 1

    let baseScroll = window.scrollY
    let dest = baseScroll + diff * loopSpan
    if (dest < 0) {
      baseScroll += loopSpan
      dest += loopSpan
      prog += 1
      targetProg += 1
      window.scrollTo({ top: baseScroll, behavior: 'instant' })
    } else if (dest > loopSpan) {
      baseScroll -= loopSpan
      dest -= loopSpan
      prog -= 1
      targetProg -= 1
      window.scrollTo({ top: baseScroll, behavior: 'instant' })
    }

    hasTraveled = true
    window.scrollTo({
      top: clamp(dest, 0, loopSpan),
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    })
  }

  const updateAccentCss = (hex) => {
    const el = resolveEl(rootEl)
    if (el) {
      el.style.setProperty('--teams-accent', hex)
    }
  }

  const openPortrait = (portrait, syncScroll = false) => {
    if (!portrait) return
    focusedPortrait = portrait
    hoveredPortrait = null
    canvas.style.cursor = 'default'
    const tip = resolveEl(tooltipEl)
    if (tip) tip.style.opacity = '0'
    if (syncScroll) {
      const zIdx = TEAM_ZONES.indexOf(portrait.zone)
      if (zIdx >= 0) {
        prioritizePhotosAround(zIdx, true)
        const loopSpan = getLoopSpanPx()
        const curU = ((targetProg % 1) + 1) % 1
        let diff = zIdx / N - curU
        if (diff > 0.5) diff -= 1
        if (diff < -0.5) diff += 1
        targetProg += diff
        const nextScroll = ((window.scrollY + diff * loopSpan) % loopSpan + loopSpan) % loopSpan
        window.scrollTo({ top: nextScroll, behavior: 'instant' })
      }
    }
    updateAccentCss(portrait.zone.hex)
    document.documentElement.style.overflow = 'hidden'
    onFocusChange?.({
      member: portrait.member,
      zone: portrait.zone,
    })
  }

  const closeFocus = () => {
    if (!focusedPortrait) return
    focusedPortrait = null
    document.documentElement.style.overflow = ''
    const tip = resolveEl(tooltipEl)
    if (tip) tip.style.opacity = '0'
    if (activeZoneIdx >= 0 && TEAM_ZONES[activeZoneIdx]) {
      updateAccentCss(TEAM_ZONES[activeZoneIdx].hex)
    }
    onFocusChange?.(null)
  }

  const stepFocusMember = (delta) => {
    if (!focusedPortrait) return
    const idx = portraits.indexOf(focusedPortrait)
    if (idx < 0) return
    const nextIdx = (idx + delta + portraits.length) % portraits.length
    openPortrait(portraits[nextIdx], true)
  }

  const setPointerFromEvent = (e) => {
    mouseNdc.set((e.clientX / viewWidth) * 2 - 1, -(e.clientY / viewHeight) * 2 + 1)
    mx = mouseNdc.x
    my = mouseNdc.y
    needsRaycast = true

    const tip = resolveEl(tooltipEl)
    if (tip && e.pointerType !== 'touch') {
      const tx = clamp(e.clientX + 14, 10, viewWidth - 240)
      const ty = clamp(e.clientY + 16, 10, viewHeight - 48)
      tip.style.transform = `translate3d(${tx}px, ${ty}px, 0)`
    }
  }

  const pickPortrait = () => {
    if (focusedPortrait) {
      hoveredPortrait = null
      return
    }
    raycaster.setFromCamera(mouseNdc, camera)
    const hit = raycaster.intersectObjects(hitPlanes, false)[0]
    hoveredPortrait = hit ? hit.object.userData.portrait : null
  }

  const handlePointerDown = (e) => {
    downX = e.clientX
    downY = e.clientY
  }

  const handlePointerMove = (e) => {
    if (e.pointerType === 'touch') return
    setPointerFromEvent(e)
  }

  const handleCanvasClick = (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10) return

    mouseNdc.set((e.clientX / viewWidth) * 2 - 1, -(e.clientY / viewHeight) * 2 + 1)
    mx = mouseNdc.x
    my = mouseNdc.y

    if (focusedPortrait) {
      closeFocus()
      return
    }

    pickPortrait()
    if (hoveredPortrait) {
      openPortrait(hoveredPortrait)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      closeFocus()
    } else if (focusedPortrait && (e.key === 'ArrowRight' || e.key === 'ArrowDown')) {
      e.preventDefault()
      stepFocusMember(1)
    } else if (focusedPortrait && (e.key === 'ArrowLeft' || e.key === 'ArrowUp')) {
      e.preventDefault()
      stepFocusMember(-1)
    } else if (!focusedPortrait && ['ArrowDown', 'PageDown', ' '].includes(e.key)) {
      e.preventDefault()
      scrollToZone((Math.max(0, activeZoneIdx) + 1) % N)
    } else if (!focusedPortrait && ['ArrowUp', 'PageUp'].includes(e.key)) {
      e.preventDefault()
      scrollToZone((Math.max(0, activeZoneIdx) - 1 + N) % N)
    }
  }

  const handleResize = () => {
    viewWidth = canvas.clientWidth || document.documentElement.clientWidth || window.innerWidth
    viewHeight = canvas.clientHeight || document.documentElement.clientHeight || window.innerHeight
    renderer.setSize(viewWidth, viewHeight, false)
    camera.aspect = viewWidth / Math.max(1, viewHeight)
    camera.updateProjectionMatrix()
    needsRaycast = true
  }

  const handleContextLost = (e) => {
    e.preventDefault()
    if (rafId) cancelAnimationFrame(rafId)
  }

  const handleWheelWrap = (e) => {
    if (focusedPortrait) return
    const loopSpan = getLoopSpanPx()
    if (window.scrollY <= 3 && e.deltaY < 0) {
      prog += 1
      targetProg += 1
      window.scrollTo({ top: loopSpan - 5, behavior: 'instant' })
    } else if (window.scrollY >= loopSpan - 3 && e.deltaY > 0) {
      prog -= 1
      targetProg -= 1
      window.scrollTo({ top: 5, behavior: 'instant' })
    }
  }

  const handleTouchStartWrap = (e) => {
    if (e.touches && e.touches[0]) {
      touchStartY = e.touches[0].clientY
    }
  }

  const handleTouchMoveWrap = (e) => {
    if (focusedPortrait || !e.touches || !e.touches[0]) return
    const dy = e.touches[0].clientY - touchStartY
    const loopSpan = getLoopSpanPx()
    if (window.scrollY <= 3 && dy > 16) {
      prog += 1
      targetProg += 1
      window.scrollTo({ top: loopSpan - 5, behavior: 'instant' })
      touchStartY = e.touches[0].clientY
    } else if (window.scrollY >= loopSpan - 3 && dy < -16) {
      prog -= 1
      targetProg -= 1
      window.scrollTo({ top: 5, behavior: 'instant' })
      touchStartY = e.touches[0].clientY
    }
  }

  handleResize()
  canvas.addEventListener('pointerdown', handlePointerDown, { passive: true })
  canvas.addEventListener('pointermove', handlePointerMove, { passive: true })
  canvas.addEventListener('click', handleCanvasClick)
  canvas.addEventListener('webglcontextlost', handleContextLost)
  window.addEventListener('resize', handleResize)
  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('wheel', handleWheelWrap, { passive: true })
  window.addEventListener('touchstart', handleTouchStartWrap, { passive: true })
  window.addEventListener('touchmove', handleTouchMoveWrap, { passive: true })

  let lastTime = performance.now()
  let fontsReadyTriggered = false

  function tick(now) {
    if (isDisposed) return
    rafId = requestAnimationFrame(tick)

    const dt = Math.min(0.05, (now - lastTime) / 1000)
    lastTime = now
    elapsed += dt
    frameCount += 1

    const loopSpan = getLoopSpanPx()
    if (!focusedPortrait) {
      let sy = window.scrollY
      if (hasTraveled && sy >= loopSpan - 2) {
        sy = 4
        prog -= 1
        window.scrollTo({ top: sy, behavior: 'instant' })
      } else if (hasTraveled && sy <= 1 && deltaProg < -0.002) {
        sy = loopSpan - 4
        prog += 1
        window.scrollTo({ top: sy, behavior: 'instant' })
      }
      targetProg = loopOffsetU + sy / loopSpan
      if (Math.abs(targetProg - initialU) > 0.015) {
        hasTraveled = true
      }
    }

    const deltaProg = targetProg - prog
    prog += deltaProg * Math.min(1, dt * (prefersReducedMotion ? 10 : 2.6))

    const u = ((prog % 1) + 1) % 1
    const s = u * N
    const idx = Math.floor(s) % N
    const nextIdx = (idx + 1) % N
    const frac = s - Math.floor(s)
    const easedFrac = smoothstep01((frac - 0.2) / 0.6)

    // Responsive camera geometry based on viewport aspect
    const aspect = camera.aspect
    const narrowFactor = 1 - clamp(aspect / 1.32, 0, 1)
    const baseFov = 58 + narrowFactor * 18
    const speedZoom = prefersReducedMotion ? 0 : Math.min(14, Math.abs(deltaProg) * N * 65)
    fov += (baseFov + speedZoom - fov) * Math.min(1, dt * 3.2)
    camera.fov = fov
    camera.updateProjectionMatrix()

    // Adaptive fog density so pulled-back narrow viewports preserve brightness
    scene.fog.density = baseFogDensity * (1 - narrowFactor * 0.28)

    focusBlend += ((focusedPortrait ? 1 : 0) - focusBlend) * Math.min(1, dt * 4)

    curve.getPoint(((idx + easedFrac) / N) % 1, camera.position)
    const isShortLandscapeView = viewHeight <= 520 && viewWidth > 560
    tmp3.lerpVectors(zoneCenters[idx], zoneCenters[nextIdx], easedFrac)
    tmp3.y += isShortLandscapeView ? 0.45 : 1.5

    // Pull camera cleanly back along sightline on narrow portrait screens so wide stages fit
    if (narrowFactor > 0.01) {
      const curDist = camera.position.distanceTo(tmp3)
      const curTanHalf = Math.tan((camera.fov * PI) / 360)
      const neededDist = 13.4 / Math.max(0.15, curTanHalf * aspect)
      const extraDist = Math.max(narrowFactor * 12, neededDist - curDist)
      tmp4.subVectors(camera.position, tmp3).normalize()
      camera.position.addScaledVector(tmp4, extraDist * (1 - focusBlend))
    }

    if (!prefersReducedMotion) {
      camera.position.y += Math.sin(elapsed * 0.5) * 0.14
    }
    camera.lookAt(tmp3)
    if (!prefersReducedMotion) {
      camera.rotateZ(Math.sin(easedFrac * PI) * 0.085 * (idx % 2 ? -1 : 1))
    }
    camera.translateX(mx * 0.95 * (1 - focusBlend))
    camera.translateY(my * 0.52 * (1 - focusBlend))

    const roundedS = Math.round(s)
    const activeIdx = ((roundedS % N) + N) % N
    if (activeIdx !== activeZoneIdx) {
      activeZoneIdx = activeIdx
      prioritizePhotosAround(activeIdx, true)
      if (!focusedPortrait) {
        updateAccentCss(TEAM_ZONES[activeIdx].hex)
      }
      onZoneChange?.(activeIdx)
    }

    // Update high-frequency DOM opacity directly without React re-renders
    const zoneHudNode = resolveEl(zoneHudEl)
    if (zoneHudNode) {
      zoneHudNode.style.opacity = String(Math.max(0, 1 - Math.abs(s - roundedS) * 4.5))
    }
    const hintNode = resolveEl(hintEl)
    if (hintNode) {
      hintNode.style.opacity = !hasTraveled && Math.abs(prog - initialU) < 0.025 ? '1' : '0'
    }

    // Sky storm & ambient zone lights
    skyMesh.position.copy(camera.position)
    skyMat.uniforms.t.value = elapsed
    if (!prefersReducedMotion && Math.random() < 0.004) {
      flashIntensity = 1
    }
    flashIntensity *= 0.92
    skyMat.uniforms.f.value = flashIntensity
    camLight.position.copy(camera.position)
    camLight.intensity = 2.4 + flashIntensity * 7.5

    zoneLight.position.copy(zoneLightPositions[activeIdx])
    zoneLight.color.lerp(zoneColors[activeIdx], 0.08)

    // Hover raycast when pointer moved, scrolling, or periodically over moving cards
    if (needsRaycast || Math.abs(deltaProg) > 0.0005 || (frameCount % 4 === 0 && mouseNdc.x <= 1)) {
      pickPortrait()
      needsRaycast = false
    }
    canvas.style.cursor = hoveredPortrait ? 'pointer' : 'default'

    // Dynamic responsive focused-card framing across desktop, tablet, portrait & landscape phones
    camera.getWorldDirection(tmp1)
    tmp2.set(1, 0, 0).applyQuaternion(camera.quaternion)
    tmp4.set(0, 1, 0).applyQuaternion(camera.quaternion)

    const isPortraitSheet =
      viewWidth <= 560 || (viewWidth <= 760 && viewHeight > viewWidth)
    const isShortLandscape = !isPortraitSheet && viewHeight <= 520 && viewWidth > 560
    const hasLeftRail = viewWidth > 860
    const leftRailPx = hasLeftRail ? 68 : 0
    const rightPanelPx = isPortraitSheet
      ? 0
      : isShortLandscape
        ? Math.min(380, viewWidth * 0.5)
        : Math.min(440, Math.max(320, viewWidth * 0.32))
    const openWidthFrac = Math.max(0.42, (viewWidth - leftRailPx - rightPanelPx) / Math.max(1, viewWidth))
    const tanHalfFov = Math.tan((camera.fov * PI) / 360)

    const focusScale = 1.25
    const cardW = 2.4 * focusScale
    const cardH = 3.0 * focusScale
    const maxHeightFrac = isPortraitSheet ? 0.38 : 0.6
    const distFromH = cardH / (2 * maxHeightFrac * tanHalfFov)
    const distFromW = cardW / (2 * 0.78 * openWidthFrac * tanHalfFov * aspect)
    const focusDist = Math.max(distFromH, distFromW, 4.4)

    const shiftFracX = isPortraitSheet ? 0 : (leftRailPx - rightPanelPx) / (2 * viewWidth)
    const shiftFracY = isPortraitSheet ? 0.24 : 0
    const worldShiftX = shiftFracX * 2 * focusDist * tanHalfFov * aspect
    const worldShiftY = shiftFracY * 2 * focusDist * tanHalfFov

    portraits.forEach((p) => {
      p.motionFn(elapsed, p.pos, p.look)
      const isFocused = p === focusedPortrait
      const isHovered = p === hoveredPortrait

      p.hoverAmt += ((isHovered ? 1 : 0) - p.hoverAmt) * Math.min(1, dt * 8)
      p.focusAmt += ((isFocused ? 1 : 0) - p.focusAmt) * Math.min(1, dt * 4)
      const e = smoothstep01(p.focusAmt)

      p.group.position.copy(p.pos)
      if (e > 0.001) {
        tmp3
          .copy(camera.position)
          .addScaledVector(tmp1, focusDist)
          .addScaledVector(tmp2, worldShiftX)
          .addScaledVector(tmp4, worldShiftY)
        p.group.position.lerp(tmp3, e)
      }

      p.group.updateMatrixWorld()
      tmp3.copy(p.look).lerp(camera.position, e)
      p.group.lookAt(tmp3)
      p.group.translateZ(p.hoverAmt * 0.9 * (1 - e))

      const curScale = p.scale * (1 + 0.1 * p.hoverAmt)
      p.group.scale.setScalar(curScale + (focusScale - curScale) * e)

      const restScale = 0.86 + p.hoverAmt * 0.22 * (1 - e)
      const baseBrightness =
        restScale * (focusedPortrait && !isFocused ? 1 - 0.68 * focusBlend : 1)
      const brightness = baseBrightness + (1.0 - baseBrightness) * e
      p.portraitMat.color.setScalar(brightness)
      p.shineMat.opacity = p.hoverAmt * 0.55
      p.shineTex.offset.x = -1 + ((elapsed * 1.3) % 2)
    })

    // Hover spotlight and tooltip
    const tip = resolveEl(tooltipEl)
    if (hoveredPortrait) {
      tmp1.set(0, 0, 4).applyQuaternion(hoveredPortrait.group.quaternion)
      hoverLight.position.copy(hoveredPortrait.group.position).add(tmp1)
      hoverLight.color.setHex(hoveredPortrait.zone.color)
      hoverLight.intensity += (5.2 - hoverLight.intensity) * 0.16

      if (tip) {
        tip.textContent = `${hoveredPortrait.member.name} · ${hoveredPortrait.member.role} (${hoveredPortrait.member.rollNo})`
        tip.style.opacity = '1'
        tip.style.borderColor = hoveredPortrait.zone.hex
      }
    } else {
      hoverLight.intensity *= 0.88
      if (tip) {
        tip.style.opacity = '0'
      }
    }

    // Zone animations + Tech rain only when near Tech zone
    updaters.forEach((fn) => fn(elapsed))
    instancedAnimators.forEach((fn) => fn(elapsed))

    if (frameCount % 5 === 0 && camera.position.distanceTo(zoneCenters[8]) < 165) {
      updateTechRain()
    }

    // Update instanced rocks cleanly without allocations
    rockData.forEach((r, idx) => {
      dummyObj.position.copy(r.pos)
      dummyObj.rotation.set(r.rx + elapsed * r.speed, r.ry + elapsed * r.speed * 0.7, 0)
      dummyObj.scale.setScalar(r.scale)
      dummyObj.updateMatrix()
      rockInst.setMatrixAt(idx, dummyObj.matrix)
    })
    rockInst.instanceMatrix.needsUpdate = true

    // Drift spores slowly upward around each spore's loop elevation
    for (let k = 0; k < sporeCount; k += 1) {
      const yIdx = k * 3 + 1
      sporePositions[yIdx] += dt * (1 + (k % 5) * 0.55)
      if (sporePositions[yIdx] > sporeBaseY[k] + 58) {
        sporePositions[yIdx] = sporeBaseY[k] - 32
      }
    }
    sporeGeom.attributes.position.needsUpdate = true

    renderer.render(scene, camera)
  }

  // Start rendering immediately; load only starting zone + immediate neighbors first
  updateAccentCss(TEAM_ZONES[startIdx].hex)
  onZoneChange?.(startIdx)
  lastTime = performance.now()
  rafId = requestAnimationFrame(tick)

  const initialZonePhotos = Promise.all(
    zonePortraitEntries[startIdx].map((entry) => entry.ensureLoaded(true)),
  )
  // Prewarm adjacent loop neighbors right behind starting zone
  zonePortraitEntries[(startIdx + 1) % N].forEach((entry) => entry.ensureLoaded(false))
  zonePortraitEntries[(startIdx - 1 + N) % N].forEach((entry) => entry.ensureLoaded(false))

  const fontPromise =
    document.fonts && typeof document.fonts.load === 'function'
      ? Promise.all([
          document.fonts.load('700 32px "ITC Benguiat Condensed Bold"'),
          document.fonts.load('600 18px Montserrat'),
          document.fonts.load('600 16px "JetBrains Mono"'),
        ])
      : Promise.resolve()

  Promise.race([
    Promise.all([fontPromise, initialZonePhotos]),
    new Promise((resolve) => setTimeout(resolve, 1200)),
  ]).then(() => {
    if (isDisposed || fontsReadyTriggered) return
    fontsReadyTriggered = true
    portraits.forEach((p) => p.entry.redraw())
    onReady?.()
    trickleTimer = window.setTimeout(scheduleBackgroundPhotoTrickle, 300)
  })

  return {
    scrollToZone,
    closeFocus,
    stepFocusMember,
    dispose: () => {
      isDisposed = true
      if (rafId) cancelAnimationFrame(rafId)
      if (trickleTimer) window.clearTimeout(trickleTimer)
      document.documentElement.style.overflow = ''
      canvas.removeEventListener('pointerdown', handlePointerDown)
      canvas.removeEventListener('pointermove', handlePointerMove)
      canvas.removeEventListener('click', handleCanvasClick)
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('wheel', handleWheelWrap)
      window.removeEventListener('touchstart', handleTouchStartWrap)
      window.removeEventListener('touchmove', handleTouchMoveWrap)

      disposableGeometries.forEach((g) => g.dispose())
      disposableMaterials.forEach((m) => m.dispose())
      disposableTextures.forEach((t) => t.dispose())
      disposableGeometries.clear()
      disposableMaterials.clear()
      disposableTextures.clear()
      renderer.dispose()
    },
  }
}
