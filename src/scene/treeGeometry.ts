import * as THREE from 'three';

export interface OrnamentAnchor {
  position: THREE.Vector3;
  nebulaPosition: THREE.Vector3;
  color: number;
  variant: 'gold' | 'ice' | 'rose' | 'secret';
  isSecret?: boolean;
  wishIndex: number;
}

export interface TreeBuildOptions {
  isMobile: boolean;
}

// Romantic Winter Palette: Frosted Silver-Blue Snow + Candlelit Champagne Gold + Soft Blush Rose-Pearl
const PALETTE = {
  deepFrostShadow: new THREE.Color('#3b5a8e'),
  glacialBlue: new THREE.Color('#7ca6db'),
  silverBlue: new THREE.Color('#b6d4f7'),
  iceWhite: new THREE.Color('#eaf4ff'),
  diamondWhite: new THREE.Color('#ffffff'),
  frostLavender: new THREE.Color('#d4ccf7'),
  blushSnow: new THREE.Color('#fbd4e2'),

  // Warm romantic candlelight fairy-light garlands & glowing bokeh bulbs
  candleGold: new THREE.Color('#ffd384'),
  champagneWarm: new THREE.Color('#ffebc2'),
  softAmber: new THREE.Color('#ffba6b'),
  ivoryGlow: new THREE.Color('#fff7e3'),
  rosePearl: new THREE.Color('#f9c6d8'),
};

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Generate a romantic shimmering winter-galaxy nebula coordinate for morphing.
 */
function sampleNebulaPoint(indexRatio: number): THREE.Vector3 {
  const armCount = 3;
  const arm = Math.floor(Math.random() * armCount);
  const radial = Math.pow(Math.random(), 0.62) * 6.8 + 0.65;
  const armAngle = (arm / armCount) * Math.PI * 2 + radial * 0.72 + randomRange(-0.55, 0.55);
  const spreadY = (Math.random() - 0.5) * (2.6 + (1 - radial / 7.6) * 2.8);
  const tilt = 0.26;
  const x = Math.cos(armAngle) * radial + randomRange(-0.34, 0.34);
  const z = Math.sin(armAngle) * radial + randomRange(-0.34, 0.34);
  const y = spreadY + Math.sin(armAngle + indexRatio * 6.28) * radial * tilt + 0.55;
  return new THREE.Vector3(x, y, z);
}

/**
 * Compute a point along the iconic hovering thin silver-white outer spiral light filament
 * sweeping gracefully outside the Christmas tree silhouette from bottom to crown.
 */
export function sampleOuterSpiralPoint(t: number, phaseOffset = 0, radiusBoost = 0): THREE.Vector3 {
  const clamped = Math.max(0, Math.min(1, t));
  const turns = 6.25;
  const angle = clamped * turns * Math.PI * 2 + phaseOffset;
  const baseR = Math.pow(Math.max(0, 1 - clamped), 0.86) * (3.48 + radiusBoost) + 0.14;
  const rx = baseR * (1.0 + 0.08 * Math.sin(clamped * 9.0 + phaseOffset));
  const rz = baseR * (0.94 + 0.06 * Math.cos(clamped * 7.0 + phaseOffset));
  const y = -2.18 + clamped * 6.12 + Math.sin(angle + clamped * 4.0) * 0.09 * (1 - clamped);
  return new THREE.Vector3(Math.cos(angle) * rx, y, Math.sin(angle) * rz);
}

/**
 * Build a razor-thin continuous luminous 3D spiral ribbon tube sweeping outside the tree.
 */
export function buildOuterSpiralRibbonGeometry(
  isMobile: boolean,
  phaseOffset = 0,
  radiusBoost = 0,
  tubeRadius = 0.0125
): THREE.TubeGeometry {
  const sampleCount = isMobile ? 210 : 320;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    pts.push(sampleOuterSpiralPoint(i / sampleCount, phaseOffset, radiusBoost));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubularSegments = isMobile ? 360 : 560;
  const radialSegments = 5;
  return new THREE.TubeGeometry(curve, tubularSegments, tubeRadius, radialSegments, false);
}

