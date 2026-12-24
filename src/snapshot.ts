import type { CardConfig } from './cardConfig';
import type { TreeTheme } from './scene/treeGeometry';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapMultilineText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      if (lines.length > 0 && lines.length < maxLines) {
        lines.push('');
      }
      continue;
    }

    let current = '';
    for (const ch of para) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
        if (lines.length >= maxLines) break;
      } else {
        current = test;
      }
    }

    if (lines.length >= maxLines) break;
    if (current) lines.push(current);
    if (lines.length >= maxLines) break;
  }

  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (last.length > 2 && text.length > lines.join('').length + 2) {
      lines[maxLines - 1] = `${last.slice(0, -1)}…`;
    }
  }

  return lines;
}

/**
 * Compose a crisp 1080x1620 commemorative greeting card PNG matching either
 * the Emerald Pine & Gold theme or the Frosted Silver-Blue theme.
 */
export async function generateCardSnapshot(
  sceneDataUrl: string,
  config: CardConfig,
  theme: TreeTheme = 'emerald'
): Promise<string> {
  const W = 1080;
  const H = 1620;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const isEmerald = theme === 'emerald';

  // 1. Deep nocturnal backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, isEmerald ? '#040919' : '#050c1b');
  bgGrad.addColorStop(0.5, isEmerald ? '#08142b' : '#0b1830');
  bgGrad.addColorStop(1, isEmerald ? '#040916' : '#061020');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Draw live 3D scene centered with cover fit
  const sceneImg = await loadImage(sceneDataUrl);
  const srcRatio = sceneImg.width / Math.max(1, sceneImg.height);
  const dstRatio = W / H;

  let drawW = W;
  let drawH = H;
  let drawX = 0;
  let drawY = 0;

  if (srcRatio > dstRatio) {
    drawH = H;
    drawW = H * srcRatio;
    drawX = (W - drawW) / 2;
  } else {
    drawW = W;
    drawH = W / srcRatio;
    drawY = (H - drawH) / 2;
  }
  ctx.drawImage(sceneImg, drawX, drawY, drawW, drawH);

  // 3. Soft top & bottom twilight vignettes
  const topFade = ctx.createLinearGradient(0, 0, 0, 360);
  topFade.addColorStop(0, 'rgba(4, 9, 24, 0.88)');
  topFade.addColorStop(0.65, 'rgba(4, 9, 24, 0.28)');
  topFade.addColorStop(1, 'rgba(4, 9, 24, 0)');
  ctx.fillStyle = topFade;
  ctx.fillRect(0, 0, W, 360);

  const bottomFade = ctx.createLinearGradient(0, H - 500, 0, H);
  bottomFade.addColorStop(0, 'rgba(4, 9, 24, 0)');
  bottomFade.addColorStop(0.45, 'rgba(4, 9, 24, 0.56)');
  bottomFade.addColorStop(1, 'rgba(4, 9, 22, 0.94)');
  ctx.fillStyle = bottomFade;
  ctx.fillRect(0, H - 500, W, 500);

  // 4. Delicate hairline frame
  const borderGrad = ctx.createLinearGradient(44, 44, W - 44, H - 44);
  if (isEmerald) {
    borderGrad.addColorStop(0, 'rgba(255, 224, 166, 0.44)');
    borderGrad.addColorStop(0.5, 'rgba(104, 214, 168, 0.28)');
    borderGrad.addColorStop(1, 'rgba(234, 193, 137, 0.44)');
  } else {
    borderGrad.addColorStop(0, 'rgba(188, 222, 255, 0.44)');
    borderGrad.addColorStop(0.5, 'rgba(240, 215, 163, 0.36)');
    borderGrad.addColorStop(1, 'rgba(148, 210, 218, 0.42)');
  }
  drawRoundedRect(ctx, 40, 40, W - 80, H - 80, 38);
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 5. Cursive Merry Christmas + Recipient
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const titleGrad = ctx.createLinearGradient(W * 0.25, 110, W * 0.75, 160);
  titleGrad.addColorStop(0, '#ffffff');
  titleGrad.addColorStop(0.52, isEmerald ? '#fff0d2' : '#dceeff');
  titleGrad.addColorStop(1, isEmerald ? '#ffd48a' : '#f5dfb2');
  ctx.fillStyle = titleGrad;
  ctx.font = 'italic 400 76px "Snell Roundhand", "Segoe Script", Georgia, "Palatino Linotype", serif';
  ctx.shadowColor = isEmerald ? 'rgba(255, 192, 92, 0.5)' : 'rgba(160, 210, 255, 0.4)';
  ctx.shadowBlur = 22;
  ctx.fillText('Merry Christmas', W / 2, 136);
  ctx.shadowBlur = 0;

  ctx.strokeStyle = isEmerald ? 'rgba(234, 193, 137, 0.36)' : 'rgba(188, 222, 255, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 140, 196);
  ctx.lineTo(W / 2 - 22, 196);
  ctx.moveTo(W / 2 + 22, 196);
  ctx.lineTo(W / 2 + 140, 196);
  ctx.stroke();

  ctx.fillStyle = '#ffe2a8';
  ctx.font = '400 22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('✦', W / 2, 196);

  const recipient = config.to.trim() || '小铄同学';
  ctx.fillStyle = 'rgba(255, 243, 224, 0.94)';
  ctx.font = '500 32px "Songti SC", "STSong", "PingFang SC", "Microsoft YaHei", serif';
  ctx.fillText(`致 ${recipient}`, W / 2, 248);

  // 6. Bottom Poetic Serif Greeting
  const serifStack = '"Songti SC", "STSong", "PingFang SC", "Microsoft YaHei", serif';
  ctx.font = `400 30px ${serifStack}`;
  const cardPadX = 62;
  const cardX = 76;
  const cardW = W - cardX * 2;
  const textMaxW = cardW - cardPadX * 2;
  const lines = wrapMultilineText(ctx, config.msg.trim(), textMaxW, 6);

  const lineHeight = 48;
  const hasFrom = Boolean(config.from.trim());
  const contentH = lines.length * lineHeight + (hasFrom ? 66 : 10);
  const cardH = Math.max(204, contentH + 88);
  const cardY = H - cardH - 114;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  const panelGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  panelGrad.addColorStop(0, 'rgba(9, 18, 38, 0.72)');
  panelGrad.addColorStop(1, 'rgba(14, 20, 38, 0.68)');
  ctx.fillStyle = panelGrad;
  ctx.fill();

  ctx.strokeStyle = isEmerald ? 'rgba(234, 193, 137, 0.36)' : 'rgba(188, 222, 255, 0.38)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(255, 244, 228, 0.95)';
  ctx.font = `400 30px ${serifStack}`;

  let cursorY = cardY + 46;
  for (const line of lines) {
    ctx.fillText(line, cardX + cardPadX, cursorY);
    cursorY += lineHeight;
  }

  if (hasFrom) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255, 222, 166, 0.94)';
    ctx.font = `italic 500 28px ${serifStack}`;
    ctx.fillText(`—— ${config.from.trim()}`, cardX + cardW - cardPadX, cardY + cardH - 64);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 228, 186, 0.56)';
  ctx.font = '400 22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('✦  Noah · 星尘圣诞夜 · 3D 粒子圣诞树  ✦', W / 2, H - 74);

  return canvas.toDataURL('image/png');
}
