import * as THREE from 'three';

/**
 * Crystal Starfield Cosmos Centerpiece (inspired by stardust-christmas orbitLight & prisms):
 * Blossoms automatically when the Christmas tree explodes into fireworks (Act 2) and dissolves
 * cleanly back into the tree during Cosmic Vortex Re-Convergence (Act 3) — also powers manual Nebula mode!
 *
 * Components (100% procedural, zero external textures, 100% Windows ANGLE NaN-safe GLSL):
 * 1. Central sculpted luminous crystal diamond + 4-point & diagonal diffraction flare.
 * 2. 6 tilted intersecting orbital stardust light rings with traveling comet pinlights.
 * 3. ~240 tumbling micro diamond shards + 26 glowing hero faceted ice-crystal prisms drifting in 3D depth.
 */

const DIAMOND_FLARE_VERT = /* glsl */ `
  uniform float uOpen;
  uniform float uPulse;
  varying vec2 vUv;

  void main() {
    vUv = position.xy;
    float s = (2.15 + 1.15 * uPulse) * smoothstep(0.0, 0.55, uOpen);
    vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    mv.xy += position.xy * s;
    gl_Position = projectionMatrix * mv;
  }
`;

const DIAMOND_FLARE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpen;
  uniform float uPulse;
  uniform float uThemeMix;
  varying vec2 vUv;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    if (uOpen <= 0.004) discard;
    vec2 q = vUv;
    vec2 a = abs(q);
    float r = length(q);
    if (r >= 0.99) discard;

    // Elongated central luminous diamond crystal core
    float gem = 1.0 - smoothstep(0.055, 0.070, a.x * 1.65 + a.y * 0.72);
    float halo = 0.62 * exp(-5.0 * r) + 1.25 * exp(-20.0 * r);

    // Crisp cardinal + rotated 45-degree diffraction spikes
    float rays = exp(-76.0 * a.y - 3.0 * a.x) + 0.88 * exp(-112.0 * a.x - 4.2 * a.y);
    vec2 d = abs(rot2(0.785398) * q);
    rays += 0.36 * exp(-90.0 * min(d.x, d.y) - 5.8 * r);

    vec3 warmGold = vec3(1.0, 0.84, 0.56);
    vec3 roseTint = vec3(1.0, 0.76, 0.86);
    vec3 iceCyan = vec3(0.72, 0.94, 1.0);

    vec3 auraCol = mix(mix(warmGold, roseTint, 0.35), iceCyan, uThemeMix * 0.65);
    vec3 rayCol = mix(vec3(1.0, 0.93, 0.78), vec3(0.86, 0.96, 1.0), uThemeMix);

    float breathe = 0.9 + 0.1 * sin(uTime * 2.4);
    float edgeMask = 1.0 - smoothstep(0.68, 0.99, r);
    float alphaOpen = uOpen * uOpen;

    vec3 col = auraCol * halo + rayCol * rays * 0.85 + vec3(1.0, 0.96, 0.98) * gem * 1.75;
    col *= alphaOpen * (0.78 + 0.58 * uPulse) * breathe * edgeMask;

    float alpha = clamp((halo * 0.8 + rays * 0.72 + gem) * alphaOpen * edgeMask, 0.0, 0.96);
    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const ORBIT_RING_VERT = /* glsl */ `
  attribute vec4 aOrbit; // x = angle0, y = radius, z = speed, w = ringIdx (0..5)
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uOpen;
  uniform float uPulse;
  uniform float uThemeMix;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vAlpha;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    if (uOpen <= 0.004) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 1.0;
      vColor = vec3(0.0);
      vAlpha = 0.0;
      return;
    }

    float openEase = uOpen * uOpen * (3.0 - 2.0 * uOpen);
    float ringIdx = aOrbit.w;
    float angle = aOrbit.x + uTime * aOrbit.z + (1.0 - openEase) * 2.2;
    float rad = aOrbit.y * (0.18 + 0.82 * openEase) * (1.0 + uPulse * 0.08);

    // Slight natural oval eccentricity so orbital rings feel galactic and alive
    vec3 p = vec3(cos(angle) * rad, sin(angle * 2.0 + ringIdx * 1.4) * 0.08 * openEase, sin(angle) * rad * 0.92);

    // Tilt each of the 6 rings along a distinct graceful inclination plane
    float tiltX = 0.34 + ringIdx * 0.31;
    float tiltZ = -0.42 + ringIdx * 0.27;
    p.yz = rot2(tiltX) * p.yz;
    p.xy = rot2(tiltZ) * p.xy;

    // Slow celestial precession of the whole orbital system
    p.xz = rot2(uTime * 0.09) * p.xz;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    // Two bright gliding comet pinlights per ring
    float cometPhase = fract((aOrbit.x - uTime * (0.28 + ringIdx * 0.04)) / 6.2831853 + 1.0);
    float cometHead1 = exp(-cometPhase * 22.0);
    float cometPhase2 = fract(cometPhase + 0.5);
    float cometHead2 = exp(-cometPhase2 * 22.0);
    float cometBoost = max(cometHead1, cometHead2);

    float tw = clamp(sin(uTime * (1.8 + aSeed * 2.2) + aSeed * 50.0) * 0.5 + 0.5, 0.0, 1.0);
    float glint = tw * tw;

    float ptSize = aSize * (0.85 + 0.35 * glint + cometBoost * 1.15) * (0.4 + 0.6 * openEase);
    gl_PointSize = clamp(ptSize * uPixelRatio * (275.0 / max(1.8, -mv.z)), 1.2, 24.0);

    vec3 iceTint = vec3(0.76, 0.93, 1.0);
    vec3 col = mix(aColor, mix(aColor, iceTint, 0.45), uThemeMix);
    vColor = col * (0.95 + 0.35 * glint + cometBoost * 0.95) + vec3(1.0, 0.96, 0.9) * cometBoost * 0.35;
    vAlpha = clamp((0.36 + 0.32 * glint + cometBoost * 0.52) * openEase, 0.0, 0.92);
  }
`;

