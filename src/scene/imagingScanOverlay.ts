import * as THREE from 'three';

/**
 * Optional 3D Medical Imaging Easter Egg Overlay (济宁医学院 · 医学影像学限定):
 * Zero GPU cost when inactive (`group.visible = false`).
 * When toggled ON:
 * 1. A luminous icy-cyan CT/MRI axial cross-section slice plane glides smoothly up & down the tree,
 *    dynamically conforming to the conical tree silhouette with subtle gantry degree ticks & grid rings.
 * 2. Inside the translucent tree core, a softly pulsing 3D starlight heart nucleus + concentric ECG
 *    cardiac ripple rings glow gently at a calm resting sinus rhythm (~68 BPM).
 *
 * 100% procedural, zero external textures, 100% Windows ANGLE WebGL NaN-safe GLSL (no `pow(<=0)`).
 */

const SLICE_DISC_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SLICE_DISC_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uMix;
  varying vec2 vUv;

  void main() {
    if (uMix <= 0.004) discard;
    float r = length(vUv);
    if (r >= 0.995) discard;

    // Outer axial scanner ring + crisp glowing rim
    float rimD = (r - 0.92) * 26.0;
    float outerRim = exp(-(rimD * rimD));
    float innerRimD = (r - 0.62) * 32.0;
    float innerRing = exp(-(innerRimD * innerRimD)) * 0.42;
    float coreRimD = (r - 0.30) * 34.0;
    float coreRing = exp(-(coreRimD * coreRimD)) * 0.32;

    // Faint rotating CT/MRI gantry crosshair & angular degree ticks
    float ang = (abs(vUv.x) + abs(vUv.y) > 0.0001) ? atan(vUv.y, vUv.x) : 0.0;
    float rotAng = ang - uTime * 0.38;
    float tickWave = clamp(cos(rotAng * 24.0) * 0.5 + 0.5, 0.0, 1.0);
    float ticks = tickWave * tickWave * tickWave * tickWave * smoothstep(0.84, 0.91, r) * (1.0 - smoothstep(0.95, 0.99, r));

    // Rotating radar-like MRI k-space phase sweep
    float sweep = fract(rotAng / 6.2831853 + 1.0);
    float sweepGlow = exp(-sweep * 6.5) * smoothstep(0.08, 0.92, r) * 0.36;

    // Subtle translucent axial slice fill
    float fill = (1.0 - smoothstep(0.0, 0.94, r)) * 0.14;

    float intensity = outerRim * 0.95 + innerRing + coreRing + ticks * 0.55 + sweepGlow + fill;
    vec3 col = mix(vec3(0.24, 0.78, 1.0), vec3(0.88, 0.98, 1.0), clamp(outerRim + ticks * 0.7, 0.0, 1.0));
    float alpha = clamp(intensity * uMix * 0.78, 0.0, 0.85);
    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(col * (0.95 + outerRim * 0.45), alpha);
  }
`;

const CORE_HEART_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;

  uniform float uTime;
  uniform float uMix;
  uniform float uPulse;     // Smooth resting sinus lub-dub pulse (0..1)
  uniform float uSliceGlow; // Extra radiance when the axial MRI slice passes through heart level
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (uMix <= 0.004) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 1.0;
      vColor = vec3(0.0);
      vAlpha = 0.0;
      return;
    }

    float openEase = uMix * uMix * (3.0 - 2.0 * uMix);
    float beatScale = 1.0 + uPulse * 0.14 + uSliceGlow * 0.06;
    vec3 pos = position * beatScale * openEase;
    pos.y += sin(uTime * 1.6 + aSeed * 12.56) * 0.018;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float tw = clamp(sin(uTime * (2.0 + aSeed * 2.2) + aSeed * 45.0) * 0.5 + 0.5, 0.0, 1.0);
    float glint = tw * tw;

    float ptSize = aSize * (0.9 + 0.3 * glint + uPulse * 0.35 + uSliceGlow * 0.3) * openEase;
    gl_PointSize = clamp(ptSize * uPixelRatio * (275.0 / max(1.6, -mv.z)), 1.4, 24.0);

    vec3 highlight = mix(vec3(0.62, 0.94, 1.0), vec3(1.0, 0.86, 0.94), uPulse * 0.55);
    vColor = aColor * (0.95 + 0.35 * glint + uPulse * 0.42 + uSliceGlow * 0.35) + highlight * (uPulse * 0.28 + uSliceGlow * 0.25);
    vAlpha = clamp((0.62 + 0.32 * glint + uPulse * 0.2) * openEase, 0.0, 0.95);
  }
`;

