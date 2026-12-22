import type { CardConfig } from './cardConfig';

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
 * Compose a crisp 1080x1620 Midnight Champagne Gold commemorative card PNG combining
 * the live 3D particle Christmas tree frame with refined satin-gold typography.
 */
export async function generateCardSnapshot(sceneDataUrl: string, config: CardConfig): Promise<string> {
  const W = 1080;
  const H = 1620;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // 1. Deep Nordic winter aurora backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#050c1b');
  bgGrad.addColorStop(0.5, '#0b1830');
  bgGrad.addColorStop(1, '#061020');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Draw live 3D Christmas tree frame centered with cover fit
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

  // 3. Soft top & bottom midnight vignettes
  const topFade = ctx.createLinearGradient(0, 0, 0, 340);
  topFade.addColorStop(0, 'rgba(5, 7, 18, 0.86)');
  topFade.addColorStop(0.65, 'rgba(5, 7, 18, 0.3)');
  topFade.addColorStop(1, 'rgba(5, 7, 18, 0)');
  ctx.fillStyle = topFade;
  ctx.fillRect(0, 0, W, 340);

  const bottomFade = ctx.createLinearGradient(0, H - 520, 0, H);
  bottomFade.addColorStop(0, 'rgba(5, 7, 18, 0)');
  bottomFade.addColorStop(0.42, 'rgba(5, 7, 18, 0.58)');
  bottomFade.addColorStop(1, 'rgba(5, 7, 16, 0.94)');
  ctx.fillStyle = bottomFade;
  ctx.fillRect(0, H - 520, W, 520);

  // 4. Fine silver-frost & champagne hairline frame
  const borderGrad = ctx.createLinearGradient(44, 44, W - 44, H - 44);
  borderGrad.addColorStop(0, 'rgba(188, 222, 255, 0.44)');
  borderGrad.addColorStop(0.5, 'rgba(240, 215, 163, 0.36)');
  borderGrad.addColorStop(1, 'rgba(148, 210, 218, 0.42)');
  drawRoundedRect(ctx, 40, 40, W - 80, H - 80, 38);
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 5. Top Title & Recipient
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const titleGrad = ctx.createLinearGradient(W * 0.25, 110, W * 0.75, 160);
  titleGrad.addColorStop(0, '#ffffff');
  titleGrad.addColorStop(0.52, '#dceeff');
  titleGrad.addColorStop(1, '#f5dfb2');
  ctx.fillStyle = titleGrad;
  ctx.font = 'italic 400 72px Georgia, "Palatino Linotype", "Times New Roman", serif';
  ctx.shadowColor = 'rgba(160, 210, 255, 0.34)';
  ctx.shadowBlur = 18;
  ctx.fillText('Merry Christmas', W / 2, 134);
  ctx.shadowBlur = 0;

  ctx.strokeStyle = 'rgba(232, 207, 160, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 140, 192);
  ctx.lineTo(W / 2 - 22, 192);
  ctx.moveTo(W / 2 + 22, 192);
  ctx.lineTo(W / 2 + 140, 192);
  ctx.stroke();

  ctx.fillStyle = '#e8cfa0';
  ctx.font = '400 22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('✦', W / 2, 192);

  const recipient = config.to.trim() || '小铄同学';
  ctx.fillStyle = 'rgba(250, 241, 226, 0.92)';
  ctx.font = '500 32px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  ctx.fillText(`致 ${recipient}`, W / 2, 242);

  // 6. Bottom Frosted Champagne Greeting Card Panel
  ctx.font = '400 30px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
  const cardPadX = 62;
  const cardX = 76;
  const cardW = W - cardX * 2;
  const textMaxW = cardW - cardPadX * 2;
  const lines = wrapMultilineText(ctx, config.msg.trim(), textMaxW, 6);

  const lineHeight = 48;
  const hasFrom = Boolean(config.from.trim());
  const contentH = lines.length * lineHeight + (hasFrom ? 66 : 10);
  const cardH = Math.max(210, contentH + 92);
  const cardY = H - cardH - 114;

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
  const panelGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  panelGrad.addColorStop(0, 'rgba(15, 19, 38, 0.76)');
  panelGrad.addColorStop(1, 'rgba(26, 20, 32, 0.72)');
  ctx.fillStyle = panelGrad;
  ctx.fill();

  const panelStroke = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
  panelStroke.addColorStop(0, 'rgba(232, 207, 160, 0.44)');
  panelStroke.addColorStop(0.5, 'rgba(228, 180, 168, 0.34)');
  panelStroke.addColorStop(1, 'rgba(212, 173, 106, 0.42)');
  ctx.strokeStyle = panelStroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(250, 243, 232, 0.94)';
  ctx.font = '400 30px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

  let cursorY = cardY + 46;
  for (const line of lines) {
    ctx.fillText(line, cardX + cardPadX, cursorY);
    cursorY += lineHeight;
  }

  if (hasFrom) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(232, 207, 160, 0.92)';
    ctx.font = '500 28px "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
    ctx.fillText(`—— ${config.from.trim()}`, cardX + cardW - cardPadX, cardY + cardH - 64);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(208, 232, 255, 0.58)';
  ctx.font = '400 22px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('✦  3D 冰雪星尘圣诞树 · 极光冬夜贺卡  ✦', W / 2, H - 74);

  return canvas.toDataURL('image/png');
}
