import * as THREE from 'three'
import { TEAM_ZONES } from '../../data/teamsData'
import { isLowEndDevice } from '../../utils/devicePerf'
import { createSkyMaterial } from './teamsShaders'
import { createPortraitFactory } from './portraitCard'
import { buildAllZoneStages, buildAmbientWorld } from './zoneStages'

const V = THREE.Vector3
const PI = Math.PI
const TAU = PI * 2
const LOOP_RADIUS = 195

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val))
}

function smoothstep01(x) {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}

function resolveEl(refOrEl) {
  return refOrEl && typeof refOrEl === 'object' && 'current' in refOrEl ? refOrEl.current : refOrEl
}

/**
 * Second-order damped spring integrator (sub-stepped for 30–144Hz stability).
 */
function advanceSpring(val, vel, target, stiffness, damping, dt) {
  const steps = 2
  const h = dt / steps
  let x = val
  let v = vel
  for (let i = 0; i < steps; i += 1) {
    const accel = (target - x) * stiffness - v * damping
    v += accel * h
    x += v * h
  }
  return [x, v]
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
  const lowEnd = isLowEndDevice()

  let renderer
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !lowEnd,
      powerPreference: 'high-performance',
    })
  } catch (err) {
    onContextError?.(err)
    return {
      scrollToZone: () => { },
      closeFocus: () => { },
      stepFocusMember: () => { },
      dispose: () => { },
    }
  }

  const maxAnisotropy = renderer.capabilities.getMaxAnisotropy()
  const pixelRatio = lowEnd ? 1.15 : Math.min(window.devicePixelRatio || 1, 2)
  renderer.setPixelRatio(pixelRatio)
  renderer.setClearColor(0x06030a)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06

  const scene = new THREE.Scene()
  const fogColor = new THREE.Color(0x0d0614)
  const baseFogDensity = 0.0058
  scene.fog = new THREE.FogExp2(fogColor.getHex(), baseFogDensity)

  const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 2200)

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

  // Subtle nighttime Blue / Crimson / Violet PMREM environment map for dark wet rock glints
  const pmremEnvTex = (() => {
    const pmrem = new THREE.PMREMGenerator(renderer)
    const envScene = new THREE.Scene()
    const envSky = new THREE.Mesh(
      new THREE.SphereGeometry(20, 24, 14),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader:
          'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec3 vD;void main(){float h=smoothstep(-0.3,0.7,vD.y);float az=0.5+0.5*sin(vD.x*2.4+vD.z*1.7);vec3 red=vec3(0.26,0.025,0.065);vec3 blue=vec3(0.035,0.07,0.28);vec3 purple=vec3(0.11,0.025,0.22);vec3 horizon=mix(mix(red,purple,az),blue,smoothstep(0.3,0.9,az));vec3 zenith=vec3(0.012,0.016,0.045);vec3 col=mix(horizon,zenith,h);gl_FragColor=vec4(col,1.);}',
      }),
    )
    envScene.add(envSky)
    const rt = pmrem.fromScene(envScene, 0.04)
    envSky.geometry.dispose()
    envSky.material.dispose()
    pmrem.dispose()
    return trackTex(rt.texture)
  })()
  scene.environment = pmremEnvTex
  scene.environmentIntensity = 0.55

  // Nighttime Blue / Crimson Red / Violet-Purple atmospheric lighting
  const ambientLight = new THREE.AmbientLight(0x281236, 0.62)
  const hemiLight = new THREE.HemisphereLight(0x4652a8, 0x16040e, 0.58)
  const dirRimLight = new THREE.DirectionalLight(0xff3860, 0.45)
  dirRimLight.position.set(24, 28, -26)
  const dirBlueLight = new THREE.DirectionalLight(0x3a62ff, 0.38)
  dirBlueLight.position.set(-28, 22, 18)
  const camLight = new THREE.PointLight(0xd8c8ff, 1.35, 78, 0.85)
  const zoneKeyLight = new THREE.PointLight(0xff2a2a, 4.8, 82, 0.8)
  const zoneRimLight = new THREE.PointLight(0xff2a2a, 3.6, 70, 0.8)
  const hoverLight = new THREE.PointLight(0xffffff, 0, 26, 0.75)
  scene.add(
    ambientLight,
    hemiLight,
    dirRimLight,
    dirBlueLight,
    camLight,
    zoneKeyLight,
    zoneRimLight,
    hoverLight,
  )

  // Volumetric domain-warped storm sky dome
  const skyGeom = trackGeom(new THREE.SphereGeometry(1100, 36, 20))
  const skyMat = trackMat(createSkyMaterial())
  const skyMesh = new THREE.Mesh(skyGeom, skyMat)
  scene.add(skyMesh)

  // Closed 360-degree 3D loop of all 13 zones
  const N = TEAM_ZONES.length
  const zoneColors = TEAM_ZONES.map((z) => new THREE.Color(z.color))
  const zoneCenters = []
  const zoneGroups = []
  const zoneKeyPositions = []
  const zoneRimPositions = []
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
    zg.lookAt(center.clone().addScaledVector(fwd, -zone.cameraDistance))
    scene.add(zg)
    zg.updateMatrixWorld(true)

    zoneCenters.push(center)
    zoneGroups.push(zg)
    zoneKeyPositions.push(zg.localToWorld(new V(0, 7.5, 11)))
    zoneRimPositions.push(zg.localToWorld(new V(0, 5.5, -10)))
    curvePoints.push(
      zg.localToWorld(
        new V(Math.sin(i * 1.7) * 2.2, 0.9 + Math.cos(i * 1.1) * 1.1, zone.cameraDistance),
      ),
    )
  })

  const curve = new THREE.CatmullRomCurve3(curvePoints, true, 'catmullrom', 0.5)

  let isDisposed = false
  const portraits = []
  const zonePortraitEntries = TEAM_ZONES.map(() => [])
  const updaters = []
  const instancedAnimators = []

  const createPortraitMesh = createPortraitFactory({
    scene,
    maxAnisotropy,
    trackGeom,
    trackMat,
    trackTex,
    isDisposedFn: () => isDisposed,
  })

  buildAllZoneStages({
    zoneGroups,
    addPortraitForZone: (zone, zoneIdx, memberIdx, motionFn, scale, zoneGroup) => {
      createPortraitMesh({
        member: zone.members[memberIdx],
        zone,
        zoneIdx,
        motionFn,
        scale,
        zoneGroup,
        portraits,
        zonePortraitEntries,
      })
    },
    trackGeom,
    trackMat,
    trackTex,
    updaters,
    instancedAnimators,
  })

  const isInitialCompact = window.innerWidth <= 860 || lowEnd
  const { sporeMat } = buildAmbientWorld({
    scene,
    loopRadius: LOOP_RADIUS,
    isCompact: isInitialCompact,
    maxAnisotropy,
    trackGeom,
    trackMat,
    trackTex,
  })
  sporeMat.uniforms.uPixelRatio.value = pixelRatio

  // Priority & proximity lazy photo loader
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
        trickleTimer = window.setTimeout(scheduleBackgroundPhotoTrickle, 150)
      }
    })
  }

  // Interaction & smooth scroll-spring state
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
  let progVel = 0
  let targetProg = initialU
  let hasTraveled = false
  let touchStartY = 0
  let hoveredPortrait = null
  let focusedPortrait = null
  let focusBlend = 0
  let elapsed = 0
  let flashIntensity = 0
  let fov = 56
  let mx = 0
  let my = 0
  let targetMx = 0
  let targetMy = 0
  let viewWidth = window.innerWidth
  let viewHeight = window.innerHeight
  let downX = 0
  let downY = 0
  let rafId = 0

  // Programmatic scroll tween (replaces browser smooth scroll so it never fights the camera spring)
  let scrollTween = null

  const activeZoneColor = new THREE.Color(TEAM_ZONES[startIdx].color)

  const tmp1 = new V()
  const tmp2 = new V()
  const tmp3 = new V()
  const tmp4 = new V()

  const cancelScrollTween = () => {
    scrollTween = null
  }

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
    const finalDest = clamp(dest, 0, loopSpan)
    if (prefersReducedMotion) {
      cancelScrollTween()
      window.scrollTo({ top: finalDest, behavior: 'instant' })
      return
    }

    scrollTween = {
      startY: window.scrollY,
      endY: finalDest,
      startTime: performance.now(),
      duration: clamp(420 + Math.abs(diff) * N * 130, 480, 1020),
    }
  }

  const updateAccentCss = (hex) => {
    const el = resolveEl(rootEl)
    if (el) {
      el.style.setProperty('--teams-accent', hex)
    }
  }

  const openPortrait = (portrait, syncScroll = false) => {
    if (!portrait) return
    cancelScrollTween()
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
    targetMx = mouseNdc.x
    targetMy = mouseNdc.y

    const tip = resolveEl(tooltipEl)
    if (tip && e.pointerType !== 'touch') {
      const tx = clamp(e.clientX + 16, 12, viewWidth - 260)
      const ty = clamp(e.clientY + 18, 12, viewHeight - 52)
      tip.style.transform = `translate3d(${tx}px, ${ty}px, 0)`
    }
  }

  const pickPortrait = () => {
    if (focusedPortrait || mouseNdc.x > 1.5) {
      hoveredPortrait = null
      return
    }
    raycaster.setFromCamera(mouseNdc, camera)
    const hit = raycaster.intersectObjects(hitPlanes, false)[0]
    if (hit) {
      const p = hit.object.userData.portrait
      hoveredPortrait = p
      if (hit.uv) {
        p.pointerUv.copy(hit.uv)
        p.targetTiltY = (hit.uv.x - 0.5) * 0.16
        p.targetTiltX = -(hit.uv.y - 0.5) * 0.13
      }
    } else {
      hoveredPortrait = null
    }
  }

  const handlePointerDown = (e) => {
    downX = e.clientX
    downY = e.clientY
  }

  const handlePointerMove = (e) => {
    if (e.pointerType === 'touch') return
    setPointerFromEvent(e)
  }

  const handlePointerLeave = () => {
    mouseNdc.set(9, 9)
    targetMx = 0
    targetMy = 0
    hoveredPortrait = null
  }

  const handleCanvasClick = (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10) return

    mouseNdc.set((e.clientX / viewWidth) * 2 - 1, -(e.clientY / viewHeight) * 2 + 1)
    targetMx = mouseNdc.x
    targetMy = mouseNdc.y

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
  }

  const handleContextLost = (e) => {
    e.preventDefault()
    if (rafId) cancelAnimationFrame(rafId)
  }

  const handleWheelWrap = (e) => {
    cancelScrollTween()
    if (focusedPortrait) return
    const loopSpan = getLoopSpanPx()
    if (window.scrollY <= 3 && e.deltaY < 0) {
      hasTraveled = true
      prog += 1
      targetProg += 1
      window.scrollTo({ top: loopSpan - 5, behavior: 'instant' })
    } else if (window.scrollY >= loopSpan - 3 && e.deltaY > 0) {
      hasTraveled = true
      prog -= 1
      targetProg -= 1
      window.scrollTo({ top: 5, behavior: 'instant' })
    }
  }

  const handleTouchStartWrap = (e) => {
    cancelScrollTween()
    if (e.touches && e.touches[0]) {
      touchStartY = e.touches[0].clientY
    }
  }

  const handleTouchMoveWrap = (e) => {
    cancelScrollTween()
    if (focusedPortrait || !e.touches || !e.touches[0]) return
    const dy = e.touches[0].clientY - touchStartY
    const loopSpan = getLoopSpanPx()
    if (window.scrollY <= 3 && dy > 16) {
      hasTraveled = true
      prog += 1
      targetProg += 1
      window.scrollTo({ top: loopSpan - 5, behavior: 'instant' })
      touchStartY = e.touches[0].clientY
    } else if (window.scrollY >= loopSpan - 3 && dy < -16) {
      hasTraveled = true
      prog -= 1
      targetProg -= 1
      window.scrollTo({ top: 5, behavior: 'instant' })
      touchStartY = e.touches[0].clientY
    }
  }

  handleResize()
  canvas.addEventListener('pointerdown', handlePointerDown, { passive: true })
  canvas.addEventListener('pointermove', handlePointerMove, { passive: true })
  canvas.addEventListener('pointerleave', handlePointerLeave, { passive: true })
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

    const dt = clamp((now - lastTime) / 1000, 0.001, 0.035)
    lastTime = now
    elapsed += dt

    // Update smooth programmatic scroll tween if active
    if (scrollTween) {
      const p = clamp((now - scrollTween.startTime) / scrollTween.duration, 0, 1)
      // Quintic ease-in-out for cinematic cruise feel
      const eased = p < 0.5 ? 16 * p * p * p * p * p : 1 - Math.pow(-2 * p + 2, 5) / 2
      const nextY = scrollTween.startY + (scrollTween.endY - scrollTween.startY) * eased
      window.scrollTo({ top: nextY, behavior: 'instant' })
      if (p >= 1) scrollTween = null
    }

    const loopSpan = getLoopSpanPx()
    if (!focusedPortrait) {
      let sy = window.scrollY
      if (hasTraveled && sy >= loopSpan - 2) {
        sy = 4
        prog -= 1
        window.scrollTo({ top: sy, behavior: 'instant' })
      } else if (hasTraveled && sy <= 1 && targetProg - prog < -0.002) {
        sy = loopSpan - 4
        prog += 1
        window.scrollTo({ top: sy, behavior: 'instant' })
      }
      targetProg = loopOffsetU + sy / loopSpan
      if (Math.abs(targetProg - initialU) > 0.015) {
        hasTraveled = true
      }
    }

    // Critically-damped camera travel spring along the closed 360° loop
    if (prefersReducedMotion) {
      prog += (targetProg - prog) * Math.min(1, dt * 12)
      progVel = 0
    } else {
      ;[prog, progVel] = advanceSpring(prog, progVel, targetProg, 78, 17.5, dt)
    }

    const u = ((prog % 1) + 1) % 1
    const s = u * N
    const idx = Math.floor(s) % N
    const nextIdx = (idx + 1) % N
    const frac = s - Math.floor(s)
    const easedFrac = smoothstep01((frac - 0.18) / 0.64)

    // Smooth pointer parallax damping
    const mouseSmooth = 1 - Math.exp(-7.5 * dt)
    mx += (targetMx - mx) * mouseSmooth
    my += (targetMy - my) * mouseSmooth

    // Responsive camera geometry based on viewport aspect
    const aspect = camera.aspect
    const narrowFactor = 1 - clamp(aspect / 1.32, 0, 1)
    const baseFov = 56 + narrowFactor * 17
    const speedZoom = prefersReducedMotion ? 0 : Math.min(8.5, Math.abs(progVel) * N * 5.2)
    fov += (baseFov + speedZoom - fov) * (1 - Math.exp(-5.5 * dt))
    camera.fov = fov
    camera.updateProjectionMatrix()

    scene.fog.density = baseFogDensity * (1 - narrowFactor * 0.25)

    focusBlend += ((focusedPortrait ? 1 : 0) - focusBlend) * (1 - Math.exp(-7.2 * dt))

    curve.getPoint(((idx + easedFrac) / N) % 1, camera.position)
    const isShortLandscapeView = viewHeight <= 520 && viewWidth > 560
    tmp3.lerpVectors(zoneCenters[idx], zoneCenters[nextIdx], easedFrac)
    tmp3.y += isShortLandscapeView ? 0.4 : 1.15

    if (narrowFactor > 0.01) {
      const curDist = camera.position.distanceTo(tmp3)
      const curTanHalf = Math.tan((camera.fov * PI) / 360)
      const neededDist = 13.0 / Math.max(0.15, curTanHalf * aspect)
      const extraDist = Math.max(narrowFactor * 11, neededDist - curDist)
      tmp4.subVectors(camera.position, tmp3).normalize()
      camera.position.addScaledVector(tmp4, extraDist * (1 - focusBlend))
    }

    if (!prefersReducedMotion) {
      camera.position.y += Math.sin(elapsed * 0.42) * 0.065 * (1 - focusBlend)
    }
    camera.lookAt(tmp3)

    // Velocity-coupled subtle camera banking when gliding between zones
    if (!prefersReducedMotion) {
      const bank = clamp(-progVel * N * 0.055, -0.055, 0.055) * (1 - focusBlend)
      camera.rotateZ(bank)
    }
    camera.translateX(mx * 0.65 * (1 - focusBlend))
    camera.translateY(my * 0.36 * (1 - focusBlend))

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

    // Smooth HUD opacity curve (zero harsh snap)
    const zoneHudNode = resolveEl(zoneHudEl)
    if (zoneHudNode) {
      const distFromZone = Math.abs(s - roundedS)
      const hudAlpha = smoothstep01(1 - distFromZone * 3.1)
      zoneHudNode.style.opacity = String(hudAlpha)
    }
    const hintNode = resolveEl(hintEl)
    if (hintNode) {
      hintNode.style.opacity = !hasTraveled && Math.abs(prog - initialU) < 0.02 ? '1' : '0'
    }

    // Keep overarching fog anchored in rich blue/red/purple ambience (prevent green zones washing out the world)
    const colorLerp = 1 - Math.exp(-3.5 * dt)
    activeZoneColor.lerp(zoneColors[activeIdx], colorLerp)
    tmp1.set(activeZoneColor.r, activeZoneColor.g * 0.35, Math.max(activeZoneColor.b, 0.35))
    scene.fog.color.setRGB(
      fogColor.r * 0.82 + tmp1.x * 0.18,
      fogColor.g * 0.82 + tmp1.y * 0.08,
      fogColor.b * 0.82 + tmp1.z * 0.22,
    )

    skyMesh.position.copy(camera.position)
    skyMat.uniforms.uTime.value = elapsed
    skyMat.uniforms.uZoneColor.value.copy(activeZoneColor)

    if (!prefersReducedMotion && Math.random() < 0.0025) {
      flashIntensity = 0.85
      skyMat.uniforms.uFlashDir.value
        .set(Math.random() * 2 - 1, 0.25 + Math.random() * 0.4, Math.random() * 2 - 1)
        .normalize()
    }
    flashIntensity *= Math.exp(-3.2 * dt)
    skyMat.uniforms.uFlash.value = flashIntensity

    sporeMat.uniforms.uTime.value = elapsed
    sporeMat.uniforms.uZoneColor.value.copy(activeZoneColor)

    camLight.position.copy(camera.position)
    camLight.intensity = 1.35 + flashIntensity * 2.2

    zoneKeyLight.position.lerp(zoneKeyPositions[activeIdx], colorLerp)
    zoneKeyLight.color.copy(activeZoneColor)
    zoneRimLight.position.lerp(zoneRimPositions[activeIdx], colorLerp)
    zoneRimLight.color.copy(activeZoneColor)

    // Immediate per-frame raycast for zero-lag hover response
    pickPortrait()
    canvas.style.cursor = hoveredPortrait ? 'pointer' : 'default'

    // Dynamic responsive focused-card framing across viewports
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
    const openWidthFrac = Math.max(
      0.42,
      (viewWidth - leftRailPx - rightPanelPx) / Math.max(1, viewWidth),
    )
    const tanHalfFov = Math.tan((camera.fov * PI) / 360)

    const focusScale = 1.24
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

    const tiltDecay = 1 - Math.exp(-10 * dt)
    const dimTarget = focusedPortrait ? 0.32 : 1.0

    for (let i = 0; i < portraits.length; i += 1) {
      const p = portraits[i]
      p.motionFn(elapsed, p.pos, p.look)
      const isFocused = p === focusedPortrait
      const isHovered = p === hoveredPortrait

      if (prefersReducedMotion) {
        p.hoverAmt += ((isHovered ? 1 : 0) - p.hoverAmt) * Math.min(1, dt * 12)
        p.focusAmt += ((isFocused ? 1 : 0) - p.focusAmt) * Math.min(1, dt * 10)
      } else {
        ;[p.hoverAmt, p.hoverVel] = advanceSpring(
          p.hoverAmt,
          p.hoverVel,
          isHovered ? 1 : 0,
          210,
          22,
          dt,
        )
          ;[p.focusAmt, p.focusVel] = advanceSpring(
            p.focusAmt,
            p.focusVel,
            isFocused ? 1 : 0,
            135,
            21,
            dt,
          )
      }

      if (!isHovered || isFocused) {
        p.targetTiltX = 0
        p.targetTiltY = 0
      }
      p.tiltX += (p.targetTiltX - p.tiltX) * tiltDecay
      p.tiltY += (p.targetTiltY - p.tiltY) * tiltDecay

      const e = clamp(p.focusAmt, 0, 1.04)
      const h = clamp(p.hoverAmt, 0, 1.08)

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
      tmp3.copy(p.look).lerp(camera.position, clamp(e, 0, 1))
      p.group.lookAt(tmp3)
      p.group.translateZ(h * 0.68 * (1 - clamp(e, 0, 1)))

      // Physical pointer-driven gimbal tilt + ultra-gentle suspended micro-sway
      const idleRoll = prefersReducedMotion
        ? 0
        : Math.sin(elapsed * 0.55 + p.phase * TAU) * 0.01 * (1 - clamp(e, 0, 1))
      p.tiltGroup.rotation.set(p.tiltX * (1 - clamp(e, 0, 1)), p.tiltY * (1 - clamp(e, 0, 1)), idleRoll)

      const curScale = p.scale * (1 + 0.068 * h)
      p.group.scale.setScalar(curScale + (focusScale - curScale) * e)

      // Update custom glass plaque shader uniforms
      p.faceMat.uniforms.uHover.value = h
      p.faceMat.uniforms.uFocus.value = clamp(e, 0, 1)
      p.faceMat.uniforms.uDim.value = dimTarget
      p.faceMat.uniforms.uPointerUv.value.copy(p.pointerUv)
      p.faceMat.uniforms.uTime.value = elapsed
    }

    // Hover spotlight and tooltip
    const tip = resolveEl(tooltipEl)
    if (hoveredPortrait) {
      tmp1.set(0, 0, 4.2).applyQuaternion(hoveredPortrait.group.quaternion)
      hoverLight.position.copy(hoveredPortrait.group.position).add(tmp1)
      hoverLight.color.setHex(hoveredPortrait.zone.color)
      hoverLight.intensity += (3.8 - hoverLight.intensity) * (1 - Math.exp(-10 * dt))

      if (tip) {
        const rollSuffix = hoveredPortrait.member.rollNo ? ` (${hoveredPortrait.member.rollNo})` : ''
        tip.textContent = `${hoveredPortrait.member.name} · ${hoveredPortrait.member.role}${rollSuffix}`
        tip.style.opacity = '1'
        tip.style.borderColor = hoveredPortrait.zone.hex
      }
    } else {
      hoverLight.intensity *= Math.exp(-8 * dt)
      if (tip) {
        tip.style.opacity = '0'
      }
    }

    // Stage animations & instanced elements
    for (let i = 0; i < updaters.length; i += 1) {
      updaters[i](elapsed)
    }
    for (let i = 0; i < instancedAnimators.length; i += 1) {
      instancedAnimators[i](elapsed)
    }

    renderer.render(scene, camera)
  }

  updateAccentCss(TEAM_ZONES[startIdx].hex)
  onZoneChange?.(startIdx)
  lastTime = performance.now()
  rafId = requestAnimationFrame(tick)

  const initialZonePhotos = Promise.all(
    zonePortraitEntries[startIdx].map((entry) => entry.ensureLoaded(true)),
  )
  zonePortraitEntries[(startIdx + 1) % N].forEach((entry) => entry.ensureLoaded(false))
  zonePortraitEntries[(startIdx - 1 + N) % N].forEach((entry) => entry.ensureLoaded(false))

  const fontPromise =
    document.fonts && typeof document.fonts.load === 'function'
      ? Promise.all([
        document.fonts.load('700 58px "ITC Benguiat Condensed Bold"'),
        document.fonts.load('600 25px Montserrat'),
        document.fonts.load('600 22px "JetBrains Mono"'),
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
    trickleTimer = window.setTimeout(scheduleBackgroundPhotoTrickle, 280)
  })

  return {
    scrollToZone,
    closeFocus,
    stepFocusMember,
    dispose: () => {
      isDisposed = true
      cancelScrollTween()
      if (rafId) cancelAnimationFrame(rafId)
      if (trickleTimer) window.clearTimeout(trickleTimer)
      document.documentElement.style.overflow = ''
      canvas.removeEventListener('pointerdown', handlePointerDown)
      canvas.removeEventListener('pointermove', handlePointerMove)
      canvas.removeEventListener('pointerleave', handlePointerLeave)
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
      const gl = renderer.getContext?.()
      if (gl) {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      }
      renderer.dispose()
    },
  }
}
