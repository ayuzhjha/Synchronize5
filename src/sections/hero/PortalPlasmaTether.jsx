import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { Geometry, Mesh, Program, Renderer, Triangle } from 'ogl'

const TETHER_VERTEX = `#version 300 es
in vec2 position;
in vec2 uv;
out vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`

const TETHER_FRAGMENT = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform vec2 uStonePos;
uniform vec2 uPortalPos;
uniform float uTime;
uniform float uPull;

#define PI 3.14159265359

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// 2D curl-like flow field for twisting liquid advection
vec2 curlField(vec2 p) {
  float eps = 0.06;
  float n1 = fbm(p + vec2(0.0, eps));
  float n2 = fbm(p - vec2(0.0, eps));
  float n3 = fbm(p + vec2(eps, 0.0));
  float n4 = fbm(p - vec2(eps, 0.0));
  return vec2((n1 - n2) / (2.0 * eps), -(n3 - n4) / (2.0 * eps));
}

void main() {
  if (uPull <= 0.002) {
    fragColor = vec4(0.0);
    return;
  }

  // Top-left origin pixel coords matching DOM getBoundingClientRect()
  vec2 p = vec2(vUv.x * uResolution.x, (1.0 - vUv.y) * uResolution.y);

  vec2 delta = uPortalPos - uStonePos;
  float segLen = max(length(delta), 1.0);
  vec2 tangent = delta / segLen;
  vec2 normal = vec2(-tangent.y, tangent.x);

  vec2 rel = p - uStonePos;
  float s = dot(rel, tangent) / segLen;
  float d = dot(rel, normal);

  float flowSpeed = 1.25 + uPull * 2.2;
  float intensity = smoothstep(0.0, 0.25, uPull) * 0.65 + uPull * 0.55;
  vec3 totalColor = vec3(0.0);

  // 1. Gravitational lensing / water-ripple space distortion around the stone
  float distStone = length(p - uStonePos);
  float stoneAng = atan(p.y - uStonePos.y, p.x - uStonePos.x);
  float stoneWave = fbm(vec2(stoneAng * 3.0 + uTime * 1.8, distStone * 0.04 - uTime * 2.6));
  float lensRadius = 62.0 + uPull * 28.0;
  float lensRing = exp(-pow((distStone - lensRadius * 0.68) / (20.0 + uPull * 10.0), 2.0));
  float stoneAura = exp(-distStone / (44.0 + uPull * 24.0)) * (0.4 + 0.75 * stoneWave);
  float fresnelStone = pow(clamp(lensRing * (0.5 + 0.85 * stoneWave), 0.0, 1.0), 1.5);

  totalColor += vec3(0.95, 0.12, 0.04) * (fresnelStone * 0.65 + stoneAura * 0.52) * intensity;
  totalColor += vec3(1.0, 0.62, 0.35) * pow(fresnelStone, 2.6) * 0.45 * intensity;

  // 2. Swirling liquid accretion halo at portal entry
  float distPortal = length(p - uPortalPos);
  float portalAng = atan(p.y - uPortalPos.y, p.x - uPortalPos.x);
  float portalWave = fbm(vec2(portalAng * 2.6 - uTime * 2.9, distPortal * 0.032 - uTime * 2.1));
  float portalVortex = exp(-pow((distPortal - 76.0) / 46.0, 2.0)) * (0.35 + 0.85 * portalWave);
  totalColor += vec3(1.0, 0.16, 0.05) * portalVortex * 0.6 * intensity;

  // 3. Flowing, twisting liquid energy tether from rock (s = 0) -> portal (s = 1)
  if (s > -0.15 && s < 1.15) {
    float sc = clamp(s, 0.0, 1.0);
    float arch = sin(sc * PI);
    float endMask = smoothstep(-0.07, 0.07, s) * (1.0 - smoothstep(0.92, 1.08, s));

    // Organic S-curve spine + water-like fluid wave displacement
    float waveSpine = sin(sc * PI * 1.45 - uTime * 1.85) * 32.0 * arch;
    vec2 advUv = vec2(sc * 3.4 - uTime * flowSpeed * 0.6, d * 0.009);
    vec2 curl1 = curlField(advUv);
    vec2 curl2 = curlField(advUv * 1.85 + curl1 * 0.45 + vec2(-uTime * 0.45, 0.0));

    // Water-ripple displacement perpendicular and along flow
    float dWarped = d - waveSpine + (curl1.y * 28.0 + curl2.y * 14.0) * (0.25 + 0.75 * arch);
    float sWarped = sc + curl1.x * 0.035 * arch;

    // Envelope: starts hugging the stone, billows like a liquid plume, narrows into vortex
    float ribbonWidth = mix(34.0, 108.0 + uPull * 28.0, pow(arch, 0.72));
    ribbonWidth *= (1.0 + 0.28 * (curl2.x - 0.5));
    float nd = dWarped / max(ribbonWidth, 12.0);

    // Domain-warped fluid advection for liquid water/plasma texture & caustics
    vec2 fluidUv = vec2(sWarped * 4.8 - uTime * flowSpeed, nd * 2.2 + curl1.x * 0.75);
    float fbmA = fbm(fluidUv);
    float fbmB = fbm(fluidUv * 1.9 + vec2(fbmA * 1.4, -uTime * 0.65));

    // Liquid caustic bands (bright swirling veins inside translucent fluid)
    float caustic = pow(clamp(1.0 - abs(fbmB - 0.5) * 3.4, 0.0, 1.0), 2.2);

    // Translucent liquid plasma body
    float fluidEnvelope = exp(-nd * nd * 1.45);
    float liquidBody = fluidEnvelope * smoothstep(0.16, 0.78, fbmA * 0.65 + fbmB * 0.45);

    // Twisting liquid ribbons & Fresnel glowing edges
    float twistA = 0.28 * sin(sWarped * 8.5 - uTime * 3.1 + fbmA * 3.2);
    float twistB = -0.26 * cos(sWarped * 6.8 - uTime * 2.5 - fbmB * 2.8);
    float twistC = 0.16 * sin(sWarped * 12.5 - uTime * 3.8 + curl2.y * 2.0);

    float stream1 = exp(-pow((nd - twistA) * 5.2, 2.0)) * (0.55 + 0.65 * fbmB);
    float stream2 = exp(-pow((nd - twistB) * 6.0, 2.0)) * (0.50 + 0.65 * fbmA);
    float stream3 = exp(-pow((nd - twistC) * 7.8, 2.0));

    // Fresnel edge highlight on the outer liquid boundary
    float fresnelEdge = exp(-pow((abs(nd) - 0.72) * 3.2, 2.0)) * (0.4 + 0.85 * fbmA);

    float coreEnergy = stream1 * 0.85 + stream2 * 0.72 + stream3 * 0.65 + caustic * fluidEnvelope * 0.75;
    float whiteFilament = pow(clamp(coreEnergy, 0.0, 1.4), 2.3);

    vec3 deepCrimson = vec3(0.82, 0.06, 0.02);
    vec3 neonRed = vec3(1.0, 0.24, 0.06);
    vec3 liquidGold = vec3(1.0, 0.78, 0.56);

    vec3 streamCol =
      deepCrimson * (liquidBody * 1.15 + fresnelEdge * 0.95) +
      neonRed * (coreEnergy * 0.95) +
      liquidGold * (whiteFilament * 0.78);

    // Subtle boost where stream pours off the stone and spirals into the portal
    float anchorGlow = 1.0 + 0.42 * (exp(-sc * 5.0) + exp(-(1.0 - sc) * 5.0));
    totalColor += streamCol * endMask * anchorGlow * intensity;
  }

  float alpha = clamp(max(totalColor.r, max(totalColor.g, totalColor.b)), 0.0, 1.0);
  fragColor = vec4(totalColor, alpha);
}
`

const PARTICLE_VERTEX = `#version 300 es
in vec4 aSeed; // x: phase, y: speed, z: lateral, w: size

