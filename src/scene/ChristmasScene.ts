import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { CardConfig } from '../cardConfig';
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
  HEART_PARTICLE_FRAG,
  HEART_PARTICLE_VERT,
  LAKE_WATER_FRAG,
  LAKE_WATER_VERT,
  OUTER_RIBBON_FRAG,
  OUTER_RIBBON_VERT,
  SNOW_FRAG,
  SNOW_VERT,
  SOPHIA_FRAG,
  SOPHIA_VERT,
  TREE_PARTICLE_FRAG,
  TREE_PARTICLE_VERT,
} from './shaders';
import { CosmosCenterpiece } from './cosmosCenterpiece';
import { ImagingScanOverlay } from './imagingScanOverlay';
import { SkyCalligraphyOverlay } from './starWriting';
import {
  buildCrystalSnowflakeGeometry,
  buildFireflyGeometry,
  buildFloorParticleGeometry,
  buildHeartParticleGeometry,
  buildOrnamentAnchors,
  buildOuterSpiralRibbonGeometry,
  buildSnowGeometry,
  buildSophiaCathedralGeometry,
  buildTreeParticleGeometry,
  sampleSpiralRibbonPoint,
  type OrnamentAnchor,
  type TreeTheme,
} from './treeGeometry';

export interface OrnamentClickEvent {
  wishIndex: number;
}

export interface SceneCallbacks {
  onOrnamentClick: (evt: OrnamentClickEvent) => void;
  onTopStarClick: () => void;
  onSkyFirework: () => void;
  onMorphToggleByGesture: (isNebula: boolean) => void;
  onHarbinEggClick: () => void;
  onStoryStarburst?: () => void;
  onStoryReconverge?: () => void;
  onFinaleReached?: () => void;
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
  baubleMat: THREE.MeshStandardMaterial;
  haloMat: THREE.SpriteMaterial;
  haloSprite: THREE.Sprite;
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

const MAX_EFFECT_PARTICLES = 6200;

// Five-Act Cinematic Story Timeline (~21.9s from clicking "拆开礼物"):
// Act 1 (0.0  -> 6.5s):   Silky bottom-to-top spiral rise weaves the Christmas tree (+0.5s crisp admiration hold)
// Act 2 (7.0  -> 11.8s):  Tree blooms into radial fireworks & scatters into panoramic Crystal Starfield Cosmos (camera widens out)
// Act 3 (11.8 -> 15.05s): Cosmic vortex sweeps stardust, rings & crystals back into the tree (camera slowly glides closer)
// Act 4 (14.95 -> 17.25s): Golden wish-star spirals upward from the lake to kiss the 8-point crown star
// Act 5 (17.3 -> 21.9s):  3D golden heart + star-pen "Merry Christmas" + Chinese greeting & symmetrical fireworks -> Permanent Finale
const ACT1_REVEAL_END = 6.5;
const ACT2_BURST_START = 7.0;
const ACT2_SCATTER_END = 8.75;
const ACT3_RECONVERGE_START = 11.8;
const ACT3_RECONVERGE_END = 15.05;
const ACT4_WISH_START = 14.95;
const ACT4_WISH_END = 17.25;
const ACT5_FINALE_START = 17.3;
const ACT5_FINALE_FIREWORK = 20.4;
const STORY_COMPLETE = 21.9;

function createNeedleStarTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const coreGrad = ctx.createRadialGradient(half, half, 0, half, half, half * 0.32);
  coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  coreGrad.addColorStop(0.22, 'rgba(255, 240, 206, 0.68)');
  coreGrad.addColorStop(0.55, 'rgba(255, 212, 138, 0.16)');
  coreGrad.addColorStop(1, 'rgba(200, 215, 255, 0)');
  ctx.fillStyle = coreGrad;
  ctx.fillRect(0, 0, size, size);

  const drawRay = (angle: number, length: number, thickness: number, alpha: number): void => {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(-length, 0, length, 0);
    grad.addColorStop(0, 'rgba(255, 236, 198, 0)');
    grad.addColorStop(0.32, `rgba(255, 242, 214, ${alpha * 0.34})`);
    grad.addColorStop(0.5, `rgba(255, 255, 255, ${alpha})`);
    grad.addColorStop(0.68, `rgba(255, 242, 214, ${alpha * 0.34})`);
    grad.addColorStop(1, 'rgba(255, 236, 198, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.quadraticCurveTo(0, -thickness, length, 0);
    ctx.quadraticCurveTo(0, thickness, -length, 0);
    ctx.fill();
    ctx.restore();
  };

  drawRay(0, half * 0.96, 3.8, 0.92);
  drawRay(Math.PI / 2, half * 0.92, 3.6, 0.92);
  drawRay(Math.PI / 4, half * 0.38, 2.1, 0.56);
  drawRay(-Math.PI / 4, half * 0.38, 2.1, 0.56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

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
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -half * 0.8);
    ctx.stroke();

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

function createSoftGlowTexture(warm = false): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  if (warm) {
    grad.addColorStop(0, 'rgba(255, 232, 180, 0.76)');
    grad.addColorStop(0.32, 'rgba(255, 194, 128, 0.34)');
    grad.addColorStop(0.68, 'rgba(240, 168, 178, 0.10)');
    grad.addColorStop(1, 'rgba(180, 140, 210, 0)');
  } else {
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    grad.addColorStop(0.28, 'rgba(236, 244, 255, 0.42)');
    grad.addColorStop(0.6, 'rgba(215, 224, 255, 0.12)');
    grad.addColorStop(1, 'rgba(140, 180, 255, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createBaubleEnvMap(): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#fff7e8');
  grad.addColorStop(0.28, '#bcd8f8');
  grad.addColorStop(0.5, '#192a46');
  grad.addColorStop(0.58, '#0b1428');
  grad.addColorStop(0.84, '#24484d');
  grad.addColorStop(1.0, '#0e1b30');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const spot = ctx.createRadialGradient(w * 0.34, h * 0.22, 2, w * 0.34, h * 0.22, 24);
  spot.addColorStop(0, 'rgba(255, 253, 246, 0.98)');
  spot.addColorStop(0.5, 'rgba(255, 226, 178, 0.4)');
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
  private skyCalligraphy: SkyCalligraphyOverlay;

  private clock = new THREE.Clock();
  private rafId = 0;
  private elapsed = 0;

  // Theme morph state (0 = emerald pine & amber gold default, 1 = silver-blue frost)
  private theme: TreeTheme = 'emerald';
  private themeMix = 0.0;
  private themeTarget = 0.0;

  // Story choreography & freeze state
  private isLit = false;
  private isFrozen = false;
  private isNebulaMode = false;
  private manualNebulaOverride = false;
  private morphValue = 0.0;
  private morphTarget = 0.0;

  private storyTime = 0.0;
  private revealDelay = 0.0;
  private revealValue = 0.0;
  private prevSpiralT = 0.0;
  private prevWishT = 0.0;
  private starburstFired = false;
  private reconvergeFired = false;
  private reconvergeWaveFired = false;
  private starburstPulse = 0.0;
  private crownKissFired = false;
  private finaleFireworkFired = false;
  private finaleNotified = false;

  private lightWave = 0;
  private lightWaveActive = false;
  private ambientMeteorTimer = 5.0;

  // Camera framing smoothly adapts for the Finale (landscape: shifts tree left so sky text breathes on right; portrait: opens upper sky!)
  private userAdjustedCamera = false;
  private isLandscapeViewport = true;
  private baseTargetY = 0.72;
  private finaleTargetY = 1.48;
  private baseCamDist = 11.4;
  private cosmosCamDist = 8.35;
  private finaleCamDist = 12.6;
  private finaleViewOffsetX = 0;
  private finaleViewOffsetY = 0;

  // Crystal Starfield Cosmos Centerpiece (central diamond, 6 tilted orbital stardust rings & faceted prisms)
  private cosmosCenterpiece!: CosmosCenterpiece;

  // Optional JNMU Medical Imaging Easter Egg (CT/MRI volumetric slice plane + translucent heartbeat core)
  private imagingScanOverlay!: ImagingScanOverlay;
  private imagingActive = false;
  private imagingMix = 0.0;
  private imagingTarget = 0.0;

  // Scene shader materials
  private treeMaterial!: THREE.ShaderMaterial;
  private heartMaterial!: THREE.ShaderMaterial;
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

  // Warm inner candlelight glow & delicate charms
  private innerGlowSprites: Array<{ sprite: THREE.Sprite; baseOpacity: number }> = [];
  private starCharms: StarCharmRuntime[] = [];
  private treeGroup = new THREE.Group();

  // 8-Pointed crystal star topper, 3D heart, reveal comet & wish-star
  private topStarGroup = new THREE.Group();
  private topStarBladesGroup = new THREE.Group();
  private topStarHitMesh!: THREE.Mesh;
  private heartPoints!: THREE.Points;
  private revealCometSprite!: THREE.Sprite;
  private wishStarSprite!: THREE.Sprite;

  private needleStarTex: THREE.CanvasTexture;
  private snowflakeTex: THREE.CanvasTexture;
  private softGlowTex: THREE.CanvasTexture;
  private warmGlowTex: THREE.CanvasTexture;
  private baubleEnvMap: THREE.CanvasTexture;

  // Harbin Hidden Easter Egg: St. Sophia Cathedral stardust horizon + tiny red-scarf Harbin snowman
  private sophiaPoints!: THREE.Points;
  private sophiaMaterial!: THREE.ShaderMaterial;
  private sophiaReveal = 0.0;
  private sophiaTarget = 0.0;
  private harbinSnowmanGroup = new THREE.Group();
  private harbinSnowmanHitMesh!: THREE.Mesh;

  // Glossy spherical baubles (8 clickable starlight wishes + festive accents)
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
  private tmpColor2 = new THREE.Color();
  private tmpSpherical = new THREE.Spherical();

  constructor(container: HTMLElement, config: CardConfig, callbacks: SceneCallbacks) {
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
    this.renderer.toneMappingExposure = 1.04;
    container.appendChild(this.renderer.domElement);

    // 2. Sky Calligraphy 2D Canvas layered smoothly atop WebGL canvas
    this.skyCalligraphy = new SkyCalligraphyOverlay(container, config);

    // 3. Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#040919');

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(aspect < 0.78 ? 50 : 45, aspect, 0.1, 120);
    this.applyResponsiveCamera(true);

    // Warm candlelight key + cool moonlight rim for sculpted 8-point star & glossy baubles
    this.scene.add(new THREE.AmbientLight(0xd8e8ff, 0.95));
    const keyLight = new THREE.PointLight(0xffebd0, 2.8, 25);
    keyLight.position.set(4.4, 5.4, 5.8);
    this.scene.add(keyLight);
    const coolRim = new THREE.PointLight(0x88c4ff, 1.9, 24);
    coolRim.position.set(-4.8, 3.2, -3.8);
    this.scene.add(coolRim);

    // 4. OrbitControls
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 5.6;
    this.controls.maxDistance = 23.0;
    this.controls.minPolarAngle = 0.32;
    this.controls.maxPolarAngle = Math.PI * 0.59;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.62;
    this.controls.target.set(0, this.baseTargetY, 0);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.isDragging = true;
      this.userAdjustedCamera = true;
      this.controls.autoRotate = false;
      this.userIdleTimer = 0;
    });
    this.controls.addEventListener('end', () => {
      this.isDragging = false;
      this.userIdleTimer = 0;
    });

    // 5. Crisp balanced UnrealBloomPass (no top glare, crisp specular star flares)
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      this.isMobile ? 0.28 : 0.34,
      0.38,
      0.48
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // 6. Build visual layers
    this.buildAuroraNightSky();
    this.buildTreeAndParticles();
    this.buildInnerWarmGlow();
    this.buildTwinOuterSpiralRibbons();
    this.buildTopStarAndHeart();
    this.buildOrnaments();
    this.buildStarCharms();
    this.buildHarbinEasterEgg();
    this.cosmosCenterpiece = new CosmosCenterpiece(
      this.isMobile,
      this.renderer.getPixelRatio(),
      this.baubleEnvMap
    );
    this.scene.add(this.cosmosCenterpiece.group);
    this.imagingScanOverlay = new ImagingScanOverlay(this.isMobile, this.renderer.getPixelRatio());
    this.treeGroup.add(this.imagingScanOverlay.group);
    this.buildEffectParticleSystem();

    this.scene.add(this.treeGroup);

    // 7. Bind events & start animation loop
    this.bindEvents();
    this.animate();
  }

