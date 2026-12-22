export const TREE_PARTICLE_VERT = /* glsl */ `
  attribute vec3 aNebulaPos;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;
  attribute float aLayer; // 0 = frosted snow pine, 1 = warm gold fairy garlands, 2 = soft warm bokeh fairy bulbs

  uniform float uTime;
  uniform float uMorph;        // 0 = tree, 1 = nebula
  uniform float uReveal;       // 0 -> 1 slow silky bottom-to-top spiral rise
  uniform float uPixelRatio;
  uniform float uLightWave;    // 0..1 gentle wave sweeping upward on reassembly

  varying vec3 vColor;
  varying float vAlpha;
  varying float vTwinkle;
  varying float vLayer;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    float stagger = clamp((uMorph * 1.38) - aSeed * 0.38, 0.0, 1.0);
    float m = stagger * stagger * (3.0 - 2.0 * stagger);

    vec3 treePos = position;
    vec3 nebPos = aNebulaPos;

    float normY = clamp((treePos.y + 2.35) / 6.25, 0.0, 1.0);

    // Phase-locked seamless bottom-to-top helical spiral reveal (6.25 turns)
    float spiralTurns = 6.25;
    float rawAngle = (abs(treePos.x) + abs(treePos.z) > 0.0001) ? atan(treePos.z, treePos.x) : 0.0;
    float angleNorm = fract(rawAngle / 6.2831853 + 1.0);
    float turnK = floor(normY * spiralTurns - angleNorm + 0.5);
    float baseSpiral = max(0.0, (turnK + angleNorm) / spiralTurns);
    float spiralThreshold = max(0.0, baseSpiral + (aSeed - 0.5) * 0.13);
    float currentFront = uReveal * 1.66 - 0.16;

    // Extra-wide velvety fade/settle window (0.48 span) with quintic S-curve
    float rawAppear = clamp((currentFront - (spiralThreshold - 0.16)) / 0.48, 0.0, 1.0);
    float appear = rawAppear * rawAppear * rawAppear * (rawAppear * (rawAppear * 6.0 - 15.0) + 10.0);

    if (appear <= 0.001) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 1.0;
      vColor = vec3(0.0);
      vAlpha = 0.0;
      vTwinkle = 0.0;
      vLayer = 0.0;
      return;
    }

    // Ultra-soft cubic ease-out settling arc
    float invAppear = 1.0 - appear;
    float settle = invAppear * invAppear * invAppear;

    if (settle > 0.0002) {
      float swirlAngle = -settle * (1.5 + aSeed * 0.8);
      float radialScale = 1.0 - settle * 0.22 + sin(invAppear * 3.14159265) * 0.14;
      treePos.xz = rot2(swirlAngle) * (treePos.xz * radialScale);
      treePos.y -= settle * (0.7 + aSeed * 0.35);
    }

    // Slow galactic drift only when scattered as nebula
    float nebAngle = uTime * (0.055 + aSeed * 0.04) + length(nebPos.xz) * 0.12;
    nebPos.xz = rot2(nebAngle) * nebPos.xz;
    nebPos.y += sin(uTime * 0.45 + aSeed * 12.56) * 0.16;

    // Smooth vortex swirl during tree <-> nebula transition
    float midSwirl = sin(m * 3.14159265);
    vec3 pos = mix(treePos, nebPos, m);
    pos.xz = rot2(midSwirl * (1.7 + aSeed * 1.2)) * pos.xz;
    pos.y += midSwirl * (0.28 * sin(aSeed * 18.0));

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Calm romantic twinkling (zero pow, completely decoupled from music)
    float twinkleWave = clamp(sin(uTime * (1.05 + aSeed * 2.1) + aSeed * 62.83) * 0.5 + 0.5, 0.0, 1.0);
    float softGlint = twinkleWave * twinkleWave * (0.55 + 0.45 * twinkleWave);

    // Gentle candlelit breathing shimmer on fairy-light garlands (layer 1) & bokeh bulbs (layer 2)
    float warmShimmer = 0.0;
    if (aLayer > 0.5) {
      float pulse = clamp(sin(uTime * (1.1 + aSeed * 1.4) + aSeed * 31.4 + normY * 6.0) * 0.5 + 0.5, 0.0, 1.0);
      warmShimmer = 0.22 + 0.36 * pulse * pulse;
    }

    // NaN-safe soft luminous sheen along the emerging spiral front
    float sinAppear = max(0.0, sin(appear * 3.14159265));
    float revealEdgeGlow = sinAppear * sinAppear;

    float waveDelta = (normY - uLightWave) * 6.5;
    float waveBand = exp(-(waveDelta * waveDelta)) * step(0.001, uLightWave) * step(uLightWave, 1.35);

    // Protect narrow apex from white blowout while keeping full tree richly luminous
    float apexDensityGuard = mix(1.0, 0.6, smoothstep(0.78, 1.0, normY));
    float apexAlphaGuard = mix(1.0, 0.46, smoothstep(0.76, 1.0, normY));

    float sizeReveal = smoothstep(0.0, 0.55, appear);
    float alphaReveal = smoothstep(0.0, 0.68, appear);

    float maxPx = (aLayer > 1.5) ? 34.0 : 22.0;
    float sizeFactor = aSize * (0.94 + softGlint * 0.28 + warmShimmer * 0.22 + waveBand * 0.32 + revealEdgeGlow * 0.36);
    sizeFactor *= mix(apexDensityGuard, 1.15, m) * sizeReveal;

    gl_PointSize = clamp(sizeFactor * uPixelRatio * (272.0 / max(1.6, -mvPosition.z)), 1.0, maxPx);

    vec3 sheenTint = mix(vec3(0.92, 0.95, 1.0), vec3(1.0, 0.9, 0.74), step(0.5, aLayer));
    vColor = aColor * (1.02 + softGlint * 0.3 + warmShimmer * 0.38) + sheenTint * (waveBand * 0.26 + revealEdgeGlow * 0.34);
    float layerAlpha = (aLayer > 1.5) ? 0.58 : mix(0.68, 0.96, softGlint);
    vAlpha = layerAlpha * mix(apexAlphaGuard, 0.85, m) * alphaReveal;
    vTwinkle = softGlint;
    vLayer = aLayer;
  }
`;

