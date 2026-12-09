import * as THREE from 'three'
import { TEAM_ZONES } from '../../data/teamsData'
import {
  createPrecisionRingMaterial,
  createSporeMaterial,
  createVolumetricBeamMaterial,
} from './teamsShaders'

const V = THREE.Vector3
const PI = Math.PI
const TAU = PI * 2

function randRange(min, max) {
  return min + Math.random() * (max - min)
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

/**
 * Weightless, multi-harmonic suspension motion with natural camera-facing alignment.
 */
function poisedPos(x, y, z, lx, ly, lz, amp = 0.045, phaseShift = 0) {
  return (t, pos, look) => {
    const ph = t * 0.65 + phaseShift + x * 0.23
    const bob = Math.sin(ph) * amp + Math.sin(ph * 1.618) * (amp * 0.4)
    const sway = Math.cos(ph * 0.72) * (amp * 0.35)
    pos.set(x + sway, y + bob, z)
    look.set(lx, ly + bob * 0.25, lz)
  }
}

/**
 * Builds all 13 bespoke architectural stages plus shared shader updaters.
 */
export function buildAllZoneStages({
  zoneGroups,
  addPortraitForZone,
  trackGeom,
  trackMat,
  trackTex,
  updaters,
  instancedAnimators,
}) {
  const dummyObj = new THREE.Object3D()
  const shaderTimeTargets = []

  // Shared architectural PBR obsidian metal & smoked glass materials
  const obsidianMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x100d15,
      metalness: 0.84,
      roughness: 0.32,
    }),
  )
  const brushedSlateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x18131f,
      metalness: 0.72,
      roughness: 0.42,
    }),
  )
  const warmGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1a1424,
      metalness: 0.15,
      roughness: 0.18,
      transparent: true,
      opacity: 0.42,
    }),
  )

  const accentInlayMat = (color, intensity = 0.85) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x120810,
        emissive: color,
        emissiveIntensity: intensity,
        roughness: 0.25,
        metalness: 0.5,
      }),
    )

  const hairlineMat = (color, opacity = 0.38) =>
    trackMat(
      new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity,
      }),
    )

  const createArchitecturalPlinth = (radiusTop, radiusBottom, height, segs, accentColor) => {
    const g = new THREE.Group()
    const bodyGeom = trackGeom(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segs))
    const body = new THREE.Mesh(bodyGeom, obsidianMat)
    const trimGeom = trackGeom(
      new THREE.CylinderGeometry(radiusTop + 0.02, radiusTop + 0.02, 0.045, segs, 1, true),
    )
    const trim = new THREE.Mesh(trimGeom, accentInlayMat(accentColor, 1.1))
    trim.position.y = height * 0.5 - 0.06
    g.add(body, trim)
    return g
  }

  const createMonolith = (w, h, d, accentColor) => {
    const g = new THREE.Group()
    const body = new THREE.Mesh(trackGeom(new THREE.BoxGeometry(w, h, d)), brushedSlateMat)
    const seam = new THREE.Mesh(
      trackGeom(new THREE.BoxGeometry(0.055, h * 0.86, d + 0.02)),
      accentInlayMat(accentColor, 1.2),
    )
    g.add(body, seam)
    return g
  }

  const createBeam = (color, height, radius, opacity = 0.16) => {
    const geom = trackGeom(new THREE.CylinderGeometry(radius * 0.18, radius, height, 32, 1, true))
    const mat = trackMat(createVolumetricBeamMaterial(color, opacity))
    shaderTimeTargets.push(mat)
    return new THREE.Mesh(geom, mat)
  }

  const createReticle = (radius, color, opts = {}) => {
    const geom = trackGeom(new THREE.PlaneGeometry(radius * 2, radius * 2))
    const mat = trackMat(createPrecisionRingMaterial(color, opts))
    shaderTimeTargets.push(mat)
    return new THREE.Mesh(geom, mat)
  }

  const createEditorialSign = (label, hexColor, worldWidth) => {
    const c = makeCanvas(1440, 280)
    const x = c.getContext('2d')
    x.font = '700 132px "ITC Benguiat Condensed Bold", "Bebas Neue", serif'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.shadowColor = hexColor
    x.shadowBlur = 32
    x.fillStyle = '#fff5f8'
    x.fillText(label, 720, 144, 1340)
    x.shadowBlur = 10
    x.fillStyle = hexColor
    x.globalAlpha = 0.38
    x.fillText(label, 720, 144, 1340)

    const tex = trackTex(new THREE.CanvasTexture(c))
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    const geom = trackGeom(new THREE.PlaneGeometry(worldWidth, (worldWidth * 280) / 1440))
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    return new THREE.Mesh(geom, mat)
  }

  // Crisp vector telemetry monitors for Tech Team zone
  const techScreens = [0, 1, 2].map((idx) => {
    const c = makeCanvas(256, 256)
    const ctx = c.getContext('2d')
    const tex = trackTex(new THREE.CanvasTexture(c))
    tex.colorSpace = THREE.SRGBColorSpace
    return { ctx, tex, phase: idx * 2.1 }
  })

  function updateTechTelemetry(t) {
    techScreens.forEach((scr, idx) => {
      const { ctx, tex, phase } = scr
      ctx.fillStyle = '#050a12'
      ctx.fillRect(0, 0, 256, 256)

      // Subtle architectural grid
      ctx.strokeStyle = 'rgba(42, 212, 255, 0.10)'
      ctx.lineWidth = 1
      for (let g = 32; g < 256; g += 32) {
        ctx.beginPath()
        ctx.moveTo(g, 0)
        ctx.lineTo(g, 256)
        ctx.moveTo(0, g)
        ctx.lineTo(256, g)
        ctx.stroke()
      }

      // Live dual telemetry waveform
      ctx.strokeStyle = 'rgba(42, 212, 255, 0.72)'
      ctx.lineWidth = 2
      ctx.beginPath()
      for (let x = 12; x <= 244; x += 6) {
        const y =
          128 +
          Math.sin(x * 0.045 + t * 2.1 + phase) * 26 * Math.sin(x * 0.015 + t * 0.5) +
          Math.cos(x * 0.09 - t * 1.4) * 10
        if (x === 12) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()

      // Minimal header bars & status telemetry
      ctx.fillStyle = 'rgba(180, 235, 255, 0.55)'
      ctx.font = '600 13px "JetBrains Mono", monospace'
      ctx.fillText(`NODE 0${idx + 1} // SYNC`, 16, 28)

      const barW = 48 + Math.sin(t * 1.6 + phase) * 22
      ctx.fillStyle = 'rgba(42, 212, 255, 0.45)'
      ctx.fillRect(16, 224, barW, 4)

      tex.needsUpdate = true
    })
  }
  updateTechTelemetry(0)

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
          s.pos.x + (s.swayAmp ? Math.cos(t * 0.4 + s.phase) * s.swayAmp : 0),
          s.pos.y + (s.bobAmp ? Math.sin(t * (s.bobSpeed || 0.8) + s.phase) * s.bobAmp : 0),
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

  const ZONE_BUILDERS = {
    // 0: Coordinators (5) — The Sovereign Rotunda (tiered amphitheater dais + overhead volumetric light shafts + precision astrolabe)
    coordinators: (zg, c, P, A, U) => {
      P(0, poisedPos(-4.4, 2.75, -2.4, -0.8, 2.5, 28, 0.04, 0.0), 1.48)
      P(1, poisedPos(4.4, 2.75, -2.4, 0.8, 2.5, 28, 0.04, 1.4), 1.48)
      P(2, poisedPos(-8.6, -1.05, 1.8, -1.8, -0.8, 28, 0.04, 2.7), 1.4)
      P(3, poisedPos(0, -1.25, 3.2, 0, -0.9, 28, 0.04, 4.1), 1.44)
      P(4, poisedPos(8.6, -1.05, 1.8, 1.8, -0.8, 28, 0.04, 5.2), 1.4)

      // Three stepped dark obsidian dais tiers
      A(createArchitecturalPlinth(15.2, 15.6, 0.45, 64, c), 0, -5.6, -0.5)
      A(createArchitecturalPlinth(10.8, 11.2, 0.45, 64, c), 0, -5.15, -0.5)
      A(createArchitecturalPlinth(6.4, 6.8, 0.45, 64, c), 0, -4.7, -0.5)

      // Precision floor reticle
      const floorDial = A(createReticle(14.6, c, { opacity: 0.34, ticks: 96, sweep: true }), 0, -5.36, -0.5)
      floorDial.rotation.x = -PI / 2

      // Back horizon precision gimbal arcs (sleek thin metallic rings, not flat torus hoops)
      const gimbalMat = accentInlayMat(c, 0.75)
      const arcOuter = A(
        new THREE.Mesh(trackGeom(new THREE.TorusGeometry(13.6, 0.045, 12, 96, PI)), obsidianMat),
        0,
        -5.0,
        -8.5,
      )
      const arcInlay = A(
        new THREE.Mesh(trackGeom(new THREE.TorusGeometry(13.45, 0.02, 8, 96, PI)), gimbalMat),
        0,
        -5.0,
        -8.5,
      )
      const backReticle = A(createReticle(9.5, c, { opacity: 0.28, ticks: 64, sweep: true }), 0, 1.8, -9.2)

      // Dramatic overhead volumetric shafts illuminating the leaders
      ;[-4.4, 4.4].forEach((bx) => {
        const shaft = createBeam(c, 26, 3.6, 0.14)
        shaft.rotation.z = PI
        A(shaft, bx, 11.5, -2.4)
      })
      const centerShaft = createBeam(c, 28, 4.4, 0.11)
      centerShaft.rotation.z = PI
      A(centerShaft, 0, 11.5, 2.2)

      U((t) => {
        backReticle.rotation.z = t * 0.04
        arcOuter.rotation.y = Math.sin(t * 0.16) * 0.04
        arcInlay.rotation.y = arcOuter.rotation.y
      })
    },

    // 1: Treasury (2) — Twin Obsidian Vault Monoliths
    treasury: (zg, c, P, A, U) => {
      ;[-5.6, 5.6].forEach((x, j) => {
        P(j, poisedPos(x, 0.65, 1.0, x * 0.18, 0.55, 28, 0.042, j * 2.3), 1.82)
        A(createMonolith(5.8, 13.5, 0.9, c), x, 1.2, -1.6)
        A(createArchitecturalPlinth(4.2, 4.6, 0.55, 6, c), x, -5.6, 0.4)
        const shaft = createBeam(c, 34, 4.2, 0.15)
        shaft.rotation.z = PI
        A(shaft, x, 13, 0.4)
      })
      const meridian = A(createReticle(12.2, c, { opacity: 0.36, ticks: 72, sweep: true }), 0, 1.6, -8.5)
      U((t) => {
        meridian.rotation.z = -t * 0.06
      })
    },

    // 2: Events Team (4) — Proscenium Stage & Motorized Spotlights
    events: (zg, c, P, A, U) => {
      P(0, poisedPos(-4.6, -0.5, 2.6, -0.8, -0.4, 28, 0.04, 0), 1.46)
      P(1, poisedPos(4.6, -0.5, 2.6, 0.8, -0.4, 28, 0.04, 1.8), 1.46)
      P(2, poisedPos(-9.0, 3.3, -2.2, -1.6, 3.0, 28, 0.04, 3.1), 1.4)
      P(3, poisedPos(9.0, 3.3, -2.2, 1.6, 3.0, 28, 0.04, 4.5), 1.4)

      // Dark matte stage deck + recessed edge inlay
      A(new THREE.Mesh(trackGeom(new THREE.BoxGeometry(28, 0.7, 11)), obsidianMat), 0, -4.9, 0)
      A(
        new THREE.Mesh(trackGeom(new THREE.BoxGeometry(27.8, 0.04, 0.08)), accentInlayMat(c, 1.1)),
        0,
        -4.54,
        5.48,
      )
      // Overhead truss bar
      A(new THREE.Mesh(trackGeom(new THREE.BoxGeometry(26, 0.35, 0.45)), brushedSlateMat), 0, 12.2, -1)

      const spots = [-10, -5, 0, 5, 10].map((x, k) => {
        const g = new THREE.Group()
        const b = createBeam(c, 26, 3.8, 0.14)
        b.position.y = -13
        g.add(b)
        A(g, x, 12.2, -1)
        return [g, k]
      })
      const backdropDial = A(createReticle(11.5, c, { opacity: 0.25, ticks: 48, sweep: false }), 0, 2.2, -7.5)
      U((t) => {
        backdropDial.rotation.z = t * 0.03
        spots.forEach(([g, k]) => {
          g.rotation.z = Math.sin(t * 0.55 + k * 0.9) * 0.34
          g.rotation.x = Math.cos(t * 0.42 + k * 1.4) * 0.22
        })
      })
    },

    // 3: Decor (1) — Solo Smoked-Glass Gallery Pavilion
    decor: (zg, c, P, A, U) => {
      P(0, poisedPos(0, 0.6, 1.4, 0, 0.55, 28, 0.04, 0.5), 1.94)
      A(createArchitecturalPlinth(4.4, 5.0, 0.65, 6, c), 0, -4.5, 0.6)
      const beamTop = createBeam(c, 32, 4.0, 0.16)
      beamTop.rotation.z = PI
      A(beamTop, 0, 13, 0.6)

      const haloDial = A(createReticle(8.8, c, { opacity: 0.42, ticks: 60, sweep: true }), 0, 0.7, -3.4)
      const panes = [-6.2, 6.2].map((px, idx) => {
        const pane = A(new THREE.Mesh(trackGeom(new THREE.BoxGeometry(2.8, 7.6, 0.08)), warmGlassMat), px, 0.6, -2.4)
        pane.rotation.y = idx === 0 ? 0.35 : -0.35
        return pane
      })
      U((t) => {
        haloDial.rotation.z = t * 0.07
        panes.forEach((p, idx) => {
          p.position.y = 0.6 + Math.sin(t * 0.6 + idx * PI) * 0.25
        })
      })
    },

    // 4: Hospitality Team (5) — Warm Lantern Atrium
    hospitality: (zg, c, P, A, U, Ln) => {
      const slots = [
        [-8.2, 2.55, -2.0],
        [0, 3.0, -3.2],
        [8.2, 2.55, -2.0],
        [-4.6, -1.45, 2.6],
        [4.6, -1.45, 2.6],
      ]
      slots.forEach(([x, y, z], j) => {
        P(j, poisedPos(x, y, z, x * 0.14, y, 28, 0.04, j * 1.1), 1.36)
        A(createArchitecturalPlinth(2.8, 3.2, 0.42, 32, c), x, y - 3.35, z)
      })

      const lanternSpecs = []
      const filamentPts = []
      for (let k = 0; k < 34; k += 1) {
        const x = randRange(-20, 20)
        const y = randRange(3.2, 14.5)
        const z = randRange(-14, 5)
        filamentPts.push(new V(x, y, z), new V(x, y + 26, z))
        lanternSpecs.push({
          pos: new V(x, y, z),
          scale: randRange(0.24, 0.44),
          bobAmp: 0.35,
          bobSpeed: 0.55,
          swayAmp: 0.12,
          phase: k * 0.7,
        })
      }
      Ln(filamentPts, 0.22)
      addInstancedCluster(
        zg,
        new THREE.CylinderGeometry(0.7, 0.9, 1.3, 12),
        new THREE.MeshBasicMaterial({ color: 0xffb36b, transparent: true, opacity: 0.85 }),
        lanternSpecs,
      )
    },

    // 5: Volunteer Leads (2) — Twin Signal Pylons
    volunteers: (zg, c, P, A) => {
      ;[-5.8, 5.8].forEach((x, j) => {
        P(j, poisedPos(x, 0.65, 0.8, x * 0.16, 0.55, 28, 0.04, j * 1.9), 1.7)
        A(createArchitecturalPlinth(3.6, 4.2, 0.6, 6, c), x, -3.5, 0.5)
        A(createMonolith(0.45, 11.5, 0.45, c), x * 1.48, 1.2, -3.0)
        const beam = createBeam(c, 28, 3.0, 0.14)
        beam.rotation.z = PI
        A(beam, x, 11.5, 0.5)
      })
      const floorRing = A(createReticle(9.6, c, { opacity: 0.3, ticks: 64, sweep: true }), 0, -3.75, -0.5)
      floorRing.rotation.x = -PI / 2
    },

    // 6: Media & PR (1) — Transmission Stage
    'media-pr': (zg, c, P, A, U) => {
      P(0, poisedPos(0, 0.55, 1.4, 0, 0.5, 28, 0.04, 0.3), 1.92)
      const centerBeam = createBeam(c, 26, 3.6, 0.16)
      centerBeam.rotation.z = PI
      A(centerBeam, 0, 10.5, 0.5)
      A(createArchitecturalPlinth(4.2, 4.8, 0.55, 48, c), 0, -4.4, 0.8)

      ;[-8.8, 8.8].forEach((x, idx) => {
        const baffle = A(createMonolith(2.4, 10.5, 0.5, c), x, 0.6, -3.6)
        baffle.rotation.y = idx === 0 ? 0.22 : -0.22
      })

      const sign = A(createEditorialSign('BROADCAST', '#ff4dd6', 32), 0, 10.2, -11.5)
      U((t) => {
        // Subtle realistic AC neon filament breathing instead of jarring random flicker
        sign.material.opacity = 0.92 + Math.sin(t * 2.8) * 0.06
      })
    },

    // 7: Design & GD (3) — Asymmetric Atelier Triad
    'design-gd': (zg, c, P, A, U) => {
      const triad = [
        [0, 2.25, -2.2],
        [-7.2, -1.1, 1.2],
        [7.2, -1.1, 1.2],
      ]
      triad.forEach(([x, y, z], j) => {
        P(j, poisedPos(x, y, z, x * 0.15, y, 28, 0.04, j * 2.1), j === 0 ? 1.58 : 1.48)
        A(createArchitecturalPlinth(3.1, 3.6, 0.52, 6, c), x, y - 3.15, z)
      })
      const glassArch = A(createReticle(10.8, c, { opacity: 0.32, ticks: 72, sweep: true }), 0, 1.2, -7.2)
      U((t) => {
        glassArch.rotation.z = t * 0.05
      })
    },

    // 8: Tech Team (3) — Curved Telemetry Control Room
    tech: (zg, c, P, A, U) => {
      const portraitAngles = [-0.39, 0, 0.39]
      portraitAngles.forEach((ang, idx) => {
        const px = Math.sin(ang) * 12.6
        const pz = 5.2 - Math.cos(ang) * 12.6
        P(idx, poisedPos(px, 0.45, pz, px * 0.15, 0.45, 18, 0.035, idx * 1.5), 1.38)
      })

      const lookAnchor = new V()
      for (let r = -1; r < 2; r += 1) {
        const y = r === 1 ? 5.1 : r === -1 ? -4.7 : 0.45
        for (let k = 0; k < 11; k += 1) {
          if (r === 0 && k >= 2 && k <= 8) continue
          const a = (k - 5) * 0.175
          const x = Math.sin(a) * 13.2
          const z = 5.2 - Math.cos(a) * 13.2
          const screenGeom = trackGeom(
            new THREE.PlaneGeometry(r === 0 ? 1.35 : 2.15, r === 0 ? 3.6 : 2.45),
          )
          const screenMat = trackMat(
            new THREE.MeshBasicMaterial({
              map: techScreens[(k + r + 3) % 3].tex,
            }),
          )
          const scr = new THREE.Mesh(screenGeom, screenMat)
          A(scr, x, y, z)
          lookAnchor.set(0, y, 5.2).applyMatrix4(zg.matrixWorld)
          scr.lookAt(lookAnchor)

          // Sleek dark bezel backing behind each monitor
          const bezel = new THREE.Mesh(
            trackGeom(new THREE.BoxGeometry(r === 0 ? 1.48 : 2.28, r === 0 ? 3.72 : 2.58, 0.08)),
            obsidianMat,
          )
          bezel.position.z = -0.05
          scr.add(bezel)
        }
      }

      // Clean brushed obsidian console arc
      A(new THREE.Mesh(trackGeom(new THREE.BoxGeometry(16.5, 0.55, 2.8)), obsidianMat), 0, -6.2, 3.2)
      A(
        new THREE.Mesh(trackGeom(new THREE.BoxGeometry(16.4, 0.04, 0.06)), accentInlayMat(c, 1.0)),
        0,
        -5.92,
        4.6,
      )
      U((t) => {
        if (Math.floor(t * 24) !== Math.floor((t - 0.016) * 24)) {
          updateTechTelemetry(t)
        }
      })
    },

    // 9: Sponsorship Team (2) — The Alliance Orrery (poised symmetrical cards so always clickable & legible)
    sponsorship: (zg, c, P, A, U) => {
      P(0, poisedPos(-5.8, 0.55, 1.4, -1.0, 0.5, 28, 0.04, 0), 1.68)
      P(1, poisedPos(5.8, 0.55, 1.4, 1.0, 0.5, 28, 0.04, 2.2), 1.68)
      A(createArchitecturalPlinth(3.6, 4.1, 0.5, 36, c), -5.8, -3.6, 1.4)
      A(createArchitecturalPlinth(3.6, 4.1, 0.5, 36, c), 5.8, -3.6, 1.4)

      const r1 = A(createReticle(10.5, c, { opacity: 0.42, ticks: 84, sweep: true }), 0, 0.8, -5.5)
      const r2 = A(createReticle(7.2, c, { opacity: 0.34, ticks: 48, sweep: false }), 0, 0.8, -4.6)

      // Subtle glowing core sphere inside precision obsidian bezel
      A(
        new THREE.Mesh(
          trackGeom(new THREE.SphereGeometry(1.1, 28, 28)),
          trackMat(
            new THREE.MeshStandardMaterial({
              color: 0x221008,
              emissive: c,
              emissiveIntensity: 1.25,
              roughness: 0.2,
              metalness: 0.4,
            }),
          ),
        ),
        0,
        0.8,
        -5.0,
      )

      U((t) => {
        r1.rotation.z = t * 0.08
        r2.rotation.z = -t * 0.12
      })
    },

    // 10: Logistics Team (2) — Elevated Catwalk & Transit Spans
    logistics: (zg, c, P, A, U, Ln) => {
      const spans = [
        new V(-10.5, -2.0, 1.4),
        new V(-4.0, 1.6, -3.4),
        new V(4.0, -1.4, -3.4),
        new V(10.5, 1.2, 1.0),
      ]
      spans.forEach((pt, idx) => {
        const deck = A(new THREE.Mesh(trackGeom(new THREE.BoxGeometry(5.4, 0.55, 4.2)), obsidianMat), pt.x, pt.y, pt.z)
        const inlay = new THREE.Mesh(
          trackGeom(new THREE.BoxGeometry(5.42, 0.04, 0.06)),
          accentInlayMat(c, 1.0),
        )
        inlay.position.set(0, 0.26, 2.11)
        deck.add(inlay)
        if (idx > 0) Ln([spans[idx - 1], pt], 0.45)
      })
      P(0, poisedPos(-6.2, 1.15, 1.0, -1.2, 1.0, 28, 0.04, 0.2), 1.66)
      P(1, poisedPos(6.2, 1.15, 1.0, 1.2, 1.0, 28, 0.04, 2.5), 1.66)

      const pulses = spans.slice(1).map(() =>
        A(
          new THREE.Mesh(
            trackGeom(new THREE.SphereGeometry(0.22, 12, 12)),
            new THREE.MeshBasicMaterial({ color: 0xeaf2ff }),
          ),
          0,
          0,
          0,
        ),
      )
      U((t) => {
        pulses.forEach((m, k) => {
          m.position.lerpVectors(spans[k], spans[k + 1], (t * 0.36 + k * 0.33) % 1)
        })
      })
    },

    // 11: Hackathon (2) — Overclock Turbine Chambers
    hackathon: (zg, c, P, A, U) => {
      ;[-6.0, 6.0].forEach((x, j) => {
        P(j, poisedPos(x, 0.65, 1.0, x * 0.16, 0.55, 28, 0.04, j * 1.7), 1.68)
        A(createArchitecturalPlinth(3.4, 3.9, 0.55, 8, c), x, -3.7, 0.7)
        const beam = createBeam(c, 30, 3.4, 0.15)
        beam.rotation.z = PI
        A(beam, x, 12, 0.4)
      })
      const coreRing = A(createReticle(9.2, c, { opacity: 0.44, ticks: 64, sweep: true }), 0, 0.9, -6.2)
      U((t) => {
        coreRing.rotation.z = -t * 0.14
      })
    },

    // 12: DSA (2) — The Convergence Gate
    dsa: (zg, c, P, A, U, Ln) => {
      ;[-5.6, 5.6].forEach((x, j) => {
        P(j, poisedPos(x, 0.55, 1.6, x * 0.14, 0.45, 28, 0.04, j * 2.0), 1.7)
      })
      const centerBeam = createBeam(c, 64, 4.2, 0.15)
      centerBeam.rotation.z = PI
      A(centerBeam, 0, 26, -2.5)
      A(createArchitecturalPlinth(16.5, 17.0, 0.5, 64, c), 0, -5.5, -0.5)

      const horizonReticle = A(createReticle(15.5, c, { opacity: 0.38, ticks: 96, sweep: true }), 0, -5.23, -0.5)
      horizonReticle.rotation.x = -PI / 2

      // Minimalist algorithmic constellation above the gate
      const nodes = [
        new V(-8.5, 6.8, -8.5),
        new V(-2.8, 9.6, -10.0),
        new V(2.8, 9.6, -10.0),
        new V(8.5, 6.8, -8.5),
        new V(0, 4.8, -9.2),
      ]
      const nodeMat = accentInlayMat(c, 1.3)
      nodes.forEach((gn) => {
        A(new THREE.Mesh(trackGeom(new THREE.SphereGeometry(0.26, 14, 14)), nodeMat), gn.x, gn.y, gn.z)
      })
      Ln(
        [
          nodes[0],
          nodes[1],
          nodes[1],
          nodes[2],
          nodes[2],
          nodes[3],
          nodes[0],
          nodes[4],
          nodes[4],
          nodes[3],
          nodes[1],
          nodes[4],
        ],
        0.42,
      )

      A(createEditorialSign('SYNCHRONIZE SEASON 5', TEAM_ZONES[TEAM_ZONES.length - 1].hex, 26), 0, 12.8, -11)
      const gateDial = A(createReticle(17.5, c, { opacity: 0.3, ticks: 108, sweep: true }), 0, 4.8, -13)
      U((t) => {
        gateDial.rotation.z = t * 0.05
      })
    },
  }

  TEAM_ZONES.forEach((zone, i) => {
    const zg = zoneGroups[i]
    const addAt = (obj, x, y, z) => {
      obj.position.set(x, y, z)
      zg.add(obj)
      return obj
    }
    const addPortrait = (memberIdx, fn, scale) => addPortraitForZone(zone, i, memberIdx, fn, scale, zg)
    const addUpdater = (fn) => updaters.push(fn)
    const addLines = (pointPairs, opacity = 0.36) => {
      const geom = trackGeom(new THREE.BufferGeometry().setFromPoints(pointPairs))
      zg.add(new THREE.LineSegments(geom, hairlineMat(zone.color, opacity)))
    }

    const builder = ZONE_BUILDERS[zone.id]
    if (builder) {
      builder(zg, zone.color, addPortrait, addAt, addUpdater, addLines)
    }
  })

  // Master shader time sync updater
  updaters.push((t) => {
    for (let i = 0; i < shaderTimeTargets.length; i += 1) {
      shaderTimeTargets[i].uniforms.uTime.value = t
    }
  })
}