const CORE_HEART_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.004) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d >= 0.499) discard;
    float core = exp(-d * d * 24.0);
    float edge = clamp(1.0 - d * 2.0, 0.0, 1.0);
    float halo = edge * edge;
    vec3 col = vColor * (core * 1.2 + halo * 0.55) + vec3(0.95, 0.98, 1.0) * core * 0.22;
    gl_FragColor = vec4(col, clamp((core + halo * 0.55) * vAlpha, 0.0, 0.94));
  }
`;

const PULSE_RING_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PULSE_RING_FRAG = /* glsl */ `
  uniform float uPhase;
  uniform float uMix;
  varying vec2 vUv;

  void main() {
    if (uMix <= 0.004) discard;
    float r = length(vUv);
    if (r >= 0.995) discard;
    float targetR = 0.16 + uPhase * 0.78;
    float d = (r - targetR) * 26.0;
    float ring = exp(-(d * d));
    float fade = (1.0 - uPhase) * smoothstep(0.0, 0.14, uPhase);
    float alpha = clamp(ring * fade * uMix * 0.68, 0.0, 0.75);
    if (alpha <= 0.004) discard;
    vec3 col = mix(vec3(0.42, 0.88, 1.0), vec3(1.0, 0.78, 0.88), 0.35 * (1.0 - uPhase));
    gl_FragColor = vec4(col * 1.15, alpha);
  }