const ORBIT_RING_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.004) discard;
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d >= 0.499) discard;
    float core = exp(-d * d * 28.0);
    float edge = clamp(1.0 - d * 2.0, 0.0, 1.0);
    float halo = edge * edge;
    vec3 col = vColor * (core * 1.25 + halo * 0.55);
    gl_FragColor = vec4(col, clamp((core + halo * 0.52) * vAlpha, 0.0, 0.92));
  }
`;

const SHARD_VERT = /* glsl */ `
  attribute vec4 aGrain; // x = angle0, y = heightNorm, z = radialRand, w = scaleRand

  uniform float uTime;
  uniform float uOpen;
  uniform float uPulse;
  uniform float uThemeMix;

  varying vec3 vColor;
  varying float vAlpha;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  void main() {
    float spread = smoothstep(0.0, 1.0, clamp((uOpen - 0.16 * aGrain.y) * 1.25, 0.0, 1.0));
    if (spread <= 0.003) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      vColor = vec3(0.0);
      vAlpha = 0.0;
      return;
    }

    float a0 = aGrain.x * 6.2831853;
    float phase = a0 + uTime * (0.22 + 0.42 * aGrain.y) + 1.45 * spread;
    float radius = (0.75 + 4.45 * sqrt(max(0.0001, aGrain.z))) * spread * (1.0 + uPulse * 0.12);
    vec3 hub = vec3(
      radius * cos(phase),
      (0.5 - aGrain.y) * 4.2 * spread + sin(uTime * 0.7 + a0 * 2.0) * 0.14 * spread,
      radius * sin(phase)
    );

    float s2 = aGrain.w * aGrain.w;
    float shardScale = (0.028 + 0.095 * s2) * spread;
    vec3 p = position * vec3(0.42, 1.05, 0.28) * shardScale;
    vec3 n = normal;

    float roll = uTime * (0.9 + aGrain.y * 0.8) + a0;
    p.xy = rot2(roll) * p.xy;
    n.xy = rot2(roll) * n.xy;
    p.yz = rot2(phase * 0.7) * p.yz;
    n.yz = rot2(phase * 0.7) * n.yz;

    vec4 mv = modelViewMatrix * vec4(p + hub, 1.0);
    gl_Position = projectionMatrix * mv;

    vec3 nView = normalize(normalMatrix * n);
    float light = clamp(abs(dot(nView, normalize(vec3(-0.42, 0.58, 0.70)))), 0.0, 1.0);
    float l2 = light * light;
    float spec = l2 * l2 * l2;

    vec3 roseGold = mix(vec3(0.95, 0.78, 0.56), vec3(1.0, 0.86, 0.92), aGrain.y);
    vec3 iceCyan = mix(vec3(0.66, 0.92, 1.0), vec3(0.92, 0.98, 1.0), aGrain.y);
    vec3 baseCol = mix(mix(roseGold, iceCyan, step(0.48, aGrain.w)), iceCyan, uThemeMix * 0.55);

    vColor = baseCol * (0.28 + 0.58 * light + 1.05 * spec) * spread;
    vAlpha = clamp((0.35 + 0.55 * light + 0.35 * spec) * spread * spread, 0.0, 0.94);
  }
