import * as THREE from 'three'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { isLowEndDevice } from '../../utils/devicePerf'

gsap.registerPlugin(ScrollTrigger)

const Y0 = 3.4
const DY = 3.8

function lerp(a, b, t) {
  return a + (b - a) * t
}

function smoothstep(x) {
  const c = Math.max(0, Math.min(1, x))
  return c * c * (3 - 2 * c)
}

function createGlowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255,255,255,1)')
    grad.addColorStop(0.25, 'rgba(255,255,255,.5)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 64, 64)
  }
  return new THREE.CanvasTexture(canvas)
}

export function getEventSnapProgress(index, totalEvents) {
  const count = Math.max(1, totalEvents)
  return 0.1 + 0.9 * (0.18 + (0.82 * index) / Math.max(1, count - 1))
}

export function mountSchedule3dScene({
  canvas,
  runwayEl,
  hdEl,
  heroEl,
  hintEl,
  nextEl,
  days,
  initialDay = 0,
  onDayChange,
  onFocusChange,
  onContextError,
}) {
  if (!canvas || !runwayEl) {
    return {
      setCardElements: () => {},
      switchDay: () => {},
      jumpToEvent: () => {},
      dispose: () => {},
    }
  }

  const lowEnd = isLowEndDevice()
  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  let renderer
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !lowEnd,
      powerPreference: 'high-performance',
    })
  } catch {
    onContextError?.()
    return {
      setCardElements: () => {},
      switchDay: () => {},
      jumpToEvent: () => {},
      dispose: () => {},
    }
  }

  renderer.setPixelRatio(
    lowEnd ? 1.15 : Math.min(window.devicePixelRatio || 1, 1.75),
  )

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x05070f)
  scene.fog = new THREE.FogExp2(0x080c18, 0.008)

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300)

  const maxEvents = Math.max(
    6,
    ...days.map((d) => (d.milestones ? d.milestones.length : 0)),
  )

  const state = {
    cam: { p: 0 },
    fx: { out: 0 },
    spin: reducedMotion ? 0.25 : 1,
    mx: 0,
    tx: 0,
    n: days[initialDay]?.milestones?.length || 4,
    cardEls: [],
    cardCache: [],
    W: window.innerWidth,
    H: window.innerHeight,
    fi: 0,
    busy: false,
    day: initialDay,
    sw: initialDay > 0,
    os: 0,
  }

  const disposables = {
    geometries: [],
    materials: [],
    textures: [],
  }
  const trackGeo = (g) => {
    disposables.geometries.push(g)
    return g
  }
  const trackMat = (m) => {
    disposables.materials.push(m)
    return m
  }

  const glowTex = createGlowTexture()
  disposables.textures.push(glowTex)

  const addBlend = {
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }

  const uniforms = {
    t: { value: 0 },
    k: { value: 1 },
    c: { value: new THREE.Color(days[initialDay]?.beamColor || 0xff1a1a) },
  }

  const metalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5b6170,
      metalness: 0.92,
      roughness: 0.3,
    }),
  )
  const glowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xff2a2a }))
  const whiteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }))
  const blueEndMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x6aa8ff }))

  const beamHeight = Math.max(26, Y0 + (maxEvents - 1) * DY + 6)
  const beamSegs = lowEnd ? 24 : 32
  const beamRadii = [0.3, 0.9, 1.8]
  const beamGeos = beamRadii.map((r) =>
    trackGeo(new THREE.CylinderGeometry(r, r, beamHeight, beamSegs, 1, true)),
  )

  const beamVertex =
    'varying vec2 u;varying vec3 n;varying vec3 v;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}'
  const beamFragment =
    'uniform float t,k,a;uniform vec3 c;varying vec2 u;varying vec3 n;varying vec3 v;void main(){float f=pow(abs(dot(n,v)),1.5);float s=.65+.35*sin(u.y*60.-t*7.)*sin(u.y*13.+t*3.);float e=smoothstep(0.,.06,u.y)*(1.-smoothstep(.6,1.,u.y)*.9);vec3 o=mix(c,vec3(1.),f*.35)*s*f*e*k*a;gl_FragColor=vec4(o,1.);}'

  const createBeam = (geoIdx, alpha) => {
    const mat = trackMat(
      new THREE.ShaderMaterial({
        uniforms: {
          t: uniforms.t,
          k: uniforms.k,
          c: uniforms.c,
          a: { value: alpha },
        },
        ...addBlend,
        side: THREE.DoubleSide,
        vertexShader: beamVertex,
        fragmentShader: beamFragment,
      }),
    )
    const mesh = new THREE.Mesh(beamGeos[geoIdx], mat)
    mesh.position.y = beamHeight * 0.5
    return mesh
  }

  // Shared reactor ring geometries across primary and mirrored rigs
  const baseCylGeo = trackGeo(new THREE.CylinderGeometry(6.4, 7, 0.5, lowEnd ? 40 : 64))
  const diskGeo = trackGeo(new THREE.CircleGeometry(5, lowEnd ? 40 : 64))
  const diskMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xff2a2a, opacity: 0.22, ...addBlend }),
  )
  const lugGeo = trackGeo(new THREE.BoxGeometry(0.5, 0.18, 0.35))
  const ringConfigs = [
    [5.6, 0.2, 0.12],
    [4.5, 0.15, -0.28],
    [3.6, 0.12, 0.5],
    [2.7, 0.1, -0.8],
  ]
  const torusSegs = lowEnd ? 48 : 72
  const ringGeos = ringConfigs.map(([r, tube]) => ({
    main: trackGeo(new THREE.TorusGeometry(r, tube, 14, torusSegs)),
    light: trackGeo(new THREE.TorusGeometry(r, 0.03, 6, torusSegs)),
  }))

  const dummyMatrix = new THREE.Object3D()

  const buildRig = (intensity) => {
    const group = new THREE.Group()
    const rings = []

    const base = new THREE.Mesh(baseCylGeo, metalMat)
    base.position.y = 0.05
    group.add(base)

    const disk = new THREE.Mesh(diskGeo, diskMat)
    disk.rotation.x = -Math.PI / 2
    disk.position.y = 0.32
    group.add(disk)

    ringConfigs.forEach(([r, tube, speed], j) => {
      const pivot = new THREE.Group()
      pivot.position.y = 0.5 + j * 0.12

      const torus = new THREE.Mesh(ringGeos[j].main, metalMat)
      torus.rotation.x = Math.PI / 2
      pivot.add(torus)

      const lightRing = new THREE.Mesh(ringGeos[j].light, glowMat)
      lightRing.rotation.x = Math.PI / 2
      lightRing.position.y = tube + 0.02
      pivot.add(lightRing)

      // 18 instanced lugs in a single draw call per ring
      const lugs = new THREE.InstancedMesh(lugGeo, metalMat, 18)
      const rad = r + tube + 0.1
      for (let k = 0; k < 18; k += 1) {
        const ang = (k / 18) * Math.PI * 2
        dummyMatrix.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad)
        dummyMatrix.rotation.set(0, -ang, 0)
        dummyMatrix.updateMatrix()
        lugs.setMatrixAt(k, dummyMatrix.matrix)
      }
      lugs.instanceMatrix.needsUpdate = true
      pivot.add(lugs)

      pivot.userData.s = speed
      group.add(pivot)
      rings.push(pivot)
    })

    group.userData.rg = rings
    group.add(
      createBeam(0, intensity),
      createBeam(1, 0.35 * intensity),
      createBeam(2, 0.12 * intensity),
    )

    const glowSprite = new THREE.Sprite(
      trackMat(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xff2a2a,
          ...addBlend,
          opacity: 0.9 * intensity,
        }),
      ),
    )
    glowSprite.scale.set(9, 5, 1)
    glowSprite.position.y = 0.8
    group.add(glowSprite)

    return group
  }

  const rig = buildRig(1)
  const mirrorRig = buildRig(0.3)
  mirrorRig.scale.y = -1
  scene.add(rig, mirrorRig)

  const floor = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(90, lowEnd ? 40 : 64)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x06070c,
        metalness: 0.85,
        roughness: 0.22,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      }),
    ),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.03
  floor.renderOrder = -1
  scene.add(floor)

  ;[9, 14].forEach((radius, idx) => {
    const ring = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(radius, radius + 0.08, lowEnd ? 64 : 96)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: idx ? 0x3d7bff : 0xff2a2a,
          opacity: 0.4,
          ...addBlend,
        }),
      ),
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.02
    scene.add(ring)
  })

  // Lights
  scene.add(new THREE.AmbientLight(0x1a2030, 1.2))
  const coreLight = new THREE.PointLight(0xff2a2a, 3, 24)
  coreLight.position.set(0, 1.8, 0)
  scene.add(coreLight)

  const followLight = new THREE.PointLight(0xff3030, 1.8, 18)
  scene.add(followLight)

  const blueLight1 = new THREE.PointLight(0x3d7bff, 2.2, 60)
  blueLight1.position.set(-12, 8, 10)
  const blueLight2 = blueLight1.clone()
  blueLight2.position.set(12, 16, 6)
  scene.add(blueLight1, blueLight2)

  // Timeline nodes + connectors (supports dynamic event counts)
  const nodeCoreGeo = trackGeo(new THREE.SphereGeometry(0.16, 14, 14))
  const nodeEndGeo = trackGeo(new THREE.SphereGeometry(0.09, 10, 10))
  const nodeLineGeo = trackGeo(new THREE.BoxGeometry(2.2, 0.035, 0.035))
  const nodeGlowMat = trackMat(
    new THREE.SpriteMaterial({ map: glowTex, color: 0xff2a2a, ...addBlend }),
  )

  const nodes = []
  for (let i = 0; i < maxEvents; i += 1) {
    const side = i % 2 ? 1 : -1
    const group = new THREE.Group()
    group.position.y = Y0 + i * DY

    const sprite = new THREE.Sprite(nodeGlowMat.clone())
    trackMat(sprite.material)

    const line = new THREE.Mesh(nodeLineGeo, glowMat)
    line.position.x = side * 1.1

    const endSphere = new THREE.Mesh(nodeEndGeo, blueEndMat)
    endSphere.position.x = side * 2.2

    const core = new THREE.Mesh(nodeCoreGeo, whiteMat)
    group.add(core, sprite, line, endSphere)
    scene.add(group)
    nodes.push(group)
  }

  // Electric arcs
  const arcCount = lowEnd ? 5 : 9
  const arcLineMatRed = trackMat(
    new THREE.LineBasicMaterial({ color: 0xff6a5a, ...addBlend }),
  )
  const arcLineMatBlue = trackMat(
    new THREE.LineBasicMaterial({ color: 0x7fb4ff, ...addBlend }),
  )
  const arcs = []
  for (let i = 0; i < arcCount; i += 1) {
    const geo = trackGeo(new THREE.BufferGeometry())
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(48), 3))
    const line = new THREE.Line(geo, i % 3 ? arcLineMatBlue : arcLineMatRed)
    line.frustumCulled = false
    scene.add(line)
    arcs.push(line)
  }

  const zap = (cy) => {
    arcs.forEach((line) => {
      const ang = Math.random() * 6.28
      const y0 = Math.max(0.5, Math.min(24, cy + (Math.random() - 0.5) * 9))
      const len = 2 + Math.random() * 3
      const posAttr = line.geometry.attributes.position
      for (let j = 0; j < 16; j += 1) {
        const f = j / 15
        const r = 0.3 + Math.random() * 0.35 + Math.sin(f * 3.14) * 0.6
        posAttr.setXYZ(j, Math.cos(ang + f * 2) * r, y0 + len * f, Math.sin(ang + f * 2) * r)
      }
      posAttr.needsUpdate = true
      line.visible = Math.random() > 0.25
    })
  }

  // Floating rocks (pooled geometries to minimize GPU buffers)
  const rockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1d26,
      roughness: 0.85,
      metalness: 0.2,
      flatShading: true,
    }),
  )
  const rockGeoPool = Array.from({ length: 6 }, (_, variant) => {
    const geo = trackGeo(new THREE.IcosahedronGeometry(1, 1))
    const posAttr = geo.attributes.position
    for (let j = 0; j < posAttr.count; j += 1) {
      const x = posAttr.getX(j)
      const y = posAttr.getY(j)
      const z = posAttr.getZ(j)
      const k = 1 + 0.3 * Math.sin(x * 4.1 + variant) * Math.cos(y * 3.7 + z * 2.9)
      posAttr.setXYZ(j, x * k, y * k * 0.8, z * k)
    }
    geo.computeVertexNormals()
    return geo
  })

  const rockCount = lowEnd ? 18 : 34
  const rocks = []
  for (let i = 0; i < rockCount; i += 1) {
    const mesh = new THREE.Mesh(rockGeoPool[i % rockGeoPool.length], rockMat)
    const side = Math.random() < 0.5 ? -1 : 1
    mesh.scale.setScalar(0.5 + Math.random() * 2.2)
    mesh.userData = {
      y0: 1 + Math.random() * 31,
      a: (Math.random() * 0.6 - 0.3) * (reducedMotion ? 0.2 : 1),
      f: 0.3 + Math.random() * 0.5,
      ph: Math.random() * 6,
      b: (Math.random() * 0.4 - 0.2) * (reducedMotion ? 0.2 : 1),
    }
    mesh.position.set(
      side * (7 + Math.random() * 24),
      mesh.userData.y0,
      -18 + Math.random() * 28,
    )
    scene.add(mesh)
    rocks.push(mesh)
  }

  // Distant monolith structures + background gate
  const edgeLineMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x2f6bff,
      transparent: true,
      opacity: 0.55,
      fog: false,
    }),
  )
  const monolithMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x090b12,
      roughness: 0.6,
      metalness: 0.5,
    }),
  )
  const monolithCount = lowEnd ? 8 : 12
  for (let i = 0; i < monolithCount; i += 1) {
    const w = 2 + Math.random() * 4
    const hh = 14 + Math.random() * 34
    const boxGeo = trackGeo(new THREE.BoxGeometry(w, hh, w))
    const edgeGeo = trackGeo(new THREE.EdgesGeometry(boxGeo))
    const monolith = new THREE.Mesh(boxGeo, monolithMat)
    monolith.position.set(
      (Math.random() - 0.5) * 130,
      hh / 2 - 6 + Math.random() * 10,
      -50 - Math.random() * 40,
    )
    monolith.add(new THREE.LineSegments(edgeGeo, edgeLineMat))
    scene.add(monolith)
  }

  const gate = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(26, 0.35, 8, lowEnd ? 56 : 96)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x2f6bff,
        transparent: true,
        opacity: 0.5,
        fog: false,
      }),
    ),
  )
  gate.position.set(0, 22, -75)
  scene.add(gate)

  // Floating particles
  const particleCount = lowEnd ? 320 : 700
  const pPos = new Float32Array(particleCount * 3)
  const pCol = new Float32Array(particleCount * 3)
  const pVel = new Float32Array(particleCount)
  const cTmp = new THREE.Color()
  for (let i = 0; i < particleCount; i += 1) {
    pPos.set(
      [(Math.random() - 0.5) * 50, Math.random() * 34 - 2, Math.random() * 34 - 22],
      i * 3,
    )
    cTmp.setHex(Math.random() < 0.6 ? 0xff3a2a : 0x5a9bff)
    pCol.set([cTmp.r, cTmp.g, cTmp.b], i * 3)
    pVel[i] = 0.3 + Math.random() * 1.2
  }
  const particleGeo = trackGeo(new THREE.BufferGeometry())
  particleGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
  particleGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3))
  const particles = new THREE.Points(
    particleGeo,
    trackMat(
      new THREE.PointsMaterial({
        size: 0.35,
        map: glowTex,
        vertexColors: true,
        ...addBlend,
      }),
    ),
  )
  particles.frustumCulled = false
  scene.add(particles)

  // Volumetric fog sprites
  const fogCount = lowEnd ? 8 : 14
  const fogs = []
  for (let i = 0; i < fogCount; i += 1) {
    const isRed = i < 4
    const sprite = new THREE.Sprite(
      trackMat(
        new THREE.SpriteMaterial({
          map: glowTex,
          color: isRed ? 0xff1a1a : 0x2a5bff,
          opacity: isRed ? 0.22 : 0.1,
          ...addBlend,
        }),
      ),
    )
    sprite.scale.setScalar(isRed ? 16 : 22 + Math.random() * 14)
    sprite.position.set(
      (Math.random() - 0.5) * (isRed ? 8 : 50),
      isRed ? 1 + Math.random() * 3 : Math.random() * 30,
      isRed ? (Math.random() - 0.5) * 8 : -15 + Math.random() * 20,
    )
    sprite.userData.x = sprite.position.x
    scene.add(sprite)
    fogs.push(sprite)
  }

  // Resize & Pointer handlers
  const handleResize = () => {
    state.W = window.innerWidth
    state.H = window.innerHeight
    renderer.setSize(state.W, state.H, false)
    camera.aspect = state.W / Math.max(1, state.H)
    camera.fov = camera.aspect < 0.8 ? 64 : 50
    camera.updateProjectionMatrix()
  }
  handleResize()

  const handlePointerMove = (e) => {
    state.tx = e.clientX / Math.max(1, state.W) - 0.5
  }

  window.addEventListener('resize', handleResize)
  window.addEventListener('pointermove', handlePointerMove, { passive: true })

  // GSAP ScrollTrigger camera scrub + snap
  const gsapCtx = gsap.context(() => {
    gsap.to(state.cam, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: runwayEl,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 1,
        snap: {
          snapTo: (v) => {
            const stops = [
              0,
              0.1,
              ...Array.from({ length: state.n }, (_, k) => getEventSnapProgress(k, state.n)),
            ]
            return stops.reduce((best, x) => (Math.abs(x - v) < Math.abs(best - v) ? x : best))
          },
          delay: 0.12,
          duration: { min: 0.3, max: 0.7 },
          ease: 'power2.inOut',
        },
      },
    })
  })

  // Overscroll to switch to next day at bottom of timeline
  let acc = 0
  let osTimer = 0
  let touchY = 0
  const atEnd = () =>
    state.cam.p > 0.97 &&
    window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 4

  const pushOverscroll = (delta) => {
    if (!atEnd() || state.busy || state.day >= days.length - 1) {
      acc = 0
      state.os = 0
      return
    }
    acc = Math.max(0, acc + delta)
    state.os = Math.min(1, acc / 300)
    window.clearTimeout(osTimer)
    osTimer = window.setTimeout(() => {
      acc = 0
      state.os = 0
    }, 700)
    if (acc > 300) {
      acc = 0
      state.os = 0
      switchDay(state.day + 1)
    }
  }

  const handleWheel = (e) => pushOverscroll(e.deltaY)
  const handleTouchStart = (e) => {
    touchY = e.touches[0]?.clientY ?? 0
  }
  const handleTouchMove = (e) => {
    const y = e.touches[0]?.clientY ?? touchY
    pushOverscroll(touchY - y)
    touchY = y
  }
  const handleScrollKey = (e) => {
    if (['ArrowDown', 'PageDown', ' ', 'End'].includes(e.key)) {
      pushOverscroll(120)
    }
  }

  window.addEventListener('wheel', handleWheel, { passive: true })
  window.addEventListener('touchstart', handleTouchStart, { passive: true })
  window.addEventListener('touchmove', handleTouchMove, { passive: true })
  window.addEventListener('keydown', handleScrollKey)

  let activeTimeline = null
  const switchDay = (nextIdx) => {
    if (nextIdx < 0 || nextIdx >= days.length || nextIdx === state.day || state.busy) {
      return
    }
    state.busy = true
    const targetColor = new THREE.Color(days[nextIdx].beamColor || 0xff1a1a)
    activeTimeline?.kill()
    activeTimeline = gsap
      .timeline()
      .to(state.fx, { out: 1, duration: 0.72, ease: 'power2.in' })
      .to(uniforms.k, { value: 5, duration: 0.3, yoyo: true, repeat: 1 }, 0.25)
      .to(state, { spin: reducedMotion ? 2 : 7, duration: 0.45, yoyo: true, repeat: 1 }, 0.18)
      .to(
        uniforms.c.value,
        { r: targetColor.r, g: targetColor.g, b: targetColor.b, duration: 0.55 },
        0.45,
      )
      .call(
        () => {
          state.day = nextIdx
          state.sw = true
          state.n = days[nextIdx]?.milestones?.length || 1
          state.fi = 0
          onDayChange?.(nextIdx)
          onFocusChange?.(0)
          window.scrollTo(0, 0)
          ScrollTrigger.refresh()
        },
        null,
        0.82,
      )
      .to(state.fx, { out: 0, duration: 0.9, ease: 'power3.out' }, 1.15)
      .call(() => {
        state.busy = false
      })
  }

  const jumpToEvent = (eventIdx) => {
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
    const target = maxScroll * getEventSnapProgress(eventIdx, state.n)
    window.scrollTo({ top: target, behavior: reducedMotion ? 'auto' : 'smooth' })
  }

  // Projection & animation loop with DOM-write caching + visibility pause
  const projVec = new THREE.Vector3()
  let rafId = 0
  let disposed = false
  let lastTime = performance.now() / 1000
  let lastZap = 0
  let lastHeroSig = ''
  let lastHdSig = ''
  let lastHintOp = ''
  let lastNextSig = ''

  const tick = () => {
    if (disposed) return
    rafId = window.requestAnimationFrame(tick)

    const now = performance.now() / 1000
    const dt = Math.min(now - lastTime, 0.05)
    lastTime = now
    uniforms.t.value = now
    state.mx += (state.tx - state.mx) * 0.04

    const p0 = state.cam.p
    const p = Math.max(0, (p0 - 0.1) / 0.9)
    const w = smoothstep(Math.min(p / 0.18, 1))
    const n = state.n
    const top = Y0 + (n - 1) * DY
    const cy = p < 0.18 ? lerp(10, Y0, w) : lerp(Y0, top, (p - 0.18) / 0.82)

    camera.position.set(state.mx * 1.2 + Math.sin(now * 0.2) * 0.3, cy, lerp(34, 10.5, w))
    camera.lookAt(0, cy - (1 - w) * 1.2, 0)
    followLight.position.y = cy

    for (let g = 0; g < 2; g += 1) {
      const grp = g === 0 ? rig : mirrorRig
      const rg = grp.userData.rg
      for (let r = 0; r < rg.length; r += 1) {
        rg[r].rotation.y += rg[r].userData.s * dt * state.spin
      }
    }

    if (now - lastZap > 0.06) {
      lastZap = now
      zap(cy)
    }

    for (let i = 0; i < rocks.length; i += 1) {
      const rk = rocks[i]
      const d = rk.userData
      rk.rotation.x += d.a * dt
      rk.rotation.y += d.b * dt
      if (!reducedMotion) {
        rk.position.y = d.y0 + Math.sin(now * d.f + d.ph) * 0.6
      }
    }

    if (!reducedMotion) {
      for (let i = 0; i < particleCount; i += 1) {
        pPos[i * 3 + 1] += pVel[i] * dt
        if (pPos[i * 3 + 1] > 32) pPos[i * 3 + 1] = -2
        pPos[i * 3] += Math.sin(now + i) * 0.004
      }
      particleGeo.attributes.position.needsUpdate = true
    }

    for (let i = 0; i < fogs.length; i += 1) {
      fogs[i].position.x = fogs[i].userData.x + Math.sin(now * 0.1 + i) * 2
    }

    const tH = Math.tan((camera.fov * Math.PI) / 360)
    const ppu = (d) => state.H / 2 / (tH * Math.max(0.1, d))
    const mob = state.W < 700
    const leftRailSafe = state.W > 860 ? 84 : 8
    let fi = 0
    let best = 99

    for (let i = 0; i < state.cardEls.length; i += 1) {
      const el = state.cardEls[i]
      if (!el) continue
      const sd = i % 2 ? 1 : -1
      const y = Y0 + i * DY
      projVec.set(sd * 2.2, y, 0)
      const dist = camera.position.distanceTo(projVec)
      projVec.project(camera)

      let ax = (projVec.x * 0.5 + 0.5) * state.W
      const ay = (-projVec.y * 0.5 + 0.5) * state.H
      const fy = Math.abs(y - cy)
      const foc = Math.max(0, 1 - fy / 5)
      if (fy < best) {
        best = fy
        fi = i
      }

      let s = Math.min(ppu(dist) / 78, 1.1, Math.max(0.55, state.H / 640))
      if (mob) {
        ax = state.W / 2
      } else {
        const room = sd < 0 ? ax - leftRailSafe : state.W - ax - 12
        s = Math.min(s, room / 270)
      }
      s = Math.max(s, 0.2)

      const oi = Math.min(1, Math.max(0, state.fx.out * (1 + 0.2 * n) - i * 0.2))
      const tx = Math.round((ax + sd * oi * 420) * 10) / 10
      const ty = Math.round(ay * 10) / 10
      const sc = Math.round(s * 1000) / 1000
      const opVal =
        projVec.z < 1
          ? Math.round((0.4 + 0.6 * foc) * (mob ? 0.45 + 0.55 * foc : 1) * (1 - oi) * 100) / 100
          : 0
      const ptr = oi > 0.3 ? 'none' : 'auto'
      const focusedClass = foc > 0.65

      const cache =
        state.cardCache[i] ||
        (state.cardCache[i] = { tf: '', op: '', ptr: '', foc: null })

      const tfStr = `translate3d(${tx}px,${ty}px,0) scale(${sc})`
      if (cache.tf !== tfStr) {
        el.style.transform = tfStr
        cache.tf = tfStr
      }
      const opStr = String(opVal)
      if (cache.op !== opStr) {
        el.style.opacity = opStr
        cache.op = opStr
      }
      if (cache.ptr !== ptr) {
        el.style.pointerEvents = ptr
        cache.ptr = ptr
      }
      if (cache.foc !== focusedClass) {
        el.classList.toggle('is-focused', focusedClass)
        cache.foc = focusedClass
      }

      const nd = nodes[i]
      if (nd) nd.children[1].scale.setScalar(1.2 + foc * 2)
    }

    for (let i = 0; i < nodes.length; i += 1) {
      nodes[i].visible = i < n
    }

    if (hdEl) {
      projVec.set(0, top + 2.85, 0)
      const dist = camera.position.distanceTo(projVec)
      projVec.project(camera)
      const hdW = Math.max(320, hdEl.offsetWidth || 620)
      const hdAvailW = Math.max(240, state.W - (state.W > 860 ? 220 : 32))
      const s =
        Math.round(
          Math.min(ppu(dist) / 64, 1.15, hdAvailW / hdW, Math.max(0.55, state.H / 640)) * 1000,
        ) / 1000
      const hx = Math.round((projVec.x * 0.5 + 0.5) * state.W * 10) / 10
      const hy = Math.round((-projVec.y * 0.5 + 0.5) * state.H * 10) / 10
      const hop =
        projVec.z < 1 ? Math.round(Math.min(1, Math.max(0, (p0 - 0.05) / 0.05)) * 100) / 100 : 0
      const hdSig = `${hx}|${hy}|${s}|${hop}`
      if (lastHdSig !== hdSig) {
        lastHdSig = hdSig
        hdEl.style.transform = `translate3d(${hx}px,${hy}px,0) translate(-50%,-50%) scale(${s})`
        hdEl.style.opacity = String(hop)
      }
    }

    if (hintEl) {
      const hintOp = String(Math.round(Math.max(0, 1 - p0 * 14) * 100) / 100)
      if (lastHintOp !== hintOp) {
        lastHintOp = hintOp
        hintEl.style.opacity = hintOp
      }
    }

    if (heroEl) {
      const f = Math.min(1, p0 / 0.09)
      const hOp = Math.round((1 - f) * 100) / 100
      const hSc = Math.round((1 + f * 0.6) * 1000) / 1000
      const hBlur = Math.round(f * 8 * 10) / 10
      const heroSig = `${hOp}|${hSc}|${hBlur}`
      if (lastHeroSig !== heroSig) {
        lastHeroSig = heroSig
        heroEl.style.opacity = String(hOp)
        heroEl.style.transform = `translate(-50%,-50%) scale(${hSc})`
        heroEl.style.filter = `drop-shadow(0 0 30px rgba(255,42,42,.6)) blur(${hBlur}px)`
      }
    }

    if (nextEl) {
      const nOp = p0 > 0.97 ? '1' : '0'
      const nOs = String(Math.round((state.os || 0) * 100) / 100)
      const nextSig = `${nOp}|${nOs}`
      if (lastNextSig !== nextSig) {
        lastNextSig = nextSig
        nextEl.style.opacity = nOp
        nextEl.style.setProperty('--os', nOs)
      }
    }

    if (p > 0.1 && fi !== state.fi) {
      state.fi = fi
      onFocusChange?.(fi)
    }

    renderer.render(scene, camera)
  }

  const handleVisibility = () => {
    if (document.hidden) {
      window.cancelAnimationFrame(rafId)
      rafId = 0
    } else if (!disposed && !rafId) {
      lastTime = performance.now() / 1000
      tick()
    }
  }

  const handleContextLost = (e) => {
    e.preventDefault()
    window.cancelAnimationFrame(rafId)
    rafId = 0
    onContextError?.()
  }

  document.addEventListener('visibilitychange', handleVisibility)
  canvas.addEventListener('webglcontextlost', handleContextLost)

  tick()

  return {
    setCardElements: (els) => {
      state.cardEls = els ? Array.from(els).filter(Boolean) : []
      state.cardCache = []
      state.n = days[state.day]?.milestones?.length || state.cardEls.length || 1
    },
    switchDay,
    jumpToEvent,
    dispose: () => {
      disposed = true
      window.cancelAnimationFrame(rafId)
      window.clearTimeout(osTimer)
      activeTimeline?.kill()
      gsapCtx.revert()
      document.removeEventListener('visibilitychange', handleVisibility)
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      window.removeEventListener('resize', handleResize)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('wheel', handleWheel)
      window.removeEventListener('touchstart', handleTouchStart)
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('keydown', handleScrollKey)
      disposables.geometries.forEach((g) => g.dispose())
      disposables.materials.forEach((m) => m.dispose())
      disposables.textures.forEach((t) => t.dispose())
      const gl = renderer.getContext?.()
      if (gl) {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
      }
      renderer.dispose()
    },
  }
}
