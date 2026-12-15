import React, { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_HEADER_SUBTITLE,
  DEFAULT_HEADER_TITLE,
  mergeCertificateLayout,
  type CertificateLayoutConfig,
  type LayoutElementKey,
  type TemplateMode,
} from '../types';
import { formatCertificateFullName, formatThaiDateFromInput } from '../utils/formatters';

export interface CertificateRenderData {
  certNumber: string;
  certId?: string;
  fullName: string;
  position: string;
  affiliation?: string;
  trainingTitle: string;
  description?: string;
  trainingDate: string;
  location: string;
  signerName: string;
  signerPosition: string;
  signerSignature?: string;
  certTemplate?: string;
  templateMode?: TemplateMode;
  nameOffsetY?: number;
  emblemImage?: string;
  layoutConfig?: CertificateLayoutConfig;
  headerTitle?: string;
  headerSubtitle?: string;
}

interface CertificateCardProps {
  data: CertificateRenderData;
  compact?: boolean;
  editable?: boolean;
  selectedElement?: LayoutElementKey | null;
  onSelectElement?: (key: LayoutElementKey) => void;
  onUpdateLayout?: (nextLayout: CertificateLayoutConfig) => void;
}

const VIRTUAL_WIDTH = 1123;
const VIRTUAL_HEIGHT = 794;

