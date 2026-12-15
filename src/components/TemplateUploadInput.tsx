import React, { useState } from 'react';
import { ImagePlus, Layers, X } from 'lucide-react';
import type { TemplateMode } from '../types';

interface TemplateUploadInputProps {
  value: string;
  templateMode: TemplateMode;
  onChangeTemplate: (dataUrl: string) => void;
  onChangeMode: (mode: TemplateMode) => void;
}

const MAX_TEMPLATE_DATA_LENGTH = 900000;
const RAW_PASSTHROUGH_LIMIT = 650000;

function renderHighQualityCanvas(
  img: HTMLImageElement,
  targetW: number,
  targetH: number
): HTMLCanvasElement | null {
  let currentSource: HTMLImageElement | HTMLCanvasElement = img;
  let curW = img.width;
  let curH = img.height;

  // Progressive 50% downscaling preserves crisp edges & decorative borders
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
    stepCtx.fillStyle = '#FFFFFF';
    stepCtx.fillRect(0, 0, stepW, stepH);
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
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(currentSource, 0, 0, targetW, targetH);
  return canvas;
}

function compressTemplateImage(img: HTMLImageElement, rawDataUrl?: string): string {
  // Keep original file completely untouched if already crisp and within budget
  if (
    rawDataUrl &&
    rawDataUrl.length <= RAW_PASSTHROUGH_LIMIT &&
    img.width <= 3600 &&
    img.height <= 2600
  ) {
    return rawDataUrl;
  }

  // Try target 300 DPI A4 landscape (2480x1754) first, preserving original aspect ratio
  const dimensionTiers = [
    { maxW: 2480, maxH: 1754, tryPng: true },
    { maxW: 2048, maxH: 1448, tryPng: false },
    { maxW: 1600, maxH: 1131, tryPng: false },
    { maxW: 1280, maxH: 905, tryPng: false },
  ];

  for (const tier of dimensionTiers) {
    const ratio = Math.min(tier.maxW / img.width, tier.maxH / img.height, 1);
    const w = Math.max(1, Math.round(img.width * ratio));
    const h = Math.max(1, Math.round(img.height * ratio));
    const canvas = renderHighQualityCanvas(img, w, h);
    if (!canvas) continue;

    if (tier.tryPng) {
      const pngUrl = canvas.toDataURL('image/png');
      if (pngUrl.length <= MAX_TEMPLATE_DATA_LENGTH) {
        return pngUrl;
      }
    }

    for (const q of [0.95, 0.92, 0.88]) {
      const webpUrl = canvas.toDataURL('image/webp', q);
      if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= MAX_TEMPLATE_DATA_LENGTH) {
        return webpUrl;
      }
    }

    for (const q of [0.93, 0.88, 0.82]) {
      const jpgUrl = canvas.toDataURL('image/jpeg', q);
      if (jpgUrl.length <= MAX_TEMPLATE_DATA_LENGTH) {
        return jpgUrl;
      }
    }
  }

  return '';
}

export const TemplateUploadInput: React.FC<TemplateUploadInputProps> = ({
  value,
  templateMode,
  onChangeTemplate,
  onChangeMode,
}) => {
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
        const compressed = compressTemplateImage(img, rawDataUrl);
        if (!compressed || compressed.length > MAX_TEMPLATE_DATA_LENGTH) {
          setError('ไฟล์ภาพมีรายละเอียดสูงเกินไป กรุณาใช้ภาพขนาด A4 แนวนอนไม่เกิน 10 MB');
          setProcessing(false);
          return;
        }
        onChangeTemplate(compressed);
        setProcessing(false);
      };
      img.onerror = () => {
        setError('ไม่สามารถอ่านไฟล์เทมเพลตได้');
        setProcessing(false);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ImagePlus className="h-4 w-4 text-blue-700" />
          <span className="text-sm font-medium text-slate-800">
            เทมเพลตเกียรติบัตร (แนบเองได้ หรือใช้เทมเพลตมาตรฐานของระบบ)
          </span>
        </div>

        {value && (
          <button
            type="button"
            onClick={() => {
              setDimensions(null);
              onChangeTemplate('');
            }}
            className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5" />
            ใช้เทมเพลตมาตรฐานแทน
          </button>
        )}
      </div>

      {!value ? (
        <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white px-4 py-5 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/30">
          <ImagePlus className="h-6 w-6 text-blue-600" />
          <span className="text-sm font-medium text-slate-700">
            {processing
              ? 'กำลังเตรียมภาพเทมเพลตความคมชัดสูง...'
              : 'คลิกเพื่ออัปโหลดเทมเพลตเกียรติบัตร (A4 แนวนอน ความละเอียดสูง)'}
          </span>
          <span className="text-xs text-slate-500">
            รองรับ PNG / JPG / WebP ความละเอียดสูงสุด 2480×1754 px (300 DPI) โดยไม่ลดทอนความคมชัด
          </span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3.5 rounded-xl border border-slate-200 bg-white p-3">
            <img
              src={value}
              alt="ตัวอย่างเทมเพลตที่แนบ"
              onLoad={(e) => {
                const target = e.currentTarget;
                if (target.naturalWidth && target.naturalHeight) {
                  setDimensions({
                    width: target.naturalWidth,
                    height: target.naturalHeight,
                  });
                }
              }}
              className="h-24 w-34 rounded-lg border border-slate-200 object-cover shrink-0"
            />
            <div className="flex-1 space-y-1">
              <p className="text-xs font-semibold text-emerald-700">
                แนบเทมเพลตความคมชัดสูงเรียบร้อยแล้ว
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {dimensions ? `${dimensions.width}×${dimensions.height} px · ` : ''}
                ขนาดข้อมูล {(value.length / 1024).toFixed(1)} KB
              </p>
              <label className="inline-block cursor-pointer text-xs font-medium text-blue-700 hover:underline">
                {processing ? 'กำลังประมวลผลภาพความคมชัดสูง...' : 'เปลี่ยนไฟล์เทมเพลตใหม่'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  disabled={processing}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
              <Layers className="h-3.5 w-3.5 text-slate-500" />
              รูปแบบการวางข้อความบนเทมเพลต
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => onChangeMode('FRAME_ONLY')}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  templateMode === 'FRAME_ONLY'
                    ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-semibold">1. เทมเพลตกรอบเปล่า / พื้นหลัง</div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  ให้ระบบวางข้อความทั้งหมด (หัวเรื่อง ชื่อ-สกุล รายละเอียด และลายเซ็น)
                </div>
              </button>

              <button
                type="button"
                onClick={() => onChangeMode('FULL_DESIGN')}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  templateMode === 'FULL_DESIGN'
                    ? 'border-blue-600 bg-blue-50/70 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-semibold">2. เทมเพลตออกแบบข้อความครบแล้ว</div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  วางเฉพาะเลขที่เกียรติบัตร ชื่อ-นามสกุล และตำแหน่ง (เหมาะกับ Canva)
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
};
