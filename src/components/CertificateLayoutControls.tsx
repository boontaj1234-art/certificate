import React from 'react';
import {
  AlignCenterHorizontal,
  Maximize2,
  Minus,
  Move,
  Plus,
  RotateCcw,
  Type,
} from 'lucide-react';
import {
  DEFAULT_CERTIFICATE_LAYOUT,
  DEFAULT_HEADER_SUBTITLE,
  DEFAULT_HEADER_TITLE,
  type CertificateLayoutConfig,
  type LayoutElementKey,
  type TemplateMode,
} from '../types';

interface CertificateLayoutControlsProps {
  layout: CertificateLayoutConfig;
  selectedElement: LayoutElementKey;
  templateMode: TemplateMode;
  hasCustomTemplate: boolean;
  hasCustomEmblem: boolean;
  onSelectElement: (key: LayoutElementKey) => void;
  onChangeLayout: (next: CertificateLayoutConfig) => void;
}

const ELEMENT_OPTIONS: {
  key: LayoutElementKey;
  label: string;
  sizeLabel: string;
  minSize: number;
  maxSize: number;
  isLogo?: boolean;
}[] = [
  {
    key: 'certNumber',
    label: 'เลขที่',
    sizeLabel: 'ขนาดตัวอักษร (เลขที่เกียรติบัตร)',
    minSize: 11,
    maxSize: 28,
  },
  {
    key: 'emblem',
    label: 'โลโก้',
    sizeLabel: 'ขนาดโลโก้ / ตราประจำกลุ่ม',
    minSize: 28,
    maxSize: 240,
    isLogo: true,
  },
  {
    key: 'header',
    label: 'หัวเรื่อง',
    sizeLabel: 'ขนาดตัวอักษร (หัวเรื่องหน่วยงาน)',
    minSize: 14,
    maxSize: 38,
  },
  {
    key: 'recipient',
    label: 'ชื่อผู้รับ',
    sizeLabel: 'ขนาดตัวอักษร (ชื่อ-นามสกุลผู้รับ)',
    minSize: 20,
    maxSize: 56,
  },
  {
    key: 'details',
    label: 'รายละเอียด',
    sizeLabel: 'ขนาดตัวอักษร (คำอธิบายและชื่อโครงการ)',
    minSize: 11,
    maxSize: 28,
  },
  {
    key: 'locationDate',
    label: 'สถานที่ / วันที่',
    sizeLabel: 'ขนาดตัวอักษร (สถานที่และวันที่)',
    minSize: 10,
    maxSize: 28,
  },
  {
    key: 'signature',
    label: 'ผู้ลงนาม',
    sizeLabel: 'ขนาดตัวอักษร (ผู้ลงนามและลายเซ็น)',
    minSize: 11,
    maxSize: 26,
  },
];