export const TREE_PARTICLE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vTwinkle;
  varying float vLayer;

  void main() {
    if (vAlpha <= 0.004) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float dist = length(uv);
    if (dist >= 0.499) discard;

    // Layer 2 renders dreamy soft-bokeh warm candlelit fairy-light orbs nestled inside the snow
    if (vLayer > 1.5) {
      float orb = smoothstep(0.49, 0.14, dist);
      float warmCenter = exp(-dist * dist * 14.0);
      float intensity = orb * 0.58 + warmCenter * 0.65;
      vec3 col = vColor * intensity + vec3(1.0, 0.95, 0.84) * warmCenter * 0.22;
      gl_FragColor = vec4(col, clamp(intensity * vAlpha, 0.0, 0.82));
      return;
    }

    // Layers 0 & 1: Crisp pinprick diamond snow frost & warm fairy-light chain bulbs
    float core = exp(-dist * dist * 34.0);
    float edge = clamp(1.0 - dist * 2.0, 0.0, 1.0);
    float halo = edge * edge * (0.65 + 0.35 * edge);

    float crossX = exp(-abs(uv.y) * 32.0) * exp(-abs(uv.x) * 8.5);
    float crossY = exp(-abs(uv.x) * 32.0) * exp(-abs(uv.y) * 8.5);
    float starFlare = (crossX + crossY) * (0.16 + 0.38 * vTwinkle) * step(0.58, vLayer + vTwinkle * 0.46);

    float intensity = core * 1.08 + halo * 0.35 + starFlare * 0.34;
    vec3 finalColor = vColor * intensity + vec3(0.98, 0.97, 1.0) * core * 0.16;

    gl_FragColor = vec4(finalColor, clamp(intensity * vAlpha, 0.0, 0.92));
  }
