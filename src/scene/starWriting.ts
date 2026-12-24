import type { CardConfig } from '../cardConfig';

interface TrailSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  age: number;
  maxAge: number;
  color: string;
}

/**
 * Renders the cinema-style sky finale overlay synchronized with the 3D scene:
 * 1. Glowing pink-gold star pen flies from the 3D crown star's screen coordinate to the upper sky
 * 2. Writes luminous cursive "Merry Christmas" with live stardust trails riding the actual glyph spine
 * 3. Softly reveals the warm serif Chinese greeting & signature ("致 小铄同学" / message / "—— Noah")
 *    directly in the starry sky (zero heavy bottom box!) and stays serene in the permanent Finale state.
 */
export class SkyCalligraphyOverlay {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private config: CardConfig;

  private width = 0;
  private height = 0;
  private dpr = 1;

  // Pre-rendered cursive "Merry Christmas" offscreen glyph + vertical spine for authentic pen tracking
  private titleCanvas: HTMLCanvasElement;
  private titleCtx: CanvasRenderingContext2D;
  private titleBounds = { x: 0, y: 0, w: 0, h: 0 };
  private spineY: Float32Array = new Float32Array(0);

  // Live stardust trail particles emitted by the star-pen
  private sparks: TrailSpark[] = [];
  private lastPenPos: { x: number; y: number } | null = null;
  private lastWriteProgress = 0;

  // Theme tint ('emerald' = warm champagne gold, 'frost' = silver-white & rose gold)
  private theme: 'emerald' | 'frost' = 'emerald';

  constructor(container: HTMLElement, config: CardConfig) {
    this.config = { ...config };

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'sky-writing-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;

    this.titleCanvas = document.createElement('canvas');
    this.titleCtx = this.titleCanvas.getContext('2d')!;

    this.resize();
    window.addEventListener('resize', this.handleResize);
  }

  public setTheme(theme: 'emerald' | 'frost'): void {
    if (this.theme === theme) return;
    this.theme = theme;
    this.bakeTitleGlyph();
  }