/**
 * Shared procedural terrain height function for the 360-degree volcanic basalt world.
 * Keeps the central stage corridor level beneath stages while rising into ridges outside.
 */
export function getTerrainHeight(x, z) {
  const theta = Math.atan2(z, x)
  const r = Math.hypot(x, z)
  const loopY = Math.sin(theta * 2) * 14 - 6.6
  const distFromCorridor = Math.max(0, Math.abs(r - 225) - 18)
  const ridgeBlend = Math.min(1, distFromCorridor / 26)
  const ridge =
    (Math.sin(x * 0.036) * Math.cos(z * 0.036) * 3.8 +
      Math.sin(x * 0.092 - z * 0.074) * 1.65 +
      Math.cos(x * 0.21 + z * 0.18) * 0.5) *
    ridgeBlend
  return loopY + ridge
}

function createBasaltTerrainGeometry(innerR, outerR, radialSegs, angularSegs) {
  const cols = angularSegs + 1
  const rows = radialSegs + 1
  const positions = new Float32Array(rows * cols * 3)
  const uvs = new Float32Array(rows * cols * 2)
  const indices = []

  for (let ri = 0; ri < rows; ri += 1) {
    const tR = ri / radialSegs
    // Concentrate vertex density near the 225 corridor while spanning wide to horizon
    const r = innerR + (outerR - innerR) * tR
    for (let ai = 0; ai < cols; ai += 1) {
      const theta = (ai / angularSegs) * TAU
      const x = Math.cos(theta) * r
      const z = Math.sin(theta) * r
      const y = getTerrainHeight(x, z)
      const idx = ri * cols + ai
      positions[idx * 3] = x
      positions[idx * 3 + 1] = y
      positions[idx * 3 + 2] = z
      // World-space planar UVs prevent radial texture stretching
      uvs[idx * 2] = x * 0.048
      uvs[idx * 2 + 1] = z * 0.048
    }
  }

  for (let ri = 0; ri < radialSegs; ri += 1) {
    for (let ai = 0; ai < angularSegs; ai += 1) {
      const a = ri * cols + ai
      const b = a + cols
      const c = a + 1
      const d = b + 1
      indices.push(a, c, b)
      indices.push(c, d, b)
    }
  }

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

/**
 * Builds a single irregular stepped basalt shaft with cleaved flat/slanted break (no pencil cone).
 */
function buildBasaltShaftBuffers({
  offsetX,
  offsetZ,
  radiusBottom,
  radiusTop,
  height,
  radialSegs,
  heightSegs,
  seed,
}) {
  const geom = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegs, heightSegs, false)
  geom.translate(0, height * 0.5, 0)
  const nonIndexed = geom.toNonIndexed()
  const pos = nonIndexed.attributes.position
  const uv = nonIndexed.attributes.uv
  const slantX = ((seed % 5) - 2) * 0.12
  const slantZ = (((seed * 3) % 5) - 2) * 0.12

  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i)
    let y = pos.getY(i)
    let z = pos.getZ(i)
    const ny = y / height
    const angle = Math.atan2(z, x)
    const rad = Math.hypot(x, z)

    if (rad > 0.001) {
      // Crisp stepped strata shelves & angular basalt cleavage
      const facetNoise = Math.sin(angle * 3 + seed * 1.9) * 0.16 + Math.cos(angle * 5 - seed * 0.7) * 0.09
      const strataStep = Math.floor(ny * 6) * 0.045 * ((seed % 2 === 0 ? 1 : -1))
      const rootFlare = ny < 0.22 ? Math.pow(1 - ny / 0.22, 2) * 0.38 : 0
      const scaleR = 1 + facetNoise + strataStep + rootFlare
      x *= scaleR
      z *= scaleR
    }

    // Cleaved slanted rock fracture at top
    if (ny > 0.88) {
      y += (x * slantX + z * slantZ) * 0.65
    }

    pos.setXYZ(i, x + offsetX, y, z + offsetZ)
    uv.setXY(i, (angle / TAU + 0.5) * 2.4, ny * height * 3.2)
  }

  nonIndexed.computeVertexNormals()
  return nonIndexed
}