`;

export class ImagingScanOverlay {
  public readonly group = new THREE.Group();

  private sliceMesh: THREE.Mesh;
  private sliceMat: THREE.ShaderMaterial;
  private heartPoints: THREE.Points;
  private heartMat: THREE.ShaderMaterial;
  private pulseRing1Mat: THREE.ShaderMaterial;
  private pulseRing2Mat: THREE.ShaderMaterial;
  private pulseRing1Mesh: THREE.Mesh;
  private pulseRing2Mesh: THREE.Mesh;
  private disposables: Array<{ dispose: () => void }> = [];

  private scanY = -2.2;

  constructor(isMobile: boolean, pixelRatio: number) {
    this.group.visible = false;

    // 1. Gliding horizontal CT/MRI axial cross-section slice disc
    const sliceGeo = new THREE.PlaneGeometry(2.0, 2.0);
    this.sliceMat = new THREE.ShaderMaterial({
      vertexShader: SLICE_DISC_VERT,
      fragmentShader: SLICE_DISC_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMix: { value: 0 },
      },
    });
    this.sliceMesh = new THREE.Mesh(sliceGeo, this.sliceMat);
    this.sliceMesh.rotation.x = -Math.PI / 2;
    this.sliceMesh.frustumCulled = false;
    this.group.add(this.sliceMesh);
    this.disposables.push(sliceGeo, this.sliceMat);

    // 2. Internal glowing Starlight Heartbeat Core nestled inside the tree trunk (y = 0.78)
    const count = isMobile ? 380 : 620;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const seeds = new Float32Array(count);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const u = Math.random() * Math.PI;
      const isInner = Math.random() < 0.42;
      const fillScale = isInner ? Math.sqrt(Math.random()) * 0.86 : 0.94 + Math.random() * 0.1;

      const hx = side * 16 * Math.pow(Math.sin(u), 3) * 0.036 * fillScale;
      const hy =
        (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) * 0.035 * fillScale;
      // Give the internal heart subtle 3D volumetric thickness
      const hz = (Math.random() - 0.5) * (isInner ? 0.34 : 0.14) * Math.sin(u);

      positions[i * 3] = hx;
      positions[i * 3 + 1] = hy;
      positions[i * 3 + 2] = hz;

      const rnd = Math.random();
      if (rnd < 0.42) {
        tmpCol.set('#7be8ff'); // Icy radiograph cyan
      } else if (rnd < 0.78) {
        tmpCol.set('#ffd0e4'); // Warm romantic heartbeat rose
      } else {
        tmpCol.set('#ffffff');
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;

      sizes[i] = isInner ? 0.075 + Math.random() * 0.08 : 0.1 + Math.random() * 0.1;
      seeds[i] = Math.random();
    }

    const heartGeo = new THREE.BufferGeometry();
    heartGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    heartGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    heartGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    heartGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

    this.heartMat = new THREE.ShaderMaterial({
      vertexShader: CORE_HEART_VERT,
      fragmentShader: CORE_HEART_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMix: { value: 0 },
        uPulse: { value: 0 },
        uSliceGlow: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
    });
    this.heartPoints = new THREE.Points(heartGeo, this.heartMat);
    this.heartPoints.position.set(0, 0.78, 0);
    this.heartPoints.frustumCulled = false;
    this.group.add(this.heartPoints);
    this.disposables.push(heartGeo, this.heartMat);

    // 3. Two concentric cardiac pulse ripples expanding softly from the tree core
    const pulseGeo = new THREE.PlaneGeometry(3.2, 3.2);
    this.pulseRing1Mat = new THREE.ShaderMaterial({
      vertexShader: PULSE_RING_VERT,
      fragmentShader: PULSE_RING_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uPhase: { value: 0 }, uMix: { value: 0 } },
    });
    this.pulseRing2Mat = new THREE.ShaderMaterial({
      vertexShader: PULSE_RING_VERT,
      fragmentShader: PULSE_RING_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uPhase: { value: 0.5 }, uMix: { value: 0 } },
    });
    this.pulseRing1Mesh = new THREE.Mesh(pulseGeo, this.pulseRing1Mat);
    this.pulseRing1Mesh.position.set(0, 0.78, 0);
    this.pulseRing2Mesh = new THREE.Mesh(pulseGeo, this.pulseRing2Mat);
    this.pulseRing2Mesh.position.set(0, 0.78, 0);
    this.group.add(this.pulseRing1Mesh, this.pulseRing2Mesh);
    this.disposables.push(pulseGeo, this.pulseRing1Mat, this.pulseRing2Mat);
  }

  public setPixelRatio(pr: number): void {
    this.heartMat.uniforms.uPixelRatio.value = pr;
  }

  public getScanY(): number {
    return this.scanY;
  }

  public update(elapsed: number, mix: number, camYaw: number): number {
    const clampedMix = THREE.MathUtils.clamp(mix, 0, 1);
    this.group.visible = clampedMix > 0.003;

    // Smooth sinusoidal vertical CT/MRI scan sweep between base (-2.25) and apex (+3.85)
    const sweepT = 0.5 - 0.5 * Math.cos(elapsed * 0.92); // 0 -> 1 -> 0 (~6.8s full up-and-down cycle)
    this.scanY = THREE.MathUtils.lerp(-2.25, 3.85, sweepT);

    if (!this.group.visible) {
      return this.scanY;
    }

    // Dynamically match conical tree silhouette radius at current axial slice height
    const normH = THREE.MathUtils.clamp((this.scanY + 2.32) / 6.18, 0, 1);
    const coneProfile = Math.pow(Math.max(0.02, 1 - normH), 0.92) * (1.0 + 0.1 * Math.pow(1 - normH, 2.5));
    const sliceRadius = coneProfile * 2.66 + 0.58;

    this.sliceMesh.position.y = this.scanY;
    this.sliceMesh.scale.set(sliceRadius, sliceRadius, 1);
    this.sliceMat.uniforms.uTime.value = elapsed;
    this.sliceMat.uniforms.uMix.value = clampedMix;

    // Calm resting physiological lub-dub sinus rhythm (~68 BPM -> 0.88s period)
    const cycle = (elapsed * 1.12) % 1.0;
    const lub = Math.exp(-Math.pow((cycle - 0.14) / 0.065, 2));
    const dub = 0.62 * Math.exp(-Math.pow((cycle - 0.32) / 0.075, 2));
    const pulse = Math.min(1.0, lub + dub);

    // Extra luminance as the axial MRI plane passes through the heart core level (y = 0.78)
    const sliceDist = (this.scanY - 0.78) * 1.65;
    const sliceGlow = Math.exp(-(sliceDist * sliceDist));

    // Keep heart core & cardiac pulse ripples billboarded smoothly toward the orbiting camera
    this.heartPoints.rotation.y = camYaw;
    this.heartMat.uniforms.uTime.value = elapsed;
    this.heartMat.uniforms.uMix.value = clampedMix;
    this.heartMat.uniforms.uPulse.value = pulse;
    this.heartMat.uniforms.uSliceGlow.value = sliceGlow;

    this.pulseRing1Mesh.rotation.y = camYaw;
    this.pulseRing2Mesh.rotation.y = camYaw;
    this.pulseRing1Mat.uniforms.uPhase.value = cycle;
    this.pulseRing1Mat.uniforms.uMix.value = clampedMix;
    this.pulseRing2Mat.uniforms.uPhase.value = (cycle + 0.5) % 1.0;
    this.pulseRing2Mat.uniforms.uMix.value = clampedMix * 0.75;

    return this.scanY;
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