  private applyResponsiveCamera(initial = false): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);

    this.isLandscapeViewport = w >= h * 1.05 && w >= 760;
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.78 ? 50 : 45;
    this.camera.updateProjectionMatrix();

    // Landscape: slightly pull back and apply clean screen-space offset so tree+heart sit gracefully at x=36%, calligraphy at x=67%!
    // Portrait: pull back and shift tree gently downward so tree+heart fill lower 62% and sky calligraphy floats cleanly above!
    this.baseCamDist = aspect < 0.62 ? 14.4 : aspect < 0.85 ? 12.8 : 11.6;
    // Widen gracefully during Act 2 starburst & Crystal Starfield Cosmos, then glide slowly closer into the reformed tree
    this.cosmosCamDist = aspect < 0.62 ? 18.8 : aspect < 0.85 ? 16.8 : 15.6;
    this.finaleCamDist = aspect < 0.62 ? 16.2 : aspect < 0.85 ? 14.2 : 12.8;
    this.baseTargetY = aspect < 0.62 ? 1.05 : 0.95;
    this.finaleTargetY = aspect < 0.62 ? 1.55 : 1.32;
    this.finaleViewOffsetX = this.isLandscapeViewport ? w * 0.165 : 0;
    this.finaleViewOffsetY = this.isLandscapeViewport ? 0 : -h * 0.115;

    if (initial) {
      this.camera.position.set(0, 1.55, this.baseCamDist);
    }
  }

  private buildAuroraNightSky(): void {
    const skyGeo = new THREE.SphereGeometry(56, 32, 24);
    this.skyMaterial = new THREE.ShaderMaterial({
      vertexShader: AURORA_SKY_VERT,
      fragmentShader: AURORA_SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uThemeMix: { value: this.themeMix },
      },
    });
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMaterial));

    const starCount = this.isMobile ? 340 : 560;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const starSize = new Float32Array(starCount);
    const starAlpha = new Float32Array(starCount);

    for (let i = 0; i < starCount; i++) {
      const r = 24 + Math.random() * 24;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = Math.max(-1.5, r * Math.cos(phi));
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const tint = Math.random();
      if (tint < 0.25) {
        this.tmpColor.set('#ffebc4');
      } else if (tint < 0.55) {
        this.tmpColor.set('#d8eeff');
      } else {
        this.tmpColor.set('#ffffff');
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

    // 1. Dual-theme feathered pine-bough particle tree + 5.4-turn amber-gold spiral garland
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
        uThemeMix: { value: this.themeMix },
        uPixelRatio: { value: pixelRatio },
        uLightWave: { value: 0 },
        uBurstImpulse: { value: 0 },
        uScanMix: { value: 0 },
        uScanY: { value: -2.2 },
      },
    });
    this.treeGroup.add(new THREE.Points(treeGeo, this.treeMaterial));

    // 2. Reflective midnight water lake plane
    const lakeGeo = new THREE.CircleGeometry(16.5, 48);
    this.lakeMaterial = new THREE.ShaderMaterial({
      vertexShader: LAKE_WATER_VERT,
      fragmentShader: LAKE_WATER_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: this.morphValue },
        uThemeMix: { value: this.themeMix },
      },
    });
    const lakeMesh = new THREE.Mesh(lakeGeo, this.lakeMaterial);
    lakeMesh.rotation.x = -Math.PI / 2;
    lakeMesh.position.y = -2.46;
    this.scene.add(lakeMesh);

    // 3. Concentric shimmering stardust water ripples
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
        uThemeMix: { value: this.themeMix },
        uPixelRatio: { value: pixelRatio },
      },
    });
    this.treeGroup.add(new THREE.Points(floorGeo, this.floorMaterial));

    // 4. Gentle multi-depth snow + soft bokeh snow droplets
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

    // 5. Intricate 6-pointed lace snowflakes (stronger in frost theme, subtle in emerald theme)
    const crystalFlakeGeo = buildCrystalSnowflakeGeometry({ isMobile: this.isMobile });
    this.crystalFlakeMaterial = new THREE.ShaderMaterial({
      vertexShader: CRYSTAL_FLAKE_VERT,
      fragmentShader: CRYSTAL_FLAKE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uThemeMix: { value: this.themeMix },
        uPixelRatio: { value: pixelRatio },
        uFlakeTex: { value: this.snowflakeTex },
      },
    });
    this.scene.add(new THREE.Points(crystalFlakeGeo, this.crystalFlakeMaterial));

    // 6. Lazily rising golden & rose winter fireflies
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

  private buildInnerWarmGlow(): void {
    const layers = [
      { y: -1.0, scale: 3.9, opacity: 0.14, color: 0xffd28c },
      { y: 0.5, scale: 2.9, opacity: 0.12, color: 0xffe2a8 },
      { y: 1.9, scale: 1.9, opacity: 0.09, color: 0xffecc0 },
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
      this.innerGlowSprites.push({ sprite, baseOpacity: cfg.opacity });
    }
  }

  private buildTwinOuterSpiralRibbons(): void {
    this.primaryRibbonGeo = buildOuterSpiralRibbonGeometry(this.isMobile, 0, 0.24, 0.011);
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
        uOpacity: { value: 0.72 },
        uColorA: { value: new THREE.Color('#ffbe5c') },
        uColorB: { value: new THREE.Color('#fff1cc') },
      },
    });
    this.treeGroup.add(new THREE.Mesh(this.primaryRibbonGeo, this.primaryRibbonMat));

    this.secondaryRibbonGeo = buildOuterSpiralRibbonGeometry(this.isMobile, Math.PI, 0.08, 0.0075);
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
        uOpacity: { value: 0.42 },
        uColorA: { value: new THREE.Color('#ffe0a6') },
        uColorB: { value: new THREE.Color('#ffd0e2') },
      },
    });
    this.treeGroup.add(new THREE.Mesh(this.secondaryRibbonGeo, this.secondaryRibbonMat));
  }

  /**
   * Build the sculpted 8-pointed bevelled ice-and-gold crystal star topper (inspired by stardust-christmas diadem.js)
   * AND the hovering 3D glowing golden particle heart (flourish.js) sprouting directly above it!
   */
  private buildTopStarAndHeart(): void {
    this.topStarGroup.position.set(0, 4.02, 0);

    // Sculpted 8-pointed crystal blades around a rose-gold heart core
    const primaryBladeMat = new THREE.MeshStandardMaterial({
      color: 0xfff6e0,
      emissive: 0xe6ae52,
      emissiveIntensity: 0.62,
      roughness: 0.16,
      metalness: 0.72,
      envMap: this.baubleEnvMap,
      envMapIntensity: 1.4,
    });
    const secondaryBladeMat = new THREE.MeshStandardMaterial({
      color: 0xe2f0ff,
      emissive: 0xc99c58,
      emissiveIntensity: 0.48,
      roughness: 0.14,
      metalness: 0.65,
      envMap: this.baubleEnvMap,
      envMapIntensity: 1.4,
    });

    const bladeGeo = new THREE.OctahedronGeometry(0.14, 0);
    // 8 radial crystalline blades (4 long cardinal + 4 refined diagonal bevelled blades)
    for (let i = 0; i < 8; i++) {
      const isCardinal = i % 2 === 0;
      const angle = (i * Math.PI) / 4;
      const blade = new THREE.Mesh(bladeGeo, isCardinal ? primaryBladeMat : secondaryBladeMat);
      const len = isCardinal ? 1.55 : 1.02;
      const thick = isCardinal ? 0.34 : 0.25;
      blade.scale.set(thick, len, thick * 0.72);
      blade.position.set(Math.sin(angle) * (len * 0.11), Math.cos(angle) * (len * 0.11), 0);
      blade.rotation.z = -angle;
      this.topStarBladesGroup.add(blade);
    }

    // Center rose-cut crystal heart
    const centerGeo = new THREE.OctahedronGeometry(0.115, 0);
    const centerMat = new THREE.MeshStandardMaterial({
      color: 0xfff0d8,
      emissive: 0xffc06a,
      emissiveIntensity: 0.85,
      roughness: 0.12,
      metalness: 0.55,
    });
    this.topStarBladesGroup.add(new THREE.Mesh(centerGeo, centerMat));
    this.topStarGroup.add(this.topStarBladesGroup);

    // Crisp refined cross diffraction flare (keeps silhouette sharp, never glaring!)
    const flareMat = new THREE.SpriteMaterial({
      map: this.needleStarTex,
      color: 0xfff7e2,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flareSprite = new THREE.Sprite(flareMat);
    flareSprite.scale.set(2.05, 2.05, 1);
    this.topStarGroup.add(flareSprite);

    const hitGeo = new THREE.SphereGeometry(0.65, 12, 12);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.topStarHitMesh = new THREE.Mesh(hitGeo, hitMat);
    this.topStarHitMesh.userData = { kind: 'topStar' };
    this.topStarGroup.add(this.topStarHitMesh);

    this.treeGroup.add(this.topStarGroup);

    // 3D Glowing Golden Particle Heart floating above the 8-point crystal star
    const heartGeo = buildHeartParticleGeometry(this.isMobile);
    this.heartMaterial = new THREE.ShaderMaterial({
      vertexShader: HEART_PARTICLE_VERT,
      fragmentShader: HEART_PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uHeartProgress: { value: 0 },
        uOpacity: { value: 1 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
      },
    });
    this.heartPoints = new THREE.Points(heartGeo, this.heartMaterial);
    this.heartPoints.frustumCulled = false;
    this.treeGroup.add(this.heartPoints);

    // Gliding comet head for Act 1 spiral reveal
    const cometMat = new THREE.SpriteMaterial({
      map: this.needleStarTex,
      color: 0xfff5db,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.revealCometSprite = new THREE.Sprite(cometMat);
    this.revealCometSprite.scale.set(0.82, 0.82, 1);
    this.revealCometSprite.visible = false;
    this.treeGroup.add(this.revealCometSprite);

    // Act 2 "摘星" golden shooting star rising from the water to crown star
    const wishMat = new THREE.SpriteMaterial({
      map: this.needleStarTex,
      color: 0xffdf90,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.wishStarSprite = new THREE.Sprite(wishMat);
    this.wishStarSprite.scale.set(1.05, 1.05, 1);
    this.wishStarSprite.visible = false;
    this.treeGroup.add(this.wishStarSprite);
  }

  private buildStarCharms(): void {
    const count = 14;
    for (let i = 0; i < count; i++) {
      const t = 0.14 + (i / (count - 1)) * 0.7;
      const angle = i * 2.39996 + 1.1;
      const coneProfile = Math.pow(1 - t, 0.92) * (1.0 + 0.1 * Math.pow(1 - t, 2.5));
      const r = coneProfile * 2.66 * 0.96 + 0.14;
      const y = -2.32 + t * 6.18;
      const pos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
      const nebPos = new THREE.Vector3(
        Math.cos(angle + 0.8) * (3.6 + (i % 3) * 1.1),
        -1.0 + (i / count) * 4.4,
        Math.sin(angle + 0.8) * (3.6 + (i % 3) * 1.1)
      );

      const mat = new THREE.SpriteMaterial({
        map: this.needleStarTex,
        color: i % 2 === 0 ? 0xffebc2 : 0xe4f3ff,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(pos);
      const baseScale = 0.3 + (i % 3) * 0.07;
      sprite.scale.setScalar(0.0001);
      this.treeGroup.add(sprite);
      this.starCharms.push({ sprite, pos, nebPos, phase: i * 1.37, baseScale });
    }
  }

  /**
   * Build 8 clickable starlight wishing baubles + 32 festive miniature glossy ornament spheres
   * (Ruby Red / Warm Amber Gold / Pearl Ice in Emerald theme, smoothly morphing to Blush / Champagne / Ice in Frost theme!).
   */
  public buildOrnaments(): void {
    while (this.ornamentGroup.children.length > 0) {
      const child = this.ornamentGroup.children.pop()!;
      this.ornamentGroup.remove(child);
    }
    this.ornaments = [];

    const anchors = buildOrnamentAnchors();
    const sphereGeo = new THREE.SphereGeometry(0.122, 22, 22);
    const miniSphereGeo = new THREE.SphereGeometry(0.078, 16, 16);
    const capGeo = new THREE.CylinderGeometry(0.026, 0.032, 0.03, 10);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xf0e0be,
      metalness: 0.84,
      roughness: 0.2,
      envMap: this.baubleEnvMap,
    });
    // Generous hit sphere (0.52) makes both mobile finger taps and air-pinch gestures effortless!
    const hitGeo = new THREE.SphereGeometry(0.52, 10, 10);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });

    const createBaubleEntry = (anchor: OrnamentAnchor, idx: number, decorative: boolean): void => {
      const group = new THREE.Group();
      group.position.copy(anchor.position);

      const baubleMat = new THREE.MeshStandardMaterial({
        color: anchor.emeraldColor,
        emissive: anchor.emeraldEmissive,
        emissiveIntensity: decorative ? 0.28 : 0.42,
        roughness: anchor.kind === 'gold' ? 0.16 : 0.14,
        metalness: anchor.kind === 'gold' ? 0.8 : 0.56,
        envMap: this.baubleEnvMap,
        envMapIntensity: 1.4,
      });

      const baubleMesh = new THREE.Mesh(decorative ? miniSphereGeo : sphereGeo, baubleMat);
      group.add(baubleMesh);

      if (!decorative) {
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.y = 0.124;
        group.add(cap);
      }

      const haloMat = new THREE.SpriteMaterial({
        map: this.softGlowTex,
        color: anchor.emeraldColor,
        transparent: true,
        opacity: decorative ? 0.16 : 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const haloSprite = new THREE.Sprite(haloMat);
      haloSprite.scale.setScalar(decorative ? 0.2 : 0.38);
      group.add(haloSprite);

      let hitMesh: THREE.Mesh | undefined;
      if (!decorative) {
        hitMesh = new THREE.Mesh(hitGeo, hitMat);
        hitMesh.userData = {
          kind: 'ornament',
          wishIndex: anchor.wishIndex,
          runtimeIndex: this.ornaments.length,
        };
        group.add(hitMesh);
      }

      this.ornamentGroup.add(group);
      this.ornaments.push({
        group,
        hitMesh,
        baubleMat,
        haloMat,
        haloSprite,
        anchor,
        phase: idx * 1.13 + Math.random() * 0.6,
        opened: false,
        decorative,
      });
    };

    anchors.forEach((anchor, idx) => createBaubleEntry(anchor, idx, false));

    // Add 32 glossy miniature ruby / gold / pearl ornaments evenly across the cone (stardust-christmas festive abundance!)
    const decoPalette: Array<{ kind: 'ruby' | 'gold' | 'pearl'; eCol: number; eEm: number; fCol: number; fEm: number }> =
      [
        { kind: 'ruby', eCol: 0xe61c42, eEm: 0x990b24, fCol: 0xf6bfd2, fEm: 0xa8647f },
        { kind: 'gold', eCol: 0xffb338, eEm: 0xa66210, fCol: 0xf4d68e, fEm: 0x997334 },
        { kind: 'pearl', eCol: 0x9edbff, eEm: 0x3b7ab8, fCol: 0xc0defa, fEm: 0x426ba0 },
      ];
    const decoCount = this.isMobile ? 24 : 34;
    for (let i = 0; i < decoCount; i++) {
      const t = 0.08 + (i / (decoCount - 1)) * 0.78;
      const angle = i * 2.39996 + 1.85;
      const coneProfile = Math.pow(1 - t, 0.92) * (1.0 + 0.1 * Math.pow(1 - t, 2.5));
      const radius = coneProfile * 2.66 * 0.91 + 0.11;
      const y = -2.32 + t * 6.18;
      const p = decoPalette[i % decoPalette.length];

      createBaubleEntry(
        {
          position: new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius),
          nebulaPosition: new THREE.Vector3(
            Math.cos(angle + 1.1) * (3.8 + (i % 3) * 0.9),
            -1.4 + (i / decoCount) * 4.4,
            Math.sin(angle + 1.1) * (3.8 + (i % 3) * 0.9)
          ),
          emeraldColor: p.eCol,
          frostColor: p.fCol,
          emeraldEmissive: p.eEm,
          frostEmissive: p.fEm,
          kind: p.kind,
          wishIndex: -1,
        },
        i + 20,
        true
      );
    }

    if (!this.ornamentGroup.parent) {
      this.treeGroup.add(this.ornamentGroup);
    }
  }

  /**
   * Build the hidden Harbin Winter Night Easter Egg elements:
   * 1. Distant St. Sophia Cathedral (圣索菲亚教堂) stardust silhouette — hidden until triggered (uReveal = 0).
   * 2. Tiny, discreet 3D red-scarf Harbin snowman (音乐长廊大雪人微缩版) nestled softly beside the snowy base.
   */
  private buildHarbinEasterEgg(): void {
    // 1. St. Sophia Cathedral stardust horizon silhouette (starts completely invisible)
    const sophiaGeo = buildSophiaCathedralGeometry(this.isMobile);
    this.sophiaMaterial = new THREE.ShaderMaterial({
      vertexShader: SOPHIA_VERT,
      fragmentShader: SOPHIA_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 0 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
      },
    });
    this.sophiaPoints = new THREE.Points(sophiaGeo, this.sophiaMaterial);
    this.sophiaPoints.position.set(1.6, -2.42, -14.8);
    this.sophiaPoints.scale.setScalar(1.38);
    this.sophiaPoints.frustumCulled = false;
    this.scene.add(this.sophiaPoints);

    // 2. Dainty miniature Harbin red-scarf snowman nestled discreetly at the snowy tree skirt edge
    this.harbinSnowmanGroup.position.set(2.18, -2.38, 1.38);
    this.harbinSnowmanGroup.rotation.y = -0.52;

    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xf4f9ff,
      emissive: 0x8eb8e8,
      emissiveIntensity: 0.22,
      roughness: 0.32,
      metalness: 0.08,
    });
    const redFabricMat = new THREE.MeshStandardMaterial({
      color: 0xd92638,
      emissive: 0x8a1120,
      emissiveIntensity: 0.36,
      roughness: 0.35,
      metalness: 0.1,
    });
    const coalMat = new THREE.MeshBasicMaterial({ color: 0x121828 });
    const carrotMat = new THREE.MeshStandardMaterial({ color: 0xff8c38, emissive: 0x8a3d08, emissiveIntensity: 0.25 });

    // Round plump lower snowball + cute head
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.165, 18, 18), snowMat);
    body.position.y = 0.15;
    body.scale.set(1.06, 0.94, 1.06);
    this.harbinSnowmanGroup.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 18), snowMat);
    head.position.y = 0.36;
    this.harbinSnowmanGroup.add(head);

    // Signature Harbin Music Corridor red scarf & hanging tail
    const scarfCollar = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.028, 10, 24), redFabricMat);
    scarfCollar.rotation.x = Math.PI / 2;
    scarfCollar.position.y = 0.275;
    this.harbinSnowmanGroup.add(scarfCollar);

    const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.13, 0.022), redFabricMat);
    scarfTail.position.set(0.068, 0.21, 0.095);
    scarfTail.rotation.z = -0.22;
    this.harbinSnowmanGroup.add(scarfTail);

    // Iconic red Russian-winter knit hat + fluffy white pom-pom
    const hatBrim = new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.024, 10, 22), redFabricMat);
    hatBrim.rotation.x = Math.PI / 2;
    hatBrim.position.y = 0.44;
    this.harbinSnowmanGroup.add(hatBrim);

    const hatCrown = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.14, 16), redFabricMat);
    hatCrown.position.y = 0.51;
    hatCrown.rotation.z = -0.14;
    this.harbinSnowmanGroup.add(hatCrown);

    const pomPom = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), snowMat);
    pomPom.position.set(0.018, 0.585, 0);
    this.harbinSnowmanGroup.add(pomPom);

    // Two tiny dark eyes + smiling carrot nose + 2 red heart buttons
    const eyeGeo = new THREE.SphereGeometry(0.013, 8, 8);
    const leftEye = new THREE.Mesh(eyeGeo, coalMat);
    leftEye.position.set(-0.04, 0.38, 0.102);
    const rightEye = new THREE.Mesh(eyeGeo, coalMat);
    rightEye.position.set(0.04, 0.38, 0.102);
    this.harbinSnowmanGroup.add(leftEye, rightEye);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.055, 8), carrotMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.355, 0.13);
    this.harbinSnowmanGroup.add(nose);

    const btnGeo = new THREE.SphereGeometry(0.016, 8, 8);
    const btn1 = new THREE.Mesh(btnGeo, redFabricMat);
    btn1.position.set(0, 0.205, 0.16);
    const btn2 = new THREE.Mesh(btnGeo, redFabricMat);
    btn2.position.set(0, 0.145, 0.168);
    this.harbinSnowmanGroup.add(btn1, btn2);

    // Whisper-soft frost halo around the mini snowman so observant eyes spot the tiny Easter egg
    const snowmanHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.softGlowTex,
        color: 0xd8ecff,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    snowmanHalo.position.y = 0.28;
    snowmanHalo.scale.set(0.88, 0.88, 1);
    this.harbinSnowmanGroup.add(snowmanHalo);

    // Friendly invisible click target for mobile fingers & desktop clicks
    const hitGeo = new THREE.SphereGeometry(0.48, 10, 10);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    this.harbinSnowmanHitMesh = new THREE.Mesh(hitGeo, hitMat);
    this.harbinSnowmanHitMesh.position.y = 0.28;
    this.harbinSnowmanHitMesh.userData = { kind: 'harbinSnowman' };
    this.harbinSnowmanGroup.add(this.harbinSnowmanHitMesh);

    this.harbinSnowmanGroup.scale.setScalar(0.0001);
    this.treeGroup.add(this.harbinSnowmanGroup);
  }

  /**
   * Keep the awakened distant St. Sophia Cathedral gracefully framed on the open winter shoreline
   * directly beneath "—— Noah" in landscape view (zero overlap with tree or calligraphy!) and beside
   * the tree flank in portrait view, staying crystal clear as the scene gently orbits.
   */
  private updateSophiaHorizonPlacement(camYaw: number, currentOffsetX = 0, viewW = 1440): void {
    const forwardX = -Math.sin(camYaw);
    const forwardZ = -Math.cos(camYaw);
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);

    const depth = 8.2;
    const camDistNow = Math.hypot(this.camera.position.x, this.camera.position.z);
    const totalDist = Math.max(12.0, camDistNow + depth);
    const halfH = totalDist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const halfW = halfH * this.camera.aspect;

    if (this.isLandscapeViewport) {
      const offsetFracX = currentOffsetX / Math.max(1, viewW);
      const treeScreenX = 0.5 - offsetFracX;
      const finaleBlend = THREE.MathUtils.clamp(offsetFracX / 0.165, 0, 1);
      // Center cathedral right under "—— Noah" (screen x ≈ 68.5%) in Finale, or gracefully right of tree before Finale
      const desiredScreenX = THREE.MathUtils.lerp(0.79, 0.685, finaleBlend);
      const rightOffset = (desiredScreenX - treeScreenX) * 2 * halfW;

      // Span ~25% of viewport height from icy base (y ≈ 86%) to golden Orthodox cross tip (y ≈ 61%, clear below "—— Noah" at 57.5%)
      const desiredHeightWorld = halfH * 0.50;
      const scale = desiredHeightWorld / 6.45;
      const baseY = this.controls.target.y - halfH * 0.72;

      this.sophiaPoints.position.set(
        forwardX * depth + rightX * rightOffset,
        baseY,
        forwardZ * depth + rightZ * rightOffset
      );
      this.sophiaPoints.scale.setScalar(scale);
    } else {
      // Portrait phone & portrait tablet: nestle St. Sophia on the open left starry shoreline (clear of the right dock!)
      const isNarrow = this.camera.aspect < 0.62;
      const leftOffset = -halfW * (isNarrow ? 0.56 : 0.62);
      const desiredHeightWorld = halfH * (isNarrow ? 0.25 : 0.30);
      const scale = desiredHeightWorld / 6.45;
      const baseY = this.controls.target.y - halfH * (isNarrow ? 0.42 : 0.48);

      this.sophiaPoints.position.set(
        forwardX * depth + rightX * leftOffset,
        baseY,
        forwardZ * depth + rightZ * leftOffset
      );
      this.sophiaPoints.scale.setScalar(scale);
    }

    this.sophiaPoints.rotation.y = camYaw;
  }

  /**
   * Awaken the hidden Harbin Winter Night Easter Egg:
   * Illuminates St. Sophia Cathedral's frosted emerald-gold onion domes on the starry horizon
   * beneath the blessing card, sparkles the miniature Harbin snowman, and blooms a celebratory firework above the spire!
   */
  public activateHarbinEasterEgg(): void {
    const camYaw = Math.atan2(this.camera.position.x, this.camera.position.z);
    const viewW = this.container.clientWidth || window.innerWidth;
    const camT =
      this.isLit && this.storyTime > ACT4_WISH_START
        ? THREE.MathUtils.clamp((this.storyTime - ACT4_WISH_START) / 3.8, 0, 1)
        : 0;
    const camEase = camT * camT * (3 - 2 * camT);
    const ox = this.finaleViewOffsetX * camEase * (1 - this.morphValue);

    this.updateSophiaHorizonPlacement(camYaw, ox, viewW);
    this.sophiaTarget = 1.0;

    // Sparkle celebration around the miniature Harbin snowman
    const snowmanWorld = new THREE.Vector3();
    this.harbinSnowmanGroup.getWorldPosition(snowmanWorld);
    snowmanWorld.y += 0.32;
    this.spawnOrnamentBurst(snowmanWorld, 0xd8ecff);

    // Celebratory starlight firework blooming gracefully above St. Sophia's central golden cross
    const domeTop = this.sophiaPoints.position
      .clone()
      .add(new THREE.Vector3(0, 6.55 * this.sophiaPoints.scale.y, 0));
    this.spawnStarFirework(domeTop, 0.68);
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
        color: new THREE.Color('#ffefc8'),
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
   * Launch grand wide-sweeping golden/rose/silver meteor-trail fireworks from any 3D origin.
   */
  public spawnStarFirework(origin?: THREE.Vector3, scale = 1.0): void {
    const center = origin ? origin.clone() : new THREE.Vector3(0, 4.02, 0).applyMatrix4(this.treeGroup.matrixWorld);
    const cometPalette =
      this.theme === 'emerald'
        ? ['#fff6de', '#ffd878', '#ffb048', '#ffcad8', '#ffe9a8', '#ffffff']
        : ['#ffffff', '#ffebc2', '#ffd1e3', '#d8eeff', '#ffe29c', '#f8d2e2'];

    const cometCount = Math.round((this.isMobile ? 20 : 30) * scale);
    for (let i = 0; i < cometCount; i++) {
      const azimuth = (i / cometCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const tier = i % 3;
      const elevation =
        tier === 0 ? 0.52 + Math.random() * 0.44 : tier === 1 ? 0.18 + Math.random() * 0.34 : -0.06 + Math.random() * 0.26;
      const speed = ((tier === 0 ? 8.2 : tier === 1 ? 7.4 : 6.8) + Math.random() * 3.0) * scale;

      const horizontal = Math.cos(elevation) * speed;
      const vel = new THREE.Vector3(
        Math.cos(azimuth) * horizontal,
        Math.sin(elevation) * speed + 1.55 * scale,
        Math.sin(azimuth) * horizontal
      );

      this.shootingStars.push({
        pos: center.clone(),
        vel,
        age: 0,
        maxAge: (1.2 + Math.random() * 0.6) * Math.max(0.75, scale),
        color: new THREE.Color(cometPalette[i % cometPalette.length]),
        trailTimer: 0,
        gravity: -2.45,
        drag: 0.986,
        headSize: 0.36 + Math.random() * 0.13,
        popAtEnd: i % 2 === 0,
      });
    }

    const coreCount = Math.round((this.isMobile ? 75 : 115) * scale);
    for (let i = 0; i < coreCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = 2 * Math.PI * u;
      const phi = Math.acos(2 * v - 1);
      const speed = (2.2 + Math.random() * 3.8) * scale;
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 0.8 * scale,
        Math.sin(phi) * Math.sin(theta) * speed
      );
      this.spawnEffectParticle(
        center,
        vel,
        cometPalette[i % cometPalette.length],
        0.17 + Math.random() * 0.17,
        1.05 + Math.random() * 0.65,
        -1.2,
        0.962,
        1.3
      );
    }

    const ringCount = Math.round(44 * scale);
    for (let i = 0; i < ringCount; i++) {
      const a = (i / ringCount) * Math.PI * 2;
      const vel = new THREE.Vector3(Math.cos(a) * 5.0 * scale, 0.45 * scale, Math.sin(a) * 5.0 * scale);
      this.spawnEffectParticle(center, vel, i % 2 === 0 ? '#fff2cf' : '#ffc8dc', 0.23, 0.95, -0.3, 0.945, 0.9);
    }

    this.lightWave = 0.01;
    this.lightWaveActive = true;
  }

  /**
   * Act 2 grand tree-to-cosmos firework explosion:
   * Launches layered radial starbursts from the tree core, upper boughs, and crown star
   * as all 42,000 tree particles bloom outward into the floating Crystal Starfield Cosmos!
   */
  private spawnTreeStarburstExplosion(): void {
    const core = new THREE.Vector3(0, 1.15, 0).applyMatrix4(this.treeGroup.matrixWorld);
    const upper = new THREE.Vector3(0, 2.75, 0).applyMatrix4(this.treeGroup.matrixWorld);
    const crown = new THREE.Vector3(0, 4.02, 0).applyMatrix4(this.treeGroup.matrixWorld);

    this.spawnStarFirework(core, 1.08);
    this.spawnStarFirework(crown, 0.72);

    const sparkPalette =
      this.theme === 'emerald'
        ? ['#ffe29a', '#8cf7c8', '#a8efff', '#ffd4e6', '#ffffff']
        : ['#ffffff', '#cce8ff', '#ffdfba', '#ffd4e6', '#d8ccff'];

    const burstPts = this.isMobile ? 120 : 210;
    for (let i = 0; i < burstPts; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = 3.2 + Math.random() * 6.4;
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd * 0.78 + 0.5,
        Math.sin(phi) * Math.sin(theta) * spd
      );
      const origin = i % 2 === 0 ? core : upper;
      this.spawnEffectParticle(
        origin,
        vel,
        sparkPalette[i % sparkPalette.length],
        0.18 + Math.random() * 0.22,
        1.35 + Math.random() * 0.75,
        -0.45,
        0.968,
        1.35
      );
    }
  }

  /**
   * Launch symmetrical celebratory finale fireworks on upper left & right of the sky!
   */
  private spawnSymmetricalSkyFireworks(): void {
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const camFwd = new THREE.Vector3();
    this.camera.getWorldDirection(camFwd);

    const leftOrigin = new THREE.Vector3(0, 3.6, 0)
      .addScaledVector(camFwd, 3.8)
      .addScaledVector(camRight, -4.4)
      .addScaledVector(camUp, 1.3);
    const rightOrigin = new THREE.Vector3(0, 3.6, 0)
      .addScaledVector(camFwd, 3.8)
      .addScaledVector(camRight, 4.4)
      .addScaledVector(camUp, 1.5);

    this.spawnStarFirework(leftOrigin, 0.72);
    window.setTimeout(() => {
      if (this.isLit) {
        this.spawnStarFirework(rightOrigin, 0.72);
      }
    }, 340);
  }

  private spawnOrnamentBurst(worldPos: THREE.Vector3, colorHex: number): void {
    const count = 36;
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
        0.12 + Math.random() * 0.12,
        0.75 + Math.random() * 0.45,
        -0.45,
        0.95,
        1.0
      );
    }
  }

  private spawnAmbientShootingStar(): void {
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const camFwd = new THREE.Vector3();
    this.camera.getWorldDirection(camFwd);

    const dirSign = Math.random() < 0.5 ? 1 : -1;
    const origin = new THREE.Vector3(0, 1.6, 0)
      .addScaledVector(camFwd, 9.5)
      .addScaledVector(camRight, -dirSign * (5.2 + Math.random() * 3.8))
      .addScaledVector(camUp, 3.6 + Math.random() * 2.5);

    const vel = new THREE.Vector3()
      .addScaledVector(camRight, dirSign * (9.2 + Math.random() * 3.0))
      .addScaledVector(camUp, -(2.3 + Math.random() * 1.3));

    this.shootingStars.push({
      pos: origin,
      vel,
      age: 0,
      maxAge: 0.95 + Math.random() * 0.35,
      color: new THREE.Color(Math.random() < 0.5 ? '#ffefc8' : '#e6f2ff'),
      trailTimer: 0,
      gravity: 0,
      drag: 1.0,
      headSize: 0.25,
    });
  }

  // ==================== Public Controls ====================

  public lightUpTree(): void {
    this.isLit = true;
    this.isFrozen = false;
    this.isNebulaMode = false;
    this.manualNebulaOverride = false;
    this.morphValue = 0.0;
    this.morphTarget = 0.0;
    this.storyTime = 0.0;
    this.revealDelay = 0.14;
    this.revealValue = 0.0;
    this.prevSpiralT = 0.0;
    this.prevWishT = 0.0;
    this.starburstFired = false;
    this.reconvergeFired = false;
    this.reconvergeWaveFired = false;
    this.starburstPulse = 0.0;
    this.crownKissFired = false;
    this.finaleFireworkFired = false;
    this.finaleNotified = false;
    this.userAdjustedCamera = false;
    this.sophiaTarget = 0;
    this.sophiaReveal = 0;
    this.imagingActive = false;
    this.imagingTarget = 0;
    this.imagingMix = 0;
    // Clear any lingering fireworks or shooting stars so Replay begins on a pristine starry sky
    this.shootingStars.length = 0;
    for (let i = 0; i < MAX_EFFECT_PARTICLES; i++) {
      this.effectParticles[i].active = false;
      this.effectAlphas[i] = 0;
    }
    this.effectGeo.attributes.aAlpha.needsUpdate = true;
    this.primaryRibbonGeo.setDrawRange(0, 0);
    this.secondaryRibbonGeo.setDrawRange(0, 0);
    this.skyCalligraphy.reset();
    this.controls.autoRotate = true;
    this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  public replay(): void {
    this.lightUpTree();
  }

  public setTheme(theme: TreeTheme): void {
    this.theme = theme;
    this.themeTarget = theme === 'frost' ? 1.0 : 0.0;
    this.skyCalligraphy.setTheme(theme);
  }

  public toggleTheme(): TreeTheme {
    const next: TreeTheme = this.theme === 'emerald' ? 'frost' : 'emerald';
    this.setTheme(next);
    return next;
  }

  public getTheme(): TreeTheme {
    return this.theme;
  }

  public setFrozen(frozen: boolean): void {
    this.isFrozen = frozen;
    this.controls.autoRotate = !frozen;
    if (!frozen) {
      this.userIdleTimer = 0;
    }
  }

  public toggleFrozen(): boolean {
    this.setFrozen(!this.isFrozen);
    return this.isFrozen;
  }

  public getIsFrozen(): boolean {
    return this.isFrozen;
  }

  public setNebulaMode(nebula: boolean): void {
    if (this.storyTime < ACT3_RECONVERGE_END) {
      this.storyTime = ACT3_RECONVERGE_END;
      this.revealValue = 1.0;
      this.starburstFired = true;
      this.reconvergeFired = true;
      this.reconvergeWaveFired = true;
      this.revealCometSprite.visible = false;
      this.primaryRibbonGeo.setDrawRange(0, this.primaryRibbonTotalIndices);
      this.secondaryRibbonGeo.setDrawRange(0, this.secondaryRibbonTotalIndices);
    }
    this.manualNebulaOverride = true;
    this.isNebulaMode = nebula;
    this.morphTarget = nebula ? 1.0 : 0.0;
    if (nebula) {
      this.starburstPulse = 0.78;
      this.spawnTreeStarburstExplosion();
    } else {
      this.lightWave = 0.01;
      this.lightWaveActive = true;
    }
  }

  public toggleNebulaMode(): boolean {
    const next = !this.isNebulaMode;
    this.setNebulaMode(next);
    return next;
  }

  /**
   * Optional Jining Medical University (济宁医学院 · 医学影像学) Starlight MRI/CT Radiograph Mode:
   * Default OFF (zero change to default tree). When toggled ON, sweeps a glowing cyan axial slice plane
   * vertically through the 3D tree and reveals a gently pulsing starlight heartbeat core inside!
   */
  public setImagingMode(active: boolean): void {
    this.imagingActive = active;
    this.imagingTarget = active ? 1.0 : 0.0;
    if (active) {
      // Ensure tree is assembled & visible so the volumetric MRI slice scans cleanly over the tree
      if (this.storyTime < ACT3_RECONVERGE_END) {
        this.storyTime = ACT3_RECONVERGE_END;
        this.revealValue = 1.0;
        this.starburstFired = true;
        this.reconvergeFired = true;
        this.reconvergeWaveFired = true;
        this.revealCometSprite.visible = false;
        this.primaryRibbonGeo.setDrawRange(0, this.primaryRibbonTotalIndices);
        this.secondaryRibbonGeo.setDrawRange(0, this.secondaryRibbonTotalIndices);
      }
      if (this.isNebulaMode || this.morphTarget > 0.1) {
        this.manualNebulaOverride = true;
        this.isNebulaMode = false;
        this.morphTarget = 0.0;
      }
      const coreWorld = new THREE.Vector3(0, 0.78, 0).applyMatrix4(this.treeGroup.matrixWorld);
      this.spawnOrnamentBurst(coreWorld, 0x7be8ff);
    }
  }

  public toggleImagingMode(): boolean {
    const next = !this.imagingActive;
    this.setImagingMode(next);
    return next;
  }

  public getImagingMode(): boolean {
    return this.imagingActive;
  }

  /**
   * Smoothly rotate camera orbit driven by single-hand open palm movement in webcam gesture mode.
   */
  public applyGestureOrbit(dx: number, dy: number): void {
    if (!this.isLit) return;
    this.userAdjustedCamera = true;
    const offset = this.tmpVec.copy(this.camera.position).sub(this.controls.target);
    this.tmpSpherical.setFromVector3(offset);
    this.tmpSpherical.theta -= dx * 4.2;
    this.tmpSpherical.phi = THREE.MathUtils.clamp(
      this.tmpSpherical.phi - dy * 2.4,
      this.controls.minPolarAngle,
      this.controls.maxPolarAngle
    );
    offset.setFromSpherical(this.tmpSpherical);
    this.camera.position.copy(this.controls.target).add(offset);
    this.camera.lookAt(this.controls.target);
    this.userIdleTimer = 0;
  }

  /**
   * Trigger a raycast interaction from either a pointer tap OR an air-pinch hand gesture at `(screenX, screenY)`.
   * Opens a starlight wish bauble if aimed at one, bursts grand crown fireworks on top star, or blooms a sky firework!
   */
  public triggerInteractionAtScreen(screenX: number, screenY: number, isFromGesture = false): void {
    if (!this.isLit) return;

    if (this.isFrozen && isFromGesture) {
      this.setFrozen(false);
    }

    this.updatePointerNDC(screenX, screenY);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.getInteractiveMeshes(), false);

    if (hits.length > 0) {
      const hitObj = hits[0].object;
      const kind = hitObj.userData.kind as string | undefined;

      if (kind === 'topStar') {
        const starWorld = new THREE.Vector3();
        this.topStarGroup.getWorldPosition(starWorld);
        this.spawnStarFirework(starWorld, 1.05);
        this.callbacks.onTopStarClick();
        return;
      }

      if (kind === 'harbinSnowman') {
        this.activateHarbinEasterEgg();
        this.callbacks.onHarbinEggClick();
        return;
      }

      if (kind === 'ornament') {
        const idx = hitObj.userData.runtimeIndex as number;
        const runtime = this.ornaments[idx];
        if (runtime) {
          runtime.opened = true;
          const worldPos = new THREE.Vector3();
          runtime.group.getWorldPosition(worldPos);
          const col = this.theme === 'emerald' ? runtime.anchor.emeraldColor : runtime.anchor.frostColor;
          this.spawnOrnamentBurst(worldPos, col);
        }
        this.callbacks.onOrnamentClick({
          wishIndex: hitObj.userData.wishIndex as number,
        });
        return;
      }
    }

    // Otherwise launch a luminous firework shell right at the clicked / pinched sky point!
    const viewDir = new THREE.Vector3();
    this.camera.getWorldDirection(viewDir);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
      viewDir.clone().negate(),
      new THREE.Vector3(0, 1.2, 0).addScaledVector(viewDir, 2.8)
    );
    const intersectPt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(plane, intersectPt)) {
      this.spawnStarFirework(intersectPt, 0.72);
      this.callbacks.onSkyFirework();
    }
  }

  public captureFrameDataUrl(): string {
    this.composer.render();
    return this.renderer.domElement.toDataURL('image/png');
  }

  // ==================== Input Listeners ====================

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
    this.heartMaterial.uniforms.uPixelRatio.value = dpr;
    this.floorMaterial.uniforms.uPixelRatio.value = dpr;
    this.snowMaterial.uniforms.uPixelRatio.value = dpr;
    this.crystalFlakeMaterial.uniforms.uPixelRatio.value = dpr;
    this.fireflyMaterial.uniforms.uPixelRatio.value = dpr;
    this.sophiaMaterial.uniforms.uPixelRatio.value = dpr;
    this.cosmosCenterpiece.setPixelRatio(dpr);
    this.imagingScanOverlay.setPixelRatio(dpr);
    this.effectMat.uniforms.uPixelRatio.value = dpr;
  };

  private updatePointerNDC(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private getInteractiveMeshes(): THREE.Object3D[] {
    const targets: THREE.Object3D[] = [this.topStarHitMesh, this.harbinSnowmanHitMesh];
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

    // Immediately keep serene auto-rotation active after quick tap unless explicitly frozen
    this.isDragging = false;
    if (!this.isFrozen) {
      this.controls.autoRotate = true;
    }
    this.userIdleTimer = 0;

    // Double-tap empty sky toggles nebula scatter/gather
    this.updatePointerNDC(e.clientX, e.clientY);
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.getInteractiveMeshes(), false);

    if (hits.length === 0) {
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
    }

    this.triggerInteractionAtScreen(e.clientX, e.clientY, false);
  };

  // ==================== Animation Loop ====================

  private updateEffects(dt: number): void {
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        if (s.popAtEnd) {
          for (let k = 0; k < 18; k++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const spd = 1.1 + Math.random() * 2.2;
            this.spawnEffectParticle(
              s.pos,
              new THREE.Vector3(
                Math.sin(phi) * Math.cos(theta) * spd,
                Math.cos(phi) * spd,
                Math.sin(phi) * Math.sin(theta) * spd
              ),
              k % 2 === 0 ? '#ffffff' : s.color.getHex(),
              0.17 + Math.random() * 0.12,
              0.68 + Math.random() * 0.38,
              -0.8,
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
          (Math.random() - 0.5) * 0.24,
          (Math.random() - 0.5) * 0.24,
          (Math.random() - 0.5) * 0.24
        );
        this.spawnEffectParticle(
          s.pos,
          jitterVel,
          s.color.getHex(),
          s.headSize * (0.48 + 0.65 * lifeRatio),
          0.5 + Math.random() * 0.32,
          -0.16,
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

  private getCrownScreenPosition(): { x: number; y: number } {
    this.topStarGroup.getWorldPosition(this.tmpVec);
    this.tmpVec.project(this.camera);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    return {
      x: (this.tmpVec.x * 0.5 + 0.5) * w,
      y: (-this.tmpVec.y * 0.5 + 0.5) * h,
    };
  }

  private animate = (): void => {
    this.rafId = window.requestAnimationFrame(this.animate);
    // Allow up to 1.05s real-time pacing per frame so 5-act choreography stays true to wall-clock time
    // across 144Hz monitors, 30fps battery-saver phones, and throttled webviews — without skipping after long tab switches!
    const wallDt = Math.min(this.clock.getDelta(), 1.05);
    const rawDt = Math.min(wallDt, 0.05);
    const animDt = this.isFrozen ? wallDt * 0.14 : wallDt;
    this.elapsed += animDt;

    // Smooth dual-theme color transition (emerald <-> frost)
    if (Math.abs(this.themeTarget - this.themeMix) > 0.001) {
      this.themeMix += (this.themeTarget - this.themeMix) * Math.min(1, wallDt * 3.4);
      if (Math.abs(this.themeTarget - this.themeMix) <= 0.002) {
        this.themeMix = this.themeTarget;
      }
      // Smoothly transition outer ribbon & bauble materials to match current theme
      this.tmpColor.set('#ffbe5c').lerp(this.tmpColor2.set('#d2e8ff'), this.themeMix);
      this.primaryRibbonMat.uniforms.uColorA.value.copy(this.tmpColor);
      this.tmpColor.set('#fff1cc').lerp(this.tmpColor2.set('#ffffff'), this.themeMix);
      this.primaryRibbonMat.uniforms.uColorB.value.copy(this.tmpColor);

      for (const o of this.ornaments) {
        this.tmpColor.setHex(o.anchor.emeraldColor).lerp(this.tmpColor2.setHex(o.anchor.frostColor), this.themeMix);
        o.baubleMat.color.copy(this.tmpColor);
        o.haloMat.color.copy(this.tmpColor);
        this.tmpColor
          .setHex(o.anchor.emeraldEmissive)
          .lerp(this.tmpColor2.setHex(o.anchor.frostEmissive), this.themeMix);
        o.baubleMat.emissive.copy(this.tmpColor);
      }
    }

    // Advance five-act cinematic choreography (~22.6s real-time) when lit and not frozen
    if (this.isLit && !this.isFrozen) {
      let stepDt = wallDt;
      if (this.revealDelay > 0) {
        const used = Math.min(this.revealDelay, stepDt);
        this.revealDelay -= used;
        stepDt -= used;
      }
      if (stepDt > 0) {
        this.storyTime += stepDt;

        // ---------- ACT 1 (0 -> 6.5s): Silky Bottom-to-Top Spiral Rise (+1.2s serene admiration hold) ----------
        const uReveal = THREE.MathUtils.clamp(this.storyTime / ACT1_REVEAL_END, 0, 1);
        // Immediate graceful start (zero dead air) blended with silky cosine ease-out
        this.revealValue = uReveal * 0.22 + (0.5 - 0.5 * Math.cos(uReveal * Math.PI)) * 0.78;
        if (uReveal < 1) {
          this.controls.autoRotateSpeed = THREE.MathUtils.lerp(0.24, 0.62, uReveal);
        } else {
          this.controls.autoRotateSpeed = 0.62;
        }

        const currentFront = this.revealValue * 1.56 - 0.04;
        const currSpiralT = THREE.MathUtils.clamp(currentFront, 0.0, 1.0);
        const deltaT = currSpiralT - this.prevSpiralT;

        this.primaryRibbonGeo.setDrawRange(0, Math.floor(currSpiralT * this.primaryRibbonTotalIndices));
        const secT = THREE.MathUtils.clamp((currSpiralT - 0.04) / 0.96, 0, 1);
        this.secondaryRibbonGeo.setDrawRange(0, Math.floor(secT * this.secondaryRibbonTotalIndices));

        if (uReveal < 1 && currentFront >= -0.02 && currSpiralT < 0.999) {
          const headPt = sampleSpiralRibbonPoint(currSpiralT, 0, 0.24);
          this.revealCometSprite.visible = true;
          this.revealCometSprite.position.copy(headPt);
          const fadeIn = THREE.MathUtils.smoothstep(currSpiralT, 0.0, 0.05);
          const fadeOut = 1 - THREE.MathUtils.smoothstep(currSpiralT, 0.92, 1.0);
          (this.revealCometSprite.material as THREE.SpriteMaterial).opacity = 0.9 * fadeIn * fadeOut;
          const s = (0.7 + 0.32 * (1 - currSpiralT * 0.35)) * (0.45 + 0.55 * fadeIn);
          this.revealCometSprite.scale.set(s, s, 1);
        } else {
          this.revealCometSprite.visible = false;
        }

        if (uReveal < 1 && deltaT > 0.00005 && currSpiralT < 0.998) {
          const subSteps = Math.max(2, Math.min(18, Math.ceil(deltaT * 460)));
          for (let step = 0; step < subSteps; step++) {
            const t = THREE.MathUtils.lerp(this.prevSpiralT, currSpiralT, (step + 0.5) / subSteps);
            const ptWorld = sampleSpiralRibbonPoint(t, 0, 0.24).applyMatrix4(this.treeGroup.matrixWorld);
            this.spawnEffectParticle(
              ptWorld,
              new THREE.Vector3(
                (Math.random() - 0.5) * 0.15,
                0.08 + (Math.random() - 0.5) * 0.08,
                (Math.random() - 0.5) * 0.15
              ),
              step % 2 === 0 ? '#ffe7aa' : '#ffffff',
              0.21 * (0.62 + 0.38 * (1 - t * 0.45)),
              0.95 + Math.random() * 0.45,
              -0.05,
              0.974,
              0.9
            );
          }
        }
        this.prevSpiralT = currSpiralT;

        // ---------- ACT 2 (7.7 -> 12.5s): Firework Starburst -> Swirling Crystal Starfield Cosmos ----------
        // ---------- ACT 3 (12.5 -> 15.75s): Cosmic Vortex Re-Convergence back into Christmas Tree ----------
        if (!this.manualNebulaOverride) {
          if (this.storyTime >= ACT2_BURST_START && !this.starburstFired) {
            this.starburstFired = true;
            this.starburstPulse = 1.0;
            this.spawnTreeStarburstExplosion();
            this.callbacks.onStoryStarburst?.();
          }

          if (this.storyTime >= ACT3_RECONVERGE_START && !this.reconvergeFired) {
            this.reconvergeFired = true;
            this.callbacks.onStoryReconverge?.();
          }

          if (this.storyTime >= ACT3_RECONVERGE_END - 0.55 && !this.reconvergeWaveFired) {
            this.reconvergeWaveFired = true;
            this.lightWave = 0.01;
            this.lightWaveActive = true;
          }

          if (this.storyTime < ACT2_BURST_START) {
            this.morphTarget = 0.0;
          } else if (this.storyTime < ACT3_RECONVERGE_START) {
            const uScatter = THREE.MathUtils.clamp(
              (this.storyTime - ACT2_BURST_START) / (ACT2_SCATTER_END - ACT2_BURST_START),
              0,
              1
            );
            // Energetic firework burst-out easing smoothly into floating starfield drift
            this.morphTarget = 1 - Math.pow(1 - uScatter, 2.5);
          } else if (this.storyTime < ACT3_RECONVERGE_END) {
            const uGather = THREE.MathUtils.clamp(
              (this.storyTime - ACT3_RECONVERGE_START) / (ACT3_RECONVERGE_END - ACT3_RECONVERGE_START),
              0,
              1
            );
            // Silky quintic S-curve vortex re-convergence back into sculpted tree
            const gatherEase = uGather * uGather * uGather * (uGather * (uGather * 6 - 15) + 10);
            this.morphTarget = 1 - gatherEase;
          } else {
            this.morphTarget = 0.0;
          }
        }

        // ---------- ACT 4 (15.65 -> 17.95s): "摘星" Golden Wish-Star Spirals Up From Lake ----------
        if (this.storyTime >= ACT4_WISH_START && this.storyTime <= ACT4_WISH_END + 0.12) {
          const rawW = THREE.MathUtils.clamp(
            (this.storyTime - ACT4_WISH_START) / (ACT4_WISH_END - ACT4_WISH_START),
            0,
            1
          );
          const wishT = rawW * rawW * (3 - 2 * rawW);
          const wishDelta = wishT - this.prevWishT;

          const wishAngle = wishT * Math.PI * 2 * 2.1 + 0.6;
          const wishR = THREE.MathUtils.lerp(3.15, 0.05, Math.pow(wishT, 0.85));
          const wishY = THREE.MathUtils.lerp(-2.36, 4.02, wishT);

          this.wishStarSprite.visible = wishT < 0.995;
          this.wishStarSprite.position.set(Math.cos(wishAngle) * wishR, wishY, Math.sin(wishAngle) * wishR);
          (this.wishStarSprite.material as THREE.SpriteMaterial).opacity =
            THREE.MathUtils.smoothstep(wishT, 0, 0.08) * (1 - THREE.MathUtils.smoothstep(wishT, 0.93, 1));

          if (wishDelta > 0.0001 && wishT < 0.995) {
            const steps = Math.max(2, Math.min(16, Math.ceil(wishDelta * 260)));
            for (let k = 0; k < steps; k++) {
              const wt = THREE.MathUtils.lerp(this.prevWishT, wishT, (k + 0.5) / steps);
              const wa = wt * Math.PI * 2 * 2.1 + 0.6;
              const wr = THREE.MathUtils.lerp(3.15, 0.05, Math.pow(wt, 0.85));
              const wy = THREE.MathUtils.lerp(-2.36, 4.02, wt);
              const wp = new THREE.Vector3(Math.cos(wa) * wr, wy, Math.sin(wa) * wr).applyMatrix4(
                this.treeGroup.matrixWorld
              );
              this.spawnEffectParticle(
                wp,
                new THREE.Vector3((Math.random() - 0.5) * 0.22, 0.1, (Math.random() - 0.5) * 0.22),
                k % 2 === 0 ? '#ffd876' : '#fff5dc',
                0.28 * (0.7 + 0.3 * wt),
                0.75 + Math.random() * 0.35,
                -0.08,
                0.96,
                1.0
              );
            }
          }
          this.prevWishT = wishT;

          if (wishT >= 0.985 && !this.crownKissFired) {
            this.crownKissFired = true;
            this.spawnStarFirework(undefined, 0.92);
          }
        } else {
          this.wishStarSprite.visible = false;
        }

        // ---------- ACT 5 (21.1s): Symmetrical Celebratory Sky Fireworks ----------
        if (this.storyTime >= ACT5_FINALE_FIREWORK && !this.finaleFireworkFired) {
          this.finaleFireworkFired = true;
          this.spawnSymmetricalSkyFireworks();
        }

        if (this.storyTime >= STORY_COMPLETE && !this.finaleNotified) {
          this.finaleNotified = true;
          this.callbacks.onFinaleReached?.();
        }

        // Occasional distant romantic shooting star once Finale is reached
        if (this.storyTime >= STORY_COMPLETE) {
          this.ambientMeteorTimer -= stepDt;
          if (this.ambientMeteorTimer <= 0) {
            this.ambientMeteorTimer = 6.0 + Math.random() * 5.0;
            this.spawnAmbientShootingStar();
          }
        }
      }
    }

    // Smooth morph tracking: crisp during choreographed Acts 2-3, velvety during manual Nebula toggle
    const inStoryCosmos =
      !this.manualNebulaOverride && this.isLit && this.storyTime >= ACT2_BURST_START && this.storyTime <= ACT3_RECONVERGE_END + 0.35;
    if (!this.isFrozen || this.manualNebulaOverride) {
      const morphSpeed = inStoryCosmos ? 7.2 : this.isLit ? 1.45 : 1.0;
      this.morphValue += (this.morphTarget - this.morphValue) * Math.min(1, wallDt * morphSpeed);
      if (Math.abs(this.morphTarget - this.morphValue) < 0.001) {
        this.morphValue = this.morphTarget;
      }
    }

    if (this.starburstPulse > 0.001 && !this.isFrozen) {
      this.starburstPulse *= Math.exp(-wallDt * 1.9);
      if (this.starburstPulse < 0.002) {
        this.starburstPulse = 0;
      }
    }

    // Unified cinematic camera framing:
    // Widens gracefully outward during Act 2 firework starburst & Crystal Starfield Cosmos,
    // then glides slowly & monotonically closer in as stardust reconverges into the tree & Finale!
    if (this.isLit && !this.userAdjustedCamera) {
      const postCosmosT =
        this.storyTime > ACT3_RECONVERGE_START
          ? THREE.MathUtils.clamp((this.storyTime - ACT3_RECONVERGE_START) / 4.2, 0, 1)
          : 0;
      const postCosmosEase = postCosmosT * postCosmosT * (3 - 2 * postCosmosT);
      const finaleYBlend =
        this.storyTime > ACT4_WISH_START
          ? THREE.MathUtils.clamp((this.storyTime - ACT4_WISH_START) / 3.6, 0, 1)
          : 0;
      const finaleYEase = finaleYBlend * finaleYBlend * (3 - 2 * finaleYBlend);
      const cosmosEase = THREE.MathUtils.smoothstep(this.morphValue, 0.04, 0.92);

      const treeTargetY = THREE.MathUtils.lerp(this.baseTargetY, this.finaleTargetY, finaleYEase);
      const treeDist = THREE.MathUtils.lerp(this.baseCamDist, this.finaleCamDist, postCosmosEase);
      const targetY = THREE.MathUtils.lerp(treeTargetY, 1.15, cosmosEase);
      const desiredDist = THREE.MathUtils.lerp(treeDist, this.cosmosCamDist, cosmosEase);

      this.controls.target.y += (targetY - this.controls.target.y) * Math.min(1, wallDt * 2.0);
      const offset = this.tmpVec.copy(this.camera.position).sub(this.controls.target);
      const curDist = offset.length();
      if (curDist > 0.1) {
        // Pull out smoothly for cosmic panorama, then glide deliberately & slowly closer in during tree reformation
        const distLerpRate = desiredDist < curDist ? 1.12 : 1.55;
        const nextDist = THREE.MathUtils.lerp(curDist, desiredDist, Math.min(1, wallDt * distLerpRate));
        offset.multiplyScalar(nextDist / curDist);
        this.camera.position.copy(this.controls.target).add(offset);
      }
    }

    if (this.lightWaveActive && !this.isFrozen) {
      this.lightWave += wallDt * 0.72;
      if (this.lightWave > 1.45) {
        this.lightWave = 0;
        this.lightWaveActive = false;
      }
    }

    // Resume auto-rotation quickly (0.75s) after manual drag unless explicitly frozen
    if (!this.isFrozen && !this.isDragging && !this.controls.autoRotate) {
      this.userIdleTimer += wallDt;
      if (this.userIdleTimer > 0.75) {
        this.controls.autoRotate = true;
      }
    }

    // Smooth optional Medical Imaging X-Ray/MRI scan transition
    this.imagingMix += (this.imagingTarget - this.imagingMix) * Math.min(1, wallDt * 2.8);
    if (Math.abs(this.imagingTarget - this.imagingMix) < 0.002) {
      this.imagingMix = this.imagingTarget;
    }
    const camYaw = Math.atan2(this.camera.position.x, this.camera.position.z);
    const effectiveImagingMix = this.imagingMix * Math.max(0, 1 - this.morphValue * 1.45);
    const scanY = this.imagingScanOverlay.update(this.elapsed, effectiveImagingMix, camYaw);

    // Update GPU shader uniforms
    this.treeMaterial.uniforms.uTime.value = this.elapsed;
    this.treeMaterial.uniforms.uMorph.value = this.morphValue;
    this.treeMaterial.uniforms.uReveal.value = this.revealValue;
    this.treeMaterial.uniforms.uThemeMix.value = this.themeMix;
    this.treeMaterial.uniforms.uLightWave.value = this.lightWave;
    this.treeMaterial.uniforms.uBurstImpulse.value = this.starburstPulse;
    this.treeMaterial.uniforms.uScanMix.value = effectiveImagingMix;
    this.treeMaterial.uniforms.uScanY.value = scanY;

    // Update Crystal Starfield Cosmos Centerpiece (central diamond, 6 tilted orbital light rings & faceted ice prisms)
    const cosmosOpen = THREE.MathUtils.smoothstep(this.morphValue, 0.05, 0.92);
    this.cosmosCenterpiece.update(this.elapsed, cosmosOpen, this.starburstPulse, this.themeMix);

    this.floorMaterial.uniforms.uTime.value = this.elapsed;
    this.floorMaterial.uniforms.uMorph.value = this.morphValue;
    this.floorMaterial.uniforms.uReveal.value = this.revealValue;
    this.floorMaterial.uniforms.uThemeMix.value = this.themeMix;

    this.lakeMaterial.uniforms.uTime.value = this.elapsed;
    this.lakeMaterial.uniforms.uMorph.value = this.morphValue;
    this.lakeMaterial.uniforms.uThemeMix.value = this.themeMix;

    // Subtle outer thread in Emerald mode (lets golden particle garland lead), crisp bright ribbons in Frost mode
    const ribbonVis = Math.max(0, 1 - this.morphValue * 1.45);
    this.primaryRibbonMat.uniforms.uTime.value = this.elapsed;
    this.primaryRibbonMat.uniforms.uOpacity.value =
      ribbonVis * THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.28, 0.88, this.themeMix), 0.56, effectiveImagingMix);
    if (effectiveImagingMix > 0.002) {
      this.tmpColor.set('#ffbe5c').lerp(this.tmpColor2.set('#d2e8ff'), this.themeMix).lerp(this.tmpColor2.set('#66e4ff'), effectiveImagingMix);
      this.primaryRibbonMat.uniforms.uColorA.value.copy(this.tmpColor);
    } else if (Math.abs(this.themeTarget - this.themeMix) <= 0.001) {
      this.tmpColor.set('#ffbe5c').lerp(this.tmpColor2.set('#d2e8ff'), this.themeMix);
      this.primaryRibbonMat.uniforms.uColorA.value.copy(this.tmpColor);
    }
    this.secondaryRibbonMat.uniforms.uTime.value = this.elapsed;
    this.secondaryRibbonMat.uniforms.uOpacity.value = ribbonVis * THREE.MathUtils.lerp(0.14, 0.6, this.themeMix);

    this.snowMaterial.uniforms.uTime.value = this.elapsed;
    this.crystalFlakeMaterial.uniforms.uTime.value = this.elapsed;
    this.crystalFlakeMaterial.uniforms.uThemeMix.value = this.themeMix;
    this.fireflyMaterial.uniforms.uTime.value = this.elapsed;
    this.fireflyMaterial.uniforms.uReveal.value = this.revealValue;
    this.skyMaterial.uniforms.uTime.value = this.elapsed;
    this.skyMaterial.uniforms.uThemeMix.value = this.themeMix;

    // 3D Glowing Golden Particle Heart: always billboard-faces the orbiting camera with subtle graceful sway
    // so the full ♥ heart silhouette is unmistakably visible from every 360° angle (never viewed edge-on!)
    const heartRaw = THREE.MathUtils.clamp((this.storyTime - ACT5_FINALE_START) / 2.25, 0, 1);
    const heartEase = 1 - Math.pow(1 - heartRaw, 3);
    this.heartMaterial.uniforms.uTime.value = this.elapsed;
    this.heartMaterial.uniforms.uHeartProgress.value = heartEase;
    this.heartMaterial.uniforms.uOpacity.value = Math.max(0, 1 - this.morphValue * 1.5);
    this.heartPoints.rotation.y = camYaw + Math.sin(this.elapsed * 0.65) * 0.14;

    // Inner candlelight glow
    const innerGlowVis = THREE.MathUtils.smoothstep(this.revealValue, 0.2, 0.85) * Math.max(0, 1 - this.morphValue * 1.2);
    for (let i = 0; i < this.innerGlowSprites.length; i++) {
      const g = this.innerGlowSprites[i];
      const breathe = 0.92 + 0.08 * Math.sin(this.elapsed * 0.85 + i * 1.7);
      (g.sprite.material as THREE.SpriteMaterial).opacity = g.baseOpacity * innerGlowVis * breathe;
    }

    // 8-Pointed Crystal Crown Star topper (yields cleanly to central luminous diamond during Crystal Cosmos act)
    const revealFront = this.revealValue * 1.56 - 0.04;
    const starY = THREE.MathUtils.lerp(4.02, 1.15, this.morphValue);
    this.topStarGroup.position.y = starY;
    this.topStarBladesGroup.rotation.y = this.elapsed * 0.48;
    const rawStar = THREE.MathUtils.clamp((revealFront - 0.82) / 0.24, 0, 1);
    const starReveal = 1 - Math.pow(1 - rawStar, 3);
    const starCosmosFade = 1 - THREE.MathUtils.smoothstep(this.morphValue, 0.06, 0.42);
    const starVisScale = this.isLit ? starReveal * starCosmosFade : 0.0001;
    this.topStarGroup.scale.setScalar(Math.max(0.0001, starVisScale));

    // Synchronized swirl rotation for floating ornaments & star charms during tree <-> cosmos vortex
    const vortexSwirl = Math.sin(this.morphValue * Math.PI) * 1.45 + this.morphValue * this.elapsed * 0.08;
    const vortexCos = Math.cos(vortexSwirl);
    const vortexSin = Math.sin(vortexSwirl);
    const charmCosmosDamp = THREE.MathUtils.lerp(1.0, 0.56, this.morphValue);

    // Twinkling mini star charms
    for (const c of this.starCharms) {
      this.tmpVec.lerpVectors(c.pos, c.nebPos, this.morphValue);
      if (this.morphValue > 0.002) {
        const rx = this.tmpVec.x * vortexCos - this.tmpVec.z * vortexSin;
        const rz = this.tmpVec.x * vortexSin + this.tmpVec.z * vortexCos;
        this.tmpVec.x = rx;
        this.tmpVec.z = rz;
      }
      c.sprite.position.copy(this.tmpVec);
      const normH = THREE.MathUtils.clamp((c.pos.y + 2.32) / 6.18, 0, 1);
      const rawC = THREE.MathUtils.clamp((revealFront - (normH - 0.04)) / 0.34, 0, 1);
      const cReveal = 1 - Math.pow(1 - rawC, 3);
      const twinkle = 0.7 + 0.36 * (0.5 + 0.5 * Math.sin(this.elapsed * 1.7 + c.phase));
      const scale = this.isLit ? c.baseScale * cReveal * twinkle * charmCosmosDamp : 0.0001;
      c.sprite.scale.setScalar(Math.max(0.0001, scale));
    }

    // Glossy baubles (8 clickable wishing ornaments + 34 festive mini ornaments)
    for (const o of this.ornaments) {
      this.tmpVec.lerpVectors(o.anchor.position, o.anchor.nebulaPosition, this.morphValue);
      if (this.morphValue > 0.002) {
        const rx = this.tmpVec.x * vortexCos - this.tmpVec.z * vortexSin;
        const rz = this.tmpVec.x * vortexSin + this.tmpVec.z * vortexCos;
        this.tmpVec.x = rx;
        this.tmpVec.z = rz;
      }
      this.tmpVec.y += Math.sin(this.elapsed * 1.0 + o.phase) * 0.016;
      o.group.position.copy(this.tmpVec);

      const normH = THREE.MathUtils.clamp((o.anchor.position.y + 2.32) / 6.18, 0, 1);
      const rawOrb = THREE.MathUtils.clamp((revealFront - (normH - 0.06)) / 0.34, 0, 1);
      const orbReveal = 1 - Math.pow(1 - rawOrb, 3);
      const baseScale = this.isLit ? orbReveal : 0.0001;
      o.group.scale.setScalar(Math.max(0.0001, baseScale));

      const haloBase = o.decorative ? 0.2 : o.opened ? 0.46 : 0.38;
      o.haloSprite.scale.set(haloBase, haloBase, 1);
    }

    // Keep cinema Finale screen-space offset responsive across resize, freeze & nebula transitions
    const viewW = this.container.clientWidth || window.innerWidth;
    const viewH = this.container.clientHeight || window.innerHeight;
    let currentOffsetX = 0;
    if (this.isLit && this.storyTime > ACT4_WISH_START) {
      const camT = THREE.MathUtils.clamp((this.storyTime - ACT4_WISH_START) / 3.8, 0, 1);
      const camEase = camT * camT * (3 - 2 * camT);
      const ox = this.finaleViewOffsetX * camEase * (1 - this.morphValue);
      const oy = this.finaleViewOffsetY * camEase * (1 - this.morphValue);
      currentOffsetX = ox;
      if (Math.abs(ox) > 0.5 || Math.abs(oy) > 0.5) {
        this.camera.setViewOffset(viewW, viewH, ox, oy, viewW, viewH);
      } else {
        this.camera.clearViewOffset();
      }
    }

    // Smooth St. Sophia Cathedral horizon Easter Egg reveal + miniature Harbin snowman scale
    this.sophiaReveal += (this.sophiaTarget - this.sophiaReveal) * Math.min(1, wallDt * 1.55);
    if (Math.abs(this.sophiaTarget - this.sophiaReveal) < 0.002) {
      this.sophiaReveal = this.sophiaTarget;
    }
    if (this.sophiaReveal > 0.002 || this.sophiaTarget > 0) {
      this.updateSophiaHorizonPlacement(camYaw, currentOffsetX, viewW);
    }
    this.sophiaMaterial.uniforms.uTime.value = this.elapsed;
    this.sophiaMaterial.uniforms.uReveal.value = this.sophiaReveal * Math.max(0, 1 - this.morphValue * 1.4);

    const snowmanReveal = THREE.MathUtils.smoothstep(this.revealValue, 0.14, 0.34);
    const snowmanScale = this.isLit ? snowmanReveal * Math.max(0, 1 - this.morphValue * 1.4) : 0.0001;
    this.harbinSnowmanGroup.scale.setScalar(Math.max(0.0001, snowmanScale));

    this.updateEffects(this.isFrozen ? rawDt * 0.14 : rawDt);
    this.controls.update();
    this.composer.render();

    // Sync 2D Star-Pen Sky Calligraphy & Chinese Greeting with 3D Finale clock
    const finaleClock = this.isLit ? this.storyTime - ACT5_FINALE_START : -1;
    const skyVisibility = Math.max(0, 1 - this.morphValue * 1.35);
    const crownScreen = this.getCrownScreenPosition();
    this.skyCalligraphy.render(finaleClock, this.isFrozen ? 0 : wallDt, this.elapsed, crownScreen, skyVisibility);
  };

  public dispose(): void {
    window.cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointermove', this.handlePointerMove);
    this.cosmosCenterpiece.dispose();
    this.imagingScanOverlay.dispose();
    this.skyCalligraphy.dispose();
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
