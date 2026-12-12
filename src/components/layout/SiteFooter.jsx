import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import * as THREE from 'three'
import gsap from 'gsap'
import { isLowEndDevice } from '../../utils/devicePerf'
import { useSiteSettings } from '../../utils/siteSettings'
import './SiteFooter.css'

const POLICY_CONTENT = {
  privacy: {
    title: 'PRIVACY POLICY',
    paragraphs: [
      'Synchronize Season 5 (School of Computer Science and Engineering, XIM University) collects only the information you voluntarily provide, such as your email address for tech fest updates and event registrations.',
      'Participant data is never sold or shared with external third parties outside official event operations.',
    ],
  },
  terms: {
    title: 'TERMS OF USE',
    paragraphs: [
      'By accessing the Synchronize Season 5 platform and participating in events at XIM University, you agree to abide by all competition rules, submission deadlines, and campus guidelines.',
      'Schedules and prize structures are subject to official organizing committee announcements.',
    ],
  },
  conduct: {
    title: 'CODE OF CONDUCT',
    paragraphs: [
      'Synchronize Season 5 is committed to a respectful, inclusive, and harassment-free tech fest experience for all participants, speakers, sponsors, and volunteers.',
      'All attendees are expected to uphold academic integrity and mutual respect throughout the event.',
    ],
  },
}

const EXPLORE_LINKS = [
  { id: 'home', label: 'Home', node: 0, href: '#home', icon: 'home' },
  { id: 'about', label: 'About', node: 1, href: '#about', icon: 'about' },
  { id: 'events', label: 'Events', node: 2, href: '/events', icon: 'events' },
  { id: 'schedule', label: 'Schedule', node: 3, href: '#schedule', icon: 'schedule' },
  { id: 'team', label: 'Team', node: 4, href: '/teams', icon: 'team' },
  { id: 'sponsors', label: 'Sponsors', node: 5, href: '#sponsors', icon: 'sponsors' },
]