`;

const SHARD_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.005) discard;
    gl_FragColor = vec4(vColor, vAlpha);
  }
`;

interface HeroPrismRuntime {
  mesh: THREE.Mesh;
  wire: THREE.LineSegments;
  angle0: number;
  radius: number;
  baseY: number;
  orbitSpeed: number;
  spinSpeed: THREE.Vector3;
  baseScale: number;
  phase: number;
}

export class CosmosCenterpiece {
  public readonly group = new THREE.Group();

  private flareMat: THREE.ShaderMaterial;
  private coreGemMesh: THREE.Mesh;
  private coreGemMat: THREE.MeshStandardMaterial;
  private ringMat: THREE.ShaderMaterial;
  private shardMat: THREE.ShaderMaterial;

  private heroPrisms: HeroPrismRuntime[] = [];
  private heroFillMat: THREE.MeshStandardMaterial;
  private heroWireMat: THREE.LineBasicMaterial;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(isMobile: boolean, pixelRatio: number, envMap: THREE.Texture) {
    // Center of the tree & cosmic starfield
    this.group.position.set(0, 1.15, 0);
    this.group.visible = false;

    // 1. Central sculpted translucent crystal diamond gem + diffraction cross flare
    const gemGeo = new THREE.OctahedronGeometry(0.32, 0);
    gemGeo.scale(0.58, 1.28, 0.58);
    this.coreGemMat = new THREE.MeshStandardMaterial({
      color: 0xe6f6ff,
      emissive: 0x9cd8ff,
      emissiveIntensity: 0.72,
      roughness: 0.08,
      metalness: 0.35,
      envMap,
      envMapIntensity: 1.8,
      transparent: true,
      opacity: 0.9,
      flatShading: true,
    });
    this.coreGemMesh = new THREE.Mesh(gemGeo, this.coreGemMat);
    this.group.add(this.coreGemMesh);
    this.disposables.push(gemGeo, this.coreGemMat);

    const flareGeo = new THREE.PlaneGeometry(2.0, 2.0);
    this.flareMat = new THREE.ShaderMaterial({
      vertexShader: DIAMOND_FLARE_VERT,
      fragmentShader: DIAMOND_FLARE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpen: { value: 0 },
        uPulse: { value: 0 },
        uThemeMix: { value: 0 },
      },
    });
    const flareMesh = new THREE.Mesh(flareGeo, this.flareMat);
    flareMesh.frustumCulled = false;
    this.group.add(flareMesh);
    this.disposables.push(flareGeo, this.flareMat);

    // 2. 6 tilted intersecting orbital stardust light rings (orbitLight-inspired)
    const ringCount = 6;
    const ptsPerRing = isMobile ? 135 : 220;
    const totalRingPts = ringCount * ptsPerRing;
    const ringPos = new Float32Array(totalRingPts * 3);
    const ringOrbit = new Float32Array(totalRingPts * 4);
    const ringSize = new Float32Array(totalRingPts);
    const ringSeed = new Float32Array(totalRingPts);
    const ringCol = new Float32Array(totalRingPts * 3);