/**
 * Builds a clustered formation of 3 fused stepped columnar basalt shafts (y=0 root to y=1 crown).
 */
function createFracturedPillarGeometry(seed = 1) {
  const s = seed * 1.37
  const shafts = [
    buildBasaltShaftBuffers({
      offsetX: 0,
      offsetZ: 0,
      radiusBottom: 1.35,
      radiusTop: 0.78,
      height: 1.0,
      radialSegs: 7,
      heightSegs: 10,
      seed,
    }),
    buildBasaltShaftBuffers({
      offsetX: Math.cos(s) * 0.78,
      offsetZ: Math.sin(s) * 0.78,
      radiusBottom: 0.92,
      radiusTop: 0.62,
      height: 0.68,
      radialSegs: 6,
      heightSegs: 7,
      seed: seed + 3,
    }),
    buildBasaltShaftBuffers({
      offsetX: Math.cos(s + 2.3) * 0.88,
      offsetZ: Math.sin(s + 2.3) * 0.88,
      radiusBottom: 0.82,
      radiusTop: 0.54,
      height: 0.48,
      radialSegs: 6,
      heightSegs: 6,
      seed: seed + 7,
    }),
  ]

  const totalVerts = shafts.reduce((acc, g) => acc + g.attributes.position.count, 0)
  const mergedPos = new Float32Array(totalVerts * 3)
  const mergedNorm = new Float32Array(totalVerts * 3)
  const mergedUv = new Float32Array(totalVerts * 2)

  let offset3 = 0
  let offset2 = 0
  shafts.forEach((g) => {
    const p = g.attributes.position.array
    const n = g.attributes.normal.array
    const u = g.attributes.uv.array
    mergedPos.set(p, offset3)
    mergedNorm.set(n, offset3)
    mergedUv.set(u, offset2)
    offset3 += p.length
    offset2 += u.length
    g.dispose()
  })

  const merged = new THREE.BufferGeometry()
  merged.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3))
  merged.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3))
  merged.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2))
  return merged
}

