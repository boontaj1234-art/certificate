import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenTool, Upload, X } from 'lucide-react';

interface SignatureInputProps {
  value: string;
  onChange: (base64DataUrl: string) => void;
}

export const SignatureInput: React.FC<SignatureInputProps> = ({ value, onChange }) => {
  const [mode, setMode] = useState<'draw' | 'upload'>('upload');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasStroke, setHasStroke] = useState(false);
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    if (mode === 'draw' && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#0F2942';
        ctx.lineWidth = 2.6;
      }
    }
  }, [mode]);

  const getPointerPos = (
    e: React.PointerEvent<HTMLCanvasElement>,
    canvas: HTMLCanvasElement
  ) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    const pos = getPointerPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setIsDrawing(true);
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getPointerPos(e, canvas);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    onChange(canvas.toDataURL('image/png'));
  };

  const clearPad = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStroke(false);
    onChange('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('กรุณาเลือกไฟล์รูปภาพ (PNG, JPG หรือ WebP)');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Compress & resize to fit cleanly inside Google Sheets cell (< 50k chars)
        const maxW = 360;
        const maxH = 140;
        const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));

        const offscreen = document.createElement('canvas');
        offscreen.width = w;
        offscreen.height = h;
        const ctx = offscreen.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        // Gently key out pure white background pixels for cleaner certificate look
        try {
          const imgData = ctx.getImageData(0, 0, w, h);
          const data = imgData.data;
          for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            if (r > 240 && g > 240 && b > 240) {
              data[i + 3] = 0;
            }
          }
          ctx.putImageData(imgData, 0, 0);
        } catch {
          // Ignore pixel access error if any
        }

        const dataUrl = offscreen.toDataURL('image/png');
        if (dataUrl.length > 45000) {
          setUploadError('ขนาดไฟล์ลายเซ็นใหญ่เกินไป กรุณาใช้ภาพลายเซ็นที่เล็กลง');
          return;
        }
        onChange(dataUrl);
      };
      img.onerror = () => {
        setUploadError('ไม่สามารถอ่านไฟล์รูปภาพได้');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'upload'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            อัปโหลดภาพลายเซ็น
          </button>
          <button
            type="button"
            onClick={() => setMode('draw')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'draw'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PenTool className="h-3.5 w-3.5" />
            วาดลายเซ็นบนหน้าจอ
          </button>
        </div>

        {value && (
          <button
            type="button"
            onClick={clearPad}
            className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700 whitespace-nowrap shrink-0"
          >
            <X className="h-3.5 w-3.5" />
            ล้างลายเซ็น
          </button>
        )}
      </div>

      {mode === 'upload' ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4">
          {value ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex h-24 w-full items-center justify-center rounded-lg border border-slate-200 bg-white p-2">
                <img
                  src={value}
                  alt="ลายเซ็นผู้ลงนาม"
                  className="max-h-20 max-w-full object-contain"
                />
              </div>
              <label className="cursor-pointer text-xs font-medium text-blue-700 hover:underline">
                เปลี่ยนไฟล์รูปภาพลายเซ็น
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileUpload}
                  className="sr-only"
                />
              </label>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 py-3 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-700">
                <Upload className="h-5 w-5" />
              </div>
              <div className="text-sm font-medium text-slate-700">
                คลิกเพื่ออัปโหลดรูปลายเซ็น (PNG / JPG)
              </div>
              <p className="text-xs text-slate-500">
                แนะนำภาพพื้นหลังโปร่งใสหรือพื้นสีขาว ระบบจะปรับขนาดให้อัตโนมัติ
              </p>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          )}
          {uploadError && <p className="mt-2 text-xs text-rose-600">{uploadError}</p>}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative overflow-hidden rounded-xl border border-slate-300 bg-white">
            <canvas
              ref={canvasRef}
              width={480}
              height={160}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
              className="h-36 w-full touch-none cursor-crosshair bg-white"
            />
            {!hasStroke && !value && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                เขียนลายเซ็นด้วยเมาส์ ปากกา หรือนิ้วมือภายในกรอบนี้
              </div>
            )}
          </div>
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>ลายเซ็นจะถูกบันทึกเป็นภาพพื้นหลังโปร่งใส</span>
            <button
              type="button"
              onClick={clearPad}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-600 hover:bg-slate-100"
            >
              <Eraser className="h-3.5 w-3.5" />
              เขียนใหม่
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