    const ringRadii = [2.05, 2.55, 3.15, 3.72, 4.35, 4.95];
    const ringSpeeds = [0.24, -0.19, 0.16, -0.14, 0.11, -0.09];
    const palette = [
      new THREE.Color('#ffe4ad'),
      new THREE.Color('#ffd0e2'),
      new THREE.Color('#a6ecff'),
      new THREE.Color('#ffdfb8'),
      new THREE.Color('#c2f6e8'),
      new THREE.Color('#e6d4ff'),
    ];
    const tmpCol = new THREE.Color();

    let cursor = 0;
    for (let r = 0; r < ringCount; r++) {
      for (let i = 0; i < ptsPerRing; i++) {
        const angle0 = (i / ptsPerRing) * Math.PI * 2 + (Math.random() - 0.5) * 0.04;
        const rad = ringRadii[r] + (Math.random() - 0.5) * 0.14;
        ringPos[cursor * 3] = 0;
        ringPos[cursor * 3 + 1] = 0;
        ringPos[cursor * 3 + 2] = 0;

        ringOrbit[cursor * 4] = angle0;
        ringOrbit[cursor * 4 + 1] = rad;
        ringOrbit[cursor * 4 + 2] = ringSpeeds[r];
        ringOrbit[cursor * 4 + 3] = r;

        ringSize[cursor] = 0.08 + Math.random() * 0.11;
        ringSeed[cursor] = Math.random();

        tmpCol.copy(palette[r]).lerp(new THREE.Color('#ffffff'), Math.random() * 0.35);
        ringCol[cursor * 3] = tmpCol.r;
        ringCol[cursor * 3 + 1] = tmpCol.g;
        ringCol[cursor * 3 + 2] = tmpCol.b;
        cursor++;
      }
    }

    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute('position', new THREE.BufferAttribute(ringPos, 3));
    ringGeo.setAttribute('aOrbit', new THREE.BufferAttribute(ringOrbit, 4));
    ringGeo.setAttribute('aSize', new THREE.BufferAttribute(ringSize, 1));
    ringGeo.setAttribute('aSeed', new THREE.BufferAttribute(ringSeed, 1));
    ringGeo.setAttribute('aColor', new THREE.BufferAttribute(ringCol, 3));

    this.ringMat = new THREE.ShaderMaterial({
      vertexShader: ORBIT_RING_VERT,
      fragmentShader: ORBIT_RING_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpen: { value: 0 },
        uPulse: { value: 0 },
        uThemeMix: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
    });
    const ringPoints = new THREE.Points(ringGeo, this.ringMat);
    ringPoints.frustumCulled = false;
    this.group.add(ringPoints);
    this.disposables.push(ringGeo, this.ringMat);

    // 3. Instanced tumbling diamond crystal shards (prisms-inspired)
    const shardCount = isMobile ? 150 : 250;
    const shardGeo = new THREE.OctahedronGeometry(1.0, 0);
    const grains = new Float32Array(shardCount * 4);
    for (let i = 0; i < shardCount; i++) {
      grains[i * 4] = Math.random();
      grains[i * 4 + 1] = Math.random();
      grains[i * 4 + 2] = Math.random();
      grains[i * 4 + 3] = Math.random();
    }
    shardGeo.setAttribute('aGrain', new THREE.InstancedBufferAttribute(grains, 4));

