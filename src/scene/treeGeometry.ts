import * as THREE from 'three';

export type TreeTheme = 'emerald' | 'frost';

export interface OrnamentAnchor {
  position: THREE.Vector3;
  nebulaPosition: THREE.Vector3;
  emeraldColor: number;
  frostColor: number;
  emeraldEmissive: number;
  frostEmissive: number;
  kind: 'ruby' | 'gold' | 'pearl';
  wishIndex: number;
}

export interface TreeBuildOptions {
  isMobile: boolean;
}

// Theme 0: stardust-christmas Luminous Emerald Pine & Warm Amber Gold Palette
const EMERALD_PALETTE = {
  deepPine: new THREE.Color('#0a7838'),
  richEmerald: new THREE.Color('#18ba60'),
  brightMint: new THREE.Color('#4cf296'),
  coolShadow: new THREE.Color('#2c8ee0'),
  amberGold: new THREE.Color('#ffa638'),
  brightGold: new THREE.Color('#ffe08c'),
  warmWhite: new THREE.Color('#fff6dc'),
};

// Theme 1: Romantic Winter Frosted Silver-Blue & Rose-Champagne Palette
const FROST_PALETTE = {
  deepFrost: new THREE.Color('#3b5a8e'),
  glacialBlue: new THREE.Color('#7ca6db'),
  silverBlue: new THREE.Color('#b8d6f9'),
  diamondWhite: new THREE.Color('#ffffff'),
  blushSnow: new THREE.Color('#fbd4e2'),
  frostLavender: new THREE.Color('#d4ccf7'),
  champagneWarm: new THREE.Color('#ffebc2'),
  rosePearl: new THREE.Color('#f9c6d8'),
};

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/**
 * Lush 3D swirling stardust cosmos coordinate for the Act 2 starburst-to-starfield
 * and manual Nebula mode (surrounding the central diamond & floating crystal prisms in deep 3D space).
 */
function sampleNebulaPoint(indexRatio: number): THREE.Vector3 {
  const armCount = 3;
  const arm = Math.floor(Math.random() * armCount);
  const radial = Math.pow(Math.random(), 0.58) * 7.8 + 0.82;
  const armAngle = (arm / armCount) * Math.PI * 2 + radial * 0.66 + randomRange(-0.72, 0.72);
  const spreadY = (Math.random() - 0.5) * (3.6 + (1 - Math.min(1, radial / 8.8)) * 3.4);
  const tilt = 0.24;
  const x = Math.cos(armAngle) * radial + randomRange(-0.42, 0.42);
  const z = Math.sin(armAngle) * radial + randomRange(-0.42, 0.42);
  const y = 1.15 + spreadY + Math.sin(armAngle + indexRatio * 6.28) * radial * tilt;
  return new THREE.Vector3(x, y, z);
}

/**
 * Sample a point along the iconic 5.4-turn golden spiral garland ribbon hugging the outer tree silhouette.
 */
export function sampleSpiralRibbonPoint(t: number, phaseOffset = 0, radiusExtra = 0): THREE.Vector3 {
  const clamped = Math.max(0, Math.min(1, t));
  const turns = 5.4;
  const angle = clamped * turns * Math.PI * 2 + phaseOffset;
  const coneProfile = Math.pow(Math.max(0, 1 - clamped), 0.92) * (1.0 + 0.1 * Math.pow(1 - clamped, 2.5));
  const r = coneProfile * (2.62 + radiusExtra) + 0.14;
  const y = -2.25 + clamped * 6.08 + Math.sin(angle * 1.0 + clamped * 3.5) * 0.06 * (1 - clamped);
  return new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
}

/**
 * Build a fine luminous outer spiral thread tube (shimmering gold in emerald theme, silver-white in frost theme).
 */
export function buildOuterSpiralRibbonGeometry(
  isMobile: boolean,
  phaseOffset = 0,
  radiusExtra = 0.22,
  tubeRadius = 0.011
): THREE.TubeGeometry {
  const sampleCount = isMobile ? 210 : 320;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= sampleCount; i++) {
    pts.push(sampleSpiralRibbonPoint(i / sampleCount, phaseOffset, radiusExtra));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubularSegments = isMobile ? 340 : 520;
  return new THREE.TubeGeometry(curve, tubularSegments, tubeRadius, 5, false);
}

/**
 * Build the lush dual-theme 3D particle Christmas tree inspired by stardust-christmas:
 * - Feathered multi-tier bowed evergreen boughs (staggered branch ribs & lateral pine needle fans, zero rigid rings!)
 * - Dense fine inner evergreen foliage filling the sculptural conical silhouette
 * - 5.4-turn luminous warm amber-gold spiral garland ribbon with focal star glints
 * - Soft candlelit bokeh fairy-light orbs nestled inside the boughs
 * Stores BOTH `aColor` (Emerald Pine & Gold) and `aColorFrost` (Silver-Blue Frost) for instantaneous silky theme morph!
 */
