import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  QrCode,
  X,
} from 'lucide-react';
import type { TrainingItem } from '../types';
import {
  buildParticipantRegistrationUrl,
  formatThaiDateFromInput,
  getSavedPublicAppUrl,
  getSuggestedSharedPreviewUrl,
  isPrivatePreviewUrl,
  normalizeBaseUrl,
  savePublicAppUrl,
} from '../utils/formatters';

interface ShareLinkModalProps {
  training: TrainingItem;
  publicAppUrl?: string;
  onSavePublicAppUrl?: (nextUrl: string) => Promise<void> | void;
  onClose: () => void;
  onOpenRegistration: (trainingId: string) => void;
}

export const ShareLinkModal: React.FC<ShareLinkModalProps> = ({
  training,
  publicAppUrl,
  onSavePublicAppUrl,
  onClose,
  onOpenRegistration,
}) => {
  const [savedBaseUrl, setSavedBaseUrl] = useState(
    () => normalizeBaseUrl(publicAppUrl || getSavedPublicAppUrl() || '')
  );
  const [baseUrlInput, setBaseUrlInput] = useState(
    () => normalizeBaseUrl(publicAppUrl || getSavedPublicAppUrl() || '')
  );
  const [urlError, setUrlError] = useState('');
  const [savingUrl, setSavingUrl] = useState(false);

  const shareUrl = buildParticipantRegistrationUrl(training.trainingId, savedBaseUrl);
  const isPrivateUrl = isPrivatePreviewUrl(shareUrl);
  const suggestedSharedUrl = getSuggestedSharedPreviewUrl();

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(shareUrl, {
      width: 320,
      margin: 2,
      color: {
        dark: '#0F2942',
        light: '#FFFFFF',
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [shareUrl]);

  const applyBaseUrl = async (raw: string) => {
    setUrlError('');
    const trimmed = raw.trim();
    if (!trimmed) {
      setSavingUrl(true);
      try {
        savePublicAppUrl('');
        setSavedBaseUrl('');
        setBaseUrlInput('');
        await onSavePublicAppUrl?.('');
      } finally {
        setSavingUrl(false);
      }
      return;
    }

    const normalized = normalizeBaseUrl(trimmed);
    if (!normalized) {
      setUrlError('กรุณากรอก URL ให้ถูกต้อง เช่น https://your-app-url.run.app');
      return;
    }

    setSavingUrl(true);
    try {
      savePublicAppUrl(normalized);
      setSavedBaseUrl(normalized);
      setBaseUrlInput(normalized);
      await onSavePublicAppUrl?.(normalized);
    } finally {
      setSavingUrl(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `QR_${training.trainingId}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                ลิงก์เว็บแอปสำหรับผู้เข้าอบรม
              </h3>
              <p className="text-xs text-slate-500">
                ส่งลิงก์หรือคิวอาร์โค้ดนี้ให้ผู้เข้าอบรมกรอกข้อมูลขอรับเกียรติบัตร
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-sm font-semibold text-slate-900">{training.title}</p>
            <p className="mt-1 text-xs text-slate-500">
              {formatThaiDateFromInput(training.trainingDate)} · {training.location}
            </p>
          </div>

          {isPrivateUrl && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-2.5">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="space-y-1">
                  <p className="font-semibold text-amber-900">
                    คุณกำลังเปิดผ่านลิงก์ทดสอบภายใน (สำหรับผู้พัฒนาเท่านั้น)
                  </p>
                  <p className="leading-relaxed text-amber-800">
                    หากส่งลิงก์โดเมน <code className="font-mono">ais-dev-...</code> บุคคลอื่นจะไม่สามารถเปิดเข้ามากรอกข้อมูลได้
                    กรุณากด <strong>Publish (เผยแพร่แอป)</strong> ด้านบนขวาของ AI Studio เพื่อรับลิงก์สาธารณะ แล้วนำมาวางด้านล่าง หรือเปิดใช้งานผ่านลิงก์ที่ Publish แล้วก่อนแชร์
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-amber-900">
                  <Globe className="h-3.5 w-3.5" />
                  ตั้งค่า URL สาธารณะของเว็บแอป (หลัง Publish แล้ว)
                </label>
                <div className="flex items-stretch gap-2">
                  <input
                    type="url"
                    value={baseUrlInput}
                    onChange={(e) => {
                      setBaseUrlInput(e.target.value);
                      setUrlError('');
                    }}
                    placeholder="https://...run.app"
                    className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={savingUrl}
                    onClick={() => applyBaseUrl(baseUrlInput)}
                    className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    {savingUrl ? 'กำลังบันทึก...' : 'ใช้ URL นี้'}
                  </button>
                </div>
                {suggestedSharedUrl && (
                  <button
                    type="button"
                    disabled={savingUrl}
                    onClick={() => applyBaseUrl(suggestedSharedUrl)}
                    className="text-[11px] font-medium text-blue-700 hover:underline"
                  >
                    ใช้ Shared App URL ({suggestedSharedUrl})
                  </button>
                )}
                {urlError && <p className="text-[11px] text-rose-600">{urlError}</p>}
              </div>
            </div>
          )}

          {!isPrivateUrl && savedBaseUrl && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-800">
              <span>ใช้ลิงก์สาธารณะที่ตั้งค่าไว้: {savedBaseUrl}</span>
              <button
                type="button"
                onClick={() => applyBaseUrl('')}
                className="font-medium text-rose-600 hover:underline"
              >
                ล้างค่า
              </button>
            </div>
          )}

          <div className="flex flex-col items-center justify-center gap-3">
            {qrDataUrl ? (
              <div className="rounded-xl border border-slate-200 bg-white p-3">
                <img
                  src={qrDataUrl}
                  alt={`QR Code สำหรับ ${training.title}`}
                  className="h-44 w-44"
                />
              </div>
            ) : (
              <div className="flex h-44 w-44 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-400">
                กำลังสร้าง QR Code...
              </div>
            )}

            {qrDataUrl && (
              <button
                type="button"
                onClick={handleDownloadQr}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800"
              >
                <Download className="h-3.5 w-3.5" />
                บันทึกภาพ QR Code
              </button>
            )}
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-600">
              ลิงก์เว็บแอป (ส่งทาง LINE หรือเว็บไซต์กลุ่ม)
            </label>
            <div className="flex items-stretch gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                onClick={(e) => (e.target as HTMLInputElement).select()}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 tabular-nums focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    คัดลอกแล้ว
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    คัดลอกลิงก์
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => onOpenRegistration(training.trainingId)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:text-blue-800"
            >
              <ExternalLink className="h-4 w-4" />
              ทดสอบเปิดหน้าเว็บแอปผู้เข้าอบรม
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              เสร็จสิ้น
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
