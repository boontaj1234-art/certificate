import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2, Trash2, User, X } from 'lucide-react';
import { deleteCertificate, updateCertificate } from '../services/gasApi';
import type { CertificateRecord } from '../types';

interface CertificateEditModalProps {
  certificate: CertificateRecord;
  onClose: () => void;
  onSaved: (updated: CertificateRecord) => Promise<void> | void;
  onDeleted: (certId: string) => Promise<void> | void;
}

const POSITION_SUGGESTIONS = [
  'ครู',
  'ครูผู้ช่วย',
  'ผู้อำนวยการสถานศึกษา',
  'รองผู้อำนวยการสถานศึกษา',
  'บุคลากรทางการศึกษา',
];

const SCHOOL_OPTIONS = [
  'โรงเรียนบ้านหนองกาด',
  'โรงเรียนบ้านจันลม',
  'โรงเรียนบ้านทุ่งศักดิ์',
  'โรงเรียนบ้านตะเคียนช่างเหล็ก',
  'โรงเรียนบ้านกะกำ',
  'โรงเรียนบ้านบัวบก',
];

const OTHER_SCHOOL_VALUE = '__OTHER__';

export const CertificateEditModal: React.FC<CertificateEditModalProps> = ({
  certificate,
  onClose,
  onSaved,
  onDeleted,
}) => {
  const initialAff = (certificate.affiliation || '').trim();
  const isPresetSchool = SCHOOL_OPTIONS.includes(initialAff);
  const isPending =
    certificate.approvalStatus === 'PENDING' || !certificate.certNumber.trim();

  const [certNumber, setCertNumber] = useState(certificate.certNumber);
  const [fullName, setFullName] = useState(certificate.fullName);
  const [position, setPosition] = useState(certificate.position);
  const [schoolChoice, setSchoolChoice] = useState(
    !initialAff ? '' : isPresetSchool ? initialAff : OTHER_SCHOOL_VALUE
  );
  const [customAffiliation, setCustomAffiliation] = useState(
    !initialAff || isPresetSchool ? '' : initialAff
  );
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim() || !position.trim()) {
      setError('กรุณากรอกชื่อ-นามสกุล และตำแหน่งให้ครบถ้วน');
      return;
    }

    if (!isPending && !certNumber.trim()) {
      setError('กรุณากรอกเลขที่เกียรติบัตรให้ครบถ้วน');
      return;
    }

    const finalAffiliation =
      schoolChoice === OTHER_SCHOOL_VALUE ? customAffiliation.trim() : schoolChoice.trim();

    setSaving(true);
    try {
      const updated = await updateCertificate({
        certId: certificate.certId,
        certNumber: certNumber.trim(),
        fullName: fullName.trim(),
        position: position.trim(),
        affiliation: finalAffiliation,
      });
      await onSaved(updated);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกการแก้ไขข้อมูลผู้เข้าอบรมได้'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setError('');
    setDeleting(true);
    try {
      await deleteCertificate(certificate.certId);
      await onDeleted(certificate.certId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถลบรายชื่อนี้ได้');
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 backdrop-blur-xs">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900">
              แก้ไขข้อมูลผู้เข้ารับการอบรม
            </h3>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {certificate.trainingTitle} · รหัส {certificate.certId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {isPending && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              สถานะปัจจุบัน: <strong>รอตรวจสอบและออกเกียรติบัตร</strong> — สามารถแก้ไขข้อมูลให้ถูกต้องก่อน แล้วค่อยกดปุ่ม &quot;ออกเกียรติบัตร&quot; เพื่อกำหนดเลขที่รันนิ่งอัตโนมัติ
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              เลขที่เกียรติบัตร {!isPending && <span className="text-rose-500">*</span>}
            </label>
            <input
              type="text"
              required={!isPending}
              value={certNumber}
              onChange={(e) => setCertNumber(e.target.value)}
              placeholder={
                isPending ? 'เว้นว่างไว้เพื่อให้ออกเลขที่อัตโนมัติเมื่อกดปุ่มออกเกียรติบัตร' : ''
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-blue-700 tabular-nums placeholder:font-normal placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              ชื่อ-นามสกุล (พร้อมคำนำหน้า) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="เช่น นายสมชาย  ใจดี"
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              ตำแหน่ง <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              placeholder="เช่น ครู, ผู้อำนวยการสถานศึกษา"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
            />
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {POSITION_SUGGESTIONS.map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setPosition(pos)}
                  className={`rounded-lg border px-2 py-1 text-[11px] transition-colors ${
                    position === pos
                      ? 'border-blue-600 bg-blue-50 text-blue-700 font-medium'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              สังกัด / โรงเรียน (ไม่บังคับ)
            </label>
            <select
              value={schoolChoice}
              onChange={(e) => setSchoolChoice(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
            >
              <option value="">-- เลือกสังกัด / โรงเรียน (หรือไม่ระบุ) --</option>
              {SCHOOL_OPTIONS.map((school) => (
                <option key={school} value={school}>
                  {school}
                </option>
              ))}
              <option value={OTHER_SCHOOL_VALUE}>
                อื่นๆ (ระบุชื่อโรงเรียน / สังกัดเอง)
              </option>
            </select>
            {schoolChoice === OTHER_SCHOOL_VALUE && (
              <input
                type="text"
                value={customAffiliation}
                onChange={(e) => setCustomAffiliation(e.target.value)}
                placeholder="พิมพ์ชื่อโรงเรียน หรือหน่วยงานต้นสังกัด..."
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none"
              />
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
            {confirmDelete ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {deleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  ยืนยันลบรายชื่อ
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-600 hover:bg-slate-50"
                >
                  ยกเลิก
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                ลบรายชื่อนี้
              </button>
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                disabled={saving || deleting}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                ปิด
              </button>
              <button
                type="submit"
                disabled={saving || deleting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    กำลังบันทึก...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    บันทึกการแก้ไข
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
