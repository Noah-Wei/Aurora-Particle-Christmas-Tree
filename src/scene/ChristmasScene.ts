import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  AURORA_SKY_FRAG,
  AURORA_SKY_VERT,
  CRYSTAL_FLAKE_FRAG,
  CRYSTAL_FLAKE_VERT,
  EFFECT_PARTICLE_FRAG,
  EFFECT_PARTICLE_VERT,
  FIREFLY_FRAG,
  FIREFLY_VERT,
  FLOOR_PARTICLE_FRAG,
  FLOOR_PARTICLE_VERT,
  LAKE_WATER_FRAG,
  LAKE_WATER_VERT,
  OUTER_RIBBON_FRAG,
  OUTER_RIBBON_VERT,
  SNOW_FRAG,
  SNOW_VERT,
  TREE_PARTICLE_FRAG,
  TREE_PARTICLE_VERT,
} from './shaders';
import {
  buildCrystalSnowflakeGeometry,
  buildFireflyGeometry,
  buildFloorParticleGeometry,
  buildOrnamentAnchors,
  buildOuterSpiralRibbonGeometry,
  buildSnowGeometry,
  buildTreeParticleGeometry,
  sampleOuterSpiralPoint,
  type OrnamentAnchor,
} from './treeGeometry';

export interface OrnamentClickEvent {
  wishIndex: number;
  isSecret: boolean;
}

export interface SceneCallbacks {
  onOrnamentClick: (evt: OrnamentClickEvent) => void;
  onTopStarClick: () => void;
  onSkyClick: () => void;
  onMorphToggleByGesture: (isNebula: boolean) => void;
}

interface EffectParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  size: number;
  age: number;
  maxAge: number;
  gravity: number;
  drag: number;
  twinkle: number;
}

interface ShootingStar {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  color: THREE.Color;
  trailTimer: number;
  gravity: number;
  drag: number;
  headSize: number;
  popAtEnd?: boolean;
}

interface OrnamentRuntime {
  group: THREE.Group;
  hitMesh?: THREE.Mesh;
  baubleMesh: THREE.Mesh;
  haloSprite: THREE.Sprite;
  ringMesh?: THREE.Mesh;
  anchor: OrnamentAnchor;
  phase: number;
  opened: boolean;
  decorative?: boolean;
}

interface StarCharmRuntime {
  sprite: THREE.Sprite;
  pos: THREE.Vector3;
  nebPos: THREE.Vector3;
  phase: number;
  baseScale: number;
}

const MAX_EFFECT_PARTICLES = 5600;

/**
 * Razor-fine 4-point cross-flare needle star texture (crisp & regal, zero blinding fog).
 */
function createNeedleStarTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const coreGrad = ctx.createRadialGradient(half, half, 0, half, half, half * 0.34);
  coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  coreGrad.addColorStop(0.2, 'rgba(244, 248, 255, 0.72)');
  coreGrad.addColorStop(0.55, 'rgba(255, 232, 200, 0.16)');
  coreGrad.addColorStop(1, 'rgba(180, 210, 255, 0)');
  ctx.fillStyle = coreGrad;
  ctx.fillRect(0, 0, size, size);

  const drawRay = (angle: number, length: number, thickness: number, alpha: number): void => {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(-length, 0, length, 0);
    grad.addColorStop(0, 'rgba(230, 242, 255, 0)');
    grad.addColorStop(0.32, `rgba(240, 245, 255, ${alpha * 0.34})`);
    grad.addColorStop(0.5, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.68, `rgba(240, 245, 255, ${alpha * 0.34})`);
    grad.addColorStop(1, 'rgba(230, 242, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.quadraticCurveTo(0, -thickness, length, 0);
    ctx.quadraticCurveTo(0, thickness, -length, 0);
    ctx.fill();
    ctx.restore();
  };

  drawRay(0, half * 0.98, 4.2, 0.95);
  drawRay(Math.PI / 2, half * 0.94, 4.0, 0.95);
  drawRay(Math.PI / 4, half * 0.36, 2.2, 0.56);
  drawRay(-Math.PI / 4, half * 0.36, 2.2, 0.56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Intricate 6-pointed lace crystalline snowflake texture for drifting romantic winter flakes.
 */
function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  ctx.save();
  ctx.translate(half, half);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(210, 236, 255, 0.8)';
  ctx.shadowBlur = 5;

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);

    // Main crystalline arm
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -half * 0.8);
    ctx.stroke();

    // Two pairs of delicate symmetrical crystal branches
    ctx.lineWidth = 1.7;
    const drawBranch = (yPos: number, len: number): void => {
      ctx.beginPath();
      ctx.moveTo(0, -yPos);
      ctx.lineTo(-len * 0.72, -yPos - len * 0.68);
      ctx.moveTo(0, -yPos);
      ctx.lineTo(len * 0.72, -yPos - len * 0.68);
      ctx.stroke();
    };
    drawBranch(half * 0.34, half * 0.24);
    drawBranch(half * 0.58, half * 0.18);

    ctx.restore();
  }

  // Delicate crystalline hex center
  const centerGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, half * 0.24);
  centerGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  centerGrad.addColorStop(0.6, 'rgba(230, 244, 255, 0.35)');
  centerGrad.addColorStop(1, 'rgba(230, 244, 255, 0)');
  ctx.fillStyle = centerGrad;
  ctx.beginPath();
  ctx.arc(0, 0, half * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Soft compact halo sprite for ornaments and subtle warm inner candlelight tree glow.
 */
function createSoftGlowTexture(warm = false): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  if (warm) {
    grad.addColorStop(0, 'rgba(255, 232, 186, 0.78)');
    grad.addColorStop(0.32, 'rgba(255, 198, 152, 0.36)');
    grad.addColorStop(0.68, 'rgba(240, 168, 192, 0.10)');
    grad.addColorStop(1, 'rgba(180, 140, 210, 0)');
  } else {
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.28, 'rgba(230, 242, 255, 0.42)');
    grad.addColorStop(0.6, 'rgba(215, 218, 255, 0.12)');
    grad.addColorStop(1, 'rgba(140, 180, 255, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural equirectangular environment map for realistic half-lit glossy glass, gold & blush baubles.
 */
function createBaubleEnvMap(): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#f2f7ff');
  grad.addColorStop(0.3, '#b8d2f4');
  grad.addColorStop(0.5, '#262b4d');
  grad.addColorStop(0.58, '#131730');
  grad.addColorStop(0.84, '#443554');
  grad.addColorStop(1.0, '#181c36');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const spot = ctx.createRadialGradient(w * 0.34, h * 0.22, 2, w * 0.34, h * 0.22, 24);
  spot.addColorStop(0, 'rgba(255, 252, 244, 0.96)');
  spot.addColorStop(0.5, 'rgba(255, 232, 200, 0.38)');
  spot.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class ChristmasScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;
  private isMobile: boolean;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;

  private clock = new THREE.Clock();
  private rafId = 0;
  private elapsed = 0;

  // Morph & ultra-silky bottom-to-top spiral rise ritual state
  private isLit = false;
  private isNebulaMode = false;
  private morphValue = 0.0;
  private morphTarget = 0.0;
  private revealDelay = 0.0;
  private revealElapsed = 0.0;
  private revealValue = 0.0;
  private prevSpiralT = 0.0;
  private revealActive = false;
  private crownBurstFired = false;
  private lightWave = 0;
  private lightWaveActive = false;
  private ambientMeteorTimer = 4.2;

  // Scene shader materials
  private treeMaterial!: THREE.ShaderMaterial;
  private floorMaterial!: THREE.ShaderMaterial;
  private lakeMaterial!: THREE.ShaderMaterial;
  private snowMaterial!: THREE.ShaderMaterial;
  private crystalFlakeMaterial!: THREE.ShaderMaterial;
  private fireflyMaterial!: THREE.ShaderMaterial;
  private skyMaterial!: THREE.ShaderMaterial;

  // Twin floating outer spiral light filaments
  private primaryRibbonGeo!: THREE.TubeGeometry;
  private primaryRibbonMat!: THREE.ShaderMaterial;
  private primaryRibbonTotalIndices = 0;
  private secondaryRibbonGeo!: THREE.TubeGeometry;
  private secondaryRibbonMat!: THREE.ShaderMaterial;
  private secondaryRibbonTotalIndices = 0;

  // Warm inner candlelight tree glow sprites
  private innerGlowSprites: Array<{ sprite: THREE.Sprite; baseOpacity: number; baseScale: number }> = [];
  private starCharms: StarCharmRuntime[] = [];
  private treeGroup = new THREE.Group();

  // Crisp 4-point cross-flare star topper + gliding reveal comet
  private topStarGroup = new THREE.Group();
  private topStarHitMesh!: THREE.Mesh;
  private topStarCore!: THREE.Mesh;
  private topStarCrossSprite!: THREE.Sprite;
  private revealCometSprite!: THREE.Sprite;
  private needleStarTex: THREE.CanvasTexture;
  private snowflakeTex: THREE.CanvasTexture;
  private softGlowTex: THREE.CanvasTexture;
  private warmGlowTex: THREE.CanvasTexture;
  private baubleEnvMap: THREE.CanvasTexture;

  // Glossy spherical baubles
  private ornamentGroup = new THREE.Group();
  private ornaments: OrnamentRuntime[] = [];

  // Interactive fireworks & shooting stars
  private effectParticles: EffectParticle[] = [];
  private effectCursor = 0;
  private effectGeo!: THREE.BufferGeometry;
  private effectPositions!: Float32Array;
  private effectColors!: Float32Array;
  private effectSizes!: Float32Array;
  private effectAlphas!: Float32Array;
  private effectMat!: THREE.ShaderMaterial;
  private shootingStars: ShootingStar[] = [];

  // Raycasting & pointer gesture tracking
  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private downPos = { x: 0, y: 0, time: 0 };
  private lastTapTime = 0;
  private lastTapPos = { x: 0, y: 0 };
  private isDragging = false;
  private userIdleTimer = 0;

  private tmpVec = new THREE.Vector3();
  private tmpColor = new THREE.Color();

  constructor(container: HTMLElement, hasSecret: boolean, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isMobile = window.innerWidth <= 768 || /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

    this.needleStarTex = createNeedleStarTexture();
    this.snowflakeTex = createSnowflakeTexture();
    this.softGlowTex = createSoftGlowTexture(false);
    this.warmGlowTex = createSoftGlowTexture(true);
    this.baubleEnvMap = createBaubleEnvMap();

    // 1. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isMobile,
      alpha: false,
      powerPreference: 'high-performance',
    });
    const maxDpr = this.isMobile ? 1.75 : 2.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#070d20');

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(aspect < 0.78 ? 50 : 45, aspect, 0.1, 120);
    this.applyResponsiveCamera(true);

    // Romantic dual warm-candle + cool-moonlight lighting for glossy baubles
    this.scene.add(new THREE.AmbientLight(0xd8e6ff, 0.95));
    const keyLight = new THREE.PointLight(0xffebd0, 2.7, 24);
    keyLight.position.set(4.2, 5.2, 5.8);
    this.scene.add(keyLight);
    const blushRim = new THREE.PointLight(0xf6bfd4, 1.8, 22);
    blushRim.position.set(-4.8, 3.2, -3.6);
    this.scene.add(blushRim);

    // 3. OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 6.0;
    this.controls.maxDistance = 19.0;
    this.controls.minPolarAngle = 0.34;
    this.controls.maxPolarAngle = Math.PI * 0.59;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.24;
    this.controls.target.set(0, 0.72, 0);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.isDragging = true;
      this.controls.autoRotate = false;
      this.userIdleTimer = 0;
    });
    this.controls.addEventListener('end', () => {
      this.isDragging = false;
      this.userIdleTimer = 0;
    });

    // 4. Dreamy crisp UnrealBloomPass
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      this.isMobile ? 0.32 : 0.38,
      0.42,
      0.44
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // 5. Build romantic winter layers
    this.buildAuroraNightSky();
    this.buildTreeAndParticles();
    this.buildInnerWarmGlow();
    this.buildTwinOuterSpiralRibbons();
    this.buildTopStar();
    this.buildOrnaments(hasSecret);
    this.buildStarCharms();
    this.buildEffectParticleSystem();

    this.scene.add(this.treeGroup);

    // 6. Bind DOM listeners & start loop
    this.bindEvents();
    this.animate();
  }

  private applyResponsiveCamera(initial = false): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);

    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.78 ? 50 : 45;
    this.camera.updateProjectionMatrix();

    if (initial) {
      const dist = aspect < 0.62 ? 13.8 : aspect < 0.85 ? 12.2 : 10.6;
      this.camera.position.set(0, 1.4, dist);
    }
  }

  private buildAuroraNightSky(): void {
    const skyGeo = new THREE.SphereGeometry(54, 32, 24);
    this.skyMaterial = new THREE.ShaderMaterial({
      vertexShader: AURORA_SKY_VERT,
      fragmentShader: AURORA_SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
      },
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMaterial));

    const starCount = this.isMobile ? 340 : 560;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const starSize = new Float32Array(starCount);
    const starAlpha = new Float32Array(starCount);

    for (let i = 0; i < starCount; i++) {
      const r = 24 + Math.random() * 22;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = Math.max(-1.5, r * Math.cos(phi));
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = Math.random();
      if (tint < 0.22) {
        this.tmpColor.set('#ffd9e6');
      } else if (tint < 0.5) {
        this.tmpColor.set('#d8ecff');
      } else if (tint < 0.82) {
        this.tmpColor.set('#ffffff');
      } else {
        this.tmpColor.set('#ffefd1');
      }
      starCol[i * 3] = this.tmpColor.r;
      starCol[i * 3 + 1] = this.tmpColor.g;
      starCol[i * 3 + 2] = this.tmpColor.b;
      starSize[i] = 0.16 + Math.random() * 0.28;
      starAlpha[i] = 0.28 + Math.random() * 0.52;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
    starGeo.setAttribute('aAlpha', new THREE.BufferAttribute(starAlpha, 1));

    const starMat = new THREE.ShaderMaterial({
      vertexShader: EFFECT_PARTICLE_VERT,
      fragmentShader: EFFECT_PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: this.renderer.getPixelRatio() },
      },
    });
    this.scene.add(new THREE.Points(starGeo, starMat));
  }

  private buildTreeAndParticles(): void {
    const pixelRatio = this.renderer.getPixelRatio();

    // 1. Romantic frosted silver-blue pine foliage + golden garlands + warm bokeh fairy-light orbs
    const treeGeo = buildTreeParticleGeometry({ isMobile: this.isMobile });
    this.treeMaterial = new THREE.ShaderMaterial({
      vertexShader: TREE_PARTICLE_VERT,
      fragmentShader: TREE_PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: this.morphValue },
        uReveal: { value: this.revealValue },
        uPixelRatio: { value: pixelRatio },
        uLightWave: { value: 0 },
      },
    });
    this.treeGroup.add(new THREE.Points(treeGeo, this.treeMaterial));

    // 2. Romantic twilight & warm candlelit reflection pool beneath the tree
    const lakeGeo = new THREE.CircleGeometry(14.5, 48);
    this.lakeMaterial = new THREE.ShaderMaterial({
      vertexShader: LAKE_WATER_VERT,
      fragmentShader: LAKE_WATER_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: this.morphValue },
      },
    });
    const lakeMesh = new THREE.Mesh(lakeGeo, this.lakeMaterial);
    lakeMesh.rotation.x = -Math.PI / 2;
    lakeMesh.position.y = -2.48;
    this.scene.add(lakeMesh);

    // 3. Shimmering frost & warm champagne snow-pool particles
    const floorGeo = buildFloorParticleGeometry({ isMobile: this.isMobile });
    this.floorMaterial = new THREE.ShaderMaterial({
      vertexShader: FLOOR_PARTICLE_VERT,
      fragmentShader: FLOOR_PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: this.morphValue },
        uReveal: { value: this.revealValue },
        uPixelRatio: { value: pixelRatio },
      },
    });
    this.treeGroup.add(new THREE.Points(floorGeo, this.floorMaterial));

    // 4. Soft bokeh & fine winter snow
    const snowGeo = buildSnowGeometry({ isMobile: this.isMobile });
    this.snowMaterial = new THREE.ShaderMaterial({
      vertexShader: SNOW_VERT,
      fragmentShader: SNOW_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
    });
    this.scene.add(new THREE.Points(snowGeo, this.snowMaterial));

    // 5. Slowly tumbling intricate 6-pointed lace crystalline snowflakes
    const crystalFlakeGeo = buildCrystalSnowflakeGeometry({ isMobile: this.isMobile });
    this.crystalFlakeMaterial = new THREE.ShaderMaterial({
      vertexShader: CRYSTAL_FLAKE_VERT,
      fragmentShader: CRYSTAL_FLAKE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uFlakeTex: { value: this.snowflakeTex },
      },
    });
    this.scene.add(new THREE.Points(crystalFlakeGeo, this.crystalFlakeMaterial));

    // 6. Floating warm-gold & rose-pearl romantic winter fireflies rising lazily around the tree
    const fireflyGeo = buildFireflyGeometry({ isMobile: this.isMobile });
    this.fireflyMaterial = new THREE.ShaderMaterial({
      vertexShader: FIREFLY_VERT,
      fragmentShader: FIREFLY_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: this.revealValue },
        uPixelRatio: { value: pixelRatio },
      },
    });
    this.scene.add(new THREE.Points(fireflyGeo, this.fireflyMaterial));
  }

  /**
   * Subtle warm candlelit volumetric heart glowing gently from inside the snow-covered boughs
   * (adds cozy winter romance and 3D depth without any harsh hotspot).
   */
  private buildInnerWarmGlow(): void {
    const layers = [
      { y: -1.05, scale: 4.1, opacity: 0.17, color: 0xffd7a8 },
      { y: 0.45, scale: 3.1, opacity: 0.15, color: 0xffcce0 },
      { y: 1.85, scale: 2.0, opacity: 0.12, color: 0xffe4b8 },
    ];
    for (const cfg of layers) {
      const mat = new THREE.SpriteMaterial({
        map: this.warmGlowTex,
        color: cfg.color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(0, cfg.y, 0);
      sprite.scale.set(cfg.scale, cfg.scale, 1);
      this.treeGroup.add(sprite);
      this.innerGlowSprites.push({ sprite, baseOpacity: cfg.opacity, baseScale: cfg.scale });
    }
  }

  /**
   * Build twin harmonized floating outer luminous spiral threads:
   * - Primary silver-white light filament
   * - Secondary gossamer champagne-blush romantic companion thread
   */
  private buildTwinOuterSpiralRibbons(): void {
    this.primaryRibbonGeo = buildOuterSpiralRibbonGeometry(this.isMobile, 0, 0, 0.0125);
    this.primaryRibbonTotalIndices = this.primaryRibbonGeo.index ? this.primaryRibbonGeo.index.count : 0;
    this.primaryRibbonGeo.setDrawRange(0, 0);

    this.primaryRibbonMat = new THREE.ShaderMaterial({
      vertexShader: OUTER_RIBBON_VERT,
      fragmentShader: OUTER_RIBBON_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.9 },
        uColorA: { value: new THREE.Color('#d2e8ff') },
        uColorB: { value: new THREE.Color('#ffffff') },
      },
    });
    this.treeGroup.add(new THREE.Mesh(this.primaryRibbonGeo, this.primaryRibbonMat));

    this.secondaryRibbonGeo = buildOuterSpiralRibbonGeometry(this.isMobile, Math.PI, -0.18, 0.0085);
    this.secondaryRibbonTotalIndices = this.secondaryRibbonGeo.index ? this.secondaryRibbonGeo.index.count : 0;
    this.secondaryRibbonGeo.setDrawRange(0, 0);

    this.secondaryRibbonMat = new THREE.ShaderMaterial({
      vertexShader: OUTER_RIBBON_VERT,
      fragmentShader: OUTER_RIBBON_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.65 },
        uColorA: { value: new THREE.Color('#ffdeb2') },
        uColorB: { value: new THREE.Color('#ffd0e2') },
      },
    });
    this.treeGroup.add(new THREE.Mesh(this.secondaryRibbonGeo, this.secondaryRibbonMat));
  }

  /**
   * Crisp slender 4-point cross-flare needle star topper (regal, refined, non-glaring).
   */
  private buildTopStar(): void {
    this.topStarGroup.position.set(0, 3.98, 0);

    const coreGeo = new THREE.OctahedronGeometry(0.085, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xffeacc,
      emissiveIntensity: 0.82,
      roughness: 0.15,
      metalness: 0.4,
    });
    this.topStarCore = new THREE.Mesh(coreGeo, coreMat);
    this.topStarGroup.add(this.topStarCore);

    const flareMat = new THREE.SpriteMaterial({
      map: this.needleStarTex,
      color: 0xfffaf2,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.topStarCrossSprite = new THREE.Sprite(flareMat);
    this.topStarCrossSprite.scale.set(2.35, 2.35, 1);
    this.topStarGroup.add(this.topStarCrossSprite);

    const hitGeo = new THREE.SphereGeometry(0.62, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.topStarHitMesh = new THREE.Mesh(hitGeo, hitMat);
    this.topStarHitMesh.userData = { kind: 'topStar' };
    this.topStarGroup.add(this.topStarHitMesh);

    this.treeGroup.add(this.topStarGroup);

    const cometMat = new THREE.SpriteMaterial({
      map: this.needleStarTex,
      color: 0xfff7ec,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.revealCometSprite = new THREE.Sprite(cometMat);
    this.revealCometSprite.scale.set(0.84, 0.84, 1);
    this.revealCometSprite.visible = false;
    this.treeGroup.add(this.revealCometSprite);
  }

  /**
   * Build 14 delicate twinkling miniature 4-point starlight charms nestled on the pine bough tips.
   */
  private buildStarCharms(): void {
    const count = 14;
    for (let i = 0; i < count; i++) {
      const t = 0.12 + (i / (count - 1)) * 0.72;
      const angle = i * 2.39996 + 1.1;
      const coneProfile = Math.pow(1 - t, 0.95) * (1.0 + 0.12 * Math.pow(1 - t, 3.0));
      const r = coneProfile * 2.86 * 0.96 + 0.15;
      const y = -2.35 + t * 6.25;
      const pos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
      const nebPos = new THREE.Vector3(
        Math.cos(angle + 0.8) * (3.6 + (i % 3) * 1.1),
        -1.0 + (i / count) * 4.4,
        Math.sin(angle + 0.8) * (3.6 + (i % 3) * 1.1)
      );

      const mat = new THREE.SpriteMaterial({
        map: this.needleStarTex,
        color: i % 3 === 0 ? 0xffebc2 : i % 3 === 1 ? 0xffd8e8 : 0xe4f3ff,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(pos);
      const baseScale = 0.34 + (i % 3) * 0.08;
      sprite.scale.setScalar(0.0001);
      this.treeGroup.add(sprite);
      this.starCharms.push({ sprite, pos, nebPos, phase: i * 1.37, baseScale });
    }
  }

  /**
   * Build romantic trio of glossy spherical Christmas baubles: Champagne Gold, Frosted Glass Blue & Blush Rose-Pearl.
   */
  public buildOrnaments(hasSecret: boolean): void {
    while (this.ornamentGroup.children.length > 0) {
      const child = this.ornamentGroup.children.pop()!;
      this.ornamentGroup.remove(child);
    }
    this.ornaments = [];

    const anchors = buildOrnamentAnchors(hasSecret);
    const sphereGeo = new THREE.SphereGeometry(0.118, 22, 22);
    const miniSphereGeo = new THREE.SphereGeometry(0.088, 18, 18);
    const capGeo = new THREE.CylinderGeometry(0.028, 0.034, 0.032, 10);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xf0e4d0,
      metalness: 0.82,
      roughness: 0.2,
      envMap: this.baubleEnvMap,
    });
    const hitGeo = new THREE.SphereGeometry(0.4, 10, 10);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    const createBaubleEntry = (anchor: OrnamentAnchor, idx: number, decorative: boolean): void => {
      const group = new THREE.Group();
      group.position.copy(anchor.position);

      const isSecret = Boolean(anchor.isSecret);
      const isGold = anchor.variant === 'gold';
      const isRose = anchor.variant === 'rose';

      const colorHex = isSecret
        ? 0xffcadb
        : isGold
          ? 0xf4d68e
          : isRose
            ? 0xf7c2d4
            : 0xc0defa;
      const emissiveHex = isSecret
        ? 0xd67c9b
        : isGold
          ? 0x997334
          : isRose
            ? 0xa8647f
            : 0x426ba0;

      const mat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: emissiveHex,
        emissiveIntensity: isSecret ? 0.44 : decorative ? 0.2 : 0.28,
        roughness: isGold ? 0.16 : 0.13,
        metalness: isGold ? 0.78 : isRose ? 0.64 : 0.56,
        envMap: this.baubleEnvMap,
        envMapIntensity: 1.35,
        transparent: !isGold,
        opacity: isGold ? 1.0 : 0.9,
      });

      const baubleMesh = new THREE.Mesh(decorative ? miniSphereGeo : sphereGeo, mat);
      if (isSecret) {
        baubleMesh.scale.setScalar(1.16);
      }
      group.add(baubleMesh);

      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = decorative ? 0.092 : isSecret ? 0.14 : 0.122;
      group.add(cap);

      const haloMat = new THREE.SpriteMaterial({
        map: this.softGlowTex,
        color: anchor.color,
        transparent: true,
        opacity: isSecret ? 0.52 : decorative ? 0.2 : 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloSprite = new THREE.Sprite(haloMat);
      haloSprite.scale.setScalar(isSecret ? 0.54 : decorative ? 0.26 : 0.36);
      group.add(haloSprite);

      let ringMesh: THREE.Mesh | undefined;
      if (isSecret) {
        const ringGeo = new THREE.TorusGeometry(0.185, 0.007, 8, 32);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xffe0ec,
          transparent: true,
          opacity: 0.85,
        });
        ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI * 0.35;
        group.add(ringMesh);
      }

      let hitMesh: THREE.Mesh | undefined;
      if (!decorative) {
        hitMesh = new THREE.Mesh(hitGeo, hitMat);
        hitMesh.userData = {
          kind: 'ornament',
          wishIndex: anchor.wishIndex,
          isSecret,
          runtimeIndex: this.ornaments.length,
        };
        group.add(hitMesh);
      }

      this.ornamentGroup.add(group);
      this.ornaments.push({
        group,
        hitMesh,
        baubleMesh,
        haloSprite,
        ringMesh,
        anchor,
        phase: idx * 1.13 + Math.random() * 0.6,
        opened: false,
        decorative,
      });
    };

    anchors.forEach((anchor, idx) => createBaubleEntry(anchor, idx, false));

    // Add 12 delicate glossy champagne-gold, glass-blue & blush-rose accent mini-baubles
    const decoVariants: Array<'gold' | 'ice' | 'rose'> = ['rose', 'gold', 'ice'];
    const decoColorMap = { gold: 0xf4d48c, ice: 0xb6daf8, rose: 0xf6bfd2 };
    const decoCount = 12;
    for (let i = 0; i < decoCount; i++) {
      const t = 0.09 + (i / (decoCount - 1)) * 0.64;
      const angle = i * 2.39996 + 1.85;
      const coneProfile = Math.pow(1 - t, 0.95) * (1.0 + 0.12 * Math.pow(1 - t, 3.0));
      const radius = coneProfile * 2.86 * 0.9 + 0.12;
      const y = -2.35 + t * 6.25;
      const variant = decoVariants[i % decoVariants.length];
      const decoAnchor: OrnamentAnchor = {
        position: new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius),
        nebulaPosition: new THREE.Vector3(
          Math.cos(angle + 1.1) * (3.8 + (i % 3) * 0.9),
          -1.4 + (i / decoCount) * 4.2,
          Math.sin(angle + 1.1) * (3.8 + (i % 3) * 0.9)
        ),
        color: decoColorMap[variant],
        variant,
        wishIndex: -1,
      };
      createBaubleEntry(decoAnchor, i + 20, true);
    }

    if (!this.ornamentGroup.parent) {
      this.treeGroup.add(this.ornamentGroup);
    }
  }

  private buildEffectParticleSystem(): void {
    this.effectPositions = new Float32Array(MAX_EFFECT_PARTICLES * 3);
    this.effectColors = new Float32Array(MAX_EFFECT_PARTICLES * 3);
    this.effectSizes = new Float32Array(MAX_EFFECT_PARTICLES);
    this.effectAlphas = new Float32Array(MAX_EFFECT_PARTICLES);

    for (let i = 0; i < MAX_EFFECT_PARTICLES; i++) {
      this.effectParticles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        color: new THREE.Color('#eef7ff'),
        size: 0.16,
        age: 0,
        maxAge: 1,
        gravity: 0,
        drag: 0.98,
        twinkle: 0,
      });
    }

    this.effectGeo = new THREE.BufferGeometry();
    this.effectGeo.setAttribute('position', new THREE.BufferAttribute(this.effectPositions, 3));
    this.effectGeo.setAttribute('aColor', new THREE.BufferAttribute(this.effectColors, 3));
    this.effectGeo.setAttribute('aSize', new THREE.BufferAttribute(this.effectSizes, 1));
    this.effectGeo.setAttribute('aAlpha', new THREE.BufferAttribute(this.effectAlphas, 1));

    this.effectMat = new THREE.ShaderMaterial({
      vertexShader: EFFECT_PARTICLE_VERT,
      fragmentShader: EFFECT_PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uPixelRatio: { value: this.renderer.getPixelRatio() },
      },
    });
    const points = new THREE.Points(this.effectGeo, this.effectMat);
    points.frustumCulled = false;
    this.scene.add(points);
  }

  private spawnEffectParticle(
    pos: THREE.Vector3,
    vel: THREE.Vector3,
    colorHex: number | string,
    size: number,
    maxAge: number,
    gravity = -0.8,
    drag = 0.97,
    twinkle = 1
  ): void {
    const p = this.effectParticles[this.effectCursor];
    this.effectCursor = (this.effectCursor + 1) % MAX_EFFECT_PARTICLES;

    p.active = true;
    p.pos.copy(pos);
    p.vel.copy(vel);
    p.color.set(colorHex);
    p.size = size;
    p.age = 0;
    p.maxAge = maxAge;
    p.gravity = gravity;
    p.drag = drag;
    p.twinkle = twinkle;
  }

  /**
   * Launch grand wide-sweeping silver-white, champagne-gold & blush-rose meteor fireworks across the winter sky!
   */
  public spawnStarFirework(origin?: THREE.Vector3): void {
    const center = origin ? origin.clone() : new THREE.Vector3(0, 3.98, 0).applyMatrix4(this.treeGroup.matrixWorld);
    const cometPalette = ['#ffffff', '#ffebc2', '#ffd1e3', '#d8eeff', '#ffe29c', '#f8d2e2'];

    const cometCount = this.isMobile ? 24 : 36;
    for (let i = 0; i < cometCount; i++) {
      const azimuth = (i / cometCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const tier = i % 3;
      const elevation =
        tier === 0 ? 0.56 + Math.random() * 0.44 : tier === 1 ? 0.2 + Math.random() * 0.34 : -0.05 + Math.random() * 0.26;
      const speed = (tier === 0 ? 9.0 : tier === 1 ? 8.2 : 7.6) + Math.random() * 3.4;

      const horizontal = Math.cos(elevation) * speed;
      const vel = new THREE.Vector3(
        Math.cos(azimuth) * horizontal,
        Math.sin(elevation) * speed + 1.85,
        Math.sin(azimuth) * horizontal
      );

      this.shootingStars.push({
        pos: center.clone(),
        vel,
        age: 0,
        maxAge: 1.35 + Math.random() * 0.65,
        color: new THREE.Color(cometPalette[i % cometPalette.length]),
        trailTimer: 0,
        gravity: -2.55,
        drag: 0.988,
        headSize: 0.38 + Math.random() * 0.14,
        popAtEnd: i % 2 === 0,
      });
    }

    const coreCount = this.isMobile ? 95 : 140;
    for (let i = 0; i < coreCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const speed = 2.6 + Math.random() * 4.4;
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 0.95,
        Math.sin(phi) * Math.sin(theta) * speed
      );
      this.spawnEffectParticle(
        center,
        vel,
        cometPalette[i % cometPalette.length],
        0.18 + Math.random() * 0.18,
        1.15 + Math.random() * 0.75,
        -1.25,
        0.962,
        1.3
      );
    }

    const ringCount = 56;
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2;
      const vel = new THREE.Vector3(Math.cos(a) * 5.8, 0.55, Math.sin(a) * 5.8);
      this.spawnEffectParticle(center, vel, i % 2 === 0 ? '#ffeec8' : '#ffd2e4', 0.24, 1.05, -0.32, 0.945, 0.9);
    }

    this.lightWave = 0.01;
    this.lightWaveActive = true;
  }

  private spawnOrnamentBurst(worldPos: THREE.Vector3, colorHex: number): void {
    const count = 34;
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 0.55 + Math.random() * 1.45;
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 0.24,
        Math.sin(phi) * Math.sin(theta) * speed
      );
      this.spawnEffectParticle(
        worldPos,
        vel,
        i % 3 === 0 ? 0xffffff : colorHex,
        0.11 + Math.random() * 0.11,
        0.7 + Math.random() * 0.45,
        -0.45,
        0.95,
        1.0
      );
    }
  }

  private spawnSkyShootingStar(worldPoint: THREE.Vector3): void {
    const rippleCount = 24;
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);

    for (let i = 0; i < rippleCount; i++) {
      const angle = (i / rippleCount) * Math.PI * 2;
      const speed = 0.95 + Math.random() * 0.75;
      const vel = new THREE.Vector3()
        .addScaledVector(camRight, Math.cos(angle) * speed)
        .addScaledVector(camUp, Math.sin(angle) * speed);
      this.spawnEffectParticle(
        worldPoint,
        vel,
        i % 2 === 0 ? '#ffeec8' : '#ffd2e4',
        0.12 + Math.random() * 0.1,
        0.65 + Math.random() * 0.35,
        0,
        0.93,
        1.1
      );
    }

    const dirSign = Math.random() < 0.5 ? 1 : -1;
    const start = worldPoint
      .clone()
      .addScaledVector(camRight, -dirSign * 2.2)
      .addScaledVector(camUp, 1.8);
    const vel = new THREE.Vector3()
      .addScaledVector(camRight, dirSign * (8.2 + Math.random() * 2.8))
      .addScaledVector(camUp, -(3.2 + Math.random() * 1.6));

    this.shootingStars.push({
      pos: start,
      vel,
      age: 0,
      maxAge: 0.92 + Math.random() * 0.32,
      color: new THREE.Color(Math.random() < 0.5 ? '#ffedc4' : '#ffd4e6'),
      trailTimer: 0,
      gravity: 0,
      drag: 1.0,
      headSize: 0.32,
    });
  }

  /**
   * Spawn a delicate spontaneous distant romantic shooting star gliding across the upper winter sky.
   */
  private spawnAmbientShootingStar(): void {
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const camFwd = new THREE.Vector3();
    this.camera.getWorldDirection(camFwd);

    const dirSign = Math.random() < 0.5 ? 1 : -1;
    const origin = new THREE.Vector3(0, 1.2, 0)
      .addScaledVector(camFwd, 9.5)
      .addScaledVector(camRight, -dirSign * (5.2 + Math.random() * 3.8))
      .addScaledVector(camUp, 3.8 + Math.random() * 2.6);

    const vel = new THREE.Vector3()
      .addScaledVector(camRight, dirSign * (9.5 + Math.random() * 3.2))
      .addScaledVector(camUp, -(2.4 + Math.random() * 1.4));

    this.shootingStars.push({
      pos: origin,
      vel,
      age: 0,
      maxAge: 0.95 + Math.random() * 0.4,
      color: new THREE.Color(Math.random() < 0.5 ? '#ffefc8' : '#e6f2ff'),
      trailTimer: 0,
      gravity: 0,
      drag: 1.0,
      headSize: 0.26,
    });
  }

  public lightUpTree(): void {
    this.isLit = true;
    this.isNebulaMode = false;
    this.morphValue = 0.0;
    this.morphTarget = 0.0;
    this.revealDelay = 0.16;
    this.revealElapsed = 0.0;
    this.revealValue = 0.0;
    this.prevSpiralT = 0.0;
    this.revealActive = true;
    this.crownBurstFired = false;
    this.primaryRibbonGeo.setDrawRange(0, 0);
    this.secondaryRibbonGeo.setDrawRange(0, 0);
  }

  public setNebulaMode(nebula: boolean): void {
    if (this.revealActive || this.revealValue < 1.0) {
      this.revealValue = 1.0;
      this.revealActive = false;
      this.crownBurstFired = true;
      this.revealCometSprite.visible = false;
      this.primaryRibbonGeo.setDrawRange(0, this.primaryRibbonTotalIndices);
      this.secondaryRibbonGeo.setDrawRange(0, this.secondaryRibbonTotalIndices);
    }
    this.isNebulaMode = nebula;
    this.morphTarget = nebula ? 1.0 : 0.0;
    if (!nebula) {
      this.lightWave = 0.01;
      this.lightWaveActive = true;
    }
  }

  public toggleNebulaMode(): boolean {
    const next = !this.isNebulaMode;
    this.setNebulaMode(next);
    return next;
  }

  public getIsNebulaMode(): boolean {
    return this.isNebulaMode;
  }

  public captureFrameDataUrl(): string {
    this.composer.render();
    return this.renderer.domElement.toDataURL('image/png');
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointermove', this.handlePointerMove);
  }

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const maxDpr = this.isMobile ? 1.75 : 2.0;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
    this.applyResponsiveCamera(false);

    this.treeMaterial.uniforms.uPixelRatio.value = dpr;
    this.floorMaterial.uniforms.uPixelRatio.value = dpr;
    this.snowMaterial.uniforms.uPixelRatio.value = dpr;
    this.crystalFlakeMaterial.uniforms.uPixelRatio.value = dpr;
    this.fireflyMaterial.uniforms.uPixelRatio.value = dpr;
    this.effectMat.uniforms.uPixelRatio.value = dpr;
  };

  private updatePointerNDC(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private getInteractiveMeshes(): THREE.Object3D[] {
    const targets: THREE.Object3D[] = [this.topStarHitMesh];
    for (const o of this.ornaments) {
      if (o.hitMesh) targets.push(o.hitMesh);
    }
    return targets;
  }

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.isMobile || !this.isLit) return;
    this.updatePointerNDC(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.getInteractiveMeshes(), false);
    this.renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (!e.isPrimary) return;
    this.downPos = { x: e.clientX, y: e.clientY, time: performance.now() };
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (!e.isPrimary || !this.isLit) return;
    const dx = e.clientX - this.downPos.x;
    const dy = e.clientY - this.downPos.y;
    const dist = Math.hypot(dx, dy);
    const duration = performance.now() - this.downPos.time;

    if (dist > 11 || duration > 340) return;

    this.isDragging = false;
    this.controls.autoRotate = true;
    this.userIdleTimer = 0;

    this.updatePointerNDC(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.getInteractiveMeshes(), false);

    if (hits.length > 0) {
      const hitObj = hits[0].object;
      const kind = hitObj.userData.kind as string | undefined;

      if (kind === 'topStar') {
        const starWorld = new THREE.Vector3();
        this.topStarGroup.getWorldPosition(starWorld);
        this.spawnStarFirework(starWorld);
        this.callbacks.onTopStarClick();
        return;
      }

      if (kind === 'ornament') {
        const idx = hitObj.userData.runtimeIndex as number;
        const runtime = this.ornaments[idx];
        if (runtime) {
          runtime.opened = true;
          const worldPos = new THREE.Vector3();
          runtime.group.getWorldPosition(worldPos);
          this.spawnOrnamentBurst(worldPos, runtime.anchor.color);
        }
        this.callbacks.onOrnamentClick({
          wishIndex: hitObj.userData.wishIndex as number,
          isSecret: Boolean(hitObj.userData.isSecret),
        });
        return;
      }
    }

    const now = performance.now();
    const dtTap = now - this.lastTapTime;
    const tapDist = Math.hypot(e.clientX - this.lastTapPos.x, e.clientY - this.lastTapPos.y);
    if (dtTap < 310 && tapDist < 38) {
      this.lastTapTime = 0;
      const nextMode = this.toggleNebulaMode();
      this.callbacks.onMorphToggleByGesture(nextMode);
      return;
    }
    this.lastTapTime = now;
    this.lastTapPos = { x: e.clientX, y: e.clientY };

    const viewDir = new THREE.Vector3();
    this.camera.getWorldDirection(viewDir);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
      viewDir.clone().negate(),
      new THREE.Vector3(0, 0.8, 0).addScaledVector(viewDir, 3.2)
    );
    const intersectPt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(plane, intersectPt)) {
      this.spawnSkyShootingStar(intersectPt);
      this.callbacks.onSkyClick();
    }
  };

  private updateEffects(dt: number): void {
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        if (s.popAtEnd) {
          for (let k = 0; k < 20; k++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const spd = 1.2 + Math.random() * 2.4;
            this.spawnEffectParticle(
              s.pos,
              new THREE.Vector3(
                Math.sin(phi) * Math.cos(theta) * spd,
                Math.cos(phi) * spd,
                Math.sin(phi) * Math.sin(theta) * spd
              ),
              k % 2 === 0 ? '#ffffff' : s.color.getHex(),
              0.18 + Math.random() * 0.13,
              0.72 + Math.random() * 0.42,
              -0.85,
              0.945,
              1.4
            );
          }
        }
        this.shootingStars.splice(i, 1);
        continue;
      }

      if (s.drag < 1.0) {
        s.vel.multiplyScalar(Math.pow(s.drag, dt * 60));
      }
      s.vel.y += s.gravity * dt;
      s.pos.addScaledVector(s.vel, dt);

      s.trailTimer += dt;
      const lifeRatio = 1 - s.age / s.maxAge;
      const emitStep = s.gravity !== 0 ? 0.011 : 0.01;
      while (s.trailTimer >= emitStep) {
        s.trailTimer -= emitStep;
        const jitterVel = new THREE.Vector3(
          (Math.random() - 0.5) * 0.26,
          (Math.random() - 0.5) * 0.26,
          (Math.random() - 0.5) * 0.26
        );
        this.spawnEffectParticle(
          s.pos,
          jitterVel,
          s.color.getHex(),
          s.headSize * (0.48 + 0.65 * lifeRatio),
          0.52 + Math.random() * 0.34,
          -0.18,
          0.955,
          0.9
        );
      }
    }

    let dirty = false;
    for (let i = 0; i < MAX_EFFECT_PARTICLES; i++) {
      const p = this.effectParticles[i];
      if (!p.active) {
        if (this.effectAlphas[i] !== 0) {
          this.effectAlphas[i] = 0;
          dirty = true;
        }
        continue;
      }

      dirty = true;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this.effectAlphas[i] = 0;
        continue;
      }

      const damping = Math.pow(p.drag, dt * 60);
      p.vel.multiplyScalar(damping);
      p.vel.y += p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);

      const t = p.age / p.maxAge;
      const fade = Math.pow(Math.max(0, 1 - t), 1.55);
      const twinkle = 0.78 + 0.22 * Math.sin(this.elapsed * 16 + i * 2.1 * p.twinkle);

      this.effectPositions[i * 3] = p.pos.x;
      this.effectPositions[i * 3 + 1] = p.pos.y;
      this.effectPositions[i * 3 + 2] = p.pos.z;

      this.effectColors[i * 3] = p.color.r;
      this.effectColors[i * 3 + 1] = p.color.g;
      this.effectColors[i * 3 + 2] = p.color.b;

      this.effectSizes[i] = p.size * (0.65 + 0.35 * (1 - t));
      this.effectAlphas[i] = fade * twinkle;
    }

    if (dirty) {
      this.effectGeo.attributes.position.needsUpdate = true;
      this.effectGeo.attributes.aColor.needsUpdate = true;
      this.effectGeo.attributes.aSize.needsUpdate = true;
      this.effectGeo.attributes.aAlpha.needsUpdate = true;
    }
  }

  private animate = (): void => {
    this.rafId = window.requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    // Unhurried, liquid-silk S-curve bottom-to-top spiral rise (~8.6s)
    if (this.revealActive) {
      const smoothDt = Math.min(dt, 0.032);
      if (this.revealDelay > 0) {
        this.revealDelay = Math.max(0, this.revealDelay - smoothDt);
      } else {
        const revealDuration = 8.6;
        this.revealElapsed = Math.min(revealDuration, this.revealElapsed + smoothDt);
        const u = this.revealElapsed / revealDuration;

        this.revealValue = 0.5 - 0.5 * Math.cos(u * Math.PI);
        this.controls.autoRotateSpeed = THREE.MathUtils.lerp(0.14, 0.24, u);

        const currentFront = this.revealValue * 1.66 - 0.16;
        const currSpiralT = THREE.MathUtils.clamp(currentFront, 0.0, 1.0);
        const deltaT = currSpiralT - this.prevSpiralT;

        // Continuously draw BOTH intertwined silver-white & champagne-blush outer spiral threads!
        this.primaryRibbonGeo.setDrawRange(0, Math.floor(currSpiralT * this.primaryRibbonTotalIndices));
        const secT = THREE.MathUtils.clamp((currSpiralT - 0.04) / 0.96, 0, 1);
        this.secondaryRibbonGeo.setDrawRange(0, Math.floor(secT * this.secondaryRibbonTotalIndices));

        if (currentFront >= -0.02 && currSpiralT < 0.999) {
          const headPt = sampleOuterSpiralPoint(currSpiralT);
          this.revealCometSprite.visible = true;
          this.revealCometSprite.position.copy(headPt);
          const fadeIn = THREE.MathUtils.smoothstep(currSpiralT, 0.0, 0.05);
          const fadeOut = 1 - THREE.MathUtils.smoothstep(currSpiralT, 0.93, 1.0);
          (this.revealCometSprite.material as THREE.SpriteMaterial).opacity = 0.92 * fadeIn * fadeOut;
          const cometScale = (0.72 + 0.34 * (1 - currSpiralT * 0.35)) * (0.45 + 0.55 * fadeIn);
          this.revealCometSprite.scale.set(cometScale, cometScale, 1);
        } else {
          this.revealCometSprite.visible = false;
        }

        if (deltaT > 0.00005 && currSpiralT < 0.998) {
          const subSteps = Math.max(2, Math.min(18, Math.ceil(deltaT * 460)));
          for (let step = 0; step < subSteps; step++) {
            const t = THREE.MathUtils.lerp(this.prevSpiralT, currSpiralT, (step + 0.5) / subSteps);
            const ptLocal = sampleOuterSpiralPoint(t);
            const ptWorld = ptLocal.applyMatrix4(this.treeGroup.matrixWorld);

            this.spawnEffectParticle(
              ptWorld,
              new THREE.Vector3(
                (Math.random() - 0.5) * 0.16,
                0.08 + (Math.random() - 0.5) * 0.08,
                (Math.random() - 0.5) * 0.16
              ),
              step % 3 === 0 ? '#ffe8be' : step % 3 === 1 ? '#ffd6e6' : '#e6f3ff',
              0.22 * (0.62 + 0.38 * (1 - t * 0.45)),
              1.05 + Math.random() * 0.5,
              -0.05,
              0.974,
              0.9
            );
          }
        }

        this.prevSpiralT = currSpiralT;

        if (currSpiralT >= 0.992 && !this.crownBurstFired) {
          this.crownBurstFired = true;
          this.spawnStarFirework();
        }

        if (this.revealElapsed >= revealDuration) {
          this.revealValue = 1.0;
          this.revealActive = false;
          this.revealCometSprite.visible = false;
          this.primaryRibbonGeo.setDrawRange(0, this.primaryRibbonTotalIndices);
          this.secondaryRibbonGeo.setDrawRange(0, this.secondaryRibbonTotalIndices);
          this.controls.autoRotateSpeed = 0.24;
        }
      }
    }

    // Gentle occasional distant romantic shooting star once lit
    if (this.isLit && !this.revealActive) {
      this.ambientMeteorTimer -= dt;
      if (this.ambientMeteorTimer <= 0) {
        this.ambientMeteorTimer = 5.5 + Math.random() * 4.5;
        this.spawnAmbientShootingStar();
      }
    }

    // Smooth morph progress
    const morphSpeed = this.isLit ? 1.25 : 1.0;
    this.morphValue += (this.morphTarget - this.morphValue) * Math.min(1, dt * morphSpeed);
    if (Math.abs(this.morphTarget - this.morphValue) < 0.001) {
      this.morphValue = this.morphTarget;
    }

    if (this.lightWaveActive) {
      this.lightWave += dt * 0.72;
      if (this.lightWave > 1.45) {
        this.lightWave = 0;
        this.lightWaveActive = false;
      }
    }

    if (!this.isDragging && !this.controls.autoRotate) {
      this.userIdleTimer += dt;
      if (this.userIdleTimer > 0.75) {
        this.controls.autoRotate = true;
      }
    }

    // Update shader uniforms (calm, zero music bounce)
    this.treeMaterial.uniforms.uTime.value = this.elapsed;
    this.treeMaterial.uniforms.uMorph.value = this.morphValue;
    this.treeMaterial.uniforms.uReveal.value = this.revealValue;
    this.treeMaterial.uniforms.uLightWave.value = this.lightWave;

    this.floorMaterial.uniforms.uTime.value = this.elapsed;
    this.floorMaterial.uniforms.uMorph.value = this.morphValue;
    this.floorMaterial.uniforms.uReveal.value = this.revealValue;

    this.lakeMaterial.uniforms.uTime.value = this.elapsed;
    this.lakeMaterial.uniforms.uMorph.value = this.morphValue;

    const ribbonVis = Math.max(0, 1 - this.morphValue * 1.45);
    this.primaryRibbonMat.uniforms.uTime.value = this.elapsed;
    this.primaryRibbonMat.uniforms.uOpacity.value = ribbonVis * 0.9;
    this.secondaryRibbonMat.uniforms.uTime.value = this.elapsed;
    this.secondaryRibbonMat.uniforms.uOpacity.value = ribbonVis * 0.62;

    this.snowMaterial.uniforms.uTime.value = this.elapsed;
    this.crystalFlakeMaterial.uniforms.uTime.value = this.elapsed;
    this.fireflyMaterial.uniforms.uTime.value = this.elapsed;
    this.fireflyMaterial.uniforms.uReveal.value = this.revealValue;
    this.skyMaterial.uniforms.uTime.value = this.elapsed;

    // Gentle candlelit inner tree core glow (fades in smoothly with reveal, softens in nebula mode)
    const innerGlowVis = THREE.MathUtils.smoothstep(this.revealValue, 0.2, 0.85) * Math.max(0, 1 - this.morphValue * 1.2);
    for (let i = 0; i < this.innerGlowSprites.length; i++) {
      const g = this.innerGlowSprites[i];
      const breathe = 0.92 + 0.08 * Math.sin(this.elapsed * 0.85 + i * 1.7);
      (g.sprite.material as THREE.SpriteMaterial).opacity = g.baseOpacity * innerGlowVis * breathe;
    }

    // Crisp 4-point cross-flare star topper
    const revealFront = this.revealValue * 1.66 - 0.16;
    const starY = THREE.MathUtils.lerp(3.98, 0.9, this.morphValue);
    this.topStarGroup.position.y = starY;
    this.topStarCore.rotation.y = this.elapsed * 0.45;
    const rawStar = THREE.MathUtils.clamp((revealFront - 0.86) / 0.24, 0, 1);
    const starReveal = 1 - Math.pow(1 - rawStar, 3);
    const starVisScale = this.isLit ? THREE.MathUtils.lerp(1.0, 0.78, this.morphValue) * starReveal : 0.0001;
    this.topStarGroup.scale.setScalar(Math.max(0.0001, starVisScale));

    // Delicate miniature 4-point star charms twinkling gently along the branch tips
    for (const c of this.starCharms) {
      this.tmpVec.lerpVectors(c.pos, c.nebPos, this.morphValue);
      c.sprite.position.copy(this.tmpVec);
      const normH = THREE.MathUtils.clamp((c.pos.y + 2.35) / 6.25, 0, 1);
      const rawC = THREE.MathUtils.clamp((revealFront - (normH - 0.04)) / 0.34, 0, 1);
      const cReveal = 1 - Math.pow(1 - rawC, 3);
      const twinkle = 0.7 + 0.38 * (0.5 + 0.5 * Math.sin(this.elapsed * 1.7 + c.phase));
      const scale = this.isLit ? c.baseScale * cReveal * twinkle : 0.0001;
      c.sprite.scale.setScalar(Math.max(0.0001, scale));
    }

    // Glossy champagne-gold, glass-blue & blush-rose baubles bloom from bottom to top
    for (const o of this.ornaments) {
      this.tmpVec.lerpVectors(o.anchor.position, o.anchor.nebulaPosition, this.morphValue);
      this.tmpVec.y += Math.sin(this.elapsed * 1.0 + o.phase) * 0.018;
      o.group.position.copy(this.tmpVec);

      if (o.ringMesh) {
        o.ringMesh.rotation.z = this.elapsed * 0.72;
        o.ringMesh.rotation.y = this.elapsed * 0.42;
      }

      const normH = THREE.MathUtils.clamp((o.anchor.position.y + 2.35) / 6.25, 0, 1);
      const rawOrb = THREE.MathUtils.clamp((revealFront - (normH - 0.06)) / 0.34, 0, 1);
      const orbReveal = 1 - Math.pow(1 - rawOrb, 3);
      const baseScale = this.isLit ? orbReveal : 0.0001;
      o.group.scale.setScalar(Math.max(0.0001, baseScale));

      const haloBase = o.anchor.isSecret ? 0.54 : o.decorative ? 0.26 : o.opened ? 0.44 : 0.36;
      o.haloSprite.scale.set(haloBase, haloBase, 1);
    }

    this.updateEffects(dt);
    this.controls.update();
    this.composer.render();
  };

  public dispose(): void {
    window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    this.controls.dispose();
    this.renderer.dispose();
    this.needleStarTex.dispose();
    this.snowflakeTex.dispose();
    this.softGlowTex.dispose();
    this.warmGlowTex.dispose();
    this.baubleEnvMap.dispose();
    if (dom.parentElement) {
      dom.parentElement.removeChild(dom);
    }
  }
}
