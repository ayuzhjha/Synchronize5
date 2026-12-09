import * as THREE from 'three'

// Shared 3D simplex-style value noise for organic domain-warped storm & basalt shaders
const NOISE_GLSL = /* glsl */ `
  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm3(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    mat3 rot = mat3(
      0.80,  0.60, 0.00,
     -0.60,  0.80, 0.00,
      0.00,  0.00, 1.00
    );
    for (int i = 0; i < 4; i++) {
      v += a * noise3(p);
      p = rot * p * 2.03 + vec3(13.1, 7.7, 5.3);
      a *= 0.5;
    }
    return v;
  }
`

/**
 * Volumetric domain-warped storm sky with horizon atmospheric scatter,
 * subtle high-altitude starfield, and localized internal cloud lightning.
 */
export function createSkyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uFlash: { value: 0 },
      uFlashDir: { value: new THREE.Vector3(0.4, 0.25, -0.85).normalize() },
      uZoneColor: { value: new THREE.Color(0xff2a2a) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uTime;
      uniform float uFlash;
      uniform vec3 uFlashDir;
      uniform vec3 uZoneColor;

      ${NOISE_GLSL}

      void main() {
        vec3 d = normalize(vDir);
        float elev = d.y;
        float horizon = pow(1.0 - clamp(abs(elev), 0.0, 1.0), 3.2);

        // Domain-warped slow billowing storm clouds
        vec3 p = d * vec3(2.8, 5.2, 2.8) + vec3(uTime * 0.014, -uTime * 0.006, uTime * 0.011);
        float warp = fbm3(p * 0.75);
        float clouds = fbm3(p + vec3(warp * 1.35, warp * 0.5, -warp * 1.1));
        float wisps = fbm3(p * 2.1 - vec3(uTime * 0.025, 0.0, warp));

        float cloudDensity = smoothstep(0.32, 0.82, clouds * 0.75 + wisps * 0.25);
        float horizonMist = smoothstep(-0.22, 0.32, elev) * (1.0 - smoothstep(0.15, 0.72, elev));

        // Rich Upside Down Blue / Crimson Red / Violet-Purple ambient palette (never muddy green-gray)
        vec3 deepIndigo = vec3(0.010, 0.012, 0.042);
        vec3 violetMid = vec3(0.036, 0.012, 0.058);
        vec3 crimsonHorizon = vec3(0.115, 0.014, 0.038);
        vec3 electricBlue = vec3(0.022, 0.038, 0.115);

        // Blend subtle zone hue without letting bright greens wash out the red/blue/purple sky
        vec3 safeZoneTint = mix(vec3(0.14, 0.02, 0.06), uZoneColor, 0.28);
        float azimuthMix = 0.5 + 0.5 * sin(d.x * 2.2 - d.z * 1.8 + uTime * 0.02);

        vec3 zenithCol = deepIndigo;
        vec3 midCol = mix(violetMid, electricBlue, azimuthMix * 0.55) + safeZoneTint * 0.08;
        vec3 horizonCol = mix(crimsonHorizon, violetMid * 1.4, azimuthMix * 0.45) + safeZoneTint * 0.14;

        vec3 sky = mix(zenithCol, midCol, smoothstep(0.75, 0.04, abs(elev)));
        sky = mix(sky, horizonCol, horizon * 0.94);

        // Volumetric storm clouds backlit by crimson red, electric blue & purple scatter
        vec3 cloudShadow = vec3(0.008, 0.007, 0.022);
        vec3 cloudRim = mix(vec3(0.17, 0.024, 0.065), vec3(0.045, 0.065, 0.19), azimuthMix * 0.55) + safeZoneTint * 0.16;
        float rimMask = smoothstep(0.20, 0.78, wisps) * (0.42 + 0.58 * horizonMist);
        vec3 cloudCol = mix(cloudShadow, cloudRim, rimMask * 0.72);
        sky = mix(sky, cloudCol, cloudDensity * (0.52 + 0.44 * horizonMist));

        // Subtle high-altitude stars visible between cloud breaks above horizon
        float starMask = smoothstep(0.14, 0.62, elev) * (1.0 - cloudDensity * 0.88);
        if (starMask > 0.01) {
          vec3 starCell = floor(d * 210.0);
          float h = hash31(starCell);
          if (h > 0.991) {
            float twinkle = 0.55 + 0.45 * sin(uTime * (1.5 + h * 4.0) + h * 60.0);
            float dist = length(fract(d * 210.0) - 0.5);
            float pt = smoothstep(0.35, 0.05, dist) * twinkle;
            sky += vec3(0.58, 0.66, 0.96) * pt * starMask * 0.46;
          }
        }

        // Localized internal cloud lightning in crimson-violet / electric blue
        float stormAlign = pow(max(0.0, dot(d, normalize(uFlashDir))), 4.5);
        float internalCell = smoothstep(0.32, 0.85, clouds) * (0.3 + 0.7 * stormAlign);
        vec3 flashCol = mix(vec3(0.95, 0.18, 0.34), vec3(0.32, 0.42, 1.0), azimuthMix * 0.45);
        sky += flashCol * uFlash * internalCell * 0.82;

        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }
    `,
  })
}

/**
 * Infinite world-anchored wet basalt / obsidian mirror ground plane
 * with subtle water-ripple normals, active-zone light pool, and horizon fog melt.
 */
export function createFloorMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uFlash: { value: 0 },
      uCamPos: { value: new THREE.Vector3() },
      uZoneCenter: { value: new THREE.Vector3() },
      uZoneColor: { value: new THREE.Color(0xff2a2a) },
      uFogColor: { value: new THREE.Color(0x09040c) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform float uFlash;
      uniform vec3 uCamPos;
      uniform vec3 uZoneCenter;
      uniform vec3 uZoneColor;
      uniform vec3 uFogColor;

      ${NOISE_GLSL}

      void main() {
        vec2 xz = vWorldPos.xz;
        float distCam = length(vWorldPos - uCamPos);

        // Multi-scale basalt grain + subtle liquid shimmer
        float macro = noise3(vec3(xz * 0.045, 1.2));
        float micro = noise3(vec3(xz * 0.32, uTime * 0.14));
        float ripple = sin(xz.x * 0.55 + micro * 3.0 + uTime * 0.4) *
                       cos(xz.y * 0.55 - micro * 2.8 - uTime * 0.32);

        // View-dependent Fresnel sheen on wet slate
        vec3 viewDir = normalize(uCamPos - vWorldPos);
        vec3 n = normalize(vec3(
          (micro - 0.5) * 0.16 + ripple * 0.04,
          1.0,
          (macro - 0.5) * 0.16 - ripple * 0.04
        ));
        float fresnel = pow(1.0 - max(0.0, dot(viewDir, n)), 4.0);

        // Subtle dark slate base (linear space)
        vec3 col = vec3(0.008, 0.006, 0.013) + vec3(0.009, 0.006, 0.012) * macro;

        // Soft ambient reflection pool beneath the active zone
        float distZone = length(xz - uZoneCenter.xz);
        float zonePool = exp(-distZone * distZone * 0.0018);
        float specularPool = zonePool * (0.34 + 0.66 * fresnel) * (0.72 + 0.28 * micro);
        col += uZoneColor * specularPool * 0.26;

        // Atmospheric horizon reflection
        vec3 horizonReflect = mix(vec3(0.06, 0.016, 0.03), uZoneColor * 0.16, 0.42);
        col += horizonReflect * fresnel * (0.55 + 0.45 * uFlash);

        // Architectural subtle datum grid lines very faintly etched in basalt near stage
        vec2 grid = abs(fract(xz * 0.125 - 0.5) - 0.5) / max(fwidth(xz * 0.125), vec2(0.0001));
        float lineMask = 1.0 - min(min(grid.x, grid.y), 1.0);
        col += uZoneColor * lineMask * zonePool * 0.075;

        // Exponential fog melt into horizon
        float fog = 1.0 - exp(-pow(distCam * 0.0062, 2.0));
        col = mix(col, uFogColor, clamp(fog, 0.0, 1.0));
        float alpha = 1.0 - smoothstep(155.0, 270.0, distCam);

        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
  })
}

/**
 * Soft Fresnel-faded volumetric light shaft shader (zero hard cone edges).
 */
export function createVolumetricBeamMaterial(color, opacity = 0.22) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;

      void main() {
        float fresnel = pow(abs(dot(normalize(vNormal), normalize(vView))), 1.9);
        float verticalFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
        float shimmer = 0.85 + 0.15 * sin(vUv.y * 22.0 - uTime * 1.1) * cos(vUv.x * 12.0 + uTime * 0.4);
        float alpha = fresnel * verticalFade * shimmer * uOpacity;
        vec3 col = mix(uColor, vec3(1.0), fresnel * 0.18);
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  })
}

/**
 * Precision optical horizon reticle / graduated dial shader for architectural stages.
 */
export function createPrecisionRingMaterial(color, { opacity = 0.55, ticks = 72, sweep = true } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uTicks: { value: ticks },
      uSweep: { value: sweep ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTicks;
      uniform float uSweep;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float angle = atan(p.y, p.x);

        // Two crisp hairline concentric tracks with screen-space AA
        float fw = max(fwidth(r), 0.002);
        float ringOuter = 1.0 - smoothstep(0.0, fw * 1.8, abs(r - 0.94));
        float ringInner = 1.0 - smoothstep(0.0, fw * 1.5, abs(r - 0.86));

        // Graduated degree ticks between inner and outer hairline
        float tickWave = cos(angle * uTicks);
        float tickMask = smoothstep(0.86, 0.96, tickWave) *
                         smoothstep(0.86, 0.875, r) *
                         (1.0 - smoothstep(0.925, 0.94, r));

        // Subtle sweeping radar arc
        float sweepPhase = mod(angle - uTime * 0.45, 6.2831853);
        float sweepArc = mix(1.0, 0.35 + 0.65 * smoothstep(2.4, 0.0, sweepPhase), uSweep);

        float alpha = (ringOuter * 0.85 + ringInner * 0.45 + tickMask * 0.55) * sweepArc * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor * alpha, alpha);
      }
    `,
  })
}

