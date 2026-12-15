import React, { useRef, useState } from 'react';
import { Shield, Upload, X } from 'lucide-react';

interface EmblemUploadInputProps {
  value: string;
  onChange: (dataUrl: string) => void;
  title?: string;
  helperText?: string;
}

const MAX_EMBLEM_DATA_LENGTH = 48000;

function renderHighQualityCanvas(
  img: HTMLImageElement,
  targetW: number,
  targetH: number
): HTMLCanvasElement | null {
  let currentSource: HTMLImageElement | HTMLCanvasElement = img;
  let curW = img.width;
  let curH = img.height;

  // Progressive 50% downscaling preserves fine lines & text inside emblems
  while (curW * 0.5 > targetW * 1.2 && curH * 0.5 > targetH * 1.2) {
    const stepW = Math.max(targetW, Math.round(curW * 0.5));
    const stepH = Math.max(targetH, Math.round(curH * 0.5));
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = stepW;
    stepCanvas.height = stepH;
    const stepCtx = stepCanvas.getContext('2d');
    if (!stepCtx) break;
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = 'high';
    stepCtx.clearRect(0, 0, stepW, stepH);
    stepCtx.drawImage(currentSource, 0, 0, stepW, stepH);
    currentSource = stepCanvas;
    curW = stepW;
    curH = stepH;
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, targetW, targetH);
  ctx.drawImage(currentSource, 0, 0, targetW, targetH);
  return canvas;
}

function compressEmblemImage(img: HTMLImageElement, rawDataUrl?: string): string {
  // If original file already fits within Google Sheets cell limit, keep exact lossless quality
  if (rawDataUrl && rawDataUrl.length <= MAX_EMBLEM_DATA_LENGTH) {
    return rawDataUrl;
  }

  // Pass 1: Try high-resolution lossless PNG first
  const pngSizes = [800, 640, 512, 420];
  for (const maxDim of pngSizes) {
    const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
    const w = Math.max(1, Math.round(img.width * ratio));
    const h = Math.max(1, Math.round(img.height * ratio));
    const canvas = renderHighQualityCanvas(img, w, h);
    if (!canvas) continue;

    const pngUrl = canvas.toDataURL('image/png');
    if (pngUrl.length <= MAX_EMBLEM_DATA_LENGTH) {
      return pngUrl;
    }
  }

  // Pass 2: Try high-resolution WebP (supports full transparency + very crisp up to 800px)
  const webpSizes = [800, 640, 512, 440, 380, 320];
  const webpQualities = [0.96, 0.92, 0.88];
  for (const maxDim of webpSizes) {
    const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
    const w = Math.max(1, Math.round(img.width * ratio));
    const h = Math.max(1, Math.round(img.height * ratio));
    const canvas = renderHighQualityCanvas(img, w, h);
    if (!canvas) continue;

    for (const q of webpQualities) {
      const webpUrl = canvas.toDataURL('image/webp', q);
      if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= MAX_EMBLEM_DATA_LENGTH) {
        return webpUrl;
      }
    }
  }

  // Pass 3: Fallback for ultra-complex artwork
  const fallbackSizes = [260, 220, 180, 140];
  for (const maxDim of fallbackSizes) {
    const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
    const w = Math.max(1, Math.round(img.width * ratio));
    const h = Math.max(1, Math.round(img.height * ratio));
    const canvas = renderHighQualityCanvas(img, w, h);
    if (!canvas) continue;

    const pngUrl = canvas.toDataURL('image/png');
    if (pngUrl.length <= MAX_EMBLEM_DATA_LENGTH) return pngUrl;

    for (const q of [0.9, 0.82]) {
      const webpUrl = canvas.toDataURL('image/webp', q);
      if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= MAX_EMBLEM_DATA_LENGTH) {
        return webpUrl;
      }
    }

    const jpgUrl = canvas.toDataURL('image/jpeg', 0.9);
    if (jpgUrl.length <= MAX_EMBLEM_DATA_LENGTH) return jpgUrl;
  }

  return '';
}

export const EmblemUploadInput: React.FC<EmblemUploadInputProps> = ({
  value,
  onChange,
  title = 'ตราประจำกลุ่มหรือตราประจำโรงเรียน',
  helperText = 'รองรับไฟล์ PNG / JPG / WebP ความละเอียดสูง แนะนำภาพพื้นหลังโปร่งใส ระบบจะคงความคมชัดสูงสุดให้อัตโนมัติ',
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(
    null
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('กรุณาเลือกไฟล์รูปภาพ (PNG, JPG หรือ WebP)');
      return;
    }

    setProcessing(true);
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const compressed = compressEmblemImage(img, rawDataUrl);
        if (!compressed) {
          setError('ไฟล์ภาพมีขนาดใหญ่เกินไป กรุณาใช้ภาพที่เล็กลง');
          setProcessing(false);
          return;
        }
        onChange(compressed);
        setProcessing(false);
      };
      img.onerror = () => {
        setError('ไม่สามารถอ่านไฟล์ภาพตราประจำกลุ่ม/โรงเรียนได้');
        setProcessing(false);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-amber-600" />
          <span className="text-sm font-medium text-slate-800">{title}</span>
        </div>

        {value && (
          <button
            type="button"
            onClick={() => {
              setDimensions(null);
              onChange('');
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5" />
            ใช้ตรามาตรฐานระบบ
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileChange}
        className="sr-only"
      />

      <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-xl border border-slate-200 bg-white p-3.5">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-1.5">
          {value ? (
            <img
              src={value}
              alt="ตราประจำกลุ่มหรือตราประจำโรงเรียน"
              onLoad={(e) => {
                const target = e.currentTarget;
                if (target.naturalWidth && target.naturalHeight) {
                  setDimensions({
                    width: target.naturalWidth,
                    height: target.naturalHeight,
                  });
                }
              }}
              className="max-h-full max-w-full object-contain"
            />
          ) : (
            <Shield className="h-8 w-8 text-slate-300" />
          )}
        </div>

        <div className="flex-1 space-y-2">
          <p className="text-xs text-slate-600 leading-relaxed">{helperText}</p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={processing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              {processing
                ? 'กำลังประมวลผลภาพความคมชัดสูง...'
                : value
                  ? 'เปลี่ยนภาพตราประจำกลุ่ม / โรงเรียน'
                  : 'บันทึกภาพตราประจำกลุ่ม / โรงเรียน'}
            </button>

            {value && (
              <span className="text-[11px] font-medium text-emerald-700 tabular-nums">
                พร้อมใช้งาน
                {dimensions ? ` · ${dimensions.width}×${dimensions.height} px` : ''} (
                {(value.length / 1024).toFixed(1)} KB)
              </span>
            )}
          </div>
        </div>
      </div>

      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
};
