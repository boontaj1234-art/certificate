import type { CertificateRenderData } from '../components/CertificateCard';
import {
  DEFAULT_HEADER_SUBTITLE,
  DEFAULT_HEADER_TITLE,
  mergeCertificateLayout,
} from '../types';
import { formatCertificateFullName, formatThaiDateFromInput } from './formatters';

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [];
  let tokens: string[] = [];
  const IntlAny = Intl as unknown as {
    Segmenter?: new (
      locale: string,
      options: { granularity: 'word' | 'grapheme' }
    ) => { segment: (input: string) => Iterable<{ segment: string }> };
  };

  if (typeof IntlAny.Segmenter === 'function') {
    const segmenter = new IntlAny.Segmenter('th', { granularity: 'word' });
    tokens = Array.from(segmenter.segment(text)).map((s) => s.segment);
  } else {
    tokens = text.split(/(?=\s)|(?<=\s)/);
  }

  const lines: string[] = [];
  let currentLine = '';

  for (const token of tokens) {
    const testLine = currentLine + token;
    if (ctx.measureText(testLine).width > maxWidth && currentLine.trim().length > 0) {
      lines.push(currentLine.trimEnd());
      currentLine = token.trimStart();
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine.trim().length > 0) {
    lines.push(currentLine.trim());
  }
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawCornerOrnament(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flipX: number,
  flipY: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX, flipY);

  ctx.strokeStyle = '#B8860B';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 130);
  ctx.lineTo(0, 20);
  ctx.quadraticCurveTo(0, 0, 20, 0);
  ctx.lineTo(130, 0);
  ctx.stroke();

  ctx.strokeStyle = '#0F2942';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(20, 105);
  ctx.lineTo(20, 32);
  ctx.quadraticCurveTo(20, 20, 32, 20);
  ctx.lineTo(105, 20);
  ctx.stroke();

  ctx.fillStyle = '#D4AF37';
  ctx.beginPath();
  ctx.arc(20, 20, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawClusterEmblem(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = '#0F2942';
  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const scale = r / 50;
  ctx.scale(scale, scale);
  ctx.fillStyle = '#D4AF37';
  ctx.beginPath();
  ctx.moveTo(0, -32);
  ctx.bezierCurveTo(-7, -22, -12, -15, -12, -5);
  ctx.bezierCurveTo(-12, 3, -6.5, 9, 0, 9);
  ctx.bezierCurveTo(6.5, 9, 12, 3, 12, -5);
  ctx.bezierCurveTo(12, -15, 7, -22, 0, -32);
  ctx.fill();

  ctx.fillStyle = '#FFFEFA';
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.bezierCurveTo(-3.5, -16, -6, -11, -6, -5);
  ctx.bezierCurveTo(-6, -0.5, -3.3, 3, 0, 3);
  ctx.bezierCurveTo(3.3, 3, 6, -0.5, 6, -5);
  ctx.bezierCurveTo(6, -11, 3.5, -16, 0, -22);
  ctx.fill();

  ctx.fillStyle = '#D4AF37';
  ctx.beginPath();
  ctx.moveTo(-23, 14);
  ctx.quadraticCurveTo(-11, 11, 0, 17);
  ctx.quadraticCurveTo(11, 11, 23, 14);
  ctx.lineTo(23, 23);
  ctx.quadraticCurveTo(11, 20, 0, 26);
  ctx.quadraticCurveTo(-11, 20, -23, 23);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export async function downloadCertificatePng(data: CertificateRenderData): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const W = 2480;
  const H = 1754;
  const S = W / 1123;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const layout = mergeCertificateLayout(data.layoutConfig, data.nameOffsetY);
  const hasCustomTemplate = Boolean(data.certTemplate);
  const isFullDesign = hasCustomTemplate && data.templateMode === 'FULL_DESIGN';
  const showEmblem = Boolean(data.emblemImage) || (!hasCustomTemplate && !isFullDesign);

  // Background
  if (hasCustomTemplate && data.certTemplate) {
    try {
      const bgImg = await loadImage(data.certTemplate);
      const scale = Math.max(W / bgImg.width, H / bgImg.height);
      const dw = bgImg.width * scale;
      const dh = bgImg.height * scale;
      ctx.drawImage(bgImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } catch {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, W, H);
    }
  } else {
    const grad = ctx.createRadialGradient(W / 2, H * 0.35, 100, W / 2, H / 2, W * 0.7);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(1, '#FAF6EC');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const m1 = 60;
    ctx.strokeStyle = '#0F2942';
    ctx.lineWidth = 8;
    ctx.strokeRect(m1, m1, W - m1 * 2, H - m1 * 2);

    const m2 = 84;
    ctx.strokeStyle = '#B8860B';
    ctx.lineWidth = 3;
    ctx.strokeRect(m2, m2, W - m2 * 2, H - m2 * 2);

    const m3 = 100;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(m3, m3, W - m3 * 2, H - m3 * 2);

    drawCornerOrnament(ctx, 70, 70, 1, 1);
    drawCornerOrnament(ctx, W - 70, 70, -1, 1);
    drawCornerOrnament(ctx, 70, H - 70, 1, -1);
    drawCornerOrnament(ctx, W - 70, H - 70, -1, -1);
  }

  ctx.textBaseline = 'middle';

  // 1. Certificate Number
  const numX = (layout.certNumber.x / 100) * W;
  const numY = (layout.certNumber.y / 100) * H;
  const numSize = Math.round(layout.certNumber.size * S);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F2942';
  ctx.font = `500 ${numSize}px "Prompt", sans-serif`;
  ctx.fillText(`เลขที่ ${data.certNumber}`, numX, numY);

  // 2. Independent Emblem / Logo Block
  if (showEmblem) {
    const ex = (layout.emblem.x / 100) * W;
    const ey = (layout.emblem.y / 100) * H;
    const emblemPx = (layout.emblem.size || 96) * S;

    if (data.emblemImage) {
      try {
        const emblemImg = await loadImage(data.emblemImage);
        const ratio = Math.min(emblemPx / emblemImg.width, emblemPx / emblemImg.height);
        const ew = emblemImg.width * ratio;
        const eh = emblemImg.height * ratio;
        ctx.drawImage(emblemImg, ex - ew / 2, ey - eh / 2, ew, eh);
      } catch {
        if (!hasCustomTemplate) {
          drawClusterEmblem(ctx, ex, ey, emblemPx / 2);
        }
      }
    } else if (!hasCustomTemplate) {
      drawClusterEmblem(ctx, ex, ey, emblemPx / 2);
    }
  }

  // 3. Header Block (Editable Title + Lead-in)
  if (!isFullDesign) {
    const headerTitle =
      data.headerTitle !== undefined
        ? data.headerTitle
        : layout.headerTitle !== undefined
          ? layout.headerTitle
          : DEFAULT_HEADER_TITLE;
    const headerSubtitle =
      data.headerSubtitle !== undefined
        ? data.headerSubtitle
        : layout.headerSubtitle !== undefined
          ? layout.headerSubtitle
          : DEFAULT_HEADER_SUBTITLE;

    const hx = (layout.header.x / 100) * W;
    const hy = (layout.header.y / 100) * H;
    const hTitleSize = Math.round(layout.header.size * S);
    const hLeadSize = Math.round(Math.max(10, layout.header.size * 0.72) * S);

    ctx.font = `700 ${hTitleSize}px "Prompt", sans-serif`;
    const titleLines: string[] = [];
    if (headerTitle.trim()) {
      headerTitle.split(/\r?\n/).forEach((rawLine) => {
        const trimmed = rawLine.trim();
        if (trimmed) {
          titleLines.push(...wrapTextLines(ctx, trimmed, W * 0.84));
        }
      });
    }

    ctx.font = `400 ${hLeadSize}px "Prompt", sans-serif`;
    const subLines: string[] = [];
    if (headerSubtitle.trim()) {
      headerSubtitle.split(/\r?\n/).forEach((rawLine) => {
        const trimmed = rawLine.trim();
        if (trimmed) {
          subLines.push(...wrapTextLines(ctx, trimmed, W * 0.84));
        }
      });
    }

    if (titleLines.length > 0 || subLines.length > 0) {
      const gap = titleLines.length > 0 && subLines.length > 0 ? Math.round(hLeadSize * 0.35) : 0;
      const totalHeight =
        titleLines.length * (hTitleSize * 1.25) + gap + subLines.length * (hLeadSize * 1.4);
      let cursorY = hy - totalHeight / 2;

      ctx.textAlign = 'center';
      if (titleLines.length > 0) {
        ctx.fillStyle = '#0F2942';
        ctx.font = `700 ${hTitleSize}px "Prompt", sans-serif`;
        for (const line of titleLines) {
          ctx.fillText(line, hx, cursorY + hTitleSize * 0.55);
          cursorY += hTitleSize * 1.25;
        }
      }

      cursorY += gap;

      if (subLines.length > 0) {
        ctx.fillStyle = '#475569';
        ctx.font = `400 ${hLeadSize}px "Prompt", sans-serif`;
        for (const line of subLines) {
          ctx.fillText(line, hx, cursorY + hLeadSize * 0.65);
          cursorY += hLeadSize * 1.4;
        }
      }
    }
  }

  // 4. Recipient Name & Position
  const rx = (layout.recipient.x / 100) * W;
  const ry = (layout.recipient.y / 100) * H;
  const nameSize = Math.round(layout.recipient.size * S);
  const posSize = Math.round(Math.max(11, layout.recipient.size * 0.54) * S);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F2942';
  ctx.font = `700 ${nameSize}px "Prompt", sans-serif`;
  ctx.fillText(formatCertificateFullName(data.fullName), rx, ry - posSize * 0.55);

  ctx.fillStyle = '#1E40AF';
  ctx.font = `500 ${posSize}px "Prompt", sans-serif`;
  const posLine = data.affiliation
    ? `ตำแหน่ง ${data.position}  ${data.affiliation}`
    : `ตำแหน่ง ${data.position}`;
  ctx.fillText(posLine, rx, ry + nameSize * 0.58);

  // 5. Training Details Block (Description + Title)
  if (!isFullDesign) {
    const dx = (layout.details.x / 100) * W;
    const dy = (layout.details.y / 100) * H;
    const subSize = Math.round(Math.max(10, layout.details.size * 0.94) * S);
    const titleSize = Math.round(Math.max(12, layout.details.size * 1.15) * S);

    const trimmedDesc = (data.description || '').trim();
    ctx.font = `400 ${subSize}px "Prompt", sans-serif`;
    const descLines = trimmedDesc ? wrapTextLines(ctx, trimmedDesc, W * 0.84) : [];

    ctx.font = `600 ${titleSize}px "Prompt", sans-serif`;
    const titleLines = wrapTextLines(ctx, data.trainingTitle, W * 0.84);

    const totalH = descLines.length * (subSize * 1.45) + titleLines.length * (titleSize * 1.35);
    let cursorY = dy - totalH / 2;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#334155';
    ctx.font = `400 ${subSize}px "Prompt", sans-serif`;
    for (const line of descLines) {
      ctx.fillText(line, dx, cursorY + subSize * 0.65);
      cursorY += subSize * 1.45;
    }

    ctx.fillStyle = '#0F2942';
    ctx.font = `600 ${titleSize}px "Prompt", sans-serif`;
    for (const line of titleLines) {
      ctx.fillText(line, dx, cursorY + titleSize * 0.65);
      cursorY += titleSize * 1.35;
    }
  }

  // 6. Location & Training Date (2 separate lines)
  if (!isFullDesign) {
    const ldx = (layout.locationDate.x / 100) * W;
    const ldy = (layout.locationDate.y / 100) * H;
    const ldSize = Math.round(layout.locationDate.size * S);
    const lineH = ldSize * 1.45;
    const displayDate = formatThaiDateFromInput(data.trainingDate);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#334155';
    ctx.font = `400 ${ldSize}px "Prompt", sans-serif`;
    ctx.fillText(`ณ ${data.location}`, ldx, ldy - lineH * 0.5);
    ctx.fillText(`ให้ไว้ ณ วันที่ ${displayDate}`, ldx, ldy + lineH * 0.5);
  }

  // 7. Signature Block
  if (!isFullDesign) {
    const sx = (layout.signature.x / 100) * W;
    const sy = (layout.signature.y / 100) * H;
    const sigNameSize = Math.round(layout.signature.size * S);
    const sigPosSize = Math.round(Math.max(10, layout.signature.size * 0.88) * S);
    const sigImgH = Math.round(Math.max(36, layout.signature.size * 3.8) * S);

    const totalSigH = sigImgH + sigNameSize * 1.4 + sigPosSize * 1.3;
    let cursorY = sy - totalSigH / 2;

    if (data.signerSignature) {
      try {
        const sigImg = await loadImage(data.signerSignature);
        const maxSigW = sigImgH * 3;
        const ratio = Math.min(maxSigW / sigImg.width, sigImgH / sigImg.height);
        const drawW = sigImg.width * ratio;
        const drawH = sigImg.height * ratio;
        ctx.drawImage(sigImg, sx - drawW / 2, cursorY + (sigImgH - drawH), drawW, drawH);
      } catch {
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx - 180, cursorY + sigImgH - 8);
        ctx.lineTo(sx + 180, cursorY + sigImgH - 8);
        ctx.stroke();
      }
    }
    cursorY += sigImgH + 14;

    ctx.textAlign = 'center';
    ctx.fillStyle = '#0F2942';
    ctx.font = `600 ${sigNameSize}px "Prompt", sans-serif`;
    ctx.fillText(`(${data.signerName})`, sx, cursorY + sigNameSize * 0.5);
    cursorY += sigNameSize * 1.35;

    ctx.fillStyle = '#475569';
    ctx.font = `400 ${sigPosSize}px "Prompt", sans-serif`;
    ctx.fillText(data.signerPosition, sx, cursorY + sigPosSize * 0.5);
  }

  if (data.certId) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = '400 24px "Prompt", sans-serif';
    ctx.fillText(`รหัสอ้างอิง ${data.certId}`, 140, H - 105);
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) throw new Error('ไม่สามารถสร้างไฟล์รูปภาพได้');

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = (data.fullName || 'certificate').replace(/[^\u0E00-\u0E7Fa-zA-Z0-9_-]+/g, '_');
  link.href = url;
  link.download = `เกียรติบัตร_${safeName}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