/**
 * Builds a tapered, longitudinally ribbed organic vein tendril along a 3D CatmullRomCurve3.
 */
function createTaperedVeinGeometry(curve, tubularSegs, radialSegs, rStart, rEnd, ribFreq = 5) {
  const frames = curve.computeFrenetFrames(tubularSegs, false)
  const rings = tubularSegs + 1
  const vertsPerRing = radialSegs + 1
  const positions = new Float32Array(rings * vertsPerRing * 3)
  const uvs = new Float32Array(rings * vertsPerRing * 2)
  const indices = []

  const pt = new V()
  const normal = new V()
  const binormal = new V()

  for (let i = 0; i < rings; i += 1) {
    const t = i / tubularSegs
    curve.getPointAt(t, pt)
    normal.copy(frames.normals[i])
    binormal.copy(frames.binormals[i])

    // Smooth organic taper with slight nodular vascular swellings
    const baseR = rStart * Math.pow(1 - t, 0.72) + rEnd * t
    const pulse = 1 + Math.sin(t * 24) * 0.08

    for (let j = 0; j < vertsPerRing; j += 1) {
      const vFrac = j / radialSegs
      const angle = vFrac * TAU
      const rib = 1 + Math.sin(angle * ribFreq + t * 14) * 0.14
      const r = baseR * pulse * rib
      const cosA = Math.cos(angle)
      const sinA = Math.sin(angle)

      const vx = pt.x + r * (cosA * normal.x + sinA * binormal.x)
      const vy = pt.y + r * (cosA * normal.y + sinA * binormal.y)
      const vz = pt.z + r * (cosA * normal.z + sinA * binormal.z)

      const idx = i * vertsPerRing + j
      positions[idx * 3] = vx
      positions[idx * 3 + 1] = vy
      positions[idx * 3 + 2] = vz
      uvs[idx * 2] = vFrac * 1.5
      uvs[idx * 2 + 1] = t * 7.0
    }
  }

  for (let i = 0; i < tubularSegs; i += 1) {
    for (let j = 0; j < radialSegs; j += 1) {
      const a = i * vertsPerRing + j
      const b = (i + 1) * vertsPerRing + j
      const c = (i + 1) * vertsPerRing + (j + 1)
      const d = i * vertsPerRing + (j + 1)
      indices.push(a, b, d)
      indices.push(b, c, d)
    }
  }

  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
  geom.setIndex(indices)
  geom.computeVertexNormals()
  return geom
}