/**
 * Atmospheric bokeh ash & ember particle system shader with curl turbulence.
 */
export function createSporeMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: 1 },
      uZoneColor: { value: new THREE.Color(0xff4a3d) },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aPhase;
      attribute float aWarmth;
      varying float vAlpha;
      varying float vWarmth;
      uniform float uTime;
      uniform float uPixelRatio;

      void main() {
        vec3 p = position;
        // Buoyant upward loop + organic horizontal curl drift
        float lift = mod(p.y + uTime * (0.45 + aWarmth * 0.55) + aPhase * 7.0, 76.0) - 28.0;
        p.y = lift;
        p.x += sin(uTime * 0.35 + aPhase * 6.28 + lift * 0.08) * 1.8;
        p.z += cos(uTime * 0.28 + aPhase * 4.71 + lift * 0.07) * 1.8;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = -mv.z;

        // Smooth fade close to lens and far in fog
        float nearFade = smoothstep(2.0, 10.0, dist);
        float farFade = 1.0 - smoothstep(70.0, 185.0, dist);
        float twinkle = 0.62 + 0.38 * sin(uTime * 1.4 + aPhase * 20.0);

        vAlpha = nearFade * farFade * twinkle * (0.28 + 0.45 * aWarmth);
        vWarmth = aWarmth;

        gl_PointSize = clamp((aSize * uPixelRatio * 210.0) / max(1.0, dist), 1.5, 22.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vWarmth;
      uniform vec3 uZoneColor;

      void main() {
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float d = length(uv);
        if (d > 1.0) discard;

        // Soft bokeh disc with warm core
        float soft = exp(-d * d * 4.2);
        vec3 ashCol = vec3(0.62, 0.58, 0.66);
        vec3 emberCol = mix(vec3(1.0, 0.42, 0.24), uZoneColor * 1.15, 0.45);
        vec3 col = mix(ashCol, emberCol, vWarmth);

        gl_FragColor = vec4(col, soft * vAlpha);
      }
    `,
  })
}

/**
 * Museum-grade glass plaque face shader with screen-space AA rounded corners,
 * cursor-reactive specular sheen, crisp inner bezel glint, and smooth depth dimming.
 */
export function createCardFaceMaterial(texture, accentHex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uMap: { value: texture },
      uAccent: { value: new THREE.Color(accentHex) },
      uHover: { value: 0 },
      uFocus: { value: 0 },
      uDim: { value: 1 },
      uPointerUv: { value: new THREE.Vector2(0.5, 0.5) },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      uniform sampler2D uMap;
      uniform vec3 uAccent;
      uniform float uHover;
      uniform float uFocus;
      uniform float uDim;
      uniform vec2 uPointerUv;
      uniform float uTime;

      float roundedBoxSDF(vec2 p, vec2 b, float r) {
        vec2 q = abs(p) - b + r;
        return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
      }

      void main() {
        // Aspect-correct UV space (card is 2.4 x 3.0 -> 4:5)
        vec2 centered = (vUv - 0.5) * vec2(0.8, 1.0);
        float sdf = roundedBoxSDF(centered, vec2(0.398, 0.498), 0.028);
        float aa = max(fwidth(sdf), 0.0015);
        float alpha = 1.0 - smoothstep(-aa, aa, sdf);
        if (alpha < 0.005) discard;

        vec4 texel = texture2D(uMap, vUv);
        vec3 col = texel.rgb;

        // Subtle glass specular pool driven by cursor hover position & viewing angle
        float pointerDist = length((vUv - uPointerUv) * vec2(0.8, 1.0));
        float pointerGlow = exp(-pointerDist * pointerDist * 8.5) * uHover;
        float fresnel = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vView))), 2.6);

        // Crisp hairline inner rim glow (activates softly on hover/focus)
        float rimBand = smoothstep(-0.010, -0.003, sdf) * (1.0 - smoothstep(-0.003, 0.001, sdf));
        float rimStrength = 0.22 + 0.55 * uHover + 0.45 * uFocus;
        col += uAccent * rimBand * rimStrength;
        col += mix(vec3(1.0), uAccent, 0.35) * (pointerGlow * 0.14 + fresnel * (0.04 + 0.10 * uHover));

        // Smooth atmospheric recede when another card is focused
        float activeLift = mix(uDim, 1.0, max(uFocus, uHover * 0.5));
        col *= activeLift;

        gl_FragColor = vec4(col, alpha * mix(0.55, 1.0, activeLift));
        #include <colorspace_fragment>
      }
    `,
  })
}