    this.shardMat = new THREE.ShaderMaterial({
      vertexShader: SHARD_VERT,
      fragmentShader: SHARD_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpen: { value: 0 },
        uPulse: { value: 0 },
        uThemeMix: { value: 0 },
      },
    });
    const shardMesh = new THREE.InstancedMesh(shardGeo, this.shardMat, shardCount);
    shardMesh.frustumCulled = false;
    this.group.add(shardMesh);
    this.disposables.push(shardGeo, this.shardMat);

    // 4. 20 Hero faceted glowing ice-cyan crystal prisms (refined jewel proportions like stardust-christmas!)
    const heroIcoGeo = new THREE.IcosahedronGeometry(0.145, 0);
    const heroEdgeGeo = new THREE.EdgesGeometry(heroIcoGeo);
    this.heroFillMat = new THREE.MeshStandardMaterial({
      color: 0xb6f2ff,
      emissive: 0x5cc8ea,
      emissiveIntensity: 0.68,
      roughness: 0.08,
      metalness: 0.3,
      envMap,
      envMapIntensity: 2.0,
      transparent: true,
      opacity: 0.0,
      flatShading: true,
    });
    this.heroWireMat = new THREE.LineBasicMaterial({
      color: 0xf0ffff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposables.push(heroIcoGeo, heroEdgeGeo, this.heroFillMat, this.heroWireMat);

    const heroCount = isMobile ? 12 : 20;
    for (let i = 0; i < heroCount; i++) {
      const mesh = new THREE.Mesh(heroIcoGeo, this.heroFillMat);
      const wire = new THREE.LineSegments(heroEdgeGeo, this.heroWireMat);
      mesh.add(wire);

      const angle0 = i * 2.39996 + (Math.random() - 0.5) * 0.45;
      const radius = 1.9 + Math.pow(Math.random(), 0.75) * 4.4;
      const baseY = (Math.random() - 0.5) * 3.8;
      const baseScale = 0.46 + Math.random() * 0.68;
      mesh.scale.setScalar(0.0001);
      this.group.add(mesh);

      this.heroPrisms.push({
        mesh,
        wire,
        angle0,
        radius,
        baseY,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.09 + Math.random() * 0.14),
        spinSpeed: new THREE.Vector3(
          0.35 + Math.random() * 0.65,
          0.4 + Math.random() * 0.7,
          0.25 + Math.random() * 0.55
        ),
        baseScale,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public setPixelRatio(pr: number): void {
    this.ringMat.uniforms.uPixelRatio.value = pr;
  }

  public update(elapsed: number, open: number, pulse: number, themeMix: number): void {
    const clampedOpen = THREE.MathUtils.clamp(open, 0, 1);
    this.group.visible = clampedOpen > 0.003;
    if (!this.group.visible) return;

    const easeOpen = clampedOpen * clampedOpen * (3 - 2 * clampedOpen);

    // Central crystal diamond core rotation & scale
    this.coreGemMesh.rotation.y = elapsed * 0.78;
    this.coreGemMesh.rotation.z = Math.sin(elapsed * 0.55) * 0.14;
    const coreScale = Math.max(0.0001, easeOpen * (1.0 + pulse * 0.35));
    this.coreGemMesh.scale.setScalar(coreScale);
    this.coreGemMat.opacity = 0.88 * easeOpen;
    this.coreGemMat.emissiveIntensity = 0.65 + pulse * 0.9;

    // Update shader uniforms
    this.flareMat.uniforms.uTime.value = elapsed;
    this.flareMat.uniforms.uOpen.value = clampedOpen;
    this.flareMat.uniforms.uPulse.value = pulse;
    this.flareMat.uniforms.uThemeMix.value = themeMix;

    this.ringMat.uniforms.uTime.value = elapsed;
    this.ringMat.uniforms.uOpen.value = clampedOpen;
    this.ringMat.uniforms.uPulse.value = pulse;
    this.ringMat.uniforms.uThemeMix.value = themeMix;

    this.shardMat.uniforms.uTime.value = elapsed;
    this.shardMat.uniforms.uOpen.value = clampedOpen;
    this.shardMat.uniforms.uPulse.value = pulse;
    this.shardMat.uniforms.uThemeMix.value = themeMix;

    // Update hero faceted cyan-white crystal prisms
    this.heroFillMat.opacity = 0.78 * easeOpen;
    this.heroWireMat.opacity = 0.85 * easeOpen;

    for (const p of this.heroPrisms) {
      const ang = p.angle0 + elapsed * p.orbitSpeed + (1 - easeOpen) * 1.8;
      const r = p.radius * (0.14 + 0.86 * easeOpen) * (1 + pulse * 0.08);
      const y = p.baseY * easeOpen + Math.sin(elapsed * 0.75 + p.phase) * 0.22 * easeOpen;
      p.mesh.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
      p.mesh.rotation.set(
        elapsed * p.spinSpeed.x + p.phase,
        elapsed * p.spinSpeed.y + p.phase * 0.7,
        elapsed * p.spinSpeed.z
      );
      p.mesh.scale.setScalar(Math.max(0.0001, p.baseScale * easeOpen));
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