  public reset(): void {
    this.sparks.length = 0;
    this.lastPenPos = null;
    this.lastWriteProgress = 0;
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  private handleResize = (): void => {
    this.resize();
  };

  private resize(): void {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.max(1, Math.floor(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * this.dpr));
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this.bakeTitleGlyph();
  }

  /**
   * Render "Merry Christmas" onto an offscreen canvas and scan its exact pixel alpha spine.
   * On desktop/landscape, frames cleanly on the right-side open starry sky opposite the shifted tree+heart!
   * On portrait mobile, floats cleanly in the top starry sky above the 3D golden heart!
   */
  private bakeTitleGlyph(): void {
    const isLandscape = this.width >= this.height * 1.05 && this.width >= 760;
    const isNarrowPhone = !isLandscape && this.width < 560;
    const fontSize = Math.round(
      isLandscape
        ? Math.max(40, Math.min(62, this.width * 0.045))
        : isNarrowPhone
          ? Math.max(25, Math.min(35, (this.width - 64) * 0.102))
          : Math.max(36, Math.min(48, this.width * 0.068))
    );
    const padX = Math.round(fontSize * 0.56);
    const padY = Math.round(fontSize * 0.44);

    const fontSpec = `italic 400 ${fontSize}px "Snell Roundhand", "Segoe Script", "Apple Chancery", "Brush Script MT", Georgia, "Palatino Linotype", serif`;
    this.titleCtx.font = fontSpec;
    const measured = this.titleCtx.measureText('Merry Christmas');
    const cw = Math.ceil(measured.width + padX * 2);
    const ch = Math.ceil(fontSize * 1.56 + padY);

    this.titleCanvas.width = Math.max(1, cw);
    this.titleCanvas.height = Math.max(1, ch);

    const tctx = this.titleCtx;
    tctx.clearRect(0, 0, cw, ch);
    tctx.font = fontSpec;
    tctx.textAlign = 'center';
    tctx.textBaseline = 'middle';

    tctx.shadowColor = this.theme === 'emerald' ? 'rgba(255, 192, 92, 0.85)' : 'rgba(216, 206, 255, 0.82)';
    tctx.shadowBlur = 18;
    tctx.fillStyle = this.theme === 'emerald' ? '#fff4f7' : '#f7fbff';
    tctx.fillText('Merry Christmas', cw / 2, ch / 2);

    tctx.shadowBlur = 6;
    tctx.fillStyle = '#ffffff';
    tctx.fillText('Merry Christmas', cw / 2, ch / 2);

    // Cinema side-by-side on desktop/landscape tablet; safely centered below "Noah" & clear of right dock on portrait phone/tablet!
    const rightSafeMargin = isLandscape ? 68 : isNarrowPhone ? 52 : 64;
    const anchorCenterX = isLandscape
      ? this.width * 0.67
      : isNarrowPhone
        ? (this.width - rightSafeMargin + 12) * 0.5
        : this.width * 0.5;
    const topOffset = isLandscape
      ? Math.max(96, this.height * 0.26)
      : isNarrowPhone
        ? Math.max(70, this.height * 0.086)
        : Math.max(78, this.height * 0.072);
    this.titleBounds = {
      x: Math.max(10, Math.min(this.width - cw - rightSafeMargin, anchorCenterX - cw / 2)),
      y: topOffset,
      w: cw,
      h: ch,
    };

    // Scan alpha spine for pen-tip tracking
    const imgData = tctx.getImageData(0, 0, cw, ch).data;
    this.spineY = new Float32Array(cw);
    let lastValidY = ch / 2;
    for (let x = 0; x < cw; x++) {
      let sumY = 0;
      let count = 0;
      for (let y = 0; y < ch; y += 2) {
        const alpha = imgData[(y * cw + x) * 4 + 3];
        if (alpha > 110) {
          sumY += y;
          count++;
        }
      }
      if (count > 0) {
        lastValidY = sumY / count;
      }
      this.spineY[x] = lastValidY;
    }
  }

  private spawnPenSparks(x: number, y: number, count: number): void {
    const palette =
      this.theme === 'emerald'
        ? ['#fff5dc', '#ffd180', '#ffc4d8', '#ffffff']
        : ['#ffffff', '#dceeff', '#ffd4e6', '#ffebc2'];

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 12 + Math.random() * 44;
      this.sparks.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd + 10,
        size: 1.4 + Math.random() * 2.6,
        age: 0,
        maxAge: 0.45 + Math.random() * 0.55,
        color: palette[Math.floor(Math.random() * palette.length)],
      });
    }
    if (this.sparks.length > 260) {
      this.sparks.splice(0, this.sparks.length - 260);
    }
  }

  private drawStarPen(x: number, y: number, alpha: number, time: number): void {
    if (alpha <= 0.01) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;

    // Soft pink-gold pen aura
    const r = 20 + Math.sin(time * 12) * 3;
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(0.25, 'rgba(255, 224, 178, 0.82)');
    grad.addColorStop(0.6, 'rgba(255, 176, 206, 0.28)');
    grad.addColorStop(1, 'rgba(255, 176, 206, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Crisp 4-point cross star flare
    ctx.strokeStyle = 'rgba(255, 250, 244, 0.95)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(18, 0);
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 18);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Render one frame of the sky finale calligraphy & greeting.
   * @param finaleClock Seconds elapsed since the star-pen Finale act began (`< 0` means hidden).
   * @param dt Frame delta seconds.
   * @param elapsed Total scene elapsed seconds.
   * @param crownScreen Projected 2D screen coordinates of the 3D crystal crown star.
   * @param visibility Overall opacity multiplier (e.g., fades gracefully if scattered to nebula).
   */
  public render(
    finaleClock: number,
    dt: number,
    elapsed: number,
    crownScreen: { x: number; y: number },
    visibility: number
  ): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    if (finaleClock < 0 || visibility <= 0.005) {
      this.sparks.length = 0;
      this.lastPenPos = null;
      this.lastWriteProgress = 0;
      return;
    }

    const { x: bx, y: by, w: bw, h: bh } = this.titleBounds;
    // Actual visible glyph horizontal padding inside titleCanvas
    const inkStartX = bw * 0.08;
    const inkEndX = bw * 0.92;

    // Phase 1 (0.0 -> 0.65s): Star pen arcs gracefully from the 3D crown star to the start of "M"
    const flyT = Math.max(0, Math.min(1, finaleClock / 0.65));
    const flyEase = 1 - Math.pow(1 - flyT, 3);

    // Phase 2 (0.65 -> 3.35s): Star pen writes "Merry Christmas" left-to-right with stardust trail
    const writeRaw = Math.max(0, Math.min(1, (finaleClock - 0.65) / 2.7));
    const writeEase = writeRaw < 0.5 ? 2 * writeRaw * writeRaw : 1 - Math.pow(-2 * writeRaw + 2, 2) / 2;

    // Phase 3 (3.2 -> 4.6s): Warm Chinese serif dedication & greeting gently fades in below title
    const greetingRaw = Math.max(0, Math.min(1, (finaleClock - 3.15) / 1.45));
    const greetingAlpha = greetingRaw * greetingRaw * (3 - 2 * greetingRaw);

    let penX = bx + inkStartX;
    let penY = by + bh / 2;
    let penAlpha = 0;

    if (finaleClock < 0.65) {
      const startX = crownScreen.x;
      const startY = crownScreen.y;
      const targetX = bx + inkStartX;
      const targetY = by + (this.spineY[Math.floor(inkStartX)] || bh / 2);
      const ctrlX = (startX + targetX) * 0.5 - 38;
      const ctrlY = Math.min(startY, targetY) - 48;

      const omt = 1 - flyEase;
      penX = omt * omt * startX + 2 * omt * flyEase * ctrlX + flyEase * flyEase * targetX;
      penY = omt * omt * startY + 2 * omt * flyEase * ctrlY + flyEase * flyEase * targetY;
      penAlpha = Math.min(1, flyT * 2.4);

      if (dt > 0) {
        this.spawnPenSparks(penX, penY, 2);
      }
    } else if (writeRaw < 1.0) {
      const colFloat = inkStartX + (inkEndX - inkStartX) * writeEase;
      const colIdx = Math.max(0, Math.min(this.spineY.length - 1, Math.floor(colFloat)));
      penX = bx + colFloat;
      penY = by + (this.spineY[colIdx] || bh / 2);
      penAlpha = 1.0;

      if (dt > 0 && writeEase > this.lastWriteProgress + 0.001) {
        this.spawnPenSparks(penX, penY, 3);
      }
      this.lastWriteProgress = writeEase;
    } else {
      // Gentle dissolve of pen tip at the end of the final 's'
      const tailFade = Math.max(0, 1 - (finaleClock - 3.35) / 0.75);
      const colIdx = Math.max(0, Math.min(this.spineY.length - 1, Math.floor(inkEndX)));
      penX = bx + inkEndX;
      penY = by + (this.spineY[colIdx] || bh / 2);
      penAlpha = tailFade;
    }

    ctx.save();
    ctx.globalAlpha = visibility;

    // 1. Progressive calligraphic reveal of "Merry Christmas" with soft feathered brush edge
    if (writeEase > 0.002) {
      const revealRight = bx + inkStartX + (inkEndX - inkStartX) * writeEase + 14;
      ctx.save();
      ctx.beginPath();
      ctx.rect(bx - 16, by - 16, Math.max(0, revealRight - (bx - 16)), bh + 32);
      ctx.clip();
      const breathe = 0.94 + 0.06 * Math.sin(elapsed * 1.4);
      ctx.globalAlpha = visibility * breathe;
      ctx.drawImage(this.titleCanvas, bx, by);
      ctx.restore();
    }

    // 2. Warm serif Chinese blessing directly beneath "Merry Christmas" aligned cleanly with title center
    if (greetingAlpha > 0.005) {
      const isLandscape = this.width >= this.height * 1.05 && this.width >= 760;
      const isNarrowPhone = !isLandscape && this.width < 560;
      const centerX = bx + bw / 2;
      const toFontSize = isLandscape ? 15.5 : isNarrowPhone ? 12.5 : 15;
      const bodyFontSize = isLandscape ? 18 : isNarrowPhone ? 13 : 16.5;
      const lineGap = isLandscape ? 32 : isNarrowPhone ? 21 : 28;
      const baseY = by + bh + (isLandscape ? 14 : isNarrowPhone ? 2 : 8);
      const liftY = (1 - greetingAlpha) * 10;

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.globalAlpha = visibility * greetingAlpha;

      const serifStack = '"Songti SC", "STSong", "Noto Serif SC", Georgia, "Times New Roman", serif';
      const maxLineW = isLandscape
        ? Math.min(500, this.width * 0.44)
        : isNarrowPhone
          ? Math.max(220, this.width - 74)
          : Math.min(560, this.width - 120);

      // Recipient dedication line ("✦ 致 小铄同学 ✦")
      ctx.font = `500 ${toFontSize}px ${serifStack}`;
      ctx.shadowColor = this.theme === 'emerald' ? 'rgba(255, 198, 112, 0.55)' : 'rgba(186, 224, 255, 0.55)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = this.theme === 'emerald' ? 'rgba(255, 226, 174, 0.94)' : 'rgba(220, 238, 255, 0.94)';
      ctx.fillText(`✦  致 ${this.config.to}  ✦`, centerX, baseY + liftY, maxLineW);

      // Two-line poetic greeting text
      const lines = this.config.msg.split('\n').filter((l) => l.trim().length > 0);
      ctx.font = `400 ${bodyFontSize}px ${serifStack}`;
      ctx.shadowColor = 'rgba(2, 6, 18, 0.96)';
      ctx.shadowBlur = 14;
      ctx.fillStyle = this.theme === 'emerald' ? '#ffefcb' : '#f2f8ff';

      let curY = baseY + (isLandscape ? 34 : 24) + liftY;
      for (const line of lines) {
        ctx.fillText(line, centerX, curY, maxLineW);
        curY += lineGap;
      }

      // Signature ("—— Noah")
      if (this.config.from) {
        ctx.font = `italic 400 ${isLandscape ? 15 : 12.5}px ${serifStack}`;
        ctx.fillStyle = this.theme === 'emerald' ? 'rgba(255, 220, 158, 0.92)' : 'rgba(255, 224, 200, 0.92)';
        ctx.fillText(`—— ${this.config.from}`, centerX, curY + (isLandscape ? 8 : 3), maxLineW);
      }
      ctx.restore();
    }

    // 3. Update & render twinkling stardust trail shed by the star pen
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.vx *= Math.pow(0.95, dt * 60);
      s.vy = s.vy * Math.pow(0.95, dt * 60) + 18 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      const life = 1 - s.age / s.maxAge;
      const alpha = life * life * visibility;
      ctx.fillStyle = s.color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (0.45 + 0.55 * life), 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Draw live glowing star pen head
    if (penAlpha > 0.01) {
      this.drawStarPen(penX, penY, penAlpha * visibility, elapsed);
    }

    this.lastPenPos = { x: penX, y: penY };
    ctx.restore();
  }

  public getLastPenPosition(): { x: number; y: number } | null {
    return this.lastPenPos;
  }

  public dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    if (this.canvas.parentElement) {
      this.canvas.parentElement.removeChild(this.canvas);
    }
  }
}