export function buildTreeParticleGeometry(options: TreeBuildOptions): THREE.BufferGeometry {
  const boughSprayCount = options.isMobile ? 9000 : 16000;
  const bodyFoliageCount = options.isMobile ? 11500 : 21000;
  const garlandCount = options.isMobile ? 2800 : 4800;
  const bokehCount = options.isMobile ? 380 : 620;
  const total = boughSprayCount + bodyFoliageCount + garlandCount + bokehCount;

  const positions = new Float32Array(total * 3);
  const nebulaPositions = new Float32Array(total * 3);
  const colorsEmerald = new Float32Array(total * 3);
  const colorsFrost = new Float32Array(total * 3);
  const sizes = new Float32Array(total);
  const seeds = new Float32Array(total);
  const layers = new Float32Array(total);

  const treeBaseY = -2.32;
  const treeHeight = 6.18;
  const maxBaseRadius = 2.66;

  const colE = new THREE.Color();
  const colF = new THREE.Color();
  let cursor = 0;

  // 1. Feathered Bowed Evergreen Bough Sprays (22 staggered tiers of organic outward pine boughs)
  const tierCount = 22;
  let boughWritten = 0;
  for (let tier = 0; tier < tierCount && boughWritten < boughSprayCount; tier++) {
    const tTier = tier / (tierCount - 1);
    const tierY = treeBaseY + 0.16 + tTier * (treeHeight - 0.28);
    const tierMaxR = Math.pow(Math.max(0.03, 1 - tTier), 0.92) * maxBaseRadius * (1.0 + 0.1 * Math.pow(1 - tTier, 2.5));
    const boughsInTier = Math.max(5, Math.round(13 - tTier * 8));
    const quotaPerTier = Math.floor((boughSprayCount - boughWritten) / (tierCount - tier));
    const ptsPerBough = Math.max(12, Math.floor(quotaPerTier / boughsInTier));

    for (let b = 0; b < boughsInTier && boughWritten < boughSprayCount; b++) {
      // Staggered golden-angle twist per tier eliminates flat horizontal rings
      const baseAngle = (b / boughsInTier) * Math.PI * 2 + tier * 2.39996 + randomRange(-0.12, 0.12);
      const boughLen = tierMaxR * randomRange(0.84, 1.08);
      const boughPitchOffset = randomRange(-0.08, 0.08);

      for (let p = 0; p < ptsPerBough && boughWritten < boughSprayCount; p++) {
        const u = Math.pow(Math.random(), 0.65); // 0 = trunk, 1 = bough tip
        const dist = u * boughLen;
        // Bowed drooping pine bough spine + feathered lateral needle spray fanning on left/right
        const sideSign = Math.random() < 0.5 ? -1 : 1;
        const vaneSpread = (0.04 + (1 - Math.abs(u - 0.62)) * 0.24) * (1 - tTier * 0.55) * Math.random();
        const lateralAngle = baseAngle + sideSign * (vaneSpread / Math.max(0.25, dist + 0.22));
        const r = Math.max(0.03, dist + randomRange(-0.04, 0.04));

        // Natural upward lift near base then gentle downward bow at branch tip
        const bow = Math.sin(u * Math.PI) * 0.08 - u * u * 0.34 * (1 - tTier * 0.48);
        const y = tierY + boughPitchOffset + bow + randomRange(-0.045, 0.045);
        const x = Math.cos(lateralAngle) * r;
        const z = Math.sin(lateralAngle) * r;

        positions[cursor * 3] = x;
        positions[cursor * 3 + 1] = y;
        positions[cursor * 3 + 2] = z;

        const neb = sampleNebulaPoint(cursor / total);
        nebulaPositions[cursor * 3] = neb.x;
        nebulaPositions[cursor * 3 + 1] = neb.y;
        nebulaPositions[cursor * 3 + 2] = neb.z;

        // Emerald theme shading: deep pine inner -> radiant emerald mid -> mint/cyan luminous tips
        const rnd = Math.random();
        if (u > 0.82 && rnd < 0.48) {
          colE.copy(EMERALD_PALETTE.brightMint).lerp(EMERALD_PALETTE.warmWhite, Math.random() * 0.24);
        } else if (rnd < 0.16) {
          colE.copy(EMERALD_PALETTE.coolShadow).lerp(EMERALD_PALETTE.richEmerald, Math.random() * 0.55);
        } else {
          colE.copy(EMERALD_PALETTE.deepPine).lerp(EMERALD_PALETTE.richEmerald, 0.28 + u * 0.68);
        }

        // Frost theme shading: deep frost blue -> silver-blue -> diamond-white & subtle blush tips
        if (u > 0.84 && rnd < 0.24) {
          colF.copy(FROST_PALETTE.blushSnow).lerp(FROST_PALETTE.diamondWhite, 0.4);
        } else if (u > 0.78) {
          colF.copy(FROST_PALETTE.silverBlue).lerp(FROST_PALETTE.diamondWhite, Math.random() * 0.78);
        } else {
          colF.copy(FROST_PALETTE.deepFrost).lerp(FROST_PALETTE.glacialBlue, 0.3 + u * 0.68);
        }

        colorsEmerald[cursor * 3] = colE.r;
        colorsEmerald[cursor * 3 + 1] = colE.g;
        colorsEmerald[cursor * 3 + 2] = colE.b;

        colorsFrost[cursor * 3] = colF.r;
        colorsFrost[cursor * 3 + 1] = colF.g;
        colorsFrost[cursor * 3 + 2] = colF.b;

        sizes[cursor] = randomRange(0.072, 0.165) * (u > 0.86 ? 1.28 : 0.96);
        seeds[cursor] = Math.random();
        layers[cursor] = 0;
        cursor++;
        boughWritten++;
      }
    }
  }

  // 2. Dense Fine Inner & Outer Silhouette Foliage Spray (gives lush velvety conical mass)
  const remainingFoliage = boughSprayCount - boughWritten + bodyFoliageCount;
  for (let i = 0; i < remainingFoliage; i++) {
    const rawT = 1 - Math.pow(Math.random(), 0.56);
    const t = rawT * 0.985;
    const coneProfile = Math.pow(1 - t, 0.92) * (1.0 + 0.11 * Math.pow(1 - t, 2.6));
    const whorl = 0.88 + 0.14 * Math.sin(t * 28.0);
    const maxR = coneProfile * maxBaseRadius * whorl;

    const angle = Math.random() * Math.PI * 2;
    const lobe = 0.88 + 0.14 * Math.cos(angle * 7 + t * 14.0);
    const shellBias = Math.random() < 0.74 ? Math.pow(Math.random(), 0.24) : Math.random();
    const r = maxR * lobe * shellBias;

    const droop = (r / maxBaseRadius) * 0.28 * (1 - t * 0.45);
    const y = treeBaseY + t * treeHeight - droop + randomRange(-0.06, 0.06);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;

    positions[cursor * 3] = x;
    positions[cursor * 3 + 1] = y;
    positions[cursor * 3 + 2] = z;

    const neb = sampleNebulaPoint(cursor / total);
    nebulaPositions[cursor * 3] = neb.x;
    nebulaPositions[cursor * 3 + 1] = neb.y;
    nebulaPositions[cursor * 3 + 2] = neb.z;

    const rnd = Math.random();
    if (shellBias < 0.45) {
      colE.copy(EMERALD_PALETTE.deepPine).lerp(EMERALD_PALETTE.richEmerald, Math.random() * 0.5);
      colF.copy(FROST_PALETTE.deepFrost).lerp(FROST_PALETTE.glacialBlue, Math.random() * 0.7);
    } else if (shellBias > 0.88 && rnd < 0.42) {
      colE.copy(EMERALD_PALETTE.brightMint).lerp(EMERALD_PALETTE.brightGold, Math.random() * 0.22);
      colF.copy(FROST_PALETTE.silverBlue).lerp(FROST_PALETTE.diamondWhite, 0.45 + Math.random() * 0.5);
    } else if (rnd < 0.16) {
      colE.copy(EMERALD_PALETTE.coolShadow).lerp(EMERALD_PALETTE.brightMint, Math.random() * 0.45);
      colF.copy(FROST_PALETTE.frostLavender).lerp(FROST_PALETTE.silverBlue, Math.random() * 0.65);
    } else {
      colE.copy(EMERALD_PALETTE.richEmerald).lerp(EMERALD_PALETTE.brightMint, Math.random() * 0.55);
      colF.copy(FROST_PALETTE.glacialBlue).lerp(FROST_PALETTE.silverBlue, Math.random() * 0.85);
    }

    colorsEmerald[cursor * 3] = colE.r;
    colorsEmerald[cursor * 3 + 1] = colE.g;
    colorsEmerald[cursor * 3 + 2] = colE.b;

    colorsFrost[cursor * 3] = colF.r;
    colorsFrost[cursor * 3 + 1] = colF.g;
    colorsFrost[cursor * 3 + 2] = colF.b;

    sizes[cursor] = randomRange(0.062, 0.145) * (shellBias > 0.88 ? 1.24 : 0.96);
    seeds[cursor] = Math.random();
    layers[cursor] = 0;
    cursor++;
  }

  // 3. 5.4-Turn Luminous Warm Amber-Gold Spiral Garland Ribbon (stardust-christmas signature!)
  for (let i = 0; i < garlandCount; i++) {
    const u = i / garlandCount;
    const t = Math.pow(u, 0.88) * 0.97;
    const pt = sampleSpiralRibbonPoint(t, 0, 0.04);

    // Subtle organic ribbon width + gentle swag drape
    const spread = 0.042 * (1 - t * 0.45);
    const x = pt.x + randomRange(-spread, spread);
    const y = pt.y + randomRange(-spread * 0.7, spread * 0.7);
    const z = pt.z + randomRange(-spread, spread);

    positions[cursor * 3] = x;
    positions[cursor * 3 + 1] = y;
    positions[cursor * 3 + 2] = z;

    const neb = sampleNebulaPoint(t);
    nebulaPositions[cursor * 3] = neb.x;
    nebulaPositions[cursor * 3 + 1] = neb.y;
    nebulaPositions[cursor * 3 + 2] = neb.z;

    const isGlint = i % 9 === 0;
    colE
      .copy(isGlint ? EMERALD_PALETTE.warmWhite : EMERALD_PALETTE.amberGold)
      .lerp(EMERALD_PALETTE.brightGold, isGlint ? 0.35 : Math.random() * 0.55);
    colF
      .copy(isGlint ? FROST_PALETTE.diamondWhite : FROST_PALETTE.champagneWarm)
      .lerp(FROST_PALETTE.rosePearl, Math.random() * 0.35);

    colorsEmerald[cursor * 3] = colE.r;
    colorsEmerald[cursor * 3 + 1] = colE.g;
    colorsEmerald[cursor * 3 + 2] = colE.b;

    colorsFrost[cursor * 3] = colF.r;
    colorsFrost[cursor * 3 + 1] = colF.g;
    colorsFrost[cursor * 3 + 2] = colF.b;

    sizes[cursor] = isGlint ? randomRange(0.14, 0.21) : randomRange(0.068, 0.118);
    seeds[cursor] = Math.random();
    layers[cursor] = 1;
    cursor++;
  }

  // 4. Soft Glowing Warm-Gold & Pearl Bokeh Fairy-Light Orbs nestled inside the pine boughs
  for (let i = 0; i < bokehCount; i++) {
    const t = Math.pow(Math.random(), 0.72) * 0.9;
    const angle = Math.random() * Math.PI * 2;
    const coneProfile = Math.pow(1 - t, 0.92) * (1.0 + 0.1 * Math.pow(1 - t, 2.5));
    const r = coneProfile * maxBaseRadius * randomRange(0.56, 1.02) + 0.05;
    const y = treeBaseY + 0.18 + t * (treeHeight - 0.36) + randomRange(-0.08, 0.08);

    positions[cursor * 3] = Math.cos(angle) * r;
    positions[cursor * 3 + 1] = y;
    positions[cursor * 3 + 2] = Math.sin(angle) * r;

    const neb = sampleNebulaPoint(Math.random());
    nebulaPositions[cursor * 3] = neb.x;
    nebulaPositions[cursor * 3 + 1] = neb.y;
    nebulaPositions[cursor * 3 + 2] = neb.z;

    const rnd = Math.random();
    colE.copy(rnd < 0.7 ? EMERALD_PALETTE.amberGold : EMERALD_PALETTE.brightGold);
    colF.copy(rnd < 0.6 ? FROST_PALETTE.champagneWarm : FROST_PALETTE.rosePearl);

    colorsEmerald[cursor * 3] = colE.r;
    colorsEmerald[cursor * 3 + 1] = colE.g;
    colorsEmerald[cursor * 3 + 2] = colE.b;

    colorsFrost[cursor * 3] = colF.r;
    colorsFrost[cursor * 3 + 1] = colF.g;
    colorsFrost[cursor * 3 + 2] = colF.b;

    sizes[cursor] = randomRange(0.16, 0.27);
    seeds[cursor] = Math.random();
    layers[cursor] = 2;
    cursor++;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aNebulaPos', new THREE.BufferAttribute(nebulaPositions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colorsEmerald, 3));
  geometry.setAttribute('aColorFrost', new THREE.BufferAttribute(colorsFrost, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aLayer', new THREE.BufferAttribute(layers, 1));

  return geometry;
}

/**
 * Build the iconic 3D glowing golden particle heart (flourish) sprouting upward from the 8-point crown star.
 * Two symmetric arcs trace upward from the bottom tip (`aProgress = 0`) to meet at the top dip (`aProgress = 1`).
 */
export function buildHeartParticleGeometry(isMobile: boolean): THREE.BufferGeometry {
  const count = isMobile ? 900 : 1450;
  const positions = new Float32Array(count * 3);
  const progress = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);

  const tmpCol = new THREE.Color();
  const centerY = 4.78;
  const scaleX = 0.052;
  const scaleY = 0.05;

  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    // p in [0, 1]: 0 = bottom heart tip directly above crown star, 1 = top cleft
    const p = Math.random();
    // Standard parametric heart parameter u goes PI (bottom tip) -> 0 (top cleft)
    const u = Math.PI * (1 - p);

    const hx = side * 16 * Math.pow(Math.sin(u), 3) * scaleX;
    const hy = (13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) * scaleY;

    // Gentle ribbon thickness + delicate floating inner stardust halo
    const isHaloDust = Math.random() < 0.24;
    const spread = isHaloDust ? 0.14 : 0.038;
    const jitterX = (Math.random() - 0.5) * spread;
    const jitterY = (Math.random() - 0.5) * spread;
    const jitterZ = (Math.random() - 0.5) * (isHaloDust ? 0.18 : 0.065);

    // Shift bottom cusp (hy = -17 * scaleY) so it starts smoothly just above the crown star
    positions[i * 3] = hx + jitterX;
    positions[i * 3 + 1] = centerY + hy + 0.18 + jitterY;
    positions[i * 3 + 2] = jitterZ;

    progress[i] = p;

    const rnd = Math.random();
    if (rnd < 0.45) {
      tmpCol.set('#ffd57a');
    } else if (rnd < 0.78) {
      tmpCol.set('#ffefb8');
    } else {
      tmpCol.set('#ffc8d8');
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;

    sizes[i] = isHaloDust ? randomRange(0.065, 0.12) : randomRange(0.095, 0.185);
    seeds[i] = Math.random();
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aProgress', new THREE.BufferAttribute(progress, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  return geometry;
}

/**
 * Floating warm-gold & rose-pearl romantic winter fireflies slowly swirling upward around the tree.
 */
export function buildFireflyGeometry(options: TreeBuildOptions): THREE.BufferGeometry {
  const count = options.isMobile ? 90 : 155;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const speeds = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const r = randomRange(1.8, 6.4);
    const theta = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = randomRange(-2.2, 5.4);
    positions[i * 3 + 2] = Math.sin(theta) * r;

    sizes[i] = randomRange(0.1, 0.23);
    seeds[i] = Math.random();
    speeds[i] = randomRange(0.11, 0.28);

    const rnd = Math.random();
    if (rnd < 0.6) {
      tmpColor.copy(EMERALD_PALETTE.brightGold);
    } else if (rnd < 0.85) {
      tmpColor.copy(FROST_PALETTE.rosePearl);
    } else {
      tmpColor.copy(FROST_PALETTE.diamondWhite);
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
 * Shimmering water-reflection stardust rings beneath the tree (emerald-gold in default theme, silver-frost in frost theme).
 */
export function buildFloorParticleGeometry(options: TreeBuildOptions): THREE.BufferGeometry {
  const count = options.isMobile ? 1500 : 2400;
  const positions = new Float32Array(count * 3);
  const radii = new Float32Array(count);
  const angles = new Float32Array(count);
  const sizes = new Float32Array(count);
  const colorsEmerald = new Float32Array(count * 3);
  const colorsFrost = new Float32Array(count * 3);
  const colE = new THREE.Color();
  const colF = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const ringIndex = Math.floor(Math.random() * 8);
    const baseR = 0.7 + ringIndex * 0.68 + randomRange(-0.28, 0.28);
    const radius = Math.max(0.28, baseR);
    const angle = Math.random() * Math.PI * 2;

    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = -2.42;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    radii[i] = radius;
    angles[i] = angle;
    sizes[i] = randomRange(0.075, 0.175);

    const mixT = Math.min(1, radius / 5.4);
    const rnd = Math.random();
    if (radius < 2.9 && rnd < 0.48) {
      colE.copy(EMERALD_PALETTE.amberGold).lerp(EMERALD_PALETTE.brightGold, 0.45);
      colF.copy(FROST_PALETTE.champagneWarm).lerp(FROST_PALETTE.diamondWhite, 0.45);
    } else if (rnd < 0.35) {
      colE.copy(EMERALD_PALETTE.brightMint).lerp(EMERALD_PALETTE.coolShadow, mixT * 0.65);
      colF.copy(FROST_PALETTE.rosePearl).lerp(FROST_PALETTE.frostLavender, mixT * 0.6);
    } else {
      colE.copy(EMERALD_PALETTE.coolShadow).lerp(EMERALD_PALETTE.deepPine, mixT * 0.55);
      colF.copy(FROST_PALETTE.silverBlue).lerp(FROST_PALETTE.deepFrost, mixT * 0.65);
    }

    colorsEmerald[i * 3] = colE.r;
    colorsEmerald[i * 3 + 1] = colE.g;
    colorsEmerald[i * 3 + 2] = colE.b;

    colorsFrost[i * 3] = colF.r;
    colorsFrost[i * 3 + 1] = colF.g;
    colorsFrost[i * 3 + 2] = colF.b;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aRadius', new THREE.BufferAttribute(radii, 1));
  geometry.setAttribute('aAngle', new THREE.BufferAttribute(angles, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colorsEmerald, 3));
  geometry.setAttribute('aColorFrost', new THREE.BufferAttribute(colorsFrost, 3));
  return geometry;
}

/**
 * Multi-depth gentle falling snow + dreamy soft bokeh flakes.
 */
export function buildSnowGeometry(options: TreeBuildOptions): THREE.BufferGeometry {
  const count = options.isMobile ? 700 : 1150;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const speeds = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const isBokeh = i < (options.isMobile ? 28 : 44);
    const r = isBokeh ? randomRange(3.8, 9.2) : randomRange(2.2, 13.8);
    const theta = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = randomRange(-6.0, 8.8);
    positions[i * 3 + 2] = Math.sin(theta) * r;

    sizes[i] = isBokeh ? randomRange(0.24, 0.42) : randomRange(0.06, 0.15);
    seeds[i] = Math.random();
    speeds[i] = isBokeh ? randomRange(0.16, 0.32) : randomRange(0.25, 0.66);

    tmpColor.set(Math.random() < 0.72 ? '#e6f2ff' : '#ffffff');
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
 * Intricate 6-pointed tumbling lace crystal snowflakes.
 */
export function buildCrystalSnowflakeGeometry(options: TreeBuildOptions): THREE.BufferGeometry {
  const count = options.isMobile ? 55 : 95;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);
  const speeds = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const r = randomRange(3.0, 10.0);
    const theta = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = randomRange(-5.0, 8.2);
    positions[i * 3 + 2] = Math.sin(theta) * r;

    sizes[i] = randomRange(0.22, 0.4);
    seeds[i] = Math.random();
    speeds[i] = randomRange(0.18, 0.4);

    tmpColor.set(i % 4 === 0 ? '#fff0d4' : '#eaf5ff');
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
 * Compute well-distributed 3D positions for the 8 clickable starlight wishing baubles:
 * Ruby Red / Warm Amber Gold / Pearl Ice-Blue in Emerald theme -> Rose-Blush / Champagne Gold / Ice-Blue in Frost theme!
 */
export function buildOrnamentAnchors(): OrnamentAnchor[] {
  const anchors: OrnamentAnchor[] = [];
  const kinds: Array<'ruby' | 'gold' | 'pearl'> = ['ruby', 'gold', 'pearl', 'ruby', 'gold', 'pearl', 'gold', 'ruby'];

  const palette = {
    ruby: { eCol: 0xe61c42, eEm: 0x990b24, fCol: 0xf6bfd2, fEm: 0xa8647f },
    gold: { eCol: 0xffb338, eEm: 0xa66210, fCol: 0xf4d68e, fEm: 0x997334 },
    pearl: { eCol: 0x9edbff, eEm: 0x3b7ab8, fCol: 0xc0defa, fEm: 0x426ba0 },
  };

  const count = 8;
  for (let i = 0; i < count; i++) {
    const t = 0.14 + (i / (count - 1)) * 0.58;
    const angle = i * 2.39996 + 0.5;
    const coneProfile = Math.pow(1 - t, 0.92) * (1.0 + 0.1 * Math.pow(1 - t, 2.5));
    const radius = coneProfile * 2.66 * 0.94 + 0.14;
    const y = -2.32 + t * 6.18;
    const pos = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);

    const nebRadius = 2.9 + (i % 3) * 1.45;
    const nebAngle = angle + 0.7;
    const nebPos = new THREE.Vector3(
      Math.cos(nebAngle) * nebRadius,
      -0.8 + (i / count) * 4.2,
      Math.sin(nebAngle) * nebRadius
    );

    const kind = kinds[i % kinds.length];
    const p = palette[kind];
    anchors.push({
      position: pos,
      nebulaPosition: nebPos,
      emeraldColor: p.eCol,
      frostColor: p.fCol,
      emeraldEmissive: p.eEm,
      frostEmissive: p.fEm,
      kind,
      wishIndex: i,
    });
  }

  return anchors;
}

/**
 * Build a dreamy distant stardust silhouette of Harbin's iconic St. Sophia Cathedral (圣索菲亚教堂):
 * - Grand central Russian Byzantine onion dome & tented spire + cross
 * - 4 symmetrical flanking onion domes & arched gables
 * - Warm glowing arched cathedral windows & faint lakeside mirror reflection
 * Remains completely hidden until the user discovers the Harbin Easter Egg!
 */
export function buildSophiaCathedralGeometry(isMobile: boolean): THREE.BufferGeometry {
  const pts: number[] = [];
  const cols: number[] = [];
  const sizes: number[] = [];
  const seeds: number[] = [];

  // Authentic Harbin St. Sophia Cathedral winter-night stardust palette:
  // Snow-frosted emerald Byzantine onion domes, golden Orthodox crosses, warm floodlit brick arches & candlelit windows!
  const domeFrostJade = new THREE.Color('#9eead8');
  const iceOutline = new THREE.Color('#d2ebff');
  const frostWhite = new THREE.Color('#f6fbff');
  const warmBrickGlow = new THREE.Color('#ffd0a6');
  const warmDomeGold = new THREE.Color('#ffdf88');
  const windowAmber = new THREE.Color('#ffbd52');
  const reflBlue = new THREE.Color('#78aee6');
  const tmpCol = new THREE.Color();

  const density = isMobile ? 0.78 : 1.18;

  const pushPt = (x: number, y: number, z: number, col: THREE.Color, size: number): void => {
    pts.push(x, y, z);
    cols.push(col.r, col.g, col.b);
    sizes.push(size);
    seeds.push(Math.random());
  };

  // Helper: trace a Byzantine onion dome outline + curved snow-dusted ribs + Orthodox spire cross
  const addOnionDome = (cx: number, baseY: number, width: number, height: number, hasCross: boolean): void => {
    const segs = Math.round(92 * density);
    for (let i = 0; i <= segs; i++) {
      const u = i / segs; // 0 = base collar, 1 = pointed ogee tip
      const bulge = Math.sin(u * Math.PI) * (1.0 + 0.44 * Math.sin(u * Math.PI * 1.15) * (1 - u));
      const r = width * Math.max(0.025, bulge * Math.pow(1 - u, 0.24));
      const y = baseY + u * height;

      // Crisp left & right onion silhouette contours (frosted Byzantine jade-ice blending into warm gold tip)
      for (const side of [-1, 1]) {
        tmpCol.copy(domeFrostJade).lerp(warmDomeGold, u * 0.62);
        pushPt(cx + side * r, y, randomRange(-0.1, 0.1), tmpCol, randomRange(0.13, 0.2));
      }
      // Curved meridian ribs inside the onion dome so the volume reads like glowing crystal glass
      if (i % 2 === 0) {
        tmpCol.copy(domeFrostJade).lerp(frostWhite, 0.42);
        pushPt(cx - r * 0.45, y, 0.08, tmpCol, randomRange(0.09, 0.14));
        pushPt(cx + r * 0.45, y, 0.08, tmpCol, randomRange(0.09, 0.14));
      }
      if (i % 3 === 0) {
        tmpCol.copy(frostWhite).lerp(warmDomeGold, 0.45);
        pushPt(cx + (Math.random() - 0.5) * r * 0.4, y, 0.1, tmpCol, randomRange(0.08, 0.13));
      }
    }

    // Slender golden Orthodox spire & cross atop the onion dome
    if (hasCross) {
      const tipY = baseY + height;
      const spireH = height * 0.46;
      for (let k = 0; k < 16; k++) {
        pushPt(cx, tipY + (k / 15) * spireH, 0.04, warmDomeGold, 0.15);
      }
      for (let k = -5; k <= 5; k++) {
        pushPt(cx + k * 0.048, tipY + spireH * 0.68, 0.04, warmDomeGold, 0.135);
      }
      // Subtle Orthodox lower diagonal crossbar
      for (let k = -2; k <= 2; k++) {
        pushPt(cx + k * 0.042, tipY + spireH * 0.42 + k * 0.014, 0.04, warmDomeGold, 0.11);
      }
    }
  };

  // Helper: draw a crisp glowing line segment of stardust
  const addSegment = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    count: number,
    colA: THREE.Color,
    colB: THREE.Color,
    size = 0.14
  ): void => {
    const n = Math.max(5, Math.round(count * density));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      tmpCol.copy(colA).lerp(colB, t);
      pushPt(
        x1 + (x2 - x1) * t + randomRange(-0.024, 0.024),
        y1 + (y2 - y1) * t + randomRange(-0.024, 0.024),
        randomRange(-0.09, 0.09),
        tmpCol,
        size * randomRange(0.88, 1.2)
      );
    }
  };

  // Helper: arched warm candlelit cathedral window
  const addArchedWindow = (cx: number, baseY: number, w: number, h: number): void => {
    const n = Math.round(34 * density);
    for (let i = 0; i < n; i++) {
      const rx = (Math.random() - 0.5) * w;
      const ry = Math.random() * h;
      const archTop = h * 0.68 + Math.sqrt(Math.max(0, 1 - Math.pow(rx / (w * 0.52), 2))) * h * 0.32;
      if (ry <= archTop) {
        tmpCol.copy(windowAmber).lerp(warmDomeGold, Math.random() * 0.48);
        pushPt(cx + rx, baseY + ry, 0.06, tmpCol, randomRange(0.14, 0.21));
      }
    }
  };

  // 1. Main cathedral brick facade outline + stepped kokoshnik gables
  addSegment(-3.8, 0.0, 3.8, 0.0, 82, iceOutline, iceOutline, 0.14);
  addSegment(-3.8, 0.0, -3.8, 1.85, 32, warmBrickGlow, frostWhite, 0.14);
  addSegment(3.8, 0.0, 3.8, 1.85, 32, warmBrickGlow, frostWhite, 0.14);
  addSegment(-3.8, 1.85, -1.9, 1.85, 28, frostWhite, warmDomeGold, 0.14);
  addSegment(1.9, 1.85, 3.8, 1.85, 28, warmDomeGold, frostWhite, 0.14);

  // Central drum & tall tented octagonal tower
  addSegment(-1.9, 0.0, -1.9, 2.55, 38, warmBrickGlow, frostWhite, 0.14);
  addSegment(1.9, 0.0, 1.9, 2.55, 38, warmBrickGlow, frostWhite, 0.14);
  addSegment(-1.9, 2.55, 1.9, 2.55, 44, frostWhite, warmDomeGold, 0.14);

  // Tented central spire sloping smoothly into the grand emerald-gold onion dome
  addSegment(-1.45, 2.55, -0.78, 4.15, 32, frostWhite, warmDomeGold, 0.15);
  addSegment(1.45, 2.55, 0.78, 4.15, 32, frostWhite, warmDomeGold, 0.15);
  addSegment(-0.78, 4.15, 0.78, 4.15, 22, warmDomeGold, warmDomeGold, 0.15);

  // Decorative Russian kokoshnik arched gables along the cornice
  for (let gx = -1.2; gx <= 1.21; gx += 0.8) {
    for (let a = 0; a <= 16; a++) {
      const ang = (a / 16) * Math.PI;
      pushPt(gx + Math.cos(ang) * 0.36, 2.55 + Math.sin(ang) * 0.34, 0.05, warmDomeGold, 0.13);
    }
  }
  for (const sideX of [-2.85, 2.85]) {
    for (let a = 0; a <= 14; a++) {
      const ang = (a / 14) * Math.PI;
      pushPt(sideX + Math.cos(ang) * 0.44, 1.85 + Math.sin(ang) * 0.28, 0.05, frostWhite, 0.12);
    }
  }

  // 2. Iconic 5 Russian Byzantine Onion Domes (Grand central + 2 mid flanking + 2 outer corner domes)
  addOnionDome(0, 4.15, 0.96, 1.58, true);
  addOnionDome(-2.32, 2.28, 0.58, 1.0, true);
  addOnionDome(2.32, 2.28, 0.58, 1.0, true);
  addOnionDome(-3.36, 1.86, 0.44, 0.78, true);
  addOnionDome(3.36, 1.86, 0.44, 0.78, true);

  // Supporting drums under flanking domes
  addSegment(-2.74, 1.85, -2.74, 2.28, 12, warmBrickGlow, frostWhite, 0.13);
  addSegment(-1.92, 1.85, -1.92, 2.28, 12, warmBrickGlow, frostWhite, 0.13);
  addSegment(1.92, 1.85, 1.92, 2.28, 12, warmBrickGlow, frostWhite, 0.13);
  addSegment(2.74, 1.85, 2.74, 2.28, 12, warmBrickGlow, frostWhite, 0.13);

  // 3. Warm candlelit arched windows glowing softly through the Harbin winter snow
  addArchedWindow(0, 0.52, 0.62, 1.32);
  addArchedWindow(-0.98, 0.62, 0.45, 1.05);
  addArchedWindow(0.98, 0.62, 0.45, 1.05);
  addArchedWindow(-2.85, 0.55, 0.42, 0.92);
  addArchedWindow(2.85, 0.55, 0.42, 0.92);
  addArchedWindow(0, 2.95, 0.36, 0.72);
  addArchedWindow(-0.62, 2.95, 0.3, 0.64);
  addArchedWindow(0.62, 2.95, 0.3, 0.64);

  // 4. Soft shimmering stardust body fill & poetic mirrored reflection on the frozen Songhua / winter lake
  const fillCount = Math.round(320 * density);
  for (let i = 0; i < fillCount; i++) {
    const x = randomRange(-3.65, 3.65);
    const maxY = Math.abs(x) < 1.85 ? 2.48 : 1.78;
    const y = randomRange(0.08, maxY);
    tmpCol.copy(warmBrickGlow).lerp(iceOutline, 0.52);
    pushPt(x, y, randomRange(-0.14, 0.14), tmpCol, randomRange(0.08, 0.13));
  }

  // Dreamy shimmering mirror reflection below y = 0 on the winter lake
  const reflCount = Math.round(210 * density);
  for (let i = 0; i < reflCount; i++) {
    const x = randomRange(-3.55, 3.55);
    const y = -randomRange(0.14, 1.45);
    tmpCol.copy(Math.abs(x) < 1.65 && Math.random() < 0.5 ? warmDomeGold : reflBlue).multiplyScalar(0.85);
    pushPt(x + Math.sin(y * 8.0) * 0.12, y, 0, tmpCol, randomRange(0.1, 0.16));
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(cols), 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(sizes), 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(seeds), 1));
  return geometry;
}