`;

export const OUTER_RIBBON_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const OUTER_RIBBON_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  void main() {
    if (uOpacity <= 0.005) discard;
    float wave1 = clamp(sin(vUv.x * 24.0 - uTime * 1.25) * 0.5 + 0.5, 0.0, 1.0);
    float gleam = 0.72 + 0.34 * wave1 * wave1;
    float endFade = smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.96, vUv.x);
    vec3 col = mix(uColorA, uColorB, wave1 * 0.65) * gleam;
    gl_FragColor = vec4(col, clamp(uOpacity * endFade, 0.0, 0.95));
  }
`;

export const FLOOR_PARTICLE_VERT = /* glsl */ `
  attribute float aRadius;
  attribute float aAngle;
  attribute float aSize;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uMorph;
  uniform float uReveal;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float spin = aAngle + uTime * (0.042 / (0.75 + aRadius * 0.25));
    float ripple = sin(aRadius * 2.5 - uTime * 0.9) * 0.04;

    vec3 pos = vec3(
      cos(spin) * aRadius,
      position.y + ripple,
      sin(spin) * aRadius
    );

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float ringGlow = sin(aRadius * 2.5 - uTime * 0.9) * 0.5 + 0.5;
    float fadeEdge = smoothstep(6.2, 0.9, aRadius);
    float awake = mix(0.38, 1.0, smoothstep(0.0, 0.25, uReveal));
    float visibility = mix(1.0, 0.2, uMorph) * awake;

    gl_PointSize = clamp(aSize * (0.85 + ringGlow * 0.35) * uPixelRatio * (205.0 / max(1.5, -mvPosition.z)), 1.2, 18.0);
    vColor = aColor * (0.82 + ringGlow * 0.34);
    vAlpha = fadeEdge * (0.24 + ringGlow * 0.32) * visibility;
  }
`;

export const FLOOR_PARTICLE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d >= 0.499) discard;
    float edge = clamp(1.0 - d * 2.0, 0.0, 1.0);
    float glow = edge * edge * (0.7 + 0.3 * edge);
    gl_FragColor = vec4(vColor, glow * vAlpha);
  }
`;

export const LAKE_WATER_VERT = /* glsl */ `
  varying vec2 vPos;
  void main() {
    vPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const LAKE_WATER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uMorph;
  varying vec2 vPos;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    float r = length(vPos);
    float fade = smoothstep(14.0, 2.0, r);
    float n1 = noise(vec2(vPos.x * 0.55 + uTime * 0.07, vPos.y * 1.15 - uTime * 0.05));
    float n2 = noise(vec2(vPos.x * 1.05 - uTime * 0.04, vPos.y * 1.7 + uTime * 0.06));
    float ripple = clamp(sin(r * 1.7 - uTime * 0.65 + n1 * 4.0) * 0.5 + 0.5, 0.0, 1.0);
    float streak = ripple * ripple * (0.45 + 0.55 * n2);

    // Warm romantic candlelit snow-mist under the tree + dreamy twilight-aurora water reflections
    float centerGlow = exp(-(r * r) * 0.13);
    vec3 warmPool = vec3(0.46, 0.36, 0.32) * centerGlow * 0.36;
    vec3 silverPool = vec3(0.28, 0.42, 0.68) * centerGlow * 0.34;
    vec3 auroraRefl = mix(vec3(0.08, 0.32, 0.36), vec3(0.26, 0.22, 0.46), n1) * streak * 0.62;
    vec3 col = warmPool + silverPool + auroraRefl;

    float alpha = fade * (0.14 + streak * 0.28 + centerGlow * 0.32) * mix(1.0, 0.18, uMorph);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.64));
  }