uniform vec2 uResolution;
uniform vec2 uStonePos;
uniform vec2 uPortalPos;
uniform float uTime;
uniform float uPull;
uniform float uDpr;

out float vAlpha;
out float vHeat;

#define PI 3.14159265359

void main() {
  if (uPull <= 0.01) {
    gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    vHeat = 0.0;
    return;
  }

  float s = fract(aSeed.x + uTime * aSeed.y * (0.45 + uPull * 0.85));
  vec2 delta = uPortalPos - uStonePos;
  float segLen = max(length(delta), 1.0);
  vec2 tangent = delta / segLen;
  vec2 normal = vec2(-tangent.y, tangent.x);

  float arch = sin(s * PI);
  float waveSpine = sin(s * PI * 1.45 - uTime * 1.85) * 32.0 * arch;
  float spiral = sin(s * 9.5 - uTime * 3.8 + aSeed.x * 12.0) * (16.0 + uPull * 12.0);
  float spread = (aSeed.z * 38.0 + spiral) * arch;

  vec2 posPx = uStonePos + delta * s + normal * (waveSpine + spread);

  vec2 ndc = vec2(
    (posPx.x / max(uResolution.x, 1.0)) * 2.0 - 1.0,
    1.0 - (posPx.y / max(uResolution.y, 1.0)) * 2.0
  );

  gl_Position = vec4(ndc, 0.0, 1.0);
  float fade = smoothstep(0.0, 0.14, s) * (1.0 - smoothstep(0.84, 1.0, s));
  vAlpha = fade * (0.25 + uPull * 0.55);
  vHeat = 0.35 + 0.65 * fract(aSeed.x * 7.13 + s);
  gl_PointSize = aSeed.w * uDpr * (0.6 + uPull * 0.55) * (0.7 + 0.4 * arch);
}
`

const PARTICLE_FRAGMENT = `#version 300 es
precision highp float;