export const CertificateLayoutControls: React.FC<CertificateLayoutControlsProps> = ({
  layout,
  selectedElement,
  templateMode,
  hasCustomTemplate,
  hasCustomEmblem,
  onSelectElement,
  onChangeLayout,
}) => {
  const isFullDesign = hasCustomTemplate && templateMode === 'FULL_DESIGN';
  const showEmblem = hasCustomEmblem || !hasCustomTemplate;

  const visibleOptions = ELEMENT_OPTIONS.filter((opt) => {
    if (isFullDesign) {
      if (opt.key === 'emblem') return hasCustomEmblem;
      return opt.key === 'certNumber' || opt.key === 'recipient';
    }
    if (opt.key === 'emblem') return showEmblem;
    return true;
  });

  const activeKey = visibleOptions.some((o) => o.key === selectedElement)
    ? selectedElement
    : visibleOptions[0].key;
  const activeOption = visibleOptions.find((o) => o.key === activeKey) || visibleOptions[0];
  const current = layout[activeKey];

  const updateField = (patch: Partial<{ x: number; y: number; size: number }>) => {
    onChangeLayout({
      ...layout,
      [activeKey]: {
        ...current,
        ...patch,
      },
    });
  };

  const handleReset = () => {
    onChangeLayout({
      certNumber: { ...DEFAULT_CERTIFICATE_LAYOUT.certNumber },
      emblem: { ...DEFAULT_CERTIFICATE_LAYOUT.emblem },
      header: { ...DEFAULT_CERTIFICATE_LAYOUT.header },
      recipient: { ...DEFAULT_CERTIFICATE_LAYOUT.recipient },
      details: { ...DEFAULT_CERTIFICATE_LAYOUT.details },
      locationDate: { ...DEFAULT_CERTIFICATE_LAYOUT.locationDate },
      signature: { ...DEFAULT_CERTIFICATE_LAYOUT.signature },
      headerTitle: layout.headerTitle ?? DEFAULT_HEADER_TITLE,
      headerSubtitle: layout.headerSubtitle ?? DEFAULT_HEADER_SUBTITLE,
    });
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
          <Move className="h-3.5 w-3.5 text-blue-700" />
          ปรับตำแหน่งและขนาดโลโก้ / ตัวอักษร (ลากบนภาพหรือปรับค่าด้านล่าง)
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900"
        >
          <RotateCcw className="h-3 w-3" />
          คืนค่าเริ่มต้น
        </button>
      </div>

      {/* Element Selector Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {visibleOptions.map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => onSelectElement(opt.key)}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              activeKey === opt.key
                ? 'bg-blue-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Size, Text & Position Controls for Active Element */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
        {activeKey === 'header' && (
          <div className="space-y-2.5 border-b border-slate-100 pb-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                ข้อความหัวเรื่อง (หน่วยงาน / ชื่อหลัก)
              </label>
              <textarea
                rows={2}
                value={layout.headerTitle ?? DEFAULT_HEADER_TITLE}
                onChange={(e) =>
                  onChangeLayout({
                    ...layout,
                    headerTitle: e.target.value,
                  })
                }
                placeholder="เช่น กลุ่มโรงเรียนตะเคียนลมศักดิ์&#10;สำนักงานเขตพื้นที่การศึกษาประถมศึกษาศรีสะเกษ เขต 3 (เว้นว่างได้)"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                ข้อความรองใต้หัวเรื่อง
              </label>
              <input
                type="text"
                value={layout.headerSubtitle ?? DEFAULT_HEADER_SUBTITLE}
                onChange={(e) =>
                  onChangeLayout({
                    ...layout,
                    headerSubtitle: e.target.value,
                  })
                }
                placeholder="เช่น ขอมอบเกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า (เว้นว่างได้)"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              {activeOption.isLogo ? (
                <Maximize2 className="h-3.5 w-3.5 text-amber-600" />
              ) : (
                <Type className="h-3.5 w-3.5 text-slate-400" />
              )}
              {activeOption.sizeLabel}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  updateField({
                    size: Math.max(
                      activeOption.minSize,
                      current.size - (activeOption.isLogo ? 4 : 1)
                    ),
                  })
                }
                className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                aria-label="ลดขนาด"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="w-12 text-center font-mono text-xs font-semibold text-slate-900 tabular-nums">
                {current.size}px
              </span>
              <button
                type="button"
                onClick={() =>
                  updateField({
                    size: Math.min(
                      activeOption.maxSize,
                      current.size + (activeOption.isLogo ? 4 : 1)
                    ),
                  })
                }
                className="rounded border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                aria-label="เพิ่มขนาด"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>
          <input
            type="range"
            min={activeOption.minSize}
            max={activeOption.maxSize}
            step={activeOption.isLogo ? 2 : 1}
            value={current.size}
            onChange={(e) => updateField({ size: parseInt(e.target.value, 10) })}
            className="w-full accent-blue-700"
          />
        </div>

        {/* X & Y Position */}
        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-2.5 sm:grid-cols-2">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">แนวนอน (X)</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateField({ x: 50 })}
                  className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-200"
                  title="จัดกึ่งกลางแนวนอน"
                >
                  <AlignCenterHorizontal className="h-3 w-3" />
                  กึ่งกลาง
                </button>
                <span className="font-mono text-[11px] text-slate-800 tabular-nums">
                  {current.x.toFixed(0)}%
                </span>
              </div>
            </div>
            <input
              type="range"
              min={5}
              max={95}
              step={0.5}
              value={current.x}
              onChange={(e) => updateField({ x: parseFloat(e.target.value) })}
              className="w-full accent-blue-700"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">แนวตั้ง (Y)</span>
              <span className="font-mono text-[11px] text-slate-800 tabular-nums">
                {current.y.toFixed(0)}%
              </span>
            </div>
            <input
              type="range"
              min={4}
              max={95}
              step={0.5}
              value={current.y}
              onChange={(e) => updateField({ y: parseFloat(e.target.value) })}
              className="w-full accent-blue-700"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