`;

export const SNOW_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute float aSpeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float spanY = 14.5;
    float fall = mod(pos.y - uTime * aSpeed + 6.0, spanY) - 6.0;
    pos.y = fall;
    pos.x += sin(uTime * (0.28 + aSeed * 0.26) + aSeed * 19.0) * 0.52;
    pos.z += cos(uTime * (0.24 + aSeed * 0.22) + aSeed * 27.0) * 0.52;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float shimmer = 0.68 + 0.32 * sin(uTime * 1.3 + aSeed * 30.0);
    float edgeFade = smoothstep(-6.0, -3.5, pos.y) * smoothstep(8.5, 5.8, pos.y);
    gl_PointSize = clamp(aSize * uPixelRatio * (210.0 / max(1.5, -mvPosition.z)), 1.4, 36.0);
    vColor = aColor;
    vAlpha = edgeFade * shimmer * 0.64;
  }
`;

export const SNOW_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d >= 0.499) discard;
    float soft = smoothstep(0.49, 0.12, d);
    gl_FragColor = vec4(vColor, soft * soft * vAlpha);
  }
`;

export const CRYSTAL_FLAKE_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute float aSpeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vAngle;

  void main() {
    vec3 pos = position;
    float spanY = 13.0;
    float fall = mod(pos.y - uTime * aSpeed + 5.0, spanY) - 5.0;
    pos.y = fall;
    pos.x += sin(uTime * (0.32 + aSeed * 0.25) + aSeed * 23.0) * 0.72;
    pos.z += cos(uTime * (0.26 + aSeed * 0.22) + aSeed * 31.0) * 0.72;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float shimmer = 0.6 + 0.4 * sin(uTime * 1.5 + aSeed * 41.0);
    float edgeFade = smoothstep(-5.0, -2.8, pos.y) * smoothstep(8.0, 5.5, pos.y);
    gl_PointSize = clamp(aSize * uPixelRatio * (240.0 / max(1.8, -mvPosition.z)), 8.0, 44.0);
    vColor = aColor;
    vAlpha = edgeFade * shimmer * 0.62;
    vAngle = uTime * (0.25 + aSeed * 0.45) * ((aSeed > 0.5) ? 1.0 : -1.0) + aSeed * 6.2831;
  }
`;

export const CRYSTAL_FLAKE_FRAG = /* glsl */ `
  uniform sampler2D uFlakeTex;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vAngle;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float c = cos(vAngle);
    float s = sin(vAngle);
    vec2 rotUv = vec2(uv.x * c - uv.y * s, uv.x * s + uv.y * c) + 0.5;
    if (rotUv.x < 0.0 || rotUv.x > 1.0 || rotUv.y < 0.0 || rotUv.y > 1.0) discard;
    vec4 tex = texture2D(uFlakeTex, rotUv);
    if (tex.a <= 0.02) discard;
    gl_FragColor = vec4(vColor * tex.rgb, tex.a * vAlpha);
  }
`;

export const FIREFLY_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aSeed;
  attribute float aSpeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uReveal;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    float spanY = 7.6;
    float rise = mod(pos.y + uTime * aSpeed + 2.2, spanY) - 2.2;
    float swirl = uTime * (0.14 + aSeed * 0.14) + aSeed * 6.2831;
    float r = length(pos.xz) + sin(uTime * 0.5 + aSeed * 12.0) * 0.25;
    pos.x = cos(swirl) * r;
    pos.z = sin(swirl) * r;
    pos.y = rise;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float pulse = clamp(sin(uTime * (1.4 + aSeed * 1.6) + aSeed * 50.0) * 0.5 + 0.5, 0.0, 1.0);
    float edgeFade = smoothstep(-2.2, -0.6, pos.y) * smoothstep(5.4, 3.6, pos.y);
    float awake = smoothstep(0.15, 0.85, uReveal);
    gl_PointSize = clamp(aSize * (0.75 + 0.45 * pulse) * uPixelRatio * (230.0 / max(1.6, -mvPosition.z)), 1.8, 30.0);
    vColor = aColor * (0.9 + 0.35 * pulse);
    vAlpha = edgeFade * (0.28 + 0.58 * pulse * pulse) * awake;
  }