/**
 * Build the rich, romantic winter 3D particle Christmas tree:
 * - Layer 0: Lush frosted silver-blue snow pine boughs kissed with subtle blush-lavender sunset frost
 * - Layer 1: Draped warm candlelit champagne-gold fairy-light swag garlands + bright twinkling fairy bulbs
 * - Layer 2: Soft glowing warm-gold & rose-pearl bokeh fairy-light orbs nestled inside the boughs
 */
export function buildTreeParticleGeometry(options: TreeBuildOptions): THREE.BufferGeometry {
  const foliageCount = options.isMobile ? 13000 : 22000;
  const garlandCount = options.isMobile ? 2500 : 4000;
  const bokehBulbCount = options.isMobile ? 420 : 680;
  const total = foliageCount + garlandCount + bokehBulbCount;

  const positions = new Float32Array(total * 3);
  const nebulaPositions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const sizes = new Float32Array(total);
  const seeds = new Float32Array(total);
  const layers = new Float32Array(total);

  const treeBaseY = -2.35;
  const treeHeight = 6.25;
  const maxBaseRadius = 2.86;
  const tierCount = 11;

  const tmpColor = new THREE.Color();
  let cursor = 0;

  // 1. Ultra-fine frosted silver-blue pine foliage kissed with dreamy winter blush & warm golden frost
  for (let i = 0; i < foliageCount; i++) {
    const rawT = 1 - Math.pow(Math.random(), 0.56);
    const t = rawT * 0.985;

    const tierPhase = (t * tierCount) % 1;
    const tierFlare = 0.7 + 0.36 * Math.pow(1 - tierPhase, 0.58);

    const coneProfile = Math.pow(1 - t, 0.95) * (1.0 + 0.12 * Math.pow(1 - t, 3.0));
    const coneRadius = coneProfile * maxBaseRadius * tierFlare;

    const angle = Math.random() * Math.PI * 2;
    const lobeCount = 7 + Math.floor((1 - t) * 3);
    const branchLobe = 0.85 + 0.17 * Math.cos(angle * lobeCount + Math.floor(t * tierCount) * 1.27);

    const shellBias = Math.random() < 0.78 ? Math.pow(Math.random(), 0.22) : Math.random();
    const r = coneRadius * branchLobe * shellBias;

    const droop = (r / Math.max(0.3, maxBaseRadius)) * 0.34 * (1 - t * 0.42);
    const y = treeBaseY + t * treeHeight - droop + randomRange(-0.06, 0.06);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;

    positions[cursor * 3] = x;
    positions[cursor * 3 + 1] = y;
    positions[cursor * 3 + 2] = z;

    const neb = sampleNebulaPoint(i / total);
    nebulaPositions[cursor * 3] = neb.x;
    nebulaPositions[cursor * 3 + 1] = neb.y;
    nebulaPositions[cursor * 3 + 2] = neb.z;

    const rnd = Math.random();
    if (shellBias < 0.44) {
      // Deep velvet winter twilight shadow inside boughs
      tmpColor.copy(PALETTE.deepFrostShadow).lerp(PALETTE.glacialBlue, Math.random() * 0.85);
    } else if (shellBias > 0.89 && rnd < 0.22) {
      // Tender romantic winter-blush & lavender frost kissing the snowy tips
      tmpColor.copy(PALETTE.blushSnow).lerp(PALETTE.iceWhite, 0.35 + Math.random() * 0.45);
    } else if (shellBias > 0.86 && rnd < 0.62) {
      // Sparkling diamond white snow-frost tips
      tmpColor.copy(PALETTE.iceWhite).lerp(PALETTE.diamondWhite, Math.random() * 0.8);
    } else if (rnd < 0.18) {
      tmpColor.copy(PALETTE.frostLavender).lerp(PALETTE.silverBlue, Math.random() * 0.6);
    } else {
      tmpColor.copy(PALETTE.glacialBlue).lerp(PALETTE.silverBlue, Math.random() * 0.9);
    }

    // Subtle warm candlelit frost sheen blending softly toward upper spire
    if (t > 0.72 && rnd < 0.26) {
      tmpColor.lerp(PALETTE.champagneWarm, (t - 0.72) * 1.9);
    }

    colors[cursor * 3] = tmpColor.r;
    colors[cursor * 3 + 1] = tmpColor.g;
    colors[cursor * 3 + 2] = tmpColor.b;

    sizes[cursor] = randomRange(0.048, 0.128) * (shellBias > 0.88 && rnd < 0.28 ? 1.32 : 0.95);
    seeds[cursor] = Math.random();
    layers[cursor] = 0;
    cursor++;
  }

  // 2. Lush Draped Candlelit Champagne-Gold Fairy-Light Swag Garlands
  const garlandTurns = 8.2;
  for (let i = 0; i < garlandCount; i++) {
    const u = i / garlandCount;
    const t = Math.pow(u, 0.86) * 0.965;
    const angle = t * Math.PI * 2 * garlandTurns;

    // Graceful catenary swags dipping gently between branch tips
    const swagWave = Math.abs(Math.sin(angle * 2.5));
    const swagDroop = swagWave * 0.21 * (1 - t * 0.5);

    const coneProfile = Math.pow(1 - t, 0.95) * (1.0 + 0.12 * Math.pow(1 - t, 3.0));
    const r = coneProfile * maxBaseRadius * 0.95 + 0.08 + randomRange(-0.045, 0.045);

    const y = treeBaseY + 0.16 + t * (treeHeight - 0.2) - swagDroop + randomRange(-0.025, 0.025);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;

    positions[cursor * 3] = x;
    positions[cursor * 3 + 1] = y;
    positions[cursor * 3 + 2] = z;

    const neb = sampleNebulaPoint(t);
    nebulaPositions[cursor * 3] = neb.x;
    nebulaPositions[cursor * 3 + 1] = neb.y;
    nebulaPositions[cursor * 3 + 2] = neb.z;

    const bulbRnd = Math.random();
    if (bulbRnd < 0.3) {
      tmpColor.copy(PALETTE.ivoryGlow);
    } else if (bulbRnd < 0.68) {
      tmpColor.copy(PALETTE.champagneWarm);
    } else if (bulbRnd < 0.88) {
      tmpColor.copy(PALETTE.candleGold);
    } else {
      tmpColor.copy(PALETTE.rosePearl);
    }

    colors[cursor * 3] = tmpColor.r;
    colors[cursor * 3 + 1] = tmpColor.g;
    colors[cursor * 3 + 2] = tmpColor.b;

    const isBrightBulb = i % 4 === 0;
    sizes[cursor] = isBrightBulb ? randomRange(0.125, 0.19) : randomRange(0.065, 0.11);
    seeds[cursor] = Math.random();
    layers[cursor] = 1;
    cursor++;
  }

  // 3. Soft Dreamy Warm-Gold & Rose-Pearl Fairy-Light Bokeh Orbs nestled inside the snowy boughs
  for (let i = 0; i < bokehBulbCount; i++) {
    const t = Math.pow(Math.random(), 0.72) * 0.9;
    const angle = Math.random() * Math.PI * 2;
    const coneProfile = Math.pow(1 - t, 0.95) * (1.0 + 0.12 * Math.pow(1 - t, 3.0));
    const r = coneProfile * maxBaseRadius * randomRange(0.55, 1.05) + 0.06;
    const y = treeBaseY + 0.15 + t * (treeHeight - 0.35) + randomRange(-0.1, 0.1);

    positions[cursor * 3] = Math.cos(angle) * r;
    positions[cursor * 3 + 1] = y;
    positions[cursor * 3 + 2] = Math.sin(angle) * r;

    const neb = sampleNebulaPoint(Math.random());
    nebulaPositions[cursor * 3] = neb.x;
    nebulaPositions[cursor * 3 + 1] = neb.y;
    nebulaPositions[cursor * 3 + 2] = neb.z;

    const rnd = Math.random();
    if (rnd < 0.48) {
      tmpColor.copy(PALETTE.candleGold);
    } else if (rnd < 0.78) {
      tmpColor.copy(PALETTE.softAmber).lerp(PALETTE.champagneWarm, 0.45);
    } else {
      tmpColor.copy(PALETTE.rosePearl);
    }

    colors[cursor * 3] = tmpColor.r;
    colors[cursor * 3 + 1] = tmpColor.g;
    colors[cursor * 3 + 2] = tmpColor.b;

    // Larger soft-bokeh warm fairy lights glowing tenderly from within the snow
    sizes[cursor] = randomRange(0.18, 0.31);
    seeds[cursor] = Math.random();
    layers[cursor] = 2;
    cursor++;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aNebulaPos', new THREE.BufferAttribute(nebulaPositions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aLayer', new THREE.BufferAttribute(layers, 1));

  return geometry;
}