export const CertificateCard: React.FC<CertificateCardProps> = ({
  data,
  compact = false,
  editable = false,
  selectedElement = null,
  onSelectElement,
  onUpdateLayout,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [draggingKey, setDraggingKey] = useState<LayoutElementKey | null>(null);
  const [showCenterGuide, setShowCenterGuide] = useState(false);

  const dragStateRef = useRef<{
    key: LayoutElementKey;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const updateScale = () => {
      const w = el.clientWidth;
      if (w > 0) {
        setScale(w / VIRTUAL_WIDTH);
      }
    };

    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const layout = mergeCertificateLayout(data.layoutConfig, data.nameOffsetY);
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
  const displayDate = formatThaiDateFromInput(data.trainingDate);
  const hasCustomTemplate = Boolean(data.certTemplate);
  const isFullDesign = hasCustomTemplate && data.templateMode === 'FULL_DESIGN';
  const showEmblem = Boolean(data.emblemImage) || (!hasCustomTemplate && !isFullDesign);

  const handleElementPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    key: LayoutElementKey
  ) => {
    if (!editable || !onUpdateLayout) return;
    e.stopPropagation();
    e.preventDefault();
    onSelectElement?.(key);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDraggingKey(key);
    dragStateRef.current = {
      key,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: layout[key].x,
      origY: layout[key].y,
    };
  };

  const handleElementPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!editable || !onUpdateLayout || !dragStateRef.current || !wrapperRef.current) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const { key, startClientX, startClientY, origX, origY } = dragStateRef.current;
    const dxPct = ((e.clientX - startClientX) / rect.width) * 100;
    const dyPct = ((e.clientY - startClientY) / rect.height) * 100;

    let nextX = Math.max(4, Math.min(96, Number((origX + dxPct).toFixed(1))));
    const nextY = Math.max(4, Math.min(96, Number((origY + dyPct).toFixed(1))));

    if (Math.abs(nextX - 50) <= 1.6) {
      nextX = 50;
      setShowCenterGuide(true);
    } else {
      setShowCenterGuide(false);
    }

    onUpdateLayout({
      ...layout,
      [key]: {
        ...layout[key],
        x: nextX,
        y: nextY,
      },
    });
  };

  const handleElementPointerUp = () => {
    dragStateRef.current = null;
    setDraggingKey(null);
    setShowCenterGuide(false);
  };

  const getEditableBoxClass = (key: LayoutElementKey) => {
    if (!editable) return '';
    const isSelected = selectedElement === key;
    const isDragging = draggingKey === key;
    return `cursor-move touch-none rounded-lg px-2 py-1 transition-shadow ${
      isDragging
        ? 'ring-2 ring-blue-600 bg-blue-500/10'
        : isSelected
          ? 'ring-2 ring-blue-600 ring-dashed bg-blue-500/5'
          : 'hover:ring-1 hover:ring-blue-400 hover:ring-dashed'
    }`;
  };

  const emblemPx = layout.emblem.size || 96;
  const headerLeadSize = Math.max(10, Math.round(layout.header.size * 0.72));
  const posSize = Math.max(11, Math.round(layout.recipient.size * 0.54));
  const detailsTitleSize = Math.max(12, Math.round(layout.details.size * 1.15));
  const detailsSubSize = Math.max(10, Math.round(layout.details.size * 0.94));
  const locationDateSize = layout.locationDate.size;
  const signerPosSize = Math.max(10, Math.round(layout.signature.size * 0.88));
  const sigImgHeight = Math.max(36, Math.round(layout.signature.size * 3.8));

  return (
    <div
      ref={wrapperRef}
      className={`print-certificate-stage relative w-full aspect-[297/210] overflow-hidden bg-[#FFFEFA] select-none ${
        compact
          ? 'rounded-lg border border-slate-200'
          : 'rounded-xl border border-slate-200 shadow-lg'
      }`}
    >
      <div
        className="print-certificate-canvas origin-top-left"
        style={{
          width: `${VIRTUAL_WIDTH}px`,
          height: `${VIRTUAL_HEIGHT}px`,
          transform: `scale(${scale})`,
        }}
      >
        <div className="relative h-full w-full overflow-hidden bg-[#FFFEFA] text-[#0F2942]">
          {/* Background: Custom uploaded template OR default formal Thai border */}
          {hasCustomTemplate ? (
            <img
              src={data.certTemplate}
              alt="เทมเพลตเกียรติบัตร"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <>
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.96) 0%, rgba(250,246,236,0.72) 100%)',
                }}
              />
              <div className="pointer-events-none absolute inset-[26px] border-[4px] border-[#0F2942]" />
              <div className="pointer-events-none absolute inset-[36px] border-[1.5px] border-[#B8860B]" />
              <div className="pointer-events-none absolute inset-[43px] border border-[#D4AF37]/70" />

              <svg
                className="pointer-events-none absolute left-[30px] top-[30px] h-[72px] w-[72px]"
                viewBox="0 0 80 80"
                fill="none"
              >
                <path d="M2 78V12C2 6.477 6.477 2 12 2H78" stroke="#B8860B" strokeWidth="3" />
                <path
                  d="M12 64V18C12 14.686 14.686 12 18 12H64"
                  stroke="#0F2942"
                  strokeWidth="1.5"
                />
                <circle cx="12" cy="12" r="4" fill="#D4AF37" />
              </svg>
              <svg
                className="pointer-events-none absolute right-[30px] top-[30px] h-[72px] w-[72px] -scale-x-100"
                viewBox="0 0 80 80"
                fill="none"
              >
                <path d="M2 78V12C2 6.477 6.477 2 12 2H78" stroke="#B8860B" strokeWidth="3" />
                <path
                  d="M12 64V18C12 14.686 14.686 12 18 12H64"
                  stroke="#0F2942"
                  strokeWidth="1.5"
                />
                <circle cx="12" cy="12" r="4" fill="#D4AF37" />
              </svg>
              <svg
                className="pointer-events-none absolute bottom-[30px] left-[30px] h-[72px] w-[72px] -scale-y-100"
                viewBox="0 0 80 80"
                fill="none"
              >
                <path d="M2 78V12C2 6.477 6.477 2 12 2H78" stroke="#B8860B" strokeWidth="3" />
                <path
                  d="M12 64V18C12 14.686 14.686 12 18 12H64"
                  stroke="#0F2942"
                  strokeWidth="1.5"
                />
                <circle cx="12" cy="12" r="4" fill="#D4AF37" />
              </svg>
              <svg
                className="pointer-events-none absolute bottom-[30px] right-[30px] h-[72px] w-[72px] -scale-x-100 -scale-y-100"
                viewBox="0 0 80 80"
                fill="none"
              >
                <path d="M2 78V12C2 6.477 6.477 2 12 2H78" stroke="#B8860B" strokeWidth="3" />
                <path
                  d="M12 64V18C12 14.686 14.686 12 18 12H64"
                  stroke="#0F2942"
                  strokeWidth="1.5"
                />
                <circle cx="12" cy="12" r="4" fill="#D4AF37" />
              </svg>
            </>
          )}

          {/* Horizontal center snap guide while dragging */}
          {editable && showCenterGuide && (
            <div className="pointer-events-none absolute inset-y-0 left-1/2 z-30 w-[1.5px] -translate-x-1/2 bg-blue-500/60" />
          )}

          {/* 1. Certificate Running Number */}
          <div
            onPointerDown={(e) => handleElementPointerDown(e, 'certNumber')}
            onPointerMove={handleElementPointerMove}
            onPointerUp={handleElementPointerUp}
            onPointerCancel={handleElementPointerUp}
            style={{
              left: `${layout.certNumber.x}%`,
              top: `${layout.certNumber.y}%`,
              transform: 'translate(-50%, -50%)',
              fontSize: `${layout.certNumber.size}px`,
            }}
            className={`absolute z-20 whitespace-nowrap font-medium text-[#0F2942] tabular-nums ${getEditableBoxClass(
              'certNumber'
            )}`}
          >
            เลขที่ {data.certNumber}
          </div>

          {/* 2. Independent Emblem / Logo Block */}
          {showEmblem && (
            <div
              onPointerDown={(e) => handleElementPointerDown(e, 'emblem')}
              onPointerMove={handleElementPointerMove}
              onPointerUp={handleElementPointerUp}
              onPointerCancel={handleElementPointerUp}
              style={{
                left: `${layout.emblem.x}%`,
                top: `${layout.emblem.y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute z-20 flex items-center justify-center ${getEditableBoxClass(
                'emblem'
              )}`}
            >
              {data.emblemImage ? (
                <img
                  src={data.emblemImage}
                  alt="ตราประจำกลุ่มหรือโรงเรียน"
                  style={{ height: `${emblemPx}px`, width: `${emblemPx}px` }}
                  className="pointer-events-none object-contain"
                />
              ) : (
                <svg
                  style={{ height: `${emblemPx}px`, width: `${emblemPx}px` }}
                  viewBox="0 0 100 100"
                  fill="none"
                >
                  <circle cx="50" cy="50" r="44" fill="#0F2942" stroke="#D4AF37" strokeWidth="3" />
                  <circle
                    cx="50"
                    cy="50"
                    r="37"
                    stroke="#D4AF37"
                    strokeWidth="1"
                    strokeDasharray="3 2"
                  />
                  <path
                    d="M50 18C43 28 38 35 38 45C38 53 43.5 59 50 59C56.5 59 62 53 62 45C62 35 57 28 50 18Z"
                    fill="#D4AF37"
                  />
                  <path
                    d="M50 28C46.5 34 44 39 44 45C44 49.5 46.7 53 50 53C53.3 53 56 49.5 56 45C56 39 53.5 34 50 28Z"
                    fill="#FFFEFA"
                  />
                  <path
                    d="M27 64C35 61 43 62 50 67C57 62 65 61 73 64V73C65 70 57 71 50 76C43 71 35 70 27 73V64Z"
                    fill="#D4AF37"
                  />
                </svg>
              )}
            </div>
          )}

          {/* 3. Header Block (Editable Office/Organization Title + Lead-in) */}
          {!isFullDesign && (headerTitle.trim() || headerSubtitle.trim() || editable) && (
            <div
              onPointerDown={(e) => handleElementPointerDown(e, 'header')}
              onPointerMove={handleElementPointerMove}
              onPointerUp={handleElementPointerUp}
              onPointerCancel={handleElementPointerUp}
              style={{
                left: `${layout.header.x}%`,
                top: `${layout.header.y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute z-20 flex w-[84%] flex-col items-center text-center ${getEditableBoxClass(
                'header'
              )}`}
            >
              {headerTitle.trim() ? (
                <h2
                  style={{ fontSize: `${layout.header.size}px` }}
                  className="whitespace-pre-line font-bold tracking-tight text-[#0F2942] leading-tight"
                >
                  {headerTitle}
                </h2>
              ) : null}
              {headerSubtitle.trim() ? (
                <p
                  style={{ fontSize: `${headerLeadSize}px` }}
                  className={`${headerTitle.trim() ? 'mt-1.5 ' : ''}whitespace-pre-line font-normal text-slate-600`}
                >
                  {headerSubtitle}
                </p>
              ) : null}
              {!headerTitle.trim() && !headerSubtitle.trim() && editable ? (
                <p className="text-xs italic text-slate-400">
                  (ส่วนหัวเรื่องว่าง — พิมพ์ข้อความในช่องหัวเรื่องเพื่อแสดง)
                </p>
              ) : null}
            </div>
          )}

          {/* 4. Recipient Block (Full Name + Position) */}
          <div
            onPointerDown={(e) => handleElementPointerDown(e, 'recipient')}
            onPointerMove={handleElementPointerMove}
            onPointerUp={handleElementPointerUp}
            onPointerCancel={handleElementPointerUp}
            style={{
              left: `${layout.recipient.x}%`,
              top: `${layout.recipient.y}%`,
              transform: 'translate(-50%, -50%)',
            }}
            className={`absolute z-20 flex w-[88%] flex-col items-center text-center ${getEditableBoxClass(
              'recipient'
            )}`}
          >
            <h1
              style={{ fontSize: `${layout.recipient.size}px` }}
              className="whitespace-pre-wrap font-bold leading-tight text-[#0F2942]"
            >
              {formatCertificateFullName(data.fullName) || 'ชื่อ-นามสกุล  ผู้เข้ารับการอบรม'}
            </h1>
            <div
              style={{ fontSize: `${posSize}px` }}
              className="mt-1 whitespace-pre-wrap font-medium text-[#1E40AF]"
            >
              <span>ตำแหน่ง {data.position || 'ตำแหน่งผู้เข้าอบรม'}</span>
              {data.affiliation ? <span>{'  '}{data.affiliation}</span> : null}
            </div>
          </div>

          {/* 5. Training Details Block (Description + Training Title) */}
          {!isFullDesign && (
            <div
              onPointerDown={(e) => handleElementPointerDown(e, 'details')}
              onPointerMove={handleElementPointerMove}
              onPointerUp={handleElementPointerUp}
              onPointerCancel={handleElementPointerUp}
              style={{
                left: `${layout.details.x}%`,
                top: `${layout.details.y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute z-20 w-[86%] space-y-1 text-center ${getEditableBoxClass(
                'details'
              )}`}
            >
              {data.description?.trim() ? (
                <p
                  style={{ fontSize: `${detailsSubSize}px` }}
                  className="font-normal leading-relaxed text-slate-700"
                >
                  {data.description}
                </p>
              ) : null}
              <p
                style={{ fontSize: `${detailsTitleSize}px` }}
                className="font-semibold leading-snug text-[#0F2942]"
              >
                {data.trainingTitle}
              </p>
            </div>
          )}

          {/* 6. Location & Training Date Block (Separated onto 2 distinct lines) */}
          {!isFullDesign && (
            <div
              onPointerDown={(e) => handleElementPointerDown(e, 'locationDate')}
              onPointerMove={handleElementPointerMove}
              onPointerUp={handleElementPointerUp}
              onPointerCancel={handleElementPointerUp}
              style={{
                left: `${layout.locationDate.x}%`,
                top: `${layout.locationDate.y}%`,
                transform: 'translate(-50%, -50%)',
                fontSize: `${locationDateSize}px`,
              }}
              className={`absolute z-20 w-[84%] space-y-0.5 text-center leading-relaxed text-slate-700 ${getEditableBoxClass(
                'locationDate'
              )}`}
            >
              <p>ณ {data.location}</p>
              <p>ให้ไว้ ณ วันที่ {displayDate}</p>
            </div>
          )}

          {/* 7. Signature Block */}
          {!isFullDesign && (
            <div
              onPointerDown={(e) => handleElementPointerDown(e, 'signature')}
              onPointerMove={handleElementPointerMove}
              onPointerUp={handleElementPointerUp}
              onPointerCancel={handleElementPointerUp}
              style={{
                left: `${layout.signature.x}%`,
                top: `${layout.signature.y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute z-20 flex min-w-[260px] max-w-[65%] flex-col items-center text-center ${getEditableBoxClass(
                'signature'
              )}`}
            >
              <div
                style={{ height: `${sigImgHeight}px`, width: `${sigImgHeight * 3}px` }}
                className="flex items-end justify-center"
              >
                {data.signerSignature ? (
                  <img
                    src={data.signerSignature}
                    alt={`ลายเซ็น ${data.signerName}`}
                    className="pointer-events-none max-h-full max-w-full object-contain"
                  />
                ) : (
                  <div className="h-full w-full border-b border-dashed border-slate-300" />
                )}
              </div>
              <p
                style={{ fontSize: `${layout.signature.size}px` }}
                className="mt-1 font-semibold text-[#0F2942]"
              >
                ({data.signerName || 'ชื่อผู้ลงนาม'})
              </p>
              <p style={{ fontSize: `${signerPosSize}px` }} className="text-slate-600">
                {data.signerPosition || 'ตำแหน่งผู้ลงนาม'}
              </p>
            </div>
          )}

          {/* Reference ID bottom-left */}
          {data.certId && (
            <div className="pointer-events-none absolute bottom-[44px] left-[64px] z-10 text-[11px] text-slate-400 tabular-nums">
              รหัสอ้างอิง {data.certId}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