in float vAlpha;
in float vHeat;
out vec4 fragColor;

void main() {
  if (vAlpha <= 0.005) discard;
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c) * 2.0;
  if (r > 1.0) discard;

  float core = exp(-r * r * 6.0);
  float halo = exp(-r * r * 2.2);
  vec3 col = mix(vec3(1.0, 0.16, 0.05), vec3(1.0, 0.84, 0.6), core * vHeat);
  float a = (halo * 0.45 + core * 0.75) * vAlpha;
  fragColor = vec4(col * a, a);
}
`

const PARTICLE_COUNT = 75

const PortalPlasmaTether = forwardRef(function PortalPlasmaTether({ stateRef }, ref) {
  const containerRef = useRef(null)
  const wakeRef = useRef(() => {})

  useImperativeHandle(ref, () => ({
    wake: () => wakeRef.current(),
  }))

  useEffect(() => {
    const container = containerRef.current
    if (!container || typeof window === 'undefined') return undefined

    let renderer
    let gl
    try {
      renderer = new Renderer({
        webgl: 2,
        alpha: true,
        premultipliedAlpha: true,
        antialias: true,
        autoClear: false,
        dpr: Math.min(window.devicePixelRatio || 1, 1.25),
      })
      gl = renderer.gl
    } catch {
      return undefined
    }

    gl.clearColor(0, 0, 0, 0)

    const canvas = gl.canvas
    canvas.className = 'portal-magnet-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    container.appendChild(canvas)

    const resolutionArr = new Float32Array([1, 1])
    const stoneArr = new Float32Array([0, 0])
    const portalArr = new Float32Array([0, 0])

    const tetherGeo = new Triangle(gl)
    const tetherProgram = new Program(gl, {
      vertex: TETHER_VERTEX,
      fragment: TETHER_FRAGMENT,
      transparent: true,
      cullFace: false,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uResolution: { value: resolutionArr },
        uStonePos: { value: stoneArr },
        uPortalPos: { value: portalArr },
        uTime: { value: 0 },
        uPull: { value: 0 },
      },
    })
    tetherProgram.setBlendFunc(gl.ONE, gl.ONE)
    const tetherMesh = new Mesh(gl, { geometry: tetherGeo, program: tetherProgram })

    const seeds = new Float32Array(PARTICLE_COUNT * 4)
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      seeds[i * 4 + 0] = Math.random()
      seeds[i * 4 + 1] = 0.5 + Math.random() * 0.9
      seeds[i * 4 + 2] = (Math.random() - 0.5) * 2
      seeds[i * 4 + 3] = 2.5 + Math.random() * 4.5
    }

    const particleGeo = new Geometry(gl, {
      aSeed: { size: 4, data: seeds },
    })
    const particleProgram = new Program(gl, {
      vertex: PARTICLE_VERTEX,
      fragment: PARTICLE_FRAGMENT,
      transparent: true,
      cullFace: false,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uResolution: { value: resolutionArr },
        uStonePos: { value: stoneArr },
        uPortalPos: { value: portalArr },
        uTime: { value: 0 },
        uPull: { value: 0 },
        uDpr: { value: renderer.dpr },
      },
    })
    particleProgram.setBlendFunc(gl.ONE, gl.ONE)
    const particleMesh = new Mesh(gl, {
      mode: gl.POINTS,
      geometry: particleGeo,
      program: particleProgram,
    })

    let rafId = 0
    let disposed = false
    let visualPull = 0
    const startMs = performance.now()

    const syncSize = () => {
      const rect = container.getBoundingClientRect()
      const w = Math.max(1, Math.round(rect.width))
      const h = Math.max(1, Math.round(rect.height))
      if (resolutionArr[0] !== w || resolutionArr[1] !== h) {
        renderer.setSize(w, h)
        resolutionArr[0] = w
        resolutionArr[1] = h
      }
    }

    const resizeObserver = new ResizeObserver(syncSize)
    resizeObserver.observe(container)
    syncSize()

    const renderFrame = (now) => {
      if (disposed) return

      const s = stateRef.current
      const targetPull = s?.active ? s.pull : 0
      visualPull += (targetPull - visualPull) * (targetPull > visualPull ? 0.26 : 0.16)

      if (s?.active) {
        stoneArr[0] = s.stoneX
        stoneArr[1] = s.stoneY
        portalArr[0] = s.portalX
        portalArr[1] = s.portalY
      }

      if (visualPull <= 0.003 && targetPull <= 0.003) {
        visualPull = 0
        gl.clear(gl.COLOR_BUFFER_BIT)
        rafId = 0
        return
      }

      syncSize()
      const elapsed = (now - startMs) * 0.001
      tetherProgram.uniforms.uTime.value = elapsed
      tetherProgram.uniforms.uPull.value = visualPull
      particleProgram.uniforms.uTime.value = elapsed
      particleProgram.uniforms.uPull.value = visualPull
      particleProgram.uniforms.uDpr.value = renderer.dpr

      gl.clear(gl.COLOR_BUFFER_BIT)
      renderer.render({ scene: tetherMesh, clear: false })
      renderer.render({ scene: particleMesh, clear: false })

      rafId = window.requestAnimationFrame(renderFrame)
    }

    wakeRef.current = () => {
      if (disposed || rafId) return
      rafId = window.requestAnimationFrame(renderFrame)
    }

    return () => {
      disposed = true
      wakeRef.current = () => {}
      if (rafId) window.cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      tetherGeo.remove()
      particleGeo.remove()
      tetherProgram.remove()
      particleProgram.remove()
      if (canvas.parentNode === container) {
        container.removeChild(canvas)
      }
    }
  }, [stateRef])

  return <div ref={containerRef} className="portal-magnet-layer" aria-hidden="true" />
})

export default PortalPlasmaTether