function createBoulderClusterGeometry() {
  const geom = new THREE.IcosahedronGeometry(1, 1)
  const pos = geom.attributes.position
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const n = 1 + Math.sin(x * 3.2 + z * 2.7) * 0.22 + Math.cos(y * 4.1 - x * 2.1) * 0.14
    pos.setXYZ(i, x * n * 1.35, y * n * 0.65, z * n * 1.25)
  }
  geom.computeVertexNormals()
  return geom
}

function loadRepeatingPbrPair(url, maxAnisotropy, trackTex) {
  const albedo = trackTex(new THREE.Texture())
  albedo.colorSpace = THREE.SRGBColorSpace
  albedo.wrapS = THREE.RepeatWrapping
  albedo.wrapT = THREE.RepeatWrapping
  albedo.anisotropy = Math.min(8, maxAnisotropy || 4)

  const detail = trackTex(new THREE.Texture())
  detail.colorSpace = THREE.NoColorSpace
  detail.wrapS = THREE.RepeatWrapping
  detail.wrapT = THREE.RepeatWrapping
  detail.anisotropy = Math.min(8, maxAnisotropy || 4)

  const img = new Image()
  img.decoding = 'async'
  img.onload = () => {
    albedo.image = img
    albedo.needsUpdate = true
    detail.image = img
    detail.needsUpdate = true
  }
  img.src = url

  return { albedo, detail }
}