`;

export const FIREFLY_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.005) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d >= 0.499) discard;
    float core = exp(-d * d * 22.0);
    float orb = smoothstep(0.49, 0.08, d);
    vec3 col = vColor * (core * 1.1 + orb * 0.55) + vec3(1.0, 0.96, 0.88) * core * 0.2;
    gl_FragColor = vec4(col, clamp((core * 0.9 + orb * 0.5) * vAlpha, 0.0, 0.9));
  }
`;

export const AURORA_SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const AURORA_SKY_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

    // Romantic Nordic winter twilight sky: deep velvet sapphire -> softly warm indigo horizon
    vec3 bottomCol = vec3(0.042, 0.056, 0.128);
    vec3 midCol = vec3(0.056, 0.078, 0.172);
    vec3 topCol = vec3(0.018, 0.028, 0.074);
    vec3 sky = mix(bottomCol, midCol, smoothstep(0.14, 0.52, h));
    sky = mix(sky, topCol, smoothstep(0.52, 0.95, h));

    // Dreamy romantic northern-lights veil: soft aurora aqua-emerald blending into twilight lavender & winter rose
    float angle = (abs(dir.x) + abs(dir.z) > 0.0001) ? atan(dir.z, dir.x) : 0.0;
    float n1 = noise(vec2(angle * 1.6 + uTime * 0.028, dir.y * 2.5));
    float n2 = noise(vec2(angle * 3.2 - uTime * 0.04, dir.y * 4.2 + n1 * 1.7));

    float ribbon1Y = 0.30 + sin(angle * 1.8 + 0.6 + n1 * 2.2) * 0.11;
    float band1D = (dir.y - ribbon1Y) * 4.5;
    float band1 = exp(-(band1D * band1D));

    float ribbon2Y = 0.42 + cos(angle * 2.3 - 0.5 + n2 * 1.6) * 0.11;
    float band2D = (dir.y - ribbon2Y) * 4.9;
    float band2 = exp(-(band2D * band2D));

    float curtain = 0.48 + 0.52 * noise(vec2(angle * 6.0 + uTime * 0.055, dir.y * 2.1));

    vec3 auroraTeal = vec3(0.10, 0.52, 0.54);
    vec3 twilightViolet = vec3(0.36, 0.30, 0.68);
    vec3 winterRose = vec3(0.68, 0.36, 0.54);

    sky += mix(auroraTeal, twilightViolet, 0.42 + 0.38 * n1) * band1 * curtain * 0.30;
    sky += mix(twilightViolet, winterRose, 0.45 + 0.35 * n2) * band2 * curtain * 0.22;

    // Gentle warm candlelit twilight mist low on the horizon
    float horizonD = (dir.y + 0.04) * 4.8;
    float horizonGlow = exp(-(horizonD * horizonD));
    sky += vec3(0.11, 0.095, 0.14) * horizonGlow * 0.42;

    gl_FragColor = vec4(sky, 1.0);
  }
`;

export const EFFECT_PARTICLE_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;

  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (aAlpha <= 0.005) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 1.0;
      vColor = vec3(0.0);
      vAlpha = 0.0;
      return;
    }
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp(aSize * uPixelRatio * (275.0 / max(1.2, -mvPosition.z)), 1.2, 54.0);
    vColor = aColor;
    vAlpha = aAlpha;
  }
`;

export const EFFECT_PARTICLE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d >= 0.499 || vAlpha <= 0.005) discard;
    float core = exp(-d * d * 20.0);
    float edge = clamp(1.0 - d * 2.0, 0.0, 1.0);
    float halo = edge * edge;
    vec3 col = vColor * (core * 1.35 + halo * 0.65) + vec3(0.99, 0.98, 1.0) * core * 0.32;
    gl_FragColor = vec4(col, clamp((core * 1.1 + halo * 0.64) * vAlpha, 0.0, 1.0));
  }
`;