function ExploreIcon({ type }) {
  switch (type) {
    case 'home':
      return (
        <svg className="sync-explore-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      )
    case 'about':
      return (
        <svg className="sync-explore-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
    case 'events':
      return (
        <svg className="sync-explore-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
      )
    case 'schedule':
      return (
        <svg className="sync-explore-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      )
    case 'team':
      return (
        <svg className="sync-explore-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      )
    default:
      return (
        <svg className="sync-explore-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      )
  }
}

function createPlaqueTexture(text) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const ctx = c.getContext('2d')

  const grad = ctx.createLinearGradient(0, 0, 512, 128)
  grad.addColorStop(0, '#07040a')
  grad.addColorStop(0.5, '#1d1020')
  grad.addColorStop(1, '#07040a')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 512, 128)

  ctx.strokeStyle = '#ff2a4b'
  ctx.lineWidth = 6
  ctx.strokeRect(6, 6, 500, 116)

  ctx.font = '700 48px "ITC Benguiat Condensed Bold", "Bebas Neue", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.shadowColor = '#ff1e38'
  ctx.shadowBlur = 18
  ctx.fillStyle = '#ffffff'
  ctx.fillText(text, 256, 66)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createSynchronizeEmblemGeometry() {
  const shape = new THREE.Shape()
  shape.moveTo(0.45, 0.95)
  shape.lineTo(-0.55, 0.05)
  shape.lineTo(0.05, 0.05)
  shape.lineTo(-0.42, -0.95)
  shape.lineTo(0.58, -0.05)
  shape.lineTo(-0.02, -0.05)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  })
  geo.center()
  return geo
}

function createParticles(count, color, size, sx, sy, sz) {
  const geo = new THREE.BufferGeometry()
  const pos = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 1) {
    pos[i * 3] = (Math.random() - 0.5) * sx
    pos[i * 3 + 1] = (Math.random() - 0.5) * sy
    pos[i * 3 + 2] = (Math.random() - 0.5) * sz
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  return new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color,
      size,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
}

const RESTING_ANGLES = {
  left: { rx: 1, ry: 10 },
  'right-mid': { rx: 1, ry: -6 },
  'right-far': { rx: 1, ry: -11 },
}

export default function SiteFooter({ onNavigate, hasLeftRail = true }) {
  const [siteSettings] = useSiteSettings()
  const { liteAnimations, lite3d, liteEffects } = siteSettings
  const footerRef = useRef(null)
  const canvasRef = useRef(null)
  const coreSlotRef = useRef(null)
  const explorePanelRef = useRef(null)
  const hqPanelRef = useRef(null)
  const contactPanelRef = useRef(null)
  const bottomBarRef = useRef(null)
  const emailInputRef = useRef(null)

  const sceneStateRef = useRef({
    activeNodeIndex: -1,
    energySurge: 0,
    shockwaveProgress: 1,
    mouse: { x: 0, y: 0, targetX: 0, targetY: 0 },
    reducedMotion: false,
    lowEnd: false,
    coreGroup: null,
  })

  const [mapActive, setMapActive] = useState(false)
  const [mapModalOpen, setMapModalOpen] = useState(false)
  const [policyKey, setPolicyKey] = useState(null)
  const [copiedEmail, setCopiedEmail] = useState(false)
  const [emailValue, setEmailValue] = useState('')
  const [subscribeState, setSubscribeState] = useState('idle') // 'idle' | 'submitting' | 'joined'
  const [subscribeFeedback, setSubscribeFeedback] = useState({ text: '', tone: '' })
  const [toastMessage, setToastMessage] = useState('')
  const [toastVisible, setToastVisible] = useState(false)
  const [footerInView, setFooterInView] = useState(false)
  const [scrollTopVisible, setScrollTopVisible] = useState(false)

  const toastTimerRef = useRef(0)
  const copyTimerRef = useRef(0)
  const subscribeTimerRef = useRef(0)

  const showToast = useCallback((msg) => {
    setToastMessage(msg)
    setToastVisible(true)
    window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false)
    }, 2500)
  }, [])

  const triggerCorePulse = useCallback((strength = 2.2) => {
    const st = sceneStateRef.current
    st.energySurge = Math.max(st.energySurge, strength)
    st.shockwaveProgress = 0.01
  }, [])

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      window.clearTimeout(toastTimerRef.current)
      window.clearTimeout(copyTimerRef.current)
      window.clearTimeout(subscribeTimerRef.current)
    }
  }, [])

  // Track footer visibility + scroll position for Scroll-to-Top button
  useEffect(() => {
    const footerEl = footerRef.current
    if (!footerEl) return undefined

    let isIntersecting = false
    const updateScrollTopVisibility = () => {
      setScrollTopVisible(isIntersecting && window.scrollY > 40)
    }

    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isIntersecting = entries.some((entry) => entry.isIntersecting)
              setFooterInView(isIntersecting)
              updateScrollTopVisibility()
            },
            { threshold: 0.08 },
          )
        : null

    observer?.observe(footerEl)
    window.addEventListener('scroll', updateScrollTopVisibility, { passive: true })

    return () => {
      observer?.disconnect()
      window.removeEventListener('scroll', updateScrollTopVisibility)
    }
  }, [])

  // GSAP entrance reveal when footer enters viewport
  useEffect(() => {
    if (!footerInView || !liteAnimations || sceneStateRef.current.reducedMotion) return
    const footerEl = footerRef.current
    if (!footerEl || footerEl.dataset.revealedOnce === 'true') return
    footerEl.dataset.revealedOnce = 'true'

    try {
      const targets = [
        explorePanelRef.current,
        hqPanelRef.current,
        contactPanelRef.current,
        bottomBarRef.current,
      ].filter(Boolean)

      if (targets.length) {
        gsap.fromTo(
          targets,
          { opacity: 0.25, y: 18 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.1,
            ease: 'power3.out',
            clearProps: 'opacity,transform',
          },
        )
      }

      const coreGroup = sceneStateRef.current.coreGroup
      if (coreGroup) {
        gsap.fromTo(
          coreGroup.scale,
          { x: 0.72, y: 0.72, z: 0.72 },
          { x: 1, y: 1, z: 1, duration: 0.85, ease: 'back.out(1.4)' },
        )
      }
    } catch {
      // Decorative reveal only
    }
  }, [footerInView, liteAnimations])

  // Escape key closes open modals
  useEffect(() => {
    if (!mapModalOpen && !policyKey) return undefined
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPolicyKey(null)
        setMapModalOpen(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [mapModalOpen, policyKey])

  // Initialize and manage Three.js 3D footer scene (paused when offscreen to save GPU/CPU)
  useEffect(() => {
    if (!lite3d) return undefined
    const footerEl = footerRef.current
    const canvas = canvasRef.current
    const coreSlotEl = coreSlotRef.current
    if (!footerEl || !canvas || !coreSlotEl) return undefined

    const sceneState = sceneStateRef.current
    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null
    sceneState.reducedMotion = Boolean(mediaQuery?.matches) || !liteAnimations
    const lowEnd = isLowEndDevice()
    sceneState.lowEnd = lowEnd

    const handleMotionChange = (e) => {
      sceneState.reducedMotion = e.matches || !liteAnimations
    }
    mediaQuery?.addEventListener?.('change', handleMotionChange)

    const isMobile = window.innerWidth < 768
    let rafId = 0
    let disposed = false
    let isNearViewport = true
    let renderer = null
    let scene = null
    let camera = null
    let plaqueTex = null
    const disposables = []

    const track = (obj) => {
      disposables.push(obj)
      return obj
    }

    let structureAnchor = null
    let coreGroup = null
    let cubeGroup = null
    let emblemMesh = null
    let pedestalGroup = null
    let shockwaveCrimson = null
    let shockwaveBlue = null
    const beaconNodes = []
    const floatingRocks = []
    const ringMeshes = []
    let crimsonParticles = null
    let blueParticles = null
    let crimsonLight = null
    let blueLight = null
    let coreLight = null
    let stormLight = null

    const alignStructureToSlot = () => {
      if (!structureAnchor || !camera || !footerEl || !coreSlotEl) return
      const footerRect = footerEl.getBoundingClientRect()
      const slotRect = coreSlotEl.getBoundingClientRect()
      if (footerRect.width === 0 || footerRect.height === 0) return

      const slotCenterX = slotRect.left + slotRect.width / 2 - footerRect.left
      const ndcX = (slotCenterX / footerRect.width) * 2 - 1

      const vFOV = THREE.MathUtils.degToRad(camera.fov)
      const visibleHeight = 2 * Math.tan(vFOV / 2) * camera.position.z
      const visibleWidth = visibleHeight * camera.aspect
      const worldX = ndcX * (visibleWidth / 2)

      structureAnchor.position.x = window.innerWidth >= 1280 ? worldX : 0
      if (crimsonLight) crimsonLight.position.x = structureAnchor.position.x
      if (coreLight) coreLight.position.x = structureAnchor.position.x
    }

    try {
      scene = new THREE.Scene()
      scene.background = new THREE.Color(0x030307)
      scene.fog = new THREE.FogExp2(0x030307, 0.038)

      const width = footerEl.clientWidth || window.innerWidth
      const height = footerEl.clientHeight || 570

      camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100)
      camera.position.set(0, 1.0, 11.4)
      camera.lookAt(0, 0.15, 0)

      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !isMobile && !lowEnd,
        alpha: false,
        powerPreference: lowEnd ? 'low-power' : 'high-performance',
      })
      renderer.setPixelRatio(
        Math.min(window.devicePixelRatio || 1, lowEnd || isMobile ? 1 : 1.5),
      )
      renderer.setSize(width, height, false)
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.2
      renderer.outputColorSpace = THREE.SRGBColorSpace

      scene.add(new THREE.AmbientLight(0x281822, 0.85))

      crimsonLight = new THREE.PointLight(0xff1e38, 3.2, 28)
      crimsonLight.position.set(0, 0.9, 3.6)
      scene.add(crimsonLight)

      coreLight = new THREE.PointLight(0xff385c, 2.7, 16)
      coreLight.position.set(0, 0.8, 0)
      scene.add(coreLight)

      blueLight = new THREE.PointLight(0x00b4ff, 2.1, 34)
      blueLight.position.set(-7.5, 4.5, 4.0)
      scene.add(blueLight)

      const rightRim = new THREE.DirectionalLight(0x38bdf8, 0.8)
      rightRim.position.set(8, 6, -4)
      scene.add(rightRim)

      stormLight = new THREE.PointLight(0xff1e38, 0, 48)
      stormLight.position.set(6, 9, -12)
      scene.add(stormLight)

      const floorGeo = track(new THREE.PlaneGeometry(80, 60))
      const floorMat = track(
        new THREE.MeshStandardMaterial({ color: 0x050309, metalness: 0.88, roughness: 0.2 }),
      )
      const floor = new THREE.Mesh(floorGeo, floorMat)
      floor.rotation.x = -Math.PI / 2
      floor.position.y = -2.6
      scene.add(floor)

      structureAnchor = new THREE.Group()
      scene.add(structureAnchor)

      const floorGlowGeo = track(new THREE.RingGeometry(2.2, 3.1, 40))
      const floorGlowMat = track(
        new THREE.MeshBasicMaterial({
          color: 0xff1e38,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
        }),
      )
      const floorGlow = new THREE.Mesh(floorGlowGeo, floorGlowMat)
      floorGlow.rotation.x = -Math.PI / 2
      floorGlow.position.y = -2.56
      structureAnchor.add(floorGlow)

      pedestalGroup = new THREE.Group()
      pedestalGroup.position.set(0, -1.95, 0)
      structureAnchor.add(pedestalGroup)

      const metalMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x16121e,
          metalness: 0.82,
          roughness: 0.28,
        }),
      )
      const ledRedMat = track(new THREE.MeshBasicMaterial({ color: 0xff1e38 }))

      const tier1 = new THREE.Mesh(track(new THREE.CylinderGeometry(2.4, 2.75, 0.34, 32)), metalMat)
      pedestalGroup.add(tier1)

      const ledRing1 = new THREE.Mesh(track(new THREE.TorusGeometry(2.5, 0.042, 8, 40)), ledRedMat)
      ledRing1.rotation.x = Math.PI / 2
      ledRing1.position.y = 0.04
      pedestalGroup.add(ledRing1)

      const tier2 = new THREE.Mesh(track(new THREE.CylinderGeometry(1.8, 2.15, 0.3, 28)), metalMat)
      tier2.position.y = 0.32
      pedestalGroup.add(tier2)

      const ledRing2 = new THREE.Mesh(track(new THREE.TorusGeometry(1.92, 0.034, 8, 40)), ledRedMat)
      ledRing2.rotation.x = Math.PI / 2
      ledRing2.position.y = 0.36
      pedestalGroup.add(ledRing2)

      const tier3 = new THREE.Mesh(track(new THREE.CylinderGeometry(1.2, 1.48, 0.2, 24)), metalMat)
      tier3.position.y = 0.56
      pedestalGroup.add(tier3)

      const beaconGeo = track(new THREE.OctahedronGeometry(0.11, 0))
      const beaconCount = EXPLORE_LINKS.length
      for (let i = 0; i < beaconCount; i += 1) {
        const angle = (i / beaconCount) * Math.PI * 2
        const nodeMat = track(
          new THREE.MeshStandardMaterial({
            color: 0xff2a4b,
            emissive: 0xff1e38,
            emissiveIntensity: 0.85,
            metalness: 0.5,
            roughness: 0.2,
          }),
        )
        const node = new THREE.Mesh(beaconGeo, nodeMat)
        node.position.set(Math.cos(angle) * 2.15, 0.52, Math.sin(angle) * 2.15)
        pedestalGroup.add(node)
        beaconNodes.push(node)
      }

      plaqueTex = createPlaqueTexture('XIM UNIVERSITY')
      const plaqueMat = track(new THREE.MeshBasicMaterial({ map: plaqueTex }))
      const plaque = new THREE.Mesh(track(new THREE.BoxGeometry(2.05, 0.46, 0.12)), plaqueMat)
      plaque.position.set(0, 0.2, 2.48)
      plaque.rotation.x = -0.16
      pedestalGroup.add(plaque)

      const beamMesh = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.3, 0.78, 2.8, 24, 1, true)),
        track(
          new THREE.MeshBasicMaterial({
            color: 0xff1e38,
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        ),
      )
      beamMesh.position.y = 1.9
      pedestalGroup.add(beamMesh)

      shockwaveCrimson = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.1, 0.045, 8, 44)),
        track(
          new THREE.MeshBasicMaterial({
            color: 0xff1e38,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
          }),
        ),
      )
      shockwaveCrimson.rotation.x = Math.PI / 2
      shockwaveCrimson.position.y = 0.45
      pedestalGroup.add(shockwaveCrimson)

      shockwaveBlue = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.1, 0.032, 8, 44)),
        track(
          new THREE.MeshBasicMaterial({
            color: 0x00b4ff,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
          }),
        ),
      )
      shockwaveBlue.rotation.x = Math.PI / 2
      shockwaveBlue.position.y = 0.55
      pedestalGroup.add(shockwaveBlue)

      coreGroup = new THREE.Group()
      coreGroup.position.set(0, 0.65, 0)
      structureAnchor.add(coreGroup)
      sceneState.coreGroup = coreGroup

      cubeGroup = new THREE.Group()
      coreGroup.add(cubeGroup)

      const cubeGeo = track(new THREE.BoxGeometry(1.75, 1.75, 1.75))
      cubeGroup.add(
        new THREE.Mesh(
          cubeGeo,
          track(
            new THREE.MeshPhysicalMaterial({
              color: 0x0b0812,
              metalness: 0.25,
              roughness: 0.12,
              transparent: true,
              opacity: 0.44,
              reflectivity: 0.9,
            }),
          ),
        ),
      )

      const cubeWire = new THREE.LineSegments(
        track(new THREE.EdgesGeometry(cubeGeo)),
        track(new THREE.LineBasicMaterial({ color: 0xff2a4b })),
      )
      cubeWire.scale.setScalar(1.015)
      cubeGroup.add(cubeWire)

      cubeGroup.add(
        new THREE.LineSegments(
          track(new THREE.EdgesGeometry(track(new THREE.BoxGeometry(1.48, 1.48, 1.48)))),
          track(new THREE.LineBasicMaterial({ color: 0x00b4ff, transparent: true, opacity: 0.52 })),
        ),
      )

      emblemMesh = new THREE.Mesh(
        track(createSynchronizeEmblemGeometry()),
        track(
          new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0xff1e38,
            emissiveIntensity: 1.5,
            metalness: 0.85,
            roughness: 0.16,
          }),
        ),
      )
      emblemMesh.scale.setScalar(0.68)
      coreGroup.add(emblemMesh)

      const ringsGroup = new THREE.Group()
      coreGroup.add(ringsGroup)

      ;[
        { r: 1.9, tube: 0.03, color: 0xff1e38, tiltX: 1.15, tiltZ: 0.35, speed: 0.58 },
        { r: 2.25, tube: 0.022, color: 0xff4d67, tiltX: 1.38, tiltZ: -0.45, speed: -0.44 },
        { r: 2.55, tube: 0.018, color: 0x00b4ff, tiltX: 0.95, tiltZ: 0.65, speed: 0.3 },
      ].forEach((cfg) => {
        const ring = new THREE.Mesh(
          track(new THREE.TorusGeometry(cfg.r, cfg.tube, 8, 52, Math.PI * 1.65)),
          track(new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.88 })),
        )
        ring.rotation.x = cfg.tiltX
        ring.rotation.z = cfg.tiltZ
        ring.userData = { speed: cfg.speed }
        ringsGroup.add(ring)
        ringMeshes.push(ring)
      })

      const rockCount = lowEnd || isMobile ? 8 : 16
      const rockMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x15111a,
          metalness: 0.45,
          roughness: 0.82,
          flatShading: true,
        }),
      )
      for (let i = 0; i < rockCount; i += 1) {
        const rock = new THREE.Mesh(
          track(new THREE.DodecahedronGeometry(0.2 + Math.random() * 0.38, 0)),
          rockMat,
        )
        const side = i % 2 === 0 ? -1 : 1
        const x = side * (3.6 + Math.random() * 7.0)
        const y = -1.8 + Math.random() * 5.2
        const z = -1.8 - Math.random() * 8.0
        rock.position.set(x, y, z)
        rock.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0)
        rock.userData = {
          baseY: y,
          bobSpeed: 0.4 + Math.random() * 0.7,
          bobAmp: 0.14 + Math.random() * 0.2,
          rotSpeedX: (Math.random() - 0.5) * 0.012,
          rotSpeedY: (Math.random() - 0.5) * 0.015,
          phase: Math.random() * Math.PI * 2,
        }
        scene.add(rock)
        floatingRocks.push(rock)
      }

      const cableMat = track(
        new THREE.MeshStandardMaterial({ color: 0x0d0912, metalness: 0.72, roughness: 0.38 }),
      )
      ;[
        [new THREE.Vector3(-10, 4.2, -3), new THREE.Vector3(-7.6, 1.3, -1.5), new THREE.Vector3(-8.2, -2.6, -2)],
        [new THREE.Vector3(10.2, 4.0, -3.5), new THREE.Vector3(7.6, 1.0, -1.8), new THREE.Vector3(8.4, -2.6, -2.2)],
      ].forEach((pts) => {
        scene.add(
          new THREE.Mesh(
            track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.085, 6, false)),
            cableMat,
          ),
        )
      })

      crimsonParticles = createParticles(lowEnd || isMobile ? 60 : 160, 0xff2a4b, 0.08, 22, 10, 16)
      blueParticles = createParticles(lowEnd || isMobile ? 45 : 120, 0x00b4ff, 0.06, 24, 10, 18)
      track(crimsonParticles.geometry)
      track(crimsonParticles.material)
      track(blueParticles.geometry)
      track(blueParticles.material)
      scene.add(crimsonParticles)
      scene.add(blueParticles)

      alignStructureToSlot()
      const alignTimer = window.setTimeout(alignStructureToSlot, 80)

      const handleResize = () => {
        if (!renderer || !camera || !footerEl) return
        const w = footerEl.clientWidth || window.innerWidth
        const h = footerEl.clientHeight || 570
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        renderer.setSize(w, h, false)
        alignStructureToSlot()
        if (!rafId && renderer && scene && camera) {
          renderer.render(scene, camera)
        }
      }

      window.addEventListener('resize', handleResize)
      const resizeObserver =
        typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null
      resizeObserver?.observe(footerEl)

      const startTime = performance.now()
      let nextLightning = 3.5
      let lastFrameTime = 0
      const minFrameMs = lowEnd ? 33 : 0 // Cap ~30fps on low-end devices
      const beaconTargetScale = new THREE.Vector3()

      const animate = (now) => {
        if (disposed || !isNearViewport || document.hidden) {
          rafId = 0
          return
        }
        rafId = window.requestAnimationFrame(animate)

        if (minFrameMs > 0 && now - lastFrameTime < minFrameMs) {
          return
        }
        lastFrameTime = now

        if (!renderer || !scene || !camera) return

        const elapsed = (now - startTime) * 0.001
        const st = sceneState
        const mScale = st.reducedMotion ? 0.08 : 1.0

        if (!st.reducedMotion) {
          st.mouse.x += (st.mouse.targetX - st.mouse.x) * 0.05
          st.mouse.y += (st.mouse.targetY - st.mouse.y) * 0.05
          camera.position.x = st.mouse.x * 1.05
          camera.position.y = 1.0 + st.mouse.y * 0.4
          camera.lookAt(0, 0.15, 0)
        } else {
          camera.position.set(0, 1.0, 11.4)
          camera.lookAt(0, 0.15, 0)
        }

        st.energySurge *= 0.935

        if (cubeGroup) {
          cubeGroup.rotation.x = 0.42 + elapsed * 0.28 * mScale
          cubeGroup.rotation.y = elapsed * (0.48 + st.energySurge * 1.05) * mScale
          coreGroup.position.y = 0.65 + Math.sin(elapsed * 1.45) * 0.13 * mScale
        }
        if (emblemMesh) {
          emblemMesh.rotation.y = -elapsed * 0.36 * mScale
          emblemMesh.material.emissiveIntensity =
            1.35 + Math.sin(elapsed * 3.0) * 0.25 + st.energySurge * 2.2
        }

        if (shockwaveCrimson && shockwaveBlue && st.shockwaveProgress < 1) {
          st.shockwaveProgress += 0.024
          const s1 = 1 + st.shockwaveProgress * 3.8
          const s2 = 1 + Math.max(0, st.shockwaveProgress - 0.1) * 3.2
          shockwaveCrimson.scale.setScalar(s1)
          shockwaveCrimson.material.opacity = Math.max(0, (1 - st.shockwaveProgress) * 0.95)
          shockwaveBlue.scale.setScalar(s2)
          shockwaveBlue.material.opacity = Math.max(0, (1 - st.shockwaveProgress) * 0.8)
        } else if (shockwaveCrimson && shockwaveBlue) {
          shockwaveCrimson.material.opacity = 0
          shockwaveBlue.material.opacity = 0
        }

        ringMeshes.forEach((ring, idx) => {
          const boost =
            (st.activeNodeIndex !== -1 && idx === st.activeNodeIndex % ringMeshes.length
              ? 2.4
              : 1.0) +
            st.energySurge * 1.2
          ring.rotation.z += 0.012 * ring.userData.speed * boost * mScale
        })

        beaconNodes.forEach((node, idx) => {
          const isActive = idx === st.activeNodeIndex
          const target = isActive ? 1.85 : 1.0
          beaconTargetScale.set(target, target, target)
          node.scale.lerp(beaconTargetScale, 0.12)
          node.material.emissiveIntensity = isActive ? 2.8 : 0.85 + st.energySurge * 0.8
          node.material.color.setHex(isActive ? 0x00b4ff : 0xff2a4b)
          node.rotation.y += 0.02 * mScale
        })

        floatingRocks.forEach((rock) => {
          const d = rock.userData
          rock.position.y = d.baseY + Math.sin(elapsed * d.bobSpeed + d.phase) * d.bobAmp * mScale
          rock.rotation.x += d.rotSpeedX * mScale
          rock.rotation.y += d.rotSpeedY * mScale
        })

        if (crimsonParticles && blueParticles) {
          crimsonParticles.rotation.y = elapsed * 0.035 * mScale
          crimsonParticles.position.y = ((elapsed * 0.12 * mScale) % 2.0) - 1.0
          blueParticles.rotation.y = -elapsed * 0.025 * mScale
        }

        crimsonLight.intensity = 3.2 + Math.sin(elapsed * 2.2) * 0.35 + st.energySurge * 3.8
        coreLight.intensity = 2.7 + st.energySurge * 4.0
        blueLight.intensity = 2.1 + (st.activeNodeIndex !== -1 ? 1.2 : 0) + st.energySurge * 1.6

        if (!st.reducedMotion) {
          if (elapsed > nextLightning) {
            stormLight.intensity = 4.5 + Math.random() * 3.5
            nextLightning = elapsed + 4.5 + Math.random() * 5.5
          } else {
            stormLight.intensity *= 0.86
          }
        } else {
          stormLight.intensity = 0
        }

        renderer.render(scene, camera)
      }

      const startLoop = () => {
        if (!disposed && !rafId && isNearViewport && !document.hidden) {
          rafId = window.requestAnimationFrame(animate)
        }
      }

      const visibilityObserver =
        typeof IntersectionObserver !== 'undefined'
          ? new IntersectionObserver(
              (entries) => {
                isNearViewport = entries.some((entry) => entry.isIntersecting)
                if (isNearViewport) {
                  alignStructureToSlot()
                  startLoop()
                }
              },
              { rootMargin: '240px 0px' },
            )
          : null
      visibilityObserver?.observe(footerEl)

      const handleDocVisibility = () => {
        if (!document.hidden && isNearViewport) {
          startLoop()
        }
      }
      document.addEventListener('visibilitychange', handleDocVisibility)

      renderer.render(scene, camera)
      startLoop()

      return () => {
        disposed = true
        window.clearTimeout(alignTimer)
        if (rafId) window.cancelAnimationFrame(rafId)
        window.removeEventListener('resize', handleResize)
        document.removeEventListener('visibilitychange', handleDocVisibility)
        resizeObserver?.disconnect()
        visibilityObserver?.disconnect()
        mediaQuery?.removeEventListener?.('change', handleMotionChange)
        sceneState.coreGroup = null
        plaqueTex?.dispose()
        disposables.forEach((item) => item?.dispose?.())
        const gl = renderer?.getContext?.()
        if (gl) {
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
        }
        renderer?.dispose()
      }
    } catch {
      mediaQuery?.removeEventListener?.('change', handleMotionChange)
      return undefined
    }
  }, [liteAnimations, lite3d])

  const handleFooterClick = (e) => {
    if (
      e.target.closest(
        '.sync-hud-panel, .sync-footer-bottom-bar, .sync-modal-backdrop, a, button, input, iframe',
      )
    ) {
      return
    }
    triggerCorePulse(2.4)
    if (!liteEffects || !liteAnimations || sceneStateRef.current.reducedMotion || sceneStateRef.current.lowEnd || !footerRef.current) {
      return
    }
    const rect = footerRef.current.getBoundingClientRect()
    const ripple = document.createElement('span')
    ripple.className = 'sync-empty-click-ripple'
    ripple.style.left = `${e.clientX - rect.left}px`
    ripple.style.top = `${e.clientY - rect.top}px`
    footerRef.current.appendChild(ripple)
    window.setTimeout(() => ripple.remove(), 780)
  }

  const handleFooterMouseMove = (e) => {
    if (!lite3d || !liteAnimations || sceneStateRef.current.lowEnd || sceneStateRef.current.reducedMotion) return
    const footerEl = footerRef.current
    if (!footerEl) return
    const rect = footerEl.getBoundingClientRect()
    sceneStateRef.current.mouse.targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 2
    sceneStateRef.current.mouse.targetY = -((e.clientY - rect.top) / rect.height - 0.5) * 2
  }

  const handleFooterMouseLeave = () => {
    sceneStateRef.current.mouse.targetX = 0
    sceneStateRef.current.mouse.targetY = 0
  }

  const handlePanelMouseMove = (type) => (e) => {
    const panel = e.currentTarget
    if (
      !lite3d ||
      !liteAnimations ||
      sceneStateRef.current.reducedMotion ||
      sceneStateRef.current.lowEnd ||
      window.innerWidth < 1200 ||
      panel.classList.contains('map-active')
    ) {
      return
    }
    if (e.target.closest('.sync-map-frame-wrap') || e.target.tagName === 'INPUT') {
      panel.style.transform = ''
      return
    }
    const rect = panel.getBoundingClientRect()
    const px = (e.clientX - rect.left) / rect.width
    const py = (e.clientY - rect.top) / rect.height
    panel.style.setProperty('--mx', `${px * 100}%`)
    panel.style.setProperty('--my', `${py * 100}%`)

    const rest = RESTING_ANGLES[type] || { rx: 0, ry: 0 }
    const ry = rest.ry + (px - 0.5) * 9
    const rx = rest.rx + (0.5 - py) * 7
    panel.style.transform = `perspective(1200px) rotateY(${ry.toFixed(2)}deg) rotateX(${rx.toFixed(2)}deg)`
  }

  const handlePanelMouseLeave = (type) => (e) => {
    const panel = e.currentTarget
    if (
      !lite3d ||
      !liteAnimations ||
      sceneStateRef.current.reducedMotion ||
      sceneStateRef.current.lowEnd ||
      window.innerWidth < 1200 ||
      panel.classList.contains('map-active')
    ) {
      panel.style.transform = ''
      return
    }
    const rest = RESTING_ANGLES[type] || { rx: 0, ry: 0 }
    panel.style.transform = `perspective(1200px) rotateY(${rest.ry}deg) rotateX(${rest.rx}deg)`
  }

  const handleExploreClick = (item) => (e) => {
    e.preventDefault()
    e.stopPropagation()
    triggerCorePulse(1.5)
    showToast(`Navigating to ${item.label.toUpperCase()}`)

    if (item.id === 'events') {
      onNavigate?.('/events')
      return
    }

    if (item.id === 'team') {
      onNavigate?.('/teams')
      return
    }

    if (item.id === 'home') {
      const path = typeof window !== 'undefined' ? window.location.pathname : '/'
      if (path === '/' && !window.location.search.includes('register=1')) {
        window.scrollTo({ top: 0, behavior: 'smooth' })
      } else {
        onNavigate?.('/')
      }
      return
    }

    const targetEl = document.getElementById(item.id)
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      onNavigate?.(`/#${item.id}`)
    }
  }

  const handleCopyEmail = async (e) => {
    e.stopPropagation()
    const email = 'techfest@xim.edu.in'
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(email)
      } else {
        const temp = document.createElement('textarea')
        temp.value = email
        temp.style.position = 'fixed'
        temp.style.opacity = '0'
        document.body.appendChild(temp)
        temp.select()
        document.execCommand('copy')
        document.body.removeChild(temp)
      }
      setCopiedEmail(true)
      showToast('Email copied: techfest@xim.edu.in')
      window.clearTimeout(copyTimerRef.current)
      copyTimerRef.current = window.setTimeout(() => setCopiedEmail(false), 1800)
    } catch {
      showToast('Email: techfest@xim.edu.in')
    }
  }

  const handleSubscribe = (e) => {
    e.preventDefault()
    e.stopPropagation()
    const email = emailValue.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setSubscribeFeedback({ text: 'Please enter a valid email address.', tone: 'warn' })
      emailInputRef.current?.focus()
      return
    }
    setSubscribeState('submitting')
    window.clearTimeout(subscribeTimerRef.current)
    subscribeTimerRef.current = window.setTimeout(() => {
      setSubscribeState('joined')
      setEmailValue('')
      setSubscribeFeedback({
        text: "You're synchronized! Updates will arrive soon.",
        tone: 'ok',
      })
      triggerCorePulse(2.6)
      showToast("You're synchronized for Synchronize Season 5!")
    }, 380)
  }

  const handleScrollToTop = (e) => {
    e.stopPropagation()
    triggerCorePulse(1.4)
    window.scrollTo({ top: 0, behavior: liteAnimations ? 'smooth' : 'auto' })
  }

  const activePolicy = policyKey ? POLICY_CONTENT[policyKey] : null

  return (
    <>
      <footer
        ref={footerRef}
        id="sync-footer"
        className={`sync-footer ${hasLeftRail ? 'has-left-rail' : ''}`}
        aria-label="Synchronize Season 5 Website Footer"
        onClick={handleFooterClick}
        onMouseMove={handleFooterMouseMove}
        onMouseLeave={handleFooterMouseLeave}
      >
        {lite3d && <canvas ref={canvasRef} id="footer-webgl-canvas" aria-hidden="true" />}

        <div className="sync-footer-grad-top" aria-hidden="true" />
        <div className="sync-footer-grad-bottom" aria-hidden="true" />

        <div className="sync-footer-main">
          <h2 className="sync-sr-only">Synchronize Season 5 Footer and Contact Information</h2>
          <div className="sync-hud-stage">
            {/* PANEL 1: EXPLORE */}
            <section
              ref={explorePanelRef}
              id="panel-explore"
              className="sync-hud-panel sync-panel-tilt-left sync-order-explore"
              aria-labelledby="explore-heading"
              onMouseMove={handlePanelMouseMove('left')}
              onMouseLeave={handlePanelMouseLeave('left')}
            >
              <span className="sync-hud-corner sync-hud-corner-tl" />
              <span className="sync-hud-corner sync-hud-corner-tr" />
              <span className="sync-hud-corner sync-hud-corner-bl" />
              <span className="sync-hud-corner sync-hud-corner-br" />

              <div className="sync-panel-inner">
                <h3 id="explore-heading" className="sync-panel-heading sync-panel-heading-between">
                  <span>EXPLORE</span>
                  <span className="sync-sys-tag">SYS.01</span>
                </h3>

                <nav aria-label="Footer Navigation">
                  <ul className="sync-explore-list">
                    {EXPLORE_LINKS.map((item) => (
                      <li key={item.id}>
                        <a
                          href={item.href}
                          className="sync-explore-link"
                          onMouseEnter={() => {
                            sceneStateRef.current.activeNodeIndex = item.node
                            sceneStateRef.current.energySurge = Math.max(
                              sceneStateRef.current.energySurge,
                              0.55,
                            )
                          }}
                          onFocus={() => {
                            sceneStateRef.current.activeNodeIndex = item.node
                            sceneStateRef.current.energySurge = Math.max(
                              sceneStateRef.current.energySurge,
                              0.55,
                            )
                          }}
                          onMouseLeave={() => {
                            sceneStateRef.current.activeNodeIndex = -1
                          }}
                          onBlur={() => {
                            sceneStateRef.current.activeNodeIndex = -1
                          }}
                          onClick={handleExploreClick(item)}
                        >
                          <ExploreIcon type={item.icon} />
                          <span>{item.label}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>
            </section>

            {/* OPEN CENTER 3D STAGE */}
            <div ref={coreSlotRef} id="core-stage-slot" className="sync-core-stage-slot" aria-hidden="true" />

            {/* PANEL 2: HAWKINS HQ */}
            <section
              ref={hqPanelRef}
              id="panel-hq"
              className={`sync-hud-panel sync-panel-tilt-right-mid sync-order-hq ${mapActive ? 'map-active' : ''}`}
              aria-labelledby="hq-heading"
              onMouseMove={handlePanelMouseMove('right-mid')}
              onMouseLeave={handlePanelMouseLeave('right-mid')}
            >
              <span className="sync-hud-corner sync-hud-corner-tl" />
              <span className="sync-hud-corner sync-hud-corner-tr" />
              <span className="sync-hud-corner sync-hud-corner-bl" />
              <span className="sync-hud-corner sync-hud-corner-br" />

              <div className="sync-panel-inner sync-hq-inner">
                <h3 id="hq-heading" className="sync-panel-heading">
                  <svg className="sync-heading-icon" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 010-5 2.5 2.5 0 010 5z" />
                  </svg>
                  <span>HAWKINS HQ</span>
                </h3>

                <address className="sync-hq-address">
                  <strong>Hawkins Lab // XIM University, New Campus</strong>
                  Rift Sector 12 (A), Nijigada, Kurki
                  <br />
                  Harirajpur P.O &ndash; 752050, Puri, Odisha
                </address>

                <div
                  id="map-wrapper"
                  className="sync-map-frame-wrap"
                  onMouseEnter={() => {
                    setMapActive(true)
                    if (hqPanelRef.current) hqPanelRef.current.style.transform = ''
                  }}
                  onMouseLeave={() => setMapActive(false)}
                  onClick={(e) => e.stopPropagation()}
                >
                  <iframe
                    id="xim-google-map"
                    title="XIM University New Campus Interactive Google Map"
                    src="https://maps.google.com/maps?q=XIM%20University,%20New%20Campus,%20Harirajpur,%20Odisha%20752050&t=m&z=15&ie=UTF8&iwloc=B&output=embed"
                    className="sync-map-iframe sync-map-standard-filter"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                </div>

                <div className="sync-map-controls">
                  <button
                    type="button"
                    className="sync-map-btn sync-map-btn-crimson"
                    onClick={(e) => {
                      e.stopPropagation()
                      setMapModalOpen(true)
                    }}
                  >
                    Expand Map
                  </button>
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=XIM+University+New+Campus+Harirajpur+Odisha+752050"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sync-open-maps-link"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span>Open in Maps &#8599;</span>
                  </a>
                </div>
              </div>
            </section>

            {/* PANEL 3: GET IN TOUCH + STAY CONNECTED */}
            <section
              ref={contactPanelRef}
              id="panel-contact"
              className="sync-hud-panel sync-panel-tilt-right-far sync-order-contact"
              aria-labelledby="contact-heading"
              onMouseMove={handlePanelMouseMove('right-far')}
              onMouseLeave={handlePanelMouseLeave('right-far')}
            >
              <span className="sync-hud-corner sync-hud-corner-tl" />
              <span className="sync-hud-corner sync-hud-corner-tr" />
              <span className="sync-hud-corner sync-hud-corner-bl" />
              <span className="sync-hud-corner sync-hud-corner-br" />

              <div className="sync-panel-inner sync-contact-stack">
                <div>
                  <h3 id="contact-heading" className="sync-panel-heading">
                    <svg className="sync-heading-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                    <span>GET IN TOUCH</span>
                  </h3>

                  <div className="sync-contact-details">
                    <div className="sync-email-row">
                      <a
                        href="mailto:techfest@xim.edu.in"
                        className="sync-email-link"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <svg className="sync-contact-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                        </svg>
                        <span>techfest@xim.edu.in</span>
                      </a>
                      <button
                        type="button"
                        title="Copy email address"
                        className="sync-copy-btn"
                        onClick={handleCopyEmail}
                      >
                        {copiedEmail ? 'Copied!' : 'Copy'}
                      </button>
                    </div>

                    <div className="sync-hotline-row">
                      <svg className="sync-contact-icon sync-hotline-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                      <div className="sync-hotline-list">
                        <a
                          href="tel:+919876543210"
                          className="sync-hotline-link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="sync-hotline-num">+91 98765 43210</span> &mdash; Aditya mohanty{' '}
                          <span className="sync-hotline-role">(Event Help)</span>
                        </a>
                        <a
                          href="tel:+919123456789"
                          className="sync-hotline-link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="sync-hotline-num">+91 91234 56789</span> &mdash; mohanty aditya{' '}
                          <span className="sync-hotline-role">(General Queries)</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="sync-crimson-divider" />

                <div>
                  <h3 className="sync-sub-heading">
                    <svg className="sync-heading-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                    </svg>
                    <span>STAY CONNECTED</span>
                  </h3>

                  <form className="sync-subscribe-form" onSubmit={handleSubscribe} noValidate>
                    <div className="sync-subscribe-row">
                      <label htmlFor="sync-email" className="sync-sr-only">
                        Email address for Synchronize Season 5 updates
                      </label>
                      <input
                        ref={emailInputRef}
                        id="sync-email"
                        type="email"
                        required
                        value={emailValue}
                        onChange={(e) => setEmailValue(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        placeholder="Enter your email..."
                        className="sync-subscribe-input"
                      />
                      <button
                        type="submit"
                        disabled={subscribeState === 'submitting'}
                        className="sync-subscribe-btn"
                      >
                        {subscribeState === 'submitting'
                          ? '...'
                          : subscribeState === 'joined'
                            ? 'Joined'
                            : 'Join'}
                      </button>
                    </div>
                    <p
                      className={`sync-subscribe-feedback ${
                        subscribeFeedback.tone === 'warn'
                          ? 'is-warn'
                          : subscribeFeedback.tone === 'ok'
                            ? 'is-ok'
                            : ''
                      }`}
                      aria-live="polite"
                    >
                      {subscribeFeedback.text}
                    </p>
                  </form>

                  <div className="sync-social-grid" aria-label="Social Media Links">
                    <a
                      href="https://instagram.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Synchronize Season 5 on Instagram"
                      className="sync-social-btn"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <svg className="sync-social-icon" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                      </svg>
                    </a>
                    <a
                      href="https://linkedin.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Synchronize Season 5 on LinkedIn"
                      className="sync-social-btn"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <svg className="sync-social-icon" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                      </svg>
                    </a>
                    <a
                      href="https://youtube.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Synchronize Season 5 on YouTube"
                      className="sync-social-btn"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <svg className="sync-social-icon" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                      </svg>
                    </a>
                    <a
                      href="https://github.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Synchronize Season 5 on GitHub"
                      className="sync-social-btn"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <svg className="sync-social-icon" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                      </svg>
                    </a>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* BOTTOM BAR WITH RAISED CENTER TRAPEZOID NOTCH */}
        <div ref={bottomBarRef} id="footer-bottom-bar" className="sync-footer-bottom-bar">
          <div className="sync-notch-wrap">
            <div className="sync-bottom-notch">
              <svg className="sync-emblem-svg" viewBox="0 0 64 76" fill="none" aria-hidden="true">
                <path
                  d="M44 4L14 34H31L18 72L52 38H34L44 4Z"
                  fill="#ff2a4b"
                  stroke="#ffffff"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          <div className="sync-bottom-bar-line" />

          <div className="sync-bottom-bar-content">
            <div className="sync-bottom-copy">
              <span className="sync-copy-brand">&copy; 2026 Synchronize Season 5</span>
              <span className="sync-copy-sep">|</span>
              <span className="sync-copy-dept">
                School of Computer Science and Engineering, XIM University
              </span>
            </div>

            <div className="sync-mobile-emblem">
              <svg className="sync-emblem-svg" viewBox="0 0 64 76" fill="none" aria-hidden="true">
                <path
                  d="M44 4L14 34H31L18 72L52 38H34L44 4Z"
                  fill="#ff2a4b"
                  stroke="#ffffff"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div className="sync-policy-links">
              <button
                type="button"
                className="sync-policy-trigger"
                onClick={(e) => {
                  e.stopPropagation()
                  setPolicyKey('privacy')
                }}
              >
                Privacy Policy
              </button>
              <span className="sync-policy-sep">|</span>
              <button
                type="button"
                className="sync-policy-trigger"
                onClick={(e) => {
                  e.stopPropagation()
                  setPolicyKey('terms')
                }}
              >
                Terms of Use
              </button>
              <span className="sync-policy-sep">|</span>
              <button
                type="button"
                className="sync-policy-trigger"
                onClick={(e) => {
                  e.stopPropagation()
                  setPolicyKey('conduct')
                }}
              >
                Code of Conduct
              </button>
            </div>
          </div>
        </div>
      </footer>

      {typeof document !== 'undefined' &&
        createPortal(
          <>
            {/* SCROLL TO TOP BUTTON (visible when footer is reached) */}
            <button
              type="button"
              onClick={handleScrollToTop}
              aria-label="Scroll to top"
              title="Scroll to top"
              className={`sync-scroll-top-btn ${scrollTopVisible ? 'is-visible' : ''} ${
                hasLeftRail ? 'has-mobile-dock' : ''
              }`}
            >
              <svg
                className="sync-scroll-top-icon"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
              </svg>
              <span>TOP</span>
            </button>

            {/* NON-INTRUSIVE HUD TOAST NOTIFICATION */}
            <div
              id="hud-toast"
              role="status"
              aria-live="polite"
              className={`sync-hud-toast ${toastVisible ? 'is-visible' : ''} ${
                scrollTopVisible ? 'with-scroll-top' : ''
              } ${hasLeftRail ? 'has-mobile-dock' : ''}`}
            >
              <span className="sync-toast-dot" />
              <span>{toastMessage || 'Signal Locked'}</span>
            </div>

            {/* EXPANDED INTERACTIVE GOOGLE MAP MODAL */}
            {mapModalOpen && (
              <div
                id="map-modal"
                className="sync-modal-backdrop"
                role="dialog"
                aria-modal="true"
                aria-labelledby="map-modal-title"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setMapModalOpen(false)
                }}
              >
                <div className="sync-hud-panel map-active sync-modal-panel sync-map-modal-panel">
                  <span className="sync-hud-corner sync-hud-corner-tl" />
                  <span className="sync-hud-corner sync-hud-corner-tr" />
                  <span className="sync-hud-corner sync-hud-corner-bl" />
                  <span className="sync-hud-corner sync-hud-corner-br" />

                  <div className="sync-panel-inner">
                    <div className="sync-modal-header">
                      <div>
                        <h4 id="map-modal-title" className="sync-modal-title">
                          HAWKINS HQ &mdash; XIM UNIVERSITY, NEW CAMPUS
                        </h4>
                        <p className="sync-modal-subtitle">
                          Rift Sector 12 (A), Nijigada, Kurki, Harirajpur P.O &ndash; 752050, Puri, Odisha
                        </p>
                      </div>
                      <div className="sync-modal-header-actions">
                        <a
                          href="https://www.google.com/maps/search/?api=1&query=XIM+University+New+Campus+Harirajpur+Odisha+752050"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="sync-modal-ext-link"
                        >
                          Open in Google Maps &#8599;
                        </a>
                        <button
                          type="button"
                          className="sync-modal-close-btn"
                          aria-label="Close expanded map"
                          onClick={() => setMapModalOpen(false)}
                        >
                          <svg className="sync-modal-close-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    <div className="sync-map-frame-wrap">
                      <iframe
                        title="XIM University New Campus Full Interactive Google Map"
                        src="https://maps.google.com/maps?q=XIM%20University,%20New%20Campus,%20Harirajpur,%20Odisha%20752050&t=m&z=15&ie=UTF8&iwloc=B&output=embed"
                        className="sync-map-iframe-large sync-map-standard-filter"
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                        allowFullScreen
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ACCESSIBLE SCI-FI POLICY MODAL */}
            {activePolicy && (
              <div
                id="policy-modal"
                className="sync-modal-backdrop"
                role="dialog"
                aria-modal="true"
                aria-labelledby="policy-modal-title"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setPolicyKey(null)
                }}
              >
                <div className="sync-hud-panel map-active sync-modal-panel sync-policy-modal-panel">
                  <span className="sync-hud-corner sync-hud-corner-tl" />
                  <span className="sync-hud-corner sync-hud-corner-tr" />
                  <span className="sync-hud-corner sync-hud-corner-bl" />
                  <span className="sync-hud-corner sync-hud-corner-br" />

                  <div className="sync-panel-inner">
                    <div className="sync-modal-header">
                      <h4 id="policy-modal-title" className="sync-modal-title">
                        {activePolicy.title}
                      </h4>
                      <button
                        type="button"
                        className="sync-modal-close-btn"
                        aria-label="Close modal"
                        onClick={() => setPolicyKey(null)}
                      >
                        <svg className="sync-modal-close-icon" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    <div className="sync-policy-modal-body">
                      {activePolicy.paragraphs.map((text, idx) => (
                        <p key={idx}>{text}</p>
                      ))}
                    </div>

                    <div className="sync-policy-modal-actions">
                      <button
                        type="button"
                        className="sync-ack-btn"
                        onClick={() => setPolicyKey(null)}
                      >
                        Acknowledge
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>,
          document.body,
        )}
    </>
  )
}