/**
 * Builds realistic displaced volcanic basalt ground, firmly rooted basalt rock pillars,
 * perimeter tendrils, threshold horizon portals, and GPU-animated ash & ember particles.
 */
export function buildAmbientWorld({
  scene,
  loopRadius,
  isCompact,
  maxAnisotropy = 4,
  trackGeom,
  trackMat,
  trackTex,
}) {
  const groundMaps = loadRepeatingPbrPair('/images/textures/basalt-ground.jpg', maxAnisotropy, trackTex)
  const pillarMaps = loadRepeatingPbrPair('/images/textures/basalt-pillar.jpg', maxAnisotropy, trackTex)
  const veinMaps = loadRepeatingPbrPair('/images/textures/upside-veins.jpg', maxAnisotropy, trackTex)

  // Real 3D undulating volcanic basalt ground with wet-puddle specular reflections
  const terrainGeom = trackGeom(
    createBasaltTerrainGeometry(42, 430, isCompact ? 38 : 56, isCompact ? 140 : 200),
  )
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c586a,
      map: groundMaps.albedo,
      bumpMap: groundMaps.detail,
      bumpScale: 0.85,
      roughnessMap: groundMaps.detail,
      roughness: 0.72,
      metalness: 0.14,
      envMapIntensity: 0.72,
    }),
  )
  terrainMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
        #include <roughnessmap_fragment>
        // Subtle damp obsidian crevices catch night reflections while basalt stays dark
        float wetMask = smoothstep(0.14, 0.44, diffuseColor.r);
        roughnessFactor = mix(0.18, roughnessFactor, wetMask);
      `,
    )
  }
  const terrainMesh = new THREE.Mesh(terrainGeom, terrainMat)
  scene.add(terrainMesh)

  // Textured organic Upside Down vein-like tendrils crawling across the basalt terrain and climbing pillars
  const tendrilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7a6272,
      map: veinMaps.albedo,
      bumpMap: veinMaps.detail,
      bumpScale: 0.95,
      roughnessMap: veinMaps.detail,
      roughness: 0.48,
      metalness: 0.12,
      emissive: 0x260310,
      emissiveIntensity: 0.3,
      envMapIntensity: 0.65,
    }),
  )

  const veinNetworks = isCompact ? 26 : 42
  for (let k = 0; k < veinNetworks; k += 1) {
    const theta = (k / veinNetworks) * TAU + randRange(-0.05, 0.05)
    const side = k % 2 === 0 ? 1 : -1
    const r = loopRadius + side * randRange(16, 44)
    const rootX = Math.cos(theta) * r
    const rootZ = Math.sin(theta) * r

    // Ground-creeping organic main vein that winds toward the corridor perimeter & rises onto a flanking tendril crest
    const dirAngle = theta + side * randRange(-0.7, 0.7)
    const mainPts = []
    const steps = 7
    for (let j = 0; j < steps; j += 1) {
      const f = j / (steps - 1)
      const dist = f * randRange(16, 28)
      const wiggle = Math.sin(f * 5.2 + k * 1.3) * 3.4
      const vx = rootX + Math.cos(dirAngle) * dist - Math.sin(dirAngle) * wiggle
      const vz = rootZ + Math.sin(dirAngle) * dist + Math.cos(dirAngle) * wiggle
      // Stay firmly rooted on the terrain surface and arch organically at the outer end
      const lift = f > 0.65 ? Math.pow((f - 0.65) / 0.35, 1.5) * randRange(3.5, 11.0) : 0
      const vy = getTerrainHeight(vx, vz) + 0.12 + lift
      mainPts.push(new V(vx, vy, vz))
    }

    const mainCurve = new THREE.CatmullRomCurve3(mainPts)
    const mainGeom = trackGeom(
      createTaperedVeinGeometry(mainCurve, 28, 7, randRange(0.42, 0.72), 0.06, 5),
    )
    scene.add(new THREE.Mesh(mainGeom, tendrilMat))

    // Two secondary branching vein shoots hugging the volcanic ground
    for (let b = 0; b < 2; b += 1) {
      const branchStart = mainCurve.getPointAt(0.28 + b * 0.28)
      const branchAng = dirAngle + (b === 0 ? 1 : -1) * randRange(0.55, 1.15)
      const branchPts = []
      for (let j = 0; j < 5; j += 1) {
        const bf = j / 4
        const bd = bf * randRange(7, 13)
        const bw = Math.sin(bf * 4.5 + k + b) * 1.6
        const bx = branchStart.x + Math.cos(branchAng) * bd - Math.sin(branchAng) * bw
        const bz = branchStart.z + Math.sin(branchAng) * bd + Math.cos(branchAng) * bw
        const by = j === 0 ? branchStart.y : getTerrainHeight(bx, bz) + 0.08
        branchPts.push(new V(bx, by, bz))
      }
      const branchCurve = new THREE.CatmullRomCurve3(branchPts)
      const branchGeom = trackGeom(
        createTaperedVeinGeometry(branchCurve, 16, 6, randRange(0.22, 0.36), 0.03, 4),
      )
      scene.add(new THREE.Mesh(branchGeom, tendrilMat))
    }
  }

  // Fractured clustered basalt monoliths deeply rooted into the volcanic terrain (zero floating)
  const pillarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x747082,
      map: pillarMaps.albedo,
      bumpMap: pillarMaps.detail,
      bumpScale: 0.95,
      roughnessMap: pillarMaps.detail,
      roughness: 0.78,
      metalness: 0.14,
      envMapIntensity: 0.6,
    }),
  )
  const boulderGeom = trackGeom(createBoulderClusterGeometry())
  const pillarVariants = [
    trackGeom(createFracturedPillarGeometry(1)),
    trackGeom(createFracturedPillarGeometry(2)),
    trackGeom(createFracturedPillarGeometry(3)),
  ]

  const totalPillars = isCompact ? 39 : 66
  const perVariant = Math.ceil(totalPillars / pillarVariants.length)
  const boulderSpecs = []
  const dummy = new THREE.Object3D()

  pillarVariants.forEach((geom, vIdx) => {
    const inst = new THREE.InstancedMesh(geom, pillarMat, perVariant)
    for (let i = 0; i < perVariant; i += 1) {
      const globalIdx = vIdx * perVariant + i
      const theta = (globalIdx / totalPillars) * TAU + randRange(-0.035, 0.035)
      const side = globalIdx % 2 === 0 ? 1 : -1
      const r = loopRadius + side * randRange(30, 88)
      const px = Math.cos(theta) * r
      const pz = Math.sin(theta) * r
      const groundY = getTerrainHeight(px, pz)
      const rootDepth = 14
      const visibleHeight = randRange(16, 44)
      const totalH = rootDepth + visibleHeight
      const w = randRange(2.3, 5.2)

      dummy.position.set(px, groundY - rootDepth, pz)
      dummy.rotation.set(randRange(-0.04, 0.04), randRange(0, TAU), randRange(-0.04, 0.04))
      dummy.scale.set(w, totalH, w * randRange(0.84, 1.16))
      dummy.updateMatrix()
      inst.setMatrixAt(i, dummy.matrix)

      // Add rock talus boulders around the ground collar of each pillar
      for (let b = 0; b < 2; b += 1) {
        const ang = randRange(0, TAU)
        const off = w * randRange(0.9, 1.65)
        const bx = px + Math.cos(ang) * off
        const bz = pz + Math.sin(ang) * off
        boulderSpecs.push({
          x: bx,
          y: getTerrainHeight(bx, bz) - 0.55,
          z: bz,
          s: w * randRange(0.55, 1.05),
          ry: randRange(0, TAU),
        })
      }

      // Wrap a climbing organic vein tendril around select foreground pillars
      if (globalIdx % 2 === 0 && r - loopRadius < 60 && r - loopRadius > -60) {
        const climbPts = []
        const climbSteps = 7
        const spiralStart = randRange(0, TAU)
        for (let c = 0; c < climbSteps; c += 1) {
          const cf = c / (climbSteps - 1)
          const ang = spiralStart + cf * 4.4
          const rad = w * (1.28 - cf * 0.48)
          const cy = groundY - 0.8 + cf * (visibleHeight * 0.72)
          climbPts.push(new V(px + Math.cos(ang) * rad, cy, pz + Math.sin(ang) * rad))
        }
        const climbCurve = new THREE.CatmullRomCurve3(climbPts)
        const climbGeom = trackGeom(
          createTaperedVeinGeometry(climbCurve, 22, 6, randRange(0.32, 0.48), 0.04, 5),
        )
        scene.add(new THREE.Mesh(climbGeom, tendrilMat))
      }
    }
    inst.instanceMatrix.needsUpdate = true
    scene.add(inst)
  })

  // Ground-hugging basalt rock talus clusters
  const boulderInst = new THREE.InstancedMesh(boulderGeom, terrainMat, boulderSpecs.length)
  boulderSpecs.forEach((b, idx) => {
    dummy.position.set(b.x, b.y, b.z)
    dummy.rotation.set(randRange(-0.12, 0.12), b.ry, randRange(-0.12, 0.12))
    dummy.scale.setScalar(b.s)
    dummy.updateMatrix()
    boulderInst.setMatrixAt(idx, dummy.matrix)
  })
  boulderInst.instanceMatrix.needsUpdate = true
  scene.add(boulderInst)

  // GPU-animated atmospheric ash & ember bokeh spores (zero per-frame JS array writes)
  const sporeCount = isCompact ? 1400 : 2600
  const positions = new Float32Array(sporeCount * 3)
  const sizes = new Float32Array(sporeCount)
  const phases = new Float32Array(sporeCount)
  const warmth = new Float32Array(sporeCount)

  for (let k = 0; k < sporeCount; k += 1) {
    const theta = randRange(0, TAU)
    const r = loopRadius + randRange(-74, 74)
    const baseY = Math.sin(theta * 2) * 14
    positions[k * 3] = Math.cos(theta) * r
    positions[k * 3 + 1] = baseY + randRange(-26, 48)
    positions[k * 3 + 2] = Math.sin(theta) * r
    sizes[k] = randRange(0.28, 0.92)
    phases[k] = randRange(0, 1)
    warmth[k] = Math.random() < 0.28 ? randRange(0.65, 1.0) : randRange(0.0, 0.22)
  }

  const sporeGeom = trackGeom(new THREE.BufferGeometry())
  sporeGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  sporeGeom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
  sporeGeom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
  sporeGeom.setAttribute('aWarmth', new THREE.BufferAttribute(warmth, 1))

  const sporeMat = trackMat(createSporeMaterial())
  const sporePoints = new THREE.Points(sporeGeom, sporeMat)
  scene.add(sporePoints)

  return { sporeMat }
}