/**
 * Build floating warm-gold & rose-pearl romantic winter fireflies slowly swirling & rising around the tree.
 */
export function buildFireflyGeometry(options: TreeBuildOptions): THREE.BufferGeometry {
  const count = options.isMobile ? 95 : 165;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const speeds = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const r = randomRange(1.6, 6.2);
    const theta = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = randomRange(-2.2, 5.2);
    positions[i * 3 + 2] = Math.sin(theta) * r;

    sizes[i] = randomRange(0.11, 0.25);
    seeds[i] = Math.random();
    speeds[i] = randomRange(0.12, 0.32);

    const rnd = Math.random();
    if (rnd < 0.55) {
      tmpColor.copy(PALETTE.champagneWarm);
    } else if (rnd < 0.85) {
      tmpColor.copy(PALETTE.rosePearl);
    } else {
      tmpColor.copy(PALETTE.iceWhite);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/**
 * Build the romantic shimmering moonlight-frost & warm champagne snow-pool floor beneath the tree.
 */
export function buildFloorParticleGeometry(options: TreeBuildOptions): THREE.BufferGeometry {
  const count = options.isMobile ? 1600 : 2500;
  const positions = new Float32Array(count * 3);
  const radii = new Float32Array(count);
  const angles = new Float32Array(count);
  const sizes = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const ringIndex = Math.floor(Math.random() * 8);
    const baseR = 0.72 + ringIndex * 0.68 + randomRange(-0.28, 0.28);
    const radius = Math.max(0.28, baseR);
    const angle = Math.random() * Math.PI * 2;

    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = -2.45;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    radii[i] = radius;
    angles[i] = angle;
    sizes[i] = randomRange(0.075, 0.185);

    const mixT = Math.min(1, radius / 5.4);
    const rnd = Math.random();
    if (radius < 3.0 && rnd < 0.42) {
      // Warm candlelit reflection right under the snowy skirt
      tmpColor.copy(PALETTE.champagneWarm).lerp(PALETTE.iceWhite, 0.45);
    } else if (rnd < 0.24) {
      tmpColor.copy(PALETTE.rosePearl).lerp(PALETTE.frostLavender, mixT * 0.6);
    } else {
      tmpColor.copy(PALETTE.silverBlue).lerp(PALETTE.deepFrostShadow, mixT * 0.65);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1));
  geometry.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/**
 * Build gentle multi-depth drifting winter snow (fine snow + soft dreamy bokeh snow dots).
 */
export function buildSnowGeometry(options: TreeBuildOptions): THREE.BufferGeometry {
  const count = options.isMobile ? 750 : 1200;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const speeds = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const isBokeh = i < (options.isMobile ? 32 : 52);
    const r = isBokeh ? randomRange(3.6, 9.0) : randomRange(2.2, 13.5);
    const theta = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = randomRange(-6.0, 8.5);
    positions[i * 3 + 2] = Math.sin(theta) * r;

    sizes[i] = isBokeh ? randomRange(0.26, 0.46) : randomRange(0.06, 0.16);
    seeds[i] = Math.random();
    speeds[i] = isBokeh ? randomRange(0.16, 0.34) : randomRange(0.26, 0.68);

    const rnd = Math.random();
    if (rnd < 0.18) {
      tmpColor.copy(PALETTE.blushSnow).lerp(PALETTE.diamondWhite, 0.55);
    } else if (rnd < 0.76) {
      tmpColor.copy(PALETTE.diamondWhite);
    } else {
      tmpColor.copy(PALETTE.iceWhite);
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/**
 * Build a dedicated layer of slowly tumbling intricate 6-pointed lace crystal snowflakes
 * drifting dreamily around the Christmas tree for storybook winter romance.
 */
export function buildCrystalSnowflakeGeometry(options: TreeBuildOptions): THREE.BufferGeometry {
  const count = options.isMobile ? 65 : 115;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const speeds = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const r = randomRange(2.8, 9.8);
    const theta = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = randomRange(-5.0, 8.0);
    positions[i * 3 + 2] = Math.sin(theta) * r;

    sizes[i] = randomRange(0.24, 0.44);
    seeds[i] = Math.random();
    speeds[i] = randomRange(0.18, 0.42);

    tmpColor.copy(i % 4 === 0 ? PALETTE.champagneWarm : i % 3 === 0 ? PALETTE.blushSnow : PALETTE.iceWhite).lerp(
      PALETTE.diamondWhite,
      0.55
    );
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/**
 * Compute well-distributed 3D positions on the lush tree silhouette for the 8 clickable
 * glossy champagne-gold, frosted glass-blue & blush rose-pearl Christmas baubles (+ optional secret bauble).
 */
export function buildOrnamentAnchors(hasSecret: boolean): OrnamentAnchor[] {
  const anchors: OrnamentAnchor[] = [];
  const variants: Array<'gold' | 'ice' | 'rose'> = ['gold', 'ice', 'rose', 'gold', 'ice', 'rose', 'gold', 'ice'];
  const colorMap = {
    gold: 0xf4d48c,
    ice: 0xb6daf8,
    rose: 0xf6bfd2,
  };

  const count = 8;
  for (let i = 0; i < count; i++) {
    const t = 0.13 + (i / (count - 1)) * 0.58;
    const angle = i * 2.39996 + 0.5;
    const coneProfile = Math.pow(1 - t, 0.95) * (1.0 + 0.12 * Math.pow(1 - t, 3.0));
    const radius = coneProfile * 2.86 * 0.92 + 0.14;
    const y = -2.35 + t * 6.25;
    const pos = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);

    const nebRadius = 3.4 + (i % 3) * 1.15;
    const nebAngle = angle + 0.7;
    const nebPos = new THREE.Vector3(
      Math.cos(nebAngle) * nebRadius,
      -1.1 + (i / count) * 3.8,
      Math.sin(nebAngle) * nebRadius
    );

    const variant = variants[i % variants.length];
    anchors.push({
      position: pos,
      nebulaPosition: nebPos,
      color: colorMap[variant],
      variant,
      wishIndex: i,
    });
  }

  if (hasSecret) {
    const t = 0.56;
    const angle = 0.22;
    const coneProfile = Math.pow(1 - t, 0.95) * (1.0 + 0.12 * Math.pow(1 - t, 3.0));
    const radius = coneProfile * 2.86 * 0.94 + 0.18;
    const y = -2.35 + t * 6.25;
    anchors.push({
      position: new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius),
      nebulaPosition: new THREE.Vector3(0.4, 1.3, 3.2),
      color: 0xffc8dc,
      variant: 'secret',
      isSecret: true,
      wishIndex: -1,
    });
  }

  return anchors;
}
